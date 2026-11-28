use anchor_lang::prelude::*;

#[error_code]
pub enum MentoraError {
    #[msg("El nombre del agente supera los 32 caracteres")]
    NameTooLong,
    #[msg("El precio por uso debe ser mayor que cero")]
    InvalidPrice,
    #[msg("El porcentaje debe ser mayor que cero")]
    InvalidShare,
    #[msg("La suma de los porcentajes de los expertos supera el 100 %")]
    ShareOverflow,
    #[msg("Solo el experto dueño de este aporte puede autorizar esta operación")]
    ExpertSignatureRequired,
    #[msg("Solo la empresa dueña del agente puede hacer esta operación")]
    CompanySignatureRequired,
    #[msg("No hay fondos para retirar")]
    NothingToClaim,
    #[msg("Error aritmético")]
    MathOverflow,
    #[msg("La experta todavía no acepta este aporte")]
    NotAccepted,
    #[msg("Este aporte ya fue aceptado")]
    AlreadyAccepted,
    #[msg("No hay ninguna propuesta de cambio pendiente")]
    NoProposal,
    #[msg("Solo la empresa o la experta de este aporte pueden hacer esta operación")]
    NotAParty,
}
