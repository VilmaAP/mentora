use anchor_lang::prelude::*;

use crate::{
    constants::*,
    error::MentoraError,
    state::{Agent, Contribution},
};

#[derive(Accounts)]
pub struct ProposeContribution<'info> {
    /// La empresa propone el aporte y paga la creación de la cuenta.
    #[account(mut)]
    pub company: Signer<'info>,
    #[account(
        mut,
        seeds = [AGENT_SEED, agent.company.as_ref(), &agent.agent_id.to_le_bytes()],
        bump = agent.bump,
        has_one = company @ MentoraError::CompanySignatureRequired,
    )]
    pub agent: Account<'info, Agent>,
    #[account(
        init,
        payer = company,
        space = 8 + Contribution::INIT_SPACE,
        seeds = [CONTRIBUTION_SEED, agent.key().as_ref(), &agent.contributions_count.to_le_bytes()],
        bump
    )]
    pub contribution: Account<'info, Contribution>,
    pub system_program: Program<'info, System>,
}

/// La empresa propone el aporte de una experta con su porcentaje.
/// No vale nada hasta que la experta lo acepte con su firma.
pub fn handle_propose_contribution(
    ctx: Context<ProposeContribution>,
    expert: Pubkey,
    knowledge_hash: [u8; 32],
    bps: u16,
) -> Result<()> {
    require!(bps > 0 && bps <= BPS_DENOMINATOR, MentoraError::InvalidShare);

    let agent = &mut ctx.accounts.agent;
    let contribution = &mut ctx.accounts.contribution;
    contribution.agent = agent.key();
    contribution.index = agent.contributions_count;
    contribution.expert = expert;
    contribution.knowledge_hash = knowledge_hash;
    contribution.bps = bps;
    contribution.accepted = false;
    contribution.proposed_bps = 0;
    contribution.proposed_by = Pubkey::default();
    contribution.acc_snapshot = agent.acc_per_bps;
    contribution.pending = 0;
    contribution.total_earned = 0;
    contribution.registered_at = Clock::get()?.unix_timestamp;
    contribution.bump = ctx.bumps.contribution;

    agent.contributions_count = agent
        .contributions_count
        .checked_add(1)
        .ok_or(MentoraError::MathOverflow)?;
    Ok(())
}

#[derive(Accounts)]
pub struct AcceptContribution<'info> {
    /// La experta firma: declara que el conocimiento es suyo y acepta el porcentaje.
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
    )]
    pub contribution: Account<'info, Contribution>,
}

/// La experta acepta. Desde aquí cobra su porcentaje de cada uso.
/// El porcentaje sale de la parte de la empresa, nunca de otros expertos.
pub fn handle_accept_contribution(ctx: Context<AcceptContribution>) -> Result<()> {
    let agent = &mut ctx.accounts.agent;
    let contribution = &mut ctx.accounts.contribution;
    require!(!contribution.accepted, MentoraError::AlreadyAccepted);

    let new_total = agent
        .expert_bps_total
        .checked_add(contribution.bps)
        .ok_or(MentoraError::ShareOverflow)?;
    require!(new_total <= BPS_DENOMINATOR, MentoraError::ShareOverflow);

    agent.expert_bps_total = new_total;
    contribution.accepted = true;
    contribution.acc_snapshot = agent.acc_per_bps;
    contribution.registered_at = Clock::get()?.unix_timestamp;
    Ok(())
}

#[derive(Accounts)]
pub struct ProposeShareChange<'info> {
    /// La empresa o la experta.
    pub proposer: Signer<'info>,
    #[account(
        seeds = [AGENT_SEED, agent.company.as_ref(), &agent.agent_id.to_le_bytes()],
        bump = agent.bump,
    )]
    pub agent: Account<'info, Agent>,
    #[account(
        mut,
        seeds = [CONTRIBUTION_SEED, agent.key().as_ref(), &contribution.index.to_le_bytes()],
        bump = contribution.bump,
        has_one = agent,
    )]
    pub contribution: Account<'info, Contribution>,
}

