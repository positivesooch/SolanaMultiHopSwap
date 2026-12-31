import { AnchorProvider, BN } from "@coral-xyz/anchor";
import { Percentage } from "@orca-so/common-sdk";
import {
  buildWhirlpoolClient,
  IGNORE_CACHE,
  ORCA_WHIRLPOOL_PROGRAM_ID,
  swapQuoteByInputToken,
  UseFallbackTickArray,
  WhirlpoolContext,
} from "@orca-so/whirlpools-sdk";
import { Connection, PublicKey, Transaction } from "@solana/web3.js";
import Decimal from "decimal.js";

export type WalletSigner = {
  publicKey: PublicKey | null;
  signTransaction: <T extends Transaction>(transaction: T) => Promise<T>;
  signAllTransactions?: <T extends Transaction>(transactions: T[]) => Promise<T[]>;
};

export type RouteRequest = {
  connection: Connection;
  wallet: WalletSigner;
  inputMint: string;
  outputMint: string;
  amount: string;
  inputDecimals: number;
  slippageBps: number;
  poolAddresses: string[];
};

export type HopQuote = {
  pool: string;
  inputMint: string;
  outputMint: string;
  inputAmount: string;
  estimatedOutput: string;
  minimumOutput: string;
};

export type RouteQuote = {
  hops: HopQuote[];
  estimatedOutput: string;
  minimumOutput: string;
  inputAmount: string;
};

function toBaseUnits(value: string, decimals: number): BN {
  const parsed = new Decimal(value);
  if (!parsed.isFinite() || parsed.lte(0)) throw new Error("Enter an amount greater than zero.");
  const base = parsed.mul(new Decimal(10).pow(decimals));
  if (!base.isInteger()) throw new Error(`Amount supports at most ${decimals} decimal places.`);
  return new BN(base.toFixed(0));
}

function fromBaseUnits(value: BN, decimals: number): string {
  return new Decimal(value.toString()).div(new Decimal(10).pow(decimals)).toFixed();
}

export async function quoteRoute(request: RouteRequest): Promise<RouteQuote> {
  const { connection, wallet, inputMint, outputMint, amount, inputDecimals, slippageBps, poolAddresses } = request;
  if (!wallet.publicKey) throw new Error("Connect your wallet first.");
  if (poolAddresses.length < 1 || poolAddresses.length > 3) throw new Error("Enter between one and three Whirlpool pool addresses.");
  if (slippageBps < 1 || slippageBps > 500) throw new Error("Slippage must be between 0.01% and 5%.");

  const provider = new AnchorProvider(connection, wallet as never, AnchorProvider.defaultOptions());
  const ctx = WhirlpoolContext.withProvider(provider, ORCA_WHIRLPOOL_PROGRAM_ID);
  const client = buildWhirlpoolClient(ctx);

  let currentMint = new PublicKey(inputMint);
  let currentAmount = toBaseUnits(amount, inputDecimals);
  const hops: HopQuote[] = [];

  for (const poolAddress of poolAddresses) {
    const pool = await client.getPool(new PublicKey(poolAddress));
    const data = pool.getData();
    const inputIsA = currentMint.equals(data.tokenMintA);
    const inputIsB = currentMint.equals(data.tokenMintB);
    if (!inputIsA && !inputIsB) {
      throw new Error(`Pool ${poolAddress} does not contain the route's current input token.`);
    }
    const nextMint = inputIsA ? data.tokenMintB : data.tokenMintA;
    const quote = await swapQuoteByInputToken(
      pool,
      currentMint,
      currentAmount,
      Percentage.fromFraction(slippageBps, 10_000),
      ORCA_WHIRLPOOL_PROGRAM_ID,
      client.getFetcher(),
      IGNORE_CACHE,
      UseFallbackTickArray.Always,
    );

    hops.push({
      pool: poolAddress,
      inputMint: currentMint.toBase58(),
      outputMint: nextMint.toBase58(),
      inputAmount: currentAmount.toString(),
      estimatedOutput: quote.estimatedAmountOut.toString(),
      minimumOutput: quote.otherAmountThreshold.toString(),
    });
    currentMint = nextMint;
    currentAmount = quote.estimatedAmountOut;
  }

  if (!currentMint.equals(new PublicKey(outputMint))) {
    throw new Error("The selected pools do not connect the input token to the requested output token in that order.");
  }

  // Multi-hop WSOL wrapping/cleanup has different lifecycle semantics. Avoid silently
  // composing a route that could close an intermediate account between swaps.
  const wrappedSol = new PublicKey("So11111111111111111111111111111111111111112");
  if (hops.slice(0, -1).some((hop) => hop.outputMint === wrappedSol.toBase58())) {
    throw new Error("Wrapped SOL cannot be an intermediate asset in this version. Use it only as the first or final asset.");
  }

  const finalDecimalsInfo = await connection.getParsedAccountInfo(new PublicKey(outputMint));
  const finalData = finalDecimalsInfo.value?.data;
  if (!finalData || typeof finalData === "string" || !("parsed" in finalData)) {
    throw new Error("Could not read output token decimals from the mint account.");
  }
  const outputDecimals = Number((finalData as { parsed: { info: { decimals: number } } }).parsed.info.decimals);
  const finalHop = hops[hops.length - 1];
  return {
    hops,
    inputAmount: amount,
    estimatedOutput: fromBaseUnits(new BN(finalHop.estimatedOutput), outputDecimals),
    minimumOutput: fromBaseUnits(new BN(finalHop.minimumOutput), outputDecimals),
  };
}

