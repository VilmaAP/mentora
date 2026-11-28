use anchor_lang::prelude::*;

#[error_code]
pub enum MentoraError {
    #[msg("The agent name is longer than 32 characters")]
    NameTooLong,
    #[msg("The price per use must be greater than zero")]
    InvalidPrice,
    #[msg("The share must be between 0.01% and 100%")]
    InvalidShare,
    #[msg("The experts' shares would add up to more than 100%")]
    ShareOverflow,
    #[msg("Only the expert who owns this contribution can authorize this")]
    ExpertSignatureRequired,
    #[msg("Only the company that owns the agent can do this")]
    CompanySignatureRequired,
    #[msg("There is nothing to claim")]
    NothingToClaim,
    #[msg("Arithmetic error")]
    MathOverflow,
    #[msg("The expert has not accepted this contribution yet")]
    NotAccepted,
    #[msg("This contribution was already accepted")]
    AlreadyAccepted,
    #[msg("There is no pending share change proposal")]
    NoProposal,
    #[msg("Only the company or the expert of this contribution can do this")]
    NotAParty,
}
