use anchor_lang::prelude::*;

declare_id!("11111111111111111111111111111111");

pub const MAX_HOPS: usize = 3;

#[program]
pub mod multi_hop_swap {
    use super::*;

    /// Validates the immutable route constraints before the Orca SwapV2 CPI
    /// implementation is added. This scaffold intentionally does not move
    /// tokens or invoke an external program.
    pub fn validate_route(
        _ctx: Context<ValidateRoute>,
        amount_in: u64,
        minimum_amount_out: u64,
        deadline: i64,
        hop_count: u8,
    ) -> Result<()> {
        require!(amount_in > 0, RouterError::ZeroInput);
        require!(minimum_amount_out > 0, RouterError::ZeroMinimumOutput);
        require!(hop_count > 0 && (hop_count as usize) <= MAX_HOPS, RouterError::InvalidHopCount);
        require!(Clock::get()?.unix_timestamp <= deadline, RouterError::Expired);
        msg!("Route constraints validated; swap CPI is not enabled in this scaffold.");
        Ok(())
    }
}

#[derive(Accounts)]
pub struct ValidateRoute<'info> {
    pub user: Signer<'info>,
}

#[error_code]
pub enum RouterError {
    #[msg("Input amount must be greater than zero.")]
    ZeroInput,
    #[msg("Minimum output must be greater than zero.")]
    ZeroMinimumOutput,
    #[msg("A route must contain between one and three hops.")]
    InvalidHopCount,
    #[msg("The swap deadline has passed.")]
    Expired,
}
