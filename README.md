# SolanaMultiHopSwap

A non-custodial Solana router project targeting Orca Whirlpools.

## Design decisions
- Rust + Anchor program.
- Orca Whirlpools SwapV2 CPI.
- Exact-input routes, maximum 3 hops.
- User signs and owns the token accounts; intermediate assets remain in user-controlled token accounts.
- SPL Token support first. Token-2022 is a separately gated compatibility milestone.
- Phantom and Solflare wallet adapters in the web client.
- Mainnet target, with mandatory Devnet and local-validator testing before any production deployment.

## Security invariants
- No private keys or seed phrases are collected by this project.
- No owner, upgrade authority, arbitrary token sweep, or custody vault is part of the router design.
- Every route must enforce a deadline, non-zero input, a minimum final output, and the hop limit.
- Every hop must be an Orca Whirlpool CPI and must use the user's signer as token authority.
- The client must simulate and display the complete transaction before wallet approval.

## Current status
This repository is being bootstrapped. It is **not audited, not deployed, and not ready for mainnet funds**. The on-chain CPI account layout and Orca instruction arguments must be pinned to a reviewed Orca release and exercised in integration tests before deployment.

## Workspace
- `programs/multi_hop_swap`: Anchor program
- `tests/`: program tests
- `app/`: wallet interface (planned)

## Development
Install the Solana CLI, Rust, Anchor CLI and Node.js. Then run:

```sh
anchor build
anchor test
```

See the official [Orca developer docs](https://docs.orca.so/developers/overview) and [Solana Anchor docs](https://solana.com/developers/docs/programs/anchor).
