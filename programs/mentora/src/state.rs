use anchor_lang::prelude::*;

/// An AI agent published by a company. This account also holds
/// the funds paid by clients until each party claims them.
#[account]
#[derive(InitSpace)]
pub struct Agent {
    /// Company that owns the agent.
    pub company: Pubkey,
    /// Identifier chosen by the company (allows several agents).
    pub agent_id: u64,
    /// Display name of the agent.
    #[max_len(32)]
    pub name: String,
    /// Price per use, in lamports.
    pub price_lamports: u64,
    /// Sum of all accepted expert shares, in basis points (10000 = 100%).
    pub expert_bps_total: u16,
    /// Number of contributions created (accepted or not).
    pub contributions_count: u16,
    /// Paid uses so far.
    pub total_uses: u64,
    /// Total revenue, in lamports.
    pub total_revenue: u64,
    /// What the company can claim.
    pub company_pending: u64,
    /// Accumulator: lamports earned per expert basis point, scaled by PRECISION.
    pub acc_per_bps: u128,
    pub bump: u8,
}

/// An expert's knowledge contribution and their share of the revenue.
#[account]
#[derive(InitSpace)]
pub struct Contribution {
    pub agent: Pubkey,
    /// Contribution number within the agent.
    pub index: u16,
    /// Who earns the royalties. Can be transferred with `transfer_share`.
    pub expert: Pubkey,
    /// SHA-256 hash of the contributed knowledge: proof of authorship and date.
    pub knowledge_hash: [u8; 32],
    /// The expert's share in basis points.
    pub bps: u16,
    /// False until the expert accepts the contribution with their signature.
    pub accepted: bool,
    /// Share proposed and not yet accepted by the other party (0 = no proposal).
    pub proposed_bps: u16,
    /// Who made the proposal: the company or the expert.
    pub proposed_by: Pubkey,
    /// Value of the agent accumulator the last time this contribution was settled.
    pub acc_snapshot: u128,
    /// Royalties already settled and not yet claimed.
    pub pending: u64,
    /// Total earned over time.
    pub total_earned: u64,
    pub registered_at: i64,
    pub bump: u8,
}

impl Contribution {
    /// Moves to `pending` what was earned since the last settlement.
    pub fn settle(&mut self, acc_per_bps: u128) -> Result<()> {
        let delta = acc_per_bps
            .checked_sub(self.acc_snapshot)
            .ok_or(crate::error::MentoraError::MathOverflow)?;
        let earned = (self.bps as u128)
            .checked_mul(delta)
            .ok_or(crate::error::MentoraError::MathOverflow)?
            / crate::constants::PRECISION;
        let earned = u64::try_from(earned).map_err(|_| crate::error::MentoraError::MathOverflow)?;
        self.pending = self
            .pending
            .checked_add(earned)
            .ok_or(crate::error::MentoraError::MathOverflow)?;
        self.total_earned = self
            .total_earned
            .checked_add(earned)
            .ok_or(crate::error::MentoraError::MathOverflow)?;
        self.acc_snapshot = acc_per_bps;
        Ok(())
    }
}

/// Receipt of one paid use. The agent service verifies it before answering.
#[account]
#[derive(InitSpace)]
pub struct Receipt {
    pub agent: Pubkey,
    pub client: Pubkey,
    pub use_index: u64,
    pub amount: u64,
    pub paid_at: i64,
    pub bump: u8,
}
