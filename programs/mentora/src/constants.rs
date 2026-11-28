use anchor_lang::prelude::*;

#[constant]
pub const AGENT_SEED: &[u8] = b"agent";

#[constant]
pub const CONTRIBUTION_SEED: &[u8] = b"contribution";

#[constant]
pub const RECEIPT_SEED: &[u8] = b"receipt";

/// 10000 basis points = 100%.
#[constant]
pub const BPS_DENOMINATOR: u16 = 10_000;

/// Scale of the royalty accumulator, so no decimals are lost.
pub const PRECISION: u128 = 1_000_000_000_000;
