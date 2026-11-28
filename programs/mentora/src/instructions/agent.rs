use anchor_lang::prelude::*;

use crate::{constants::*, error::MentoraError, state::Agent};

#[derive(Accounts)]
#[instruction(agent_id: u64)]
pub struct RegisterAgent<'info> {
    #[account(mut)]
    pub company: Signer<'info>,
    #[account(
        init,
        payer = company,
        space = 8 + Agent::INIT_SPACE,
        seeds = [AGENT_SEED, company.key().as_ref(), &agent_id.to_le_bytes()],
        bump
    )]
    pub agent: Account<'info, Agent>,
    pub system_program: Program<'info, System>,
}

/// The company publishes an agent and sets its price per use.
pub fn handle_register_agent(
    ctx: Context<RegisterAgent>,
    agent_id: u64,
    name: String,
    price_lamports: u64,
) -> Result<()> {
    require!(name.len() <= 32, MentoraError::NameTooLong);
    require!(price_lamports > 0, MentoraError::InvalidPrice);

    let agent = &mut ctx.accounts.agent;
    agent.company = ctx.accounts.company.key();
    agent.agent_id = agent_id;
    agent.name = name;
    agent.price_lamports = price_lamports;
    agent.expert_bps_total = 0;
    agent.contributions_count = 0;
    agent.total_uses = 0;
    agent.total_revenue = 0;
    agent.company_pending = 0;
    agent.acc_per_bps = 0;
    agent.bump = ctx.bumps.agent;
    Ok(())
}
