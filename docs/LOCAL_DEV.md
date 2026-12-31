# Local development and verification

## Prerequisites
- Node.js 20+
- Rust stable and Cargo
- Solana CLI 2.1.x
- Anchor CLI 0.31.1 (install with AVM)

The Orca CPI example project documents tested compatibility for Anchor 0.31.1 with Solana CLI 2.1.0. See https://github.com/orca-so/whirlpools-cpi-examples.

## Frontend
```sh
cd app
cp .env.example .env.local
npm install
npm run dev
```

Connect Phantom or Solflare. Use known, verified Whirlpool addresses for the selected cluster. The default cluster is Mainnet Beta. Do not use random pool addresses or test tokens on Mainnet.

## Checks
```sh
cd app
npm run build
npm test
cd ..
cargo check --workspace
```

## Devnet verification
1. Change the RPC URL to https://api.devnet.solana.com.
2. Connect a wallet holding Devnet SOL and test tokens.
3. Use a real Devnet Whirlpool address and verify its two mint addresses in an independent explorer.
4. Test one-hop first. Then test a two-hop and three-hop route with connected pools.
5. Confirm the app simulates the complete transaction before wallet signing.
6. Confirm the final transaction on a Solana explorer and verify both input and output token balances.

## Program ID
The Anchor program currently uses a placeholder program ID. Before deploying the Anchor program, generate a dedicated program keypair locally, update the declared ID with `anchor keys sync`, and keep the secret keypair private. Never commit the program keypair to GitHub.

## Safety
This code has not been independently audited. Do not use meaningful funds. Public RPC endpoints are rate-limited. Use a reputable private RPC for production testing.
