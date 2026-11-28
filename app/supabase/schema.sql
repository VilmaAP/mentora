-- Off-chain data for Mentora. Run once in the Supabase SQL editor.
-- The server reaches these tables with the service role key; row level security
-- is enabled with no policies, so the public (anon) key cannot read or write them.

create table if not exists knowledge (
  contribution text primary key,          -- address of the Contribution account
  text         text not null,             -- knowledge text; its SHA-256 is on-chain
  created_at   timestamptz not null default now()
);

create table if not exists used_receipts (
  receipt  text primary key,              -- address of the Receipt account
  question text not null,
  answer   text not null,
  at       timestamptz not null default now()
);

create table if not exists faucet_grants (
  address text primary key,               -- test account that received devnet SOL
  ip      text not null,
  at      timestamptz not null default now()
);

create index if not exists faucet_grants_ip_at on faucet_grants (ip, at);

alter table knowledge     enable row level security;
alter table used_receipts enable row level security;
alter table faucet_grants enable row level security;

-- New Supabase projects do not grant table privileges to the API roles automatically.
-- Only the server role gets access; anon and authenticated get none.
grant select, insert, update, delete on knowledge, used_receipts, faucet_grants to service_role;
