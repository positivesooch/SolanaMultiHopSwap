import { useMemo, useState } from "react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { executeRoute, quoteRoute, type RouteQuote } from "./route";

const SOL = "So11111111111111111111111111111111111111112";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

export default function App() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const [inputMint, setInputMint] = useState(SOL);
  const [outputMint, setOutputMint] = useState(USDC);
  const [amount, setAmount] = useState("0.01");
  const [decimals, setDecimals] = useState("9");
  const [slippage, setSlippage] = useState("100");
  const [pools, setPools] = useState("");
  const [quote, setQuote] = useState<RouteQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [signature, setSignature] = useState("");

  const poolAddresses = useMemo(() => pools.split(/[\n, ]+/).map((p) => p.trim()).filter(Boolean), [pools]);

  async function loadQuote() {
    setBusy(true); setMessage(""); setSignature(""); setQuote(null);
    try {
      new PublicKey(inputMint); new PublicKey(outputMint);
      const result = await quoteRoute({
        connection, wallet, inputMint, outputMint, amount,
        inputDecimals: Number(decimals), slippageBps: Number(slippage), poolAddresses,
      });
      setQuote(result);
      setMessage("Quote ready. Review every hop and confirm the route before signing.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to quote route.");
    } finally { setBusy(false); }
  }

  async function swap() {
    if (!quote) return;
    setBusy(true); setMessage(""); setSignature("");
    try {
      const sig = await executeRoute({
        connection, wallet, inputMint, outputMint, amount,
        inputDecimals: Number(decimals), slippageBps: Number(slippage), poolAddresses,
      });
      setSignature(sig);
      setMessage("Transaction confirmed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Swap failed.");
    } finally { setBusy(false); }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark">S</span><span>Solana<span className="muted">MultiHop</span></span></a>
        <div className="top-actions"><span className="network"><i /> Solana Mainnet</span><WalletMultiButton /></div>
      </header>
      <section className="hero">
        <div className="eyebrow">NON-CUSTODIAL ROUTING · ORCA WHIRLPOOLS</div>
        <h1>One route.<br/><span>Up to three swaps.</span></h1>
        <p>Build an exact-input route across Orca Whirlpools. Your wallet signs the transaction; your tokens stay in your token accounts.</p>
      </section>
      <section className="swap-card">
        <div className="card-head"><div><span className="eyebrow">SWAP ROUTE</span><h2>Trade tokens</h2></div><span className="secure"> <i/> Wallet controlled</span></div>
        <label>From token mint</label>
        <input value={inputMint} onChange={(e) => setInputMint(e.target.value)} spellCheck={false}/>
        <div className="amount-row"><label>Input amount</label><label>Token decimals</label></div>
        <div className="split">
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal"/>
          <input value={decimals} onChange={(e) => setDecimals(e.target.value)} inputMode="numeric"/>
        </div>
        <div className="swap-divider"><span>↓</span></div>
        <label>To token mint</label>
        <input value={outputMint} onChange={(e) => setOutputMint(e.target.value)} spellCheck={false}/>
        <div className="section-line"/>
        <label>Whirlpool pool addresses <span className="hint">1–3 pools, in route order</span></label>
        <textarea value={pools} onChange={(e) => setPools(e.target.value)} placeholder={"Paste one Whirlpool address per line\nPool 1: input → intermediate\nPool 2: intermediate → output"} rows={3}/>
        <div className="settings">
          <div><label>Slippage tolerance</label><select value={slippage} onChange={(e) => setSlippage(e.target.value)}><option value="25">0.25%</option><option value="50">0.50%</option><option value="100">1.00%</option><option value="200">2.00%</option><option value="300">3.00%</option><option value="500">5.00%</option></select></div>
          <div><label>Route length</label><div className="route-count">{poolAddresses.length} / 3 hops</div></div>
        </div>
        <button className="quote-btn" disabled={busy || !wallet.connected} onClick={loadQuote}>{busy ? "Working…" : "Get route quote"}</button>
        {quote && <div className="quote-panel">
          <div className="quote-title">Route estimate</div>
          <div className="quote-output">{quote.estimatedOutput}<small> estimated output</small></div>
          <div className="quote-row"><span>Minimum output after slippage</span><strong>{quote.minimumOutput}</strong></div>
          {quote.hops.map((hop, index) => <div className="hop" key={hop.pool}><span>HOP {index + 1}</span><code>{hop.inputMint.slice(0,5)}…{hop.inputMint.slice(-4)} → {hop.outputMint.slice(0,5)}…{hop.outputMint.slice(-4)}</code><small>{hop.pool}</small></div>)}
          <button className="swap-btn" disabled={busy} onClick={swap}>{busy ? "Simulating / sending…" : "Simulate & swap"}</button>
          <p className="fineprint">A fresh quote is generated immediately before signing. Your wallet will ask you to approve the transaction.</p>
        </div>}
        {message && <div className="notice">{message}</div>}
        {signature && <a className="signature" href={`https://solscan.io/tx/${signature}`} target="_blank" rel="noreferrer">View confirmed transaction ↗</a>}
        {!wallet.connected && <p className="connect-note">Connect Phantom or Solflare to request a quote and swap.</p>}
      </section>
      <section className="feature-row">
        <div><b>01</b><strong>Non-custodial</strong><span>No private keys collected. You approve every transaction.</span></div>
        <div><b>02</b><strong>Route validation</strong><span>Pool mint continuity is checked before a quote is shown.</span></div>
        <div><b>03</b><strong>Simulation first</strong><span>The composed transaction is simulated before wallet signing.</span></div>
      </section>
      <footer>Built for Solana · Orca Whirlpools · Not audited · Trade at your own risk</footer>
    </main>
  );
}
