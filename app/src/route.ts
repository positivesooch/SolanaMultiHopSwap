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

const WRAPPED_SOL = new PublicKey("So11111111111111111111111111111111111111112");

export function toBaseUnits(value: string, decimals: number): BN {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) throw new Error("Invalid input token decimals.");
  const parsed = new Decimal(value);
  if (!parsed.isFinite() || parsed.lte(0)) throw new Error("Enter an amount greater than zero.");
  const base = parsed.mul(new Decimal(10).pow(decimals));
  if (!base.isInteger()) throw new Error(`Amount supports at most ${decimals} decimal places.`);
  return new BN(base.toFixed(0));
}

async function readMintDecimals(connection: Connection, mint: PublicKey): Promise<number> {
  const info = await connection.getParsedAccountInfo(mint);
  const data = info.value?.data;
  if (!data || typeof data === "string" || !("parsed" in data)) {
    throw new Error(`Could not read token mint decimals for ${mint.toBase58()}.`);
  }
  const decimals = Number((data as { parsed: { info: { decimals: number } } }).parsed.info.decimals);
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) throw new Error("Unsupported token decimals.");
  return decimals;
}

export function fromBaseUnits(value: BN, decimals: number): string {
  return new Decimal(value.toString()).div(new Decimal(10).pow(decimals)).toFixed();
}

function validateRequest(request: RouteRequest) {
  if (!request.wallet.publicKey) throw new Error("Connect your wallet first.");
  if (request.poolAddresses.length < 1 || request.poolAddresses.length > 3) {
    throw new Error("Enter between one and three Whirlpool pool addresses.");
  }
  if (!Number.isInteger(request.slippageBps) || request.slippageBps < 1 || request.slippageBps > 500) {
    throw new Error("Slippage must be between 0.01% and 5%.");
  }
  new PublicKey(request.inputMint);
  new PublicKey(request.outputMint);
  // Mint precision is always read from chain; user-entered decimals are never trusted.
}

async function createClient(connection: Connection, wallet: WalletSigner) {
  const provider = new AnchorProvider(connection, wallet as never, AnchorProvider.defaultOptions());
  const ctx = WhirlpoolContext.withProvider(provider, ORCA_WHIRLPOOL_PROGRAM_ID);
  return buildWhirlpoolClient(ctx);
}

async function getHopQuote(
  client: Awaited<ReturnType<typeof createClient>>,
  poolAddress: string,
  inputMint: PublicKey,
  inputAmount: BN,
  slippageBps: number,
) {
  const pool = await client.getPool(new PublicKey(poolAddress));
  const data = pool.getData();
  const inputIsA = inputMint.equals(data.tokenMintA);
  const inputIsB = inputMint.equals(data.tokenMintB);
  if (!inputIsA && !inputIsB) throw new Error(`Pool ${poolAddress} does not contain the current route token.`);
  const outputMint = inputIsA ? data.tokenMintB : data.tokenMintA;
  const quote = await swapQuoteByInputToken(
    pool,
    inputMint,
    inputAmount,
    Percentage.fromFraction(slippageBps, 10_000),
    ORCA_WHIRLPOOL_PROGRAM_ID,
    client.getFetcher(),
    IGNORE_CACHE,
    UseFallbackTickArray.Always,
  );
  return { pool, outputMint, quote };
}

export async function quoteRoute(request: RouteRequest): Promise<RouteQuote> {
  validateRequest(request);
  const client = await createClient(request.connection, request.wallet);
  let currentMint = new PublicKey(request.inputMint);
  const inputDecimals = await readMintDecimals(request.connection, new PublicKey(request.inputMint));
  let currentAmount = toBaseUnits(request.amount, inputDecimals);
  const hops: HopQuote[] = [];

  for (let index = 0; index < request.poolAddresses.length; index++) {
    const { outputMint, quote } = await getHopQuote(
      client, request.poolAddresses[index], currentMint, currentAmount, request.slippageBps,
    );
    hops.push({
      pool: request.poolAddresses[index],
      inputMint: currentMint.toBase58(),
      outputMint: outputMint.toBase58(),
      inputAmount: currentAmount.toString(),
      estimatedOutput: quote.estimatedAmountOut.toString(),
      minimumOutput: quote.otherAmountThreshold.toString(),
    });
    if (outputMint.equals(WRAPPED_SOL) && index < request.poolAddresses.length - 1) {
      throw new Error("Wrapped SOL cannot be an intermediate asset in this version.");
    }
    currentMint = outputMint;
    // Feed the next hop only the prior hop's slippage-protected minimum. Any
    // excess intermediate tokens remain in the user's own associated account.
    currentAmount = quote.otherAmountThreshold;
  }

  if (!currentMint.equals(new PublicKey(request.outputMint))) {
    throw new Error("The selected pools do not connect the input token to the requested output token in that order.");
  }
  const outputDecimals = await readMintDecimals(request.connection, new PublicKey(request.outputMint));
  const finalHop = hops[hops.length - 1];
  return {
    hops,
    inputAmount: request.amount,
    estimatedOutput: fromBaseUnits(new BN(finalHop.estimatedOutput), outputDecimals),
    minimumOutput: fromBaseUnits(new BN(finalHop.minimumOutput), outputDecimals),
  };
}

export async function executeRoute(request: RouteRequest): Promise<string> {
  validateRequest(request);
  const client = await createClient(request.connection, request.wallet);
  let currentMint = new PublicKey(request.inputMint);
  const inputDecimals = await readMintDecimals(request.connection, currentMint);
  let currentAmount = toBaseUnits(request.amount, inputDecimals);
  const transactions: Transaction[] = [];
  const extraSigners = [];

  for (let index = 0; index < request.poolAddresses.length; index++) {
    const { pool, outputMint, quote } = await getHopQuote(
      client, request.poolAddresses[index], currentMint, currentAmount, request.slippageBps,
    );
    if (outputMint.equals(WRAPPED_SOL) && index < request.poolAddresses.length - 1) {
      throw new Error("Wrapped SOL cannot be an intermediate asset in this version.");
    }
    const builder = await pool.swap(quote, request.wallet.publicKey!);
    const payload = await builder.build({ maxSupportedTransactionVersion: "legacy" });
    if (!(payload.transaction instanceof Transaction)) {
      throw new Error("Unexpected transaction version returned by Orca SDK.");
    }
    transactions.push(payload.transaction);
    extraSigners.push(...payload.signers);
    currentMint = outputMint;
    currentAmount = quote.otherAmountThreshold;
  }

  if (!currentMint.equals(new PublicKey(request.outputMint))) {
    throw new Error("The selected pools do not form a continuous route to the requested output token.");
  }
  const transaction = new Transaction();
  for (const built of transactions) transaction.add(...built.instructions);
  transaction.feePayer = request.wallet.publicKey!;
  const latest = await request.connection.getLatestBlockhash("confirmed");
  transaction.recentBlockhash = latest.blockhash;
  if (extraSigners.length) transaction.partialSign(...extraSigners);
  const simulated = await request.connection.simulateTransaction(transaction);
  if (simulated.value.err) throw new Error(`Transaction simulation failed: ${JSON.stringify(simulated.value.err)}`);
  const signed = await request.wallet.signTransaction(transaction);
  const signature = await request.connection.sendRawTransaction(signed.serialize(), {
    maxRetries: 3,
    preflightCommitment: "confirmed",
  });
  const confirmation = await request.connection.confirmTransaction({ signature, ...latest }, "confirmed");
  if (confirmation.value.err) throw new Error(`Transaction failed: ${JSON.stringify(confirmation.value.err)}`);
  return signature;
}
