use anchor_lang::prelude::*;

use crate::{
    constants::*,
    error::MentoraError,
    state::{Agent, Receipt},
};

#[derive(Accounts)]
pub struct PayUse<'info> {
    #[account(mut)]
    pub client: Signer<'info>,
    #[account(
        mut,
        seeds = [AGENT_SEED, agent.company.as_ref(), &agent.agent_id.to_le_bytes()],
        bump = agent.bump,
    )]
    pub agent: Account<'info, Agent>,
    #[account(
        init,
        payer = client,
        space = 8 + Receipt::INIT_SPACE,
        seeds = [RECEIPT_SEED, agent.key().as_ref(), &agent.total_uses.to_le_bytes()],
        bump
    )]
    pub receipt: Account<'info, Receipt>,
    pub system_program: Program<'info, System>,
}

/// The client pays for one use of the agent. The payment is split on the spot between
/// the company and the experts, and leaves a receipt that the agent verifies.
pub fn handle_pay_use(ctx: Context<PayUse>) -> Result<()> {
    let price = ctx.accounts.agent.price_lamports;

    let cpi_accounts = anchor_lang::system_program::Transfer {
        from: ctx.accounts.client.to_account_info(),
        to: ctx.accounts.agent.to_account_info(),
    };
    let cpi_ctx = CpiContext::new(anchor_lang::system_program::ID, cpi_accounts);
    anchor_lang::system_program::transfer(cpi_ctx, price)?;

    let agent = &mut ctx.accounts.agent;

    // Experts' part: price * sum of their shares.
    let experts_part = (price as u128)
        .checked_mul(agent.expert_bps_total as u128)
        .ok_or(MentoraError::MathOverflow)?
        / (BPS_DENOMINATOR as u128);
    let experts_part = u64::try_from(experts_part).map_err(|_| MentoraError::MathOverflow)?;

    if agent.expert_bps_total > 0 {
        let increment = (experts_part as u128)
            .checked_mul(PRECISION)
            .ok_or(MentoraError::MathOverflow)?
            / (agent.expert_bps_total as u128);
        agent.acc_per_bps = agent
            .acc_per_bps
            .checked_add(increment)
            .ok_or(MentoraError::MathOverflow)?;
    }

    agent.company_pending = agent
        .company_pending
        .checked_add(price - experts_part)
        .ok_or(MentoraError::MathOverflow)?;
    agent.total_revenue = agent
        .total_revenue
        .checked_add(price)
        .ok_or(MentoraError::MathOverflow)?;

    let receipt = &mut ctx.accounts.receipt;
    receipt.agent = agent.key();
    receipt.client = ctx.accounts.client.key();
    receipt.use_index = agent.total_uses;
    receipt.amount = price;
    receipt.paid_at = Clock::get()?.unix_timestamp;
    receipt.bump = ctx.bumps.receipt;

    agent.total_uses = agent
        .total_uses
        .checked_add(1)
        .ok_or(MentoraError::MathOverflow)?;
    Ok(())
}
