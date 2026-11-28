use anchor_lang::prelude::*;

#[constant]
pub const AGENT_SEED: &[u8] = b"agent";

#[constant]
pub const CONTRIBUTION_SEED: &[u8] = b"contribution";

#[constant]
pub const RECEIPT_SEED: &[u8] = b"receipt";

/// 10000 puntos base = 100 %.
#[constant]
pub const BPS_DENOMINATOR: u16 = 10_000;

/// Escala del acumulador de regalías, para no perder decimales.
pub const PRECISION: u128 = 1_000_000_000_000;
