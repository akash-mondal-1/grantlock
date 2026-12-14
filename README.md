# GrantLock

**Every milestone. Every rupee accountable.**

GrantLock is a Stellar Testnet milestone-funding and accountability platform for NGOs and community projects. Built on **Trustless Work** non-custodial Soroban escrow, **Supabase** (PostgreSQL RLS + private evidence storage), and **Stellar Wallets Kit** (Albedo and Varial/Freighter), GrantLock connects staged escrow funding, private delivery proof, human milestone approval, and public on-chain verification into one coherent product.

> **Track:** Build Your Bridge — Payments & Remittances  
> **Network:** Stellar Testnet (`Test SDF Network ; September 2015`)

---

## Problem & Solution

### The Problem
NGOs and community organisations receive project funding but struggle to prove how funds are spent without leaking sensitive beneficiary receipts or vendor documents. Traditional transfers do not bind disbursements to verified deliverables.

### The Solution
1. **Milestone-based escrow:** NGOs configure projects and deploy a Trustless Work **Multi-Release** Soroban escrow contract on Stellar Testnet.
2. **Private delivery evidence:** Service providers upload delivery files to a **private** Supabase Storage bucket; GrantLock computes a server-side **SHA-256** digest and keeps raw files private behind 120-second signed URLs.
3. **Human review & role-enforced release:** Authorised NGO reviewers manually approve or reject milestones with reasons. Only the designated `releaseSigner` wallet can sign the on-chain release XDR.
4. **Public accountability (`/transparency/[id]`):** Donors and communities inspect project budgets, approved milestone timelines, SHA-256 digests, live Trustless Work escrow state, and Horizon-verified Stellar Expert transaction links without seeing private evidence.

---

## Architecture & Routes

| Route | Purpose |
| --- | --- |
| `/` | Product landing page & lifecycle overview |
| `/dashboard` | NGO workspace KPIs, active project escrows, recent audit activity |
| `/projects` | Organisation project directory |
| `/projects/new` | Multi-milestone project creator with Stellar role & sum validation |
| `/projects/[id]` | Escrow deployment, trustline check, funding, evidence upload, on-chain actions |
| `/projects/[id]/review` | Dedicated reviewer queue with short-lived signed URLs & approve/reject controls |
| `/transparency/[id]` | Public donor transparency view (DB vs Trustless Work vs Horizon verification) |
| `/activity` | Chronological audit events and Stellar Testnet transaction ledger |
| `/settings` | Supabase Auth, organisation profile, and server readiness checks |

### Core Modules
- `src/lib/trustless-work/` — Server-side REST client (`x-api-key` never enters browser bundles), Zod schemas, error mapper, and Multi-Release escrow orchestration.
- `src/lib/stellar/horizon.ts` — Deterministic XDR hash computation (`@stellar/stellar-sdk`), Testnet Horizon / Soroban RPC transaction verification, and trustline checking.
- `src/lib/supabase/` — SSR cookie client, browser client, and server-only admin helper for signed evidence URLs and public transparency projections.
- `src/components/wallet/` — `@creit.tech/stellar-wallets-kit` v2.8.0 integration supporting **Albedo** and **Varial (formerly Freighter)** with Testnet enforcement.

---

## Local Setup

### Prerequisites
- Node.js 20+
- A Supabase project
- A Trustless Work **Testnet** API key from the Trustless Work BackOffice (using your Albedo Testnet wallet)
- Albedo (web popup) or Varial / Freighter browser extension switched to **Stellar Testnet**

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

Populate `.env.local`:
```env
# Trustless Work Testnet API key (strictly server-side; never prefix with NEXT_PUBLIC_)
TRUSTLESS_WORK_API_KEY=your_testnet_api_key
TRUSTLESS_WORK_BASE_URL=https://dev.api.trustlesswork.com

# Supabase project settings
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# App configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
STELLAR_NETWORK=testnet
```

### 3. Supabase Database & Private Storage Setup
Run [supabase/schema.sql](./supabase/schema.sql) (or [supabase/migrations/0001_grantlock_core.sql](./supabase/migrations/0001_grantlock_core.sql)) in your Supabase **SQL Editor**. This creates:
- Tables: `organisations`, `organisation_members`, `projects`, `milestones`, `evidence`, `transaction_records`, `audit_events`
- PostgreSQL Row Level Security (RLS) policies on all tables
- Private Storage bucket `grantlock-evidence` (`public = false`) and Storage RLS policies

### 4. Stellar Testnet Wallet & Trustline Preparation
1. Fund your Testnet Stellar accounts with XLM via [Stellar Lab Friendbot](https://lab.stellar.org/account/fund).
2. Add a `USDC` Testnet trustline (`GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`) and fund Testnet USDC via Circle's Testnet faucet before funding an escrow.
3. Ensure your wallet is on **Stellar Testnet** (`Test SDF Network ; September 2015`).

### 5. Run Locally
```bash
npm run dev
```
Open `http://localhost:3000`.

### 6. Quality Checks
```bash
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Documentation
- [Integration Decisions](./docs/INTEGRATION-DECISIONS.md)
- [Security Architecture](./docs/SECURITY.md)
- [3-Minute Judge Demo Guide](./docs/DEMO-GUIDE.md)

## Known Limitations
- Targets **Stellar Testnet** only (`USDC` and `EURC` verified Testnet assets).
- Real on-chain escrow deployment, funding, and release require live `TRUSTLESS_WORK_API_KEY`, Supabase credentials, funded Testnet wallets, and manual wallet approval via Albedo or Varial/Freighter.
- Dispute resolution endpoints from Trustless Work are not yet wired into the UI in this MVP; review rejections keep funds locked in escrow until revised evidence is approved.
