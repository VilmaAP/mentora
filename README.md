# Mentora

Royalties on Solana for the people who teach AI agents: an expert contributes her knowledge, earns a percentage of every paid use, and that percentage cannot be changed without her signature.

- **Live demo:** https://mentora.aibalabs.ai (hosted on Vercel; also at https://mentora-sol.vercel.app)
- **Video (under 3 minutes):** https://youtu.be/42OTADnGVFI
- **Program on devnet:** [`DLwrQyngJKDJzKtHegFKuLZTGkHwLtPYHeoHXuof3fXp`](https://explorer.solana.com/address/DLwrQyngJKDJzKtHegFKuLZTGkHwLtPYHeoHXuof3fXp?cluster=devnet) (IDL published on-chain)

> Built for the Dev3pack Global Hackathon (November 27–29, 2026). Tracks: Best App Overall on Solana, Best Agentic App on Solana, Best Solana app using Supabase.

![Mentora live demo: the Client tab with the demo agent](docs/demo.png)

**In one sentence:** for experts whose knowledge trains a company's AI agent, and who today are paid once or not at all, Mentora pays a share of every paid use that the company cannot lower without their signature, unlike a bonus or a contractual percentage that depends on the company's own books.

## Try it in one minute

1. Open https://mentora.aibalabs.ai. It opens on the **Client** tab with a demo agent already published, whose expert accepted a 30% share.
2. Click **Try without a wallet**. The app creates a throwaway account in your browser and funds it with devnet SOL.
3. An example question is already filled in (the demo agent knows how to negotiate overdue debts). Keep it or write your own, and click **Pay 0.005 SOL and ask**.
4. Read the answer. Below it you see how the program split your payment between the expert and the company, with links to the payment and the receipt on Solana Explorer.

No wallet install and no SOL required.

## The problem, and why I know it

The CEO of a mid-sized company decides to deploy an AI agent to handle customer questions. The model is the easy part. What the agent needs is the judgment of the one person who has done that job for fifteen years.

That person says no. Not openly: she is busy, the documents come late, the answers are vague. She has understood the deal better than the CEO has. She is being asked to hand over what makes her valuable, once, for nothing, to a system that will use it every day without her.

The CEO cannot fix this with a bonus. A bonus is paid once, and the agent earns for years. He cannot fix it with a promise of a percentage either, because the company controls the numbers, and she knows it.

So the project stalls, or ships with shallow knowledge. The company loses the agent it wanted, and the expert loses nothing she had, but gains nothing either.

Mentora gives that CEO something he can actually offer: a share of every paid use, enforced by a program neither side controls, that he cannot lower without her signature.

_I am the CTO of AIBA Labs, where we implement AI agents for companies. This is the conversation we keep running into._

## Why this needs a blockchain

The deal between a company and an expert is lopsided: the company runs the agent, collects the money and keeps the books. With a contract or a database, the expert depends on the company reporting usage honestly and paying. The program removes that dependency:

- **The split happens inside the payment.** The client pays the program, not the company. The expert's share is set aside in that same transaction and the company can never withdraw it.
- **One signature cannot change the percentage.** One party proposes and the other accepts. If the company proposes a cut and tries to approve it itself, the program rejects the transaction.
- **Every use leaves a public receipt.** The expert can count paid uses without asking the company for anything.
- **The share belongs to the expert.** She can transfer it to another wallet without the company's permission.

## How this is different from what exists today

| How it is solved today | What goes wrong | What Mentora does |
|---|---|---|
| A one-time bonus or fee for the expert | Paid once, while the agent earns for years | A percentage of every paid use, for as long as the agent is used |
| A percentage promised in a contract | The company counts the uses and keeps the books; the expert has to trust its reports | The program counts and splits each payment; every use leaves a public receipt |
| An internal revenue-sharing table in the company's database | The company can edit it at any time | The percentage changes only with both signatures; the program rejects anything else |

The main flow is deliberately small: one payment, one instruction (`pay_use`), one visible result (the split).

## App diagram

```mermaid
flowchart LR
    E[Company] -->|publishes agent, proposes contribution| W[Next.js web app]
    X[Expert] -->|accepts, claims, transfers| W
    C[Client] -->|pays and asks| W
    W -->|signed transactions| P[(Mentora program on Solana)]
    W -->|receipt + signed question| S[Agent service]
    S -->|verifies the receipt| P
    S -->|accepted knowledge + question| M[Language model]
    P --- A[Agent account: funds and accumulator]
    P --- K[Contribution account: the expert's percentage]
    P --- R[Receipt account: one paid use]
```

How a payment flows:

```mermaid
sequenceDiagram
    participant C as Client
    participant P as Program
    participant S as Agent service
    participant X as Expert
    C->>P: pay_use (full price)
    P->>P: sets aside the experts' share and creates the receipt
    C->>S: question + receipt + signature
    S->>P: reads the receipt
    S-->>C: answer
    X->>P: claim_expert
    P-->>X: accumulated royalties
```

## Solana integration

Custom Rust program built with Anchor 1.1.2, in `programs/mentora/`. Every rule of the product is enforced by the program, and each instruction is called from the web app:

| Instruction | Signer | What it does | Program file | Web file that calls it |
|---|---|---|---|---|
| `register_agent` | company | Publishes an agent with its price per use | `programs/mentora/src/instructions/agent.rs` | `app/components/CompanyTab.tsx` |
| `propose_contribution` | company | Proposes an expert's contribution with her percentage and the hash of the knowledge | `programs/mentora/src/instructions/contribution.rs` | `app/components/CompanyTab.tsx` |
| `accept_contribution` | expert | Activates the contribution; she earns from this point on | `programs/mentora/src/instructions/contribution.rs` | `app/components/ExpertTab.tsx` |
| `pay_use` | client | Charges the price, splits it and creates the receipt | `programs/mentora/src/instructions/usage.rs` | `app/components/ClientTab.tsx` |
| `claim_expert` | expert | Settles and withdraws her royalties | `programs/mentora/src/instructions/claim.rs` | `app/components/ExpertTab.tsx` |
| `claim_company` | company | Withdraws the company's share | `programs/mentora/src/instructions/claim.rs` | `app/components/CompanyTab.tsx` |
| `propose_share_change` | company or expert | Proposes a new percentage; nothing changes yet | `programs/mentora/src/instructions/contribution.rs` | `app/components/CompanyTab.tsx`, `app/components/ExpertTab.tsx` |
| `accept_share_change` | the other party | Settles what was earned and applies the proposed percentage | `programs/mentora/src/instructions/contribution.rs` | `app/components/CompanyTab.tsx`, `app/components/ExpertTab.tsx` |
| `reject_share_change` | company or expert | Discards the proposal | `programs/mentora/src/instructions/contribution.rs` | `app/components/CompanyTab.tsx`, `app/components/ExpertTab.tsx` |
| `transfer_share` | expert | Transfers the share to another wallet | `programs/mentora/src/instructions/contribution.rs` | `app/components/ExpertTab.tsx` |

The full flow against devnet lives in `app/scripts/devnet-demo.mjs`: it publishes an agent, proposes and accepts a 30% contribution, makes two payments, attempts a cut that the program rejects, and claims the royalties.

### How a payment is split

Paying every expert on every payment would require passing all their accounts in the transaction. The program uses an accumulator instead (`acc_per_bps` in the `Agent` account): each payment adds the amount earned per basis point, and each contribution settles the difference since its last settlement. The cost of a payment does not depend on how many experts there are. The logic is in `programs/mentora/src/instructions/usage.rs` and in `Contribution::settle` (`programs/mentora/src/state.rs`).

## The agent on Solana (agentic track)

Solana gives the AI agent two things it cannot get elsewhere: payments and provenance.

- **Machine payments.** The agent is an AI service paid per request. Each agent is an on-chain account with a price per use. A client pays the program, which splits the payment and creates a `Receipt` account. The agent service reads that receipt on-chain and checks the payer's signature before it calls the model (Claude, through the Anthropic API), so the agent only works for uses that were paid and split.
- **Provenance and ownership.** The knowledge the agent answers from is recorded on-chain as a SHA-256 hash, tied to the expert who contributed it and to the share she accepted with her own signature. The text is stored only if it matches that hash, and the agent service only answers from contributions the expert accepted.

| What | File |
|---|---|
| Receipt check, then the model call | `app/app/api/ask/route.ts` |
| Agent account and its price | `programs/mentora/src/state.rs` |
| Payment, split and receipt | `programs/mentora/src/instructions/usage.rs` |
| Client side: pay, sign the question, ask | `app/components/ClientTab.tsx` |

## Supabase integration

Supabase Postgres holds everything that should not live on-chain, and every record is tied to a Solana account:

- **`knowledge`**: the text an expert contributes, stored under its `Contribution` address and accepted only if its SHA-256 matches the hash recorded on-chain.
- **`used_receipts`**: keyed by `Receipt` address. The primary key guarantees that one payment buys one answer, even under concurrent requests.
- **`faucet_grants`**: keyed by wallet address, to rate-limit the "Try without a wallet" mode.

Tables use row level security with no public policies; only the server role reaches them, from the server routes.

| What | File |
|---|---|
| Schema | `app/supabase/schema.sql` |
| Data access | `app/lib/store.ts` |
| Routes that use it | `app/app/api/ask/route.ts`, `app/app/api/knowledge/route.ts`, `app/app/api/faucet/route.ts` |

## Tech stack

Rust and Anchor 1.1.2 (program, tested with `litesvm`), Solana devnet, Next.js 16 with TypeScript and Tailwind CSS, Solana wallet adapter and `@solana/web3.js`, Supabase Postgres, Claude through the Anthropic API, hosted on Vercel.

## Program accounts

Defined in `programs/mentora/src/state.rs`.

| Account | Address derived from | What it stores |
|---|---|---|
| `Agent` | `"agent"`, company, `agent_id` (u64 LE) | Price, sum of expert percentages, uses, revenue, company balance and accumulator. It also holds the funds paid |
| `Contribution` | `"contribution"`, agent, index (u16 LE) | Expert, SHA-256 hash of the knowledge, current percentage, pending change proposal and royalties |
| `Receipt` | `"receipt"`, agent, use number (u64 LE) | Who paid, how much and when |

Percentages are stored in basis points (3000 = 30%). The knowledge text is not stored on-chain; only its hash is.

## Tests

Rust tests with `litesvm`, in `programs/mentora/tests/test_mentora.rs`.

```bash
anchor build
cargo test
```

- `full_royalty_flow`: payment with no experts, an unaccepted contribution that earns nothing, acceptance only with the expert's signature, 70/30 split, a cut the company cannot approve alone, a percentage change agreed by both parties, a second expert, the 100% cap, share transfer, claims, and a final agent account balance equal to its rent-exempt minimum.
- `third_party_cannot_claim_or_transfer`: a third party cannot propose contributions, claim royalties, transfer a share or withdraw the company's share.

## Local setup

Requirements: Rust, Solana CLI 3.1, Anchor 1.1.2 and Node 24.

```bash
anchor build
cargo test

cd app
npm install
node scripts/devnet-demo.mjs   # full flow against devnet; uses the local wallet as the company
```

```bash
cd app
npm run dev   # web app on http://localhost:3000, talking to devnet
```

Copy `app/.env.example` to `app/.env.local`:

| Variable | Where | Use |
|---|---|---|
| `NEXT_PUBLIC_RPC_URL` | Browser and server | Optional. Defaults to `https://api.devnet.solana.com` |
| `NEXT_PUBLIC_DEMO_AGENT` | Browser | Optional. Agent shown first in the Client tab |
| `ANTHROPIC_API_KEY` | Server only | Language model behind the agent service |
| `FAUCET_SECRET_KEY` | Server only | Wallet that funds test accounts with devnet SOL |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Server only | Off-chain data (`app/supabase/schema.sql`). Without them the server stores JSON files under `app/data`, which only works locally |

### Server routes

| Route | File | What it does |
|---|---|---|
| `POST /api/ask` | `app/app/api/ask/route.ts` | Answers a question only if the receipt exists on-chain, belongs to the agent, is signed by the wallet that paid it and has not been used. A failed answer does not consume the receipt |
| `POST /api/knowledge`, `GET /api/knowledge` | `app/app/api/knowledge/route.ts` | Stores the knowledge text only if its SHA-256 matches the hash recorded on-chain |
| `POST /api/faucet` | `app/app/api/faucet/route.ts` | Sends 0.02 devnet SOL to a test account: once per address, three per IP per day |

Smoke tests against a running server (`npm run build && npm start`):

```bash
node scripts/check-knowledge.mjs <agent address>   # knowledge route
node scripts/check-ask.mjs <agent address>         # faucet -> pay_use on devnet -> /api/ask and its rejections
```

## What existed before the hackathon and what was built during it

**Before (practice, November 23–25):** a first version of the program (the ten instructions and their tests), deployed to devnet under a different program ID, and the flow script. It validated the design.

**During the hackathon:** new repository, wallets and program ID; the program ported and redeployed to devnet with its IDL; the web app (wallet connection and the Company, Expert and Client tabs), the agent service and the "Try without a wallet" mode, and the live demo on Vercel.

## Known limits and future work

- Payment and question happen in separate steps. The agent service checks the receipt; if the company modified it to answer without a receipt, those uses would not pay.
- The program protects the split of what is paid; it does not force the company to keep running the agent.
- Integer division leaves at most a few lamports unassigned per payment; they stay in the agent account.
- A contribution that is proposed and never accepted cannot be closed.
- Everything runs on devnet. The program has not been audited.
