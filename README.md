# SolanaMultiHopSwap

A non-custodial Solana swap application for exact-input routes across 1–3 Orca Whirlpools pools.

## Components

- `app/`: React + TypeScript interface with Phantom and Solflare wallet adapters.
- Orca Whirlpools legacy TypeScript SDK: builds pool quotes and swap instructions against Solana Web3.js.
- `programs/multi_hop_swap/`: Anchor Rust route-constraint program scaffold. It is not in the swap execution path yet.
- `docs/`: CPI integration notes and security/deployment gates.

## Route execution model

The current client composes up to three official Orca swap instruction sets into a single Solana transaction. Each hop uses the user's token accounts/ATAs and wallet authority. The transaction is simulated before the wallet is asked to sign. Solana transaction atomicity means a failed later hop reverts earlier hops in that same transaction.

The client is non-custodial: it never requests or stores a seed phrase or private key. The wallet remains the signer and fee payer.

## Supported wallet and assets

- Phantom and Solflare.
- SPL Token accounts and the Orca SDK's supported token-extension flows; Token-2022 support must be separately verified for every selected pool and transfer-hook configuration.
- Wrapped SOL is not supported as an intermediate route asset in the current client.

## Run the app

```sh
cd app
npm install
npm run dev
```

Set `VITE_SOLANA_RPC_URL` in `app/.env.local` to a reliable RPC endpoint if desired. The default is Solana Mainnet public RPC, which is rate-limited.

For a route, enter the input/output mint addresses and one to three Whirlpool pool addresses in order. The app validates mint continuity, obtains an Orca quote for every hop, and simulates the composed transaction before signing.

## Build and tests

```sh
cd app
npm run build
npm test
cd ..
cargo check --workspace
```

## Deployment status

**This repository is not audited and has not been deployed.** The Anchor program is currently a route-parameter validation scaffold; the React client executes direct Orca swap instructions and does not call the Anchor program. Do not treat this codebase as a production Mainnet router until CI builds pass, Devnet end-to-end tests are completed, and an independent security review is performed.

## Upstream references

- [Orca developer overview](https://docs.orca.so/developers/overview)
- [Orca legacy TypeScript SDK](https://orca-so.github.io/whirlpools/legacy/)
- [Orca CPI examples](https://github.com/orca-so/whirlpools-cpi-examples)
- [Anchor documentation](https://www.anchor-lang.com/)
