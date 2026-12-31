# Wallet application

Planned client: TypeScript + Vite + React, Solana wallet-adapter support for Phantom and Solflare.

The client must:
- Connect a wallet without requesting or storing a seed phrase/private key.
- Discover supported SPL token accounts and quote a route.
- Show route pools, input/output amounts, price impact, fees and slippage.
- Simulate the transaction and display the full route before wallet approval.
- Use the user's wallet as fee payer and signer.
- Never claim a transaction succeeded until confirmed on-chain.

The wallet UI is not yet implemented. It will be added after the on-chain instruction and account schema are fixed.