/// Una de las partes propone un porcentaje nuevo. Proponer no cambia nada:
/// el porcentaje vigente sigue igual hasta que la otra parte acepte.
pub fn handle_propose_share_change(ctx: Context<ProposeShareChange>, new_bps: u16) -> Result<()> {
    require!(new_bps > 0 && new_bps <= BPS_DENOMINATOR, MentoraError::InvalidShare);
    let proposer = ctx.accounts.proposer.key();
    let company = ctx.accounts.agent.company;
    let contribution = &mut ctx.accounts.contribution;
    require!(contribution.accepted, MentoraError::NotAccepted);
    require!(
        proposer == company || proposer == contribution.expert,
        MentoraError::NotAParty
    );
    contribution.proposed_bps = new_bps;
    contribution.proposed_by = proposer;
    Ok(())
}

#[derive(Accounts)]
pub struct ResolveShareChange<'info> {
    pub signer: Signer<'info>,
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
    )]
    pub contribution: Account<'info, Contribution>,
}

/// La otra parte acepta el cambio. Quien propuso no puede aceptarse a sí mismo:
/// si propuso la empresa, solo vale la firma de la experta, y al revés.
pub fn handle_accept_share_change(ctx: Context<ResolveShareChange>) -> Result<()> {
    let signer = ctx.accounts.signer.key();
    let agent = &mut ctx.accounts.agent;
    let contribution = &mut ctx.accounts.contribution;
    require!(contribution.proposed_bps > 0, MentoraError::NoProposal);

    if contribution.proposed_by == agent.company {
        require!(signer == contribution.expert, MentoraError::ExpertSignatureRequired);
    } else {
        require!(signer == agent.company, MentoraError::CompanySignatureRequired);
    }

    // Primero se liquida lo ganado con el porcentaje anterior.
    contribution.settle(agent.acc_per_bps)?;

    let new_total = agent
        .expert_bps_total
        .checked_sub(contribution.bps)
        .and_then(|v| v.checked_add(contribution.proposed_bps))
        .ok_or(MentoraError::ShareOverflow)?;
    require!(new_total <= BPS_DENOMINATOR, MentoraError::ShareOverflow);

    agent.expert_bps_total = new_total;
    contribution.bps = contribution.proposed_bps;
    contribution.proposed_bps = 0;
    contribution.proposed_by = Pubkey::default();
    Ok(())
}

/// Cualquiera de las dos partes descarta la propuesta. El porcentaje no cambia.
pub fn handle_reject_share_change(ctx: Context<ResolveShareChange>) -> Result<()> {
    let signer = ctx.accounts.signer.key();
    let company = ctx.accounts.agent.company;
    let contribution = &mut ctx.accounts.contribution;
    require!(contribution.proposed_bps > 0, MentoraError::NoProposal);
    require!(
        signer == company || signer == contribution.expert,
        MentoraError::NotAParty
    );
    contribution.proposed_bps = 0;
    contribution.proposed_by = Pubkey::default();
    Ok(())
}

#[derive(Accounts)]
pub struct TransferShare<'info> {
    pub expert: Signer<'info>,
    #[account(
        mut,
        has_one = expert @ MentoraError::ExpertSignatureRequired,
    )]
    pub contribution: Account<'info, Contribution>,
}

/// La experta cede su participación a otra billetera (venta, donación o herencia).
pub fn handle_transfer_share(ctx: Context<TransferShare>, new_expert: Pubkey) -> Result<()> {
    let contribution = &mut ctx.accounts.contribution;
    require!(contribution.accepted, MentoraError::NotAccepted);
    contribution.expert = new_expert;
    // Una propuesta pendiente no sobrevive al cambio de dueña.
    contribution.proposed_bps = 0;
    contribution.proposed_by = Pubkey::default();
    Ok(())
}
