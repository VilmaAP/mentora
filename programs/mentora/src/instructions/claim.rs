use anchor_lang::prelude::*;

use crate::{
    constants::*,
    error::MentoraError,
    state::{Agent, Contribution},
};

#[derive(Accounts)]
pub struct ClaimExpert<'info> {
    #[account(mut)]
    pub expert: Signer<'info>,
    #[account(
        mut,
        seeds = [AGENT_SEED, agent.company.as_ref(), &agent.agent_id.to_le_bytes()],
        bump = agent.bump,
    )]
    pub agent: Account<'info, Agent>,
    #[account(
        mut,
        seeds = [CONTRIBUTION_SEED, agent.key().as_ref(), &contribution.index.to_le_bytes()],
        bump = contribution.bump,
        has_one = agent,
        has_one = expert @ MentoraError::ExpertSignatureRequired,
        constraint = contribution.accepted @ MentoraError::NotAccepted,
    )]
    pub contribution: Account<'info, Contribution>,
}

/// La experta retira sus regalías acumuladas.
pub fn handle_claim_expert(ctx: Context<ClaimExpert>) -> Result<()> {
    let acc = ctx.accounts.agent.acc_per_bps;
    let contribution = &mut ctx.accounts.contribution;
    contribution.settle(acc)?;

    let amount = contribution.pending;
    require!(amount > 0, MentoraError::NothingToClaim);
    contribution.pending = 0;

    ctx.accounts.agent.sub_lamports(amount)?;
    ctx.accounts.expert.add_lamports(amount)?;
    Ok(())
}

#[derive(Accounts)]
pub struct ClaimCompany<'info> {
    #[account(mut)]
    pub company: Signer<'info>,
    #[account(
        mut,
        seeds = [AGENT_SEED, agent.company.as_ref(), &agent.agent_id.to_le_bytes()],
        bump = agent.bump,
        has_one = company @ MentoraError::CompanySignatureRequired,
    )]
    pub agent: Account<'info, Agent>,
}

/// La empresa retira su parte. Nunca puede tocar lo que corresponde a los expertos.
pub fn handle_claim_company(ctx: Context<ClaimCompany>) -> Result<()> {
    let amount = ctx.accounts.agent.company_pending;
    require!(amount > 0, MentoraError::NothingToClaim);
    ctx.accounts.agent.company_pending = 0;

    ctx.accounts.agent.sub_lamports(amount)?;
    ctx.accounts.company.add_lamports(amount)?;
    Ok(())
}
