use anchor_lang::prelude::*;

/// Un agente de IA publicado por una empresa. Esta cuenta también guarda
/// los fondos que pagan los clientes hasta que cada parte los retira.
#[account]
#[derive(InitSpace)]
pub struct Agent {
    /// Empresa dueña del agente.
    pub company: Pubkey,
    /// Identificador elegido por la empresa (permite tener varios agentes).
    pub agent_id: u64,
    /// Nombre visible del agente.
    #[max_len(32)]
    pub name: String,
    /// Precio por uso, en lamports.
    pub price_lamports: u64,
    /// Suma de los porcentajes de todos los expertos, en puntos base (10000 = 100 %).
    pub expert_bps_total: u16,
    /// Cantidad de aportes registrados.
    pub contributions_count: u16,
    /// Usos pagados hasta ahora.
    pub total_uses: u64,
    /// Total recaudado, en lamports.
    pub total_revenue: u64,
    /// Lo que la empresa puede retirar.
    pub company_pending: u64,
    /// Acumulador: lamports ganados por cada punto base de experto, escalado por PRECISION.
    pub acc_per_bps: u128,
    pub bump: u8,
}

/// El aporte de conocimiento de un experto y su participación en los ingresos.
#[account]
#[derive(InitSpace)]
pub struct Contribution {
    pub agent: Pubkey,
    /// Número de aporte dentro del agente.
    pub index: u16,
    /// Quien cobra las regalías. Puede cederse con `transfer_share`.
    pub expert: Pubkey,
    /// Huella digital (SHA-256) del conocimiento aportado: prueba de autoría y fecha.
    pub knowledge_hash: [u8; 32],
    /// Porcentaje del experto en puntos base.
    pub bps: u16,
    /// Falso mientras la experta no haya aceptado el aporte con su firma.
    pub accepted: bool,
    /// Porcentaje propuesto y aún no aceptado por la otra parte (0 = no hay propuesta).
    pub proposed_bps: u16,
    /// Quién hizo la propuesta: la empresa o la experta.
    pub proposed_by: Pubkey,
    /// Valor del acumulador del agente la última vez que se liquidó este aporte.
    pub acc_snapshot: u128,
    /// Regalías ya liquidadas y aún no retiradas.
    pub pending: u64,
    /// Total histórico ganado.
    pub total_earned: u64,
    pub registered_at: i64,
    pub bump: u8,
}

impl Contribution {
    /// Pasa a `pending` lo ganado desde la última liquidación.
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

/// Recibo de un uso pagado. El servicio del agente lo verifica antes de responder.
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