export async function executeRoute(request: RouteRequest): Promise<string> {
  const { connection, wallet, inputMint, amount, inputDecimals, slippageBps, poolAddresses } = request;
  if (!wallet.publicKey) throw new Error("Connect your wallet first.");
  if (poolAddresses.length < 1 || poolAddresses.length > 3) throw new Error("A route must have one to three hops.");

  const provider = new AnchorProvider(connection, wallet as never, AnchorProvider.defaultOptions());
  const ctx = WhirlpoolContext.withProvider(provider, ORCA_WHIRLPOOL_PROGRAM_ID);
  const client = buildWhirlpoolClient(ctx);
  let currentMint = new PublicKey(inputMint);
  let currentAmount = toBaseUnits(amount, inputDecimals);
  const builtInstructions: Transaction[] = [];
  const extraSigners = [];

  for (const poolAddress of poolAddresses) {
    const pool = await client.getPool(new PublicKey(poolAddress));
    const data = pool.getData();
    const inputIsA = currentMint.equals(data.tokenMintA);
    if (!inputIsA && !currentMint.equals(data.tokenMintB)) {
      throw new Error(`Pool ${poolAddress} does not contain the current route token.`);
    }
    const nextMint = inputIsA ? data.tokenMintB : data.tokenMintA;
    const quote = await swapQuoteByInputToken(
      pool,
      currentMint,
      currentAmount,
      Percentage.fromFraction(slippageBps, 10_000),
      ORCA_WHIRLPOOL_PROGRAM_ID,
      client.getFetcher(),
      IGNORE_CACHE,
      UseFallbackTickArray.Always,
    );
    const builder = await pool.swap(quote, wallet.publicKey);
    const payload = await builder.build({ maxSupportedTransactionVersion: "legacy" });
    builtInstructions.push(payload.transaction as Transaction);
    extraSigners.push(...payload.signers);
    currentMint = nextMint;
    currentAmount = quote.estimatedAmountOut;
  }

  const finalMint = new PublicKey(request.outputMint);
  if (!currentMint.equals(finalMint)) {
    throw new Error("The selected pools do not form a continuous route to the requested output token.");
  }
  const wrappedSol = new PublicKey("So11111111111111111111111111111111111111112");
  const routeHasWsolIntermediate = poolAddresses.length > 1 && builtInstructions.length > 1;
  if (routeHasWsolIntermediate && currentMint.equals(wrappedSol)) {
    throw new Error("Invalid wrapped SOL route.");
  }

  const transaction = new Transaction();
  for (const built of builtInstructions) transaction.add(...built.instructions);
  transaction.feePayer = wallet.publicKey;
  const latest = await connection.getLatestBlockhash("confirmed");
  transaction.recentBlockhash = latest.blockhash;
  for (const signer of extraSigners) transaction.partialSign(signer);
  const simulated = await connection.simulateTransaction(transaction);
  if (simulated.value.err) {
    throw new Error(`Transaction simulation failed: ${JSON.stringify(simulated.value.err)}`);
  }
  const signed = await wallet.signTransaction(transaction);
  const signature = await connection.sendRawTransaction(signed.serialize(), { maxRetries: 3, preflightCommitment: "confirmed" });
  const confirmation = await connection.confirmTransaction({ signature, ...latest }, "confirmed");
  if (confirmation.value.err) throw new Error(`Transaction failed: ${JSON.stringify(confirmation.value.err)}`);
  return signature;
}
