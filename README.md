# Mentora

Royalties on Solana for the people who teach AI agents: an expert contributes her knowledge, earns a percentage of every paid use, and that percentage cannot be changed without her signature.

- **Live demo:** _pending_
- **Video:** _pending_
- **Program on devnet:** [`DLwrQyngJKDJzKtHegFKuLZTGkHwLtPYHeoHXuof3fXp`](https://explorer.solana.com/address/DLwrQyngJKDJzKtHegFKuLZTGkHwLtPYHeoHXuof3fXp?cluster=devnet) (IDL published on-chain)

> Built for the Dev3pack Global Hackathon (November 27–29, 2026), Solana main track. This README is updated at the end of every build stage.

## Try it in one minute

_Pending: completed once the demo is live._

1. Open the demo.
2. Click **Try without a wallet**.
3. Type a question and click **Pay and ask**.
4. See the answer, the receipt on the explorer, and how much the expert earned.

No wallet install and no SOL required.

## The problem, and why I know it

_Pending._

## Why this needs a blockchain

The deal between a company and an expert is lopsided: the company runs the agent, collects the money and keeps the books. With a contract or a database, the expert depends on the company reporting usage honestly and paying. The program removes that dependency:

- **The split happens inside the payment.** The client pays the program, not the company. The expert's share is set aside in that same transaction and the company can never withdraw it.
- **One signature cannot change the percentage.** One party proposes and the other accepts. If the company proposes a cut and tries to approve it itself, the program rejects the transaction.
- **Every use leaves a public receipt.** The expert can count paid uses without asking the company for anything.
- **The share belongs to the expert.** She can transfer it to another wallet without the company's permission.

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

Custom Rust program built with Anchor 1.1.2, in `programs/mentora/`. The web column is filled in as each screen is built.

| Instruction | Signer | What it does | Program file | Web file that calls it |
|---|---|---|---|---|
| `register_agent` | company | Publishes an agent with its price per use | `programs/mentora/src/instructions/agent.rs` | `app/components/CompanyTab.tsx` |
| `propose_contribution` | company | Proposes an expert's contribution with her percentage and the hash of the knowledge | `programs/mentora/src/instructions/contribution.rs` | `app/components/CompanyTab.tsx` |
| `accept_contribution` | expert | Activates the contribution; she earns from this point on | `programs/mentora/src/instructions/contribution.rs` | `app/components/ExpertTab.tsx` |
| `pay_use` | client | Charges the price, splits it and creates the receipt | `programs/mentora/src/instructions/usage.rs` | _pending_ |
| `claim_expert` | expert | Settles and withdraws her royalties | `programs/mentora/src/instructions/claim.rs` | `app/components/ExpertTab.tsx` |
| `claim_company` | company | Withdraws the company's share | `programs/mentora/src/instructions/claim.rs` | `app/components/CompanyTab.tsx` |
| `propose_share_change` | company or expert | Proposes a new percentage; nothing changes yet | `programs/mentora/src/instructions/contribution.rs` | `app/components/CompanyTab.tsx`, `app/components/ExpertTab.tsx` |
| `accept_share_change` | the other party | Settles what was earned and applies the proposed percentage | `programs/mentora/src/instructions/contribution.rs` | `app/components/CompanyTab.tsx`, `app/components/ExpertTab.tsx` |
| `reject_share_change` | company or expert | Discards the proposal | `programs/mentora/src/instructions/contribution.rs` | `app/components/CompanyTab.tsx`, `app/components/ExpertTab.tsx` |
| `transfer_share` | expert | Transfers the share to another wallet | `programs/mentora/src/instructions/contribution.rs` | `app/components/ExpertTab.tsx` |

The full flow against devnet lives in `app/scripts/devnet-demo.mjs`: it publishes an agent, proposes and accepts a 30% contribution, makes two payments, attempts a cut that the program rejects, and claims the royalties.

### How a payment is split

Paying every expert on every payment would require passing all their accounts in the transaction. The program uses an accumulator instead (`acc_per_bps` in the `Agent` account): each payment adds the amount earned per basis point, and each contribution settles the difference since its last settlement. The cost of a payment does not depend on how many experts there are. The logic is in `programs/mentora/src/instructions/usage.rs` and in `Contribution::settle` (`programs/mentora/src/state.rs`).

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

| Variable | Where | Use |
|---|---|---|
| `NEXT_PUBLIC_RPC_URL` | Browser and server | Optional. Defaults to `https://api.devnet.solana.com` |

_Pending: agent service variables._

## What existed before the hackathon and what was built during it

**Before (practice, November 23–25):** a first version of the program (the ten instructions and their tests), deployed to devnet under a different program ID, and the flow script. It validated the design.

**During the hackathon:** new repository, wallets and program ID; the program ported and redeployed to devnet with its IDL; the web app (wallet connection, Company and Expert tabs so far); _pending: Client tab, agent service, "Try without a wallet" mode and live demo._

## Known limits and future work

- Payment and question happen in separate steps. The agent service checks the receipt; if the company modified it to answer without a receipt, those uses would not pay.
- The program protects the split of what is paid; it does not force the company to keep running the agent.
- Integer division leaves at most a few lamports unassigned per payment; they stay in the agent account.
- A contribution that is proposed and never accepted cannot be closed.
- Everything runs on devnet. The program has not been audited.
