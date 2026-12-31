# Implementation status

Updated: 2026-12-31

- [x] GitHub repository connected
- [x] Initial Anchor workspace and Rust program scaffold
- [x] Route guard scaffold: positive input/minimum output, 1-3 hops, deadline
- [x] Document current Orca SwapV2 account contract and security checks
- [ ] Pin current Anchor/Solana toolchain and Orca Rust client release
- [ ] Implement validated SwapV2 CPI account parsing
- [ ] Implement exact-input 1/2/3-hop route execution and final output delta check
- [ ] Add local-validator integration tests with Orca program fixtures
- [ ] Implement wallet UI (Phantom/Solflare)
- [ ] Run lint, build and test suite in a reproducible CI environment
- [ ] Devnet deployment and end-to-end verification
- [ ] Independent security review
- [ ] Mainnet deployment (only after all gates)

**Important:** Current repository is a starter scaffold, not a functional swap router. The validate_route instruction validates parameters only and does not execute token transfers or Orca swaps. Do not deposit funds or use it for swaps.
