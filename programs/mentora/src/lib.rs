pub mod constants;
pub mod error;
pub mod instructions;
pub mod state;

use anchor_lang::prelude::*;

pub use constants::*;
pub use instructions::*;
pub use state::*;

declare_id!("DLwrQyngJKDJzKtHegFKuLZTGkHwLtPYHeoHXuof3fXp");

/// Mentora: royalties for the people who taught the AI.
/// Every payment for using an agent is split between the company and the experts
/// who contributed the knowledge, and an expert's percentage cannot be
/// changed without their signature.
#[program]
pub mod mentora {
    use super::*;

    pub fn register_agent(
        ctx: Context<RegisterAgent>,
        agent_id: u64,
        name: String,
        price_lamports: u64,
    ) -> Result<()> {
        crate::instructions::agent::handle_register_agent(ctx, agent_id, name, price_lamports)
    }

    pub fn propose_contribution(
        ctx: Context<ProposeContribution>,
        expert: Pubkey,
        knowledge_hash: [u8; 32],
        bps: u16,
    ) -> Result<()> {
        crate::instructions::contribution::handle_propose_contribution(
            ctx,
            expert,
            knowledge_hash,
            bps,
        )
    }

    pub fn accept_contribution(ctx: Context<AcceptContribution>) -> Result<()> {
        crate::instructions::contribution::handle_accept_contribution(ctx)
    }

    pub fn propose_share_change(ctx: Context<ProposeShareChange>, new_bps: u16) -> Result<()> {
        crate::instructions::contribution::handle_propose_share_change(ctx, new_bps)
    }

    pub fn accept_share_change(ctx: Context<ResolveShareChange>) -> Result<()> {
        crate::instructions::contribution::handle_accept_share_change(ctx)
    }

    pub fn reject_share_change(ctx: Context<ResolveShareChange>) -> Result<()> {
        crate::instructions::contribution::handle_reject_share_change(ctx)
    }

    pub fn transfer_share(ctx: Context<TransferShare>, new_expert: Pubkey) -> Result<()> {
        crate::instructions::contribution::handle_transfer_share(ctx, new_expert)
    }

    pub fn pay_use(ctx: Context<PayUse>) -> Result<()> {
        crate::instructions::usage::handle_pay_use(ctx)
    }

    pub fn claim_expert(ctx: Context<ClaimExpert>) -> Result<()> {
        crate::instructions::claim::handle_claim_expert(ctx)
    }

    pub fn claim_company(ctx: Context<ClaimCompany>) -> Result<()> {
        crate::instructions::claim::handle_claim_company(ctx)
    }
}
