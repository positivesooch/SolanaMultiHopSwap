# Orca Whirlpools SwapV2 CPI integration notes

This document records the upstream account contract verified against Orca's current source and Rust client references on 2026-12-31.

## Fixed SwapV2 account order

1. token_program_a
2. token_program_b
3. memo_program
4. token_authority (signer)
5. whirlpool (writable)
6. token_mint_a
7. token_mint_b
8. token_owner_account_a (writable)
9. token_vault_a (writable)
10. token_owner_account_b (writable)
11. token_vault_b (writable)
12. tick_array_0 (writable)
13. tick_array_1 (writable)
14. tick_array_2 (writable)
15. oracle (writable in current SwapV2 account declaration)

SwapV2 arguments: amount, other_amount_threshold, sqrt_price_limit, amount_specified_is_input, a_to_b, remaining_accounts_info.

## Security-sensitive details

- The Whirlpool account binds token mint A/B and vault A/B. The CPI's own account constraints validate those relationships.
- The user's token accounts must be selected by mint and must be owned by the route signer.
- a_to_b must be derived from the actual input/output mint orientation in the Whirlpool, not trusted as an independent client claim.
- Supplemental tick arrays and token transfer-hook accounts are passed as remaining accounts with a correctly encoded RemainingAccountsInfo.
- For exact input, amount_specified_is_input is true and other_amount_threshold is the minimum acceptable output for that hop.
- Multi-hop must use the measured output from hop N as the input amount to hop N+1. The final hop must enforce the user's final minimum output. Any intermediate hop threshold policy must be explicit and must not weaken the final guarantee.
- Every hop is in one Solana transaction. If a later CPI fails, Solana transaction atomicity reverts earlier CPIs.

## Upstream references

- Orca SwapV2 instruction source: https://github.com/orca-so/whirlpools/blob/main/programs/whirlpool/src/instructions/v2/swap.rs
- Orca generated Rust client SwapV2 CPI builder: https://docs.rs/orca_whirlpools_client/latest/orca_whirlpools_client/struct.SwapV2CpiBuilder.html
- Orca CPI examples: https://github.com/orca-so/whirlpools-cpi-examples

## Implementation gate

Do not enable the router CPI until:
1. The exact Orca client crate version is pinned in Cargo.lock.
2. The route account encoding and hop boundaries are unambiguous.
3. All user token accounts are checked against signer and mint.
4. The program verifies the configured Whirlpool program ID.
5. Local-validator tests cover both pool directions, insufficient output, expired deadline, wrong token accounts, wrong pool, and 1/2/3-hop paths.
6. The deployed binary is reproducibly built and independently reviewed.
