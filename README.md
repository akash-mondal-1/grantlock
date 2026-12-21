# GrantLock

**Every milestone. Every rupee accountable.**

GrantLock is a Stellar Testnet milestone-funding and accountability platform for NGOs and community projects. Built on **Trustless Work** non-custodial Soroban escrow, **Supabase** (PostgreSQL RLS + private evidence storage), and **Stellar Wallets Kit** (Albedo and Varial/Freighter), GrantLock connects staged escrow funding, private delivery proof, manual milestone approval, and public on-chain verification into one coherent product.

> **Track:** Build Your Bridge — Payments & Remittances  
> **Network:** Stellar Testnet (`Test SDF Network ; September 2015`)

---

## Problem & Solution

### The Problem
NGOs and community organisations receive project funding but struggle to prove how funds are spent without leaking sensitive beneficiary receipts or vendor documents. Traditional transfers do not bind disbursements to verified deliverables.

### The Solution
1. **Milestone-based escrow:** NGOs configure projects and deploy a Trustless Work **Multi-Release** Soroban escrow contract on Stellar Testnet.
2. **Private delivery evidence:** Service providers upload delivery files (PDF, PNG, JPEG, WebP, TXT) validated by binary magic bytes and stored in a **private** Supabase Storage bucket (`grantlock-evidence`), while GrantLock computes a server-side **SHA-256** digest.
3. **Human review & role-enforced release:** Authorised NGO reviewers manually approve or reject milestones with reasons. Server-side XDR verification ensures only the designated `approver` and `releaseSigner` wallets can execute on-chain approval and payout release.
4. **Public accountability (`/transparency/[id]`):** Donors and communities inspect project budgets, approved milestone timelines, SHA-256 digests, live Trustless Work escrow state, and Horizon-verified Stellar Expert transaction links without seeing private evidence.

---

## Innovation & Core Differentiator
GrantLock bridges **off-chain operational accountability** with **on-chain non-custodial settlement**:
- Sensitive beneficiary documents stay private off-chain behind 120-second signed URLs, while tamper-proof SHA-256 hashes prove integrity.
- Public transparency pages explicitly separate **DB-reported state**, **Trustless Work live contract state**, and **Horizon-verified Testnet ledger confirmations**—never treating an unsigned XDR or unconfirmed database entry as an on-chain release.

---

## Architecture & Working Features

| Route | Purpose |
| --- | --- |
| `/` | Product landing page & lifecycle overview |
| `/dashboard` | NGO workspace KPIs, active project escrows, recent audit activity |
| `/projects` | Organisation project directory |
| `/projects/new` | Multi-milestone project creator with Stellar role & sum validation |
| `/projects/[id]` | Escrow deployment, trustline checks, funding, evidence upload, on-chain actions |
| `/projects/[id]/review` | Dedicated reviewer queue with 120s signed URLs & approve/reject controls |
| `/transparency/[id]` | Public donor transparency view (DB vs Trustless Work vs Horizon verification) |
| `/activity` | Chronological audit events and Stellar Testnet transaction ledger |
| `/settings` | Supabase Auth, organisation profile, and server readiness checks |
| `/auth/callback` | Supabase email confirmation & PKCE session exchange handler |

### Key Backend & Security Modules
- `src/lib/trustless-work/` — Server-side REST client (`x-api-key` never enters browser bundles), Zod schemas, error mapper, and Multi-Release escrow orchestration.
- `src/lib/stellar/horizon.ts` — Deterministic XDR hash & source-account extraction (`@stellar/stellar-sdk`), Testnet Horizon / Soroban RPC transaction verification, and trustline checking.
- `src/lib/supabase/` & `src/middleware.ts` — SSR cookie session refresh, browser auth client, and server-only admin client for signed URLs and public transparency projections.
- `src/components/wallet/` — `@creit.tech/stellar-wallets-kit@2.8.0` integration supporting **Albedo** and **Varial (formerly Freighter)** inside a React Portal modal with Testnet enforcement, Escape/focus handling, and scroll lock.

---

## Local Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure `.env.local`
Copy `.env.example` to `.env.local` and set:
```env
TRUSTLESS_WORK_API_KEY=
TRUSTLESS_WORK_BASE_URL=https://dev.api.trustlesswork.com

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

NEXT_PUBLIC_APP_URL=http://localhost:3000
STELLAR_NETWORK=testnet
```

### 3. Supabase Database, RLS & Storage Setup
Run these SQL files in order in the Supabase **SQL Editor**:
1. [supabase/schema.sql](./supabase/schema.sql) (or [0001_grantlock_core.sql](./supabase/migrations/0001_grantlock_core.sql))
2. [supabase/migrations/0002_grant_table_privileges.sql](./supabase/migrations/0002_grant_table_privileges.sql)
3. [supabase/migrations/0003_tighten_storage_and_security.sql](./supabase/migrations/0003_tighten_storage_and_security.sql)

### 4. Stellar Testnet Wallet & Trustline Preparation
1. Fund your Testnet Stellar accounts with XLM via [Stellar Lab Friendbot](https://lab.stellar.org/account/fund).
2. Add a `USDC` Testnet trustline (`GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`) to both the NGO funder and the service provider/receiver wallet before deploying or funding an escrow.
3. Ensure your wallet is on **Stellar Testnet** (`Test SDF Network ; September 2015`).

### 5. Run & Test
```bash
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Vercel Deployment & Supabase Production Redirects

1. Import `https://github.com/akash-mondal-1/grantlock` in **Vercel**.
2. Add all 7 required environment variables in **Vercel Project Settings -> Environment Variables** (`TRUSTLESS_WORK_API_KEY`, `TRUSTLESS_WORK_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL=https://<your-vercel-domain>`, `STELLAR_NETWORK=testnet`).
3. Deploy to get your production URL (`https://<your-vercel-domain>`).
4. In **Supabase Dashboard -> Authentication -> URL Configuration**:
   - Set **Site URL** to `https://<your-vercel-domain>`.
   - Add both `https://<your-vercel-domain>/auth/callback` and `http://localhost:3000/auth/callback` to **Redirect URLs** so email confirmations work in both production and local development.

---

## Documentation
- [Integration Decisions](./docs/INTEGRATION-DECISIONS.md)
- [Security Architecture](./docs/SECURITY.md)
- [3-Minute Judge Demo Guide](./docs/DEMO-GUIDE.md)
- [Live Stellar Testnet Verification Report](./docs/VERIFICATION-REPORT.md)

## Verified Live Testnet Proof (December 21, 2026)
Full 2-milestone Multi-Release escrow lifecycle executed end-to-end on Stellar Testnet (`Rural Education Support — Testnet Demonstration`, project `05235d4f-0886-4c47-bf7b-7dcad3bff149`, simulated demonstration data):
- **Escrow Contract:** [`CBHMD2P7TRRUB6YQ64AN23A5AS27XWQJF3BQT22BNRYFUW5FSMPB77P5`](https://stellar.expert/explorer/testnet/contract/CBHMD2P7TRRUB6YQ64AN23A5AS27XWQJF3BQT22BNRYFUW5FSMPB77P5) (final balance `0 USDC`, `inconsistencyFound: false`)
- **Deploy (`#6361389`):** [`81d30f38…faec9191`](https://stellar.expert/explorer/testnet/tx/81d30f386b3a0922a61be17271a1832eefd1406b4800f7cebb5e76a0faec9191)
- **Fund `5 USDC` (`#6361490`):** [`57828247…3c709149`](https://stellar.expert/explorer/testnet/tx/578282479ada53c9beea9f1c83d05c3a12d3d542c8a5cc253054533b3c709149)
- **M1 Release `2 USDC` (`#6361808`):** [`44fc26c7…e18589d5`](https://stellar.expert/explorer/testnet/tx/44fc26c7bca38114c0a45b19294b4165db2743ee0b24f1aab563a904e18589d5) (`+1.994 USDC` net to provider)
- **M2 Release `3 USDC` (`#6361989`):** [`1d51cf0c…4eafb707`](https://stellar.expert/explorer/testnet/tx/1d51cf0c0a50fa6fdc3b5eb17fdadb9eec97615ba0889697feb52b924eafb707) (`+2.991 USDC` net to provider)

See [docs/VERIFICATION-REPORT.md](./docs/VERIFICATION-REPORT.md) for all 8 ledger-verified transactions, SHA-256 evidence digests, and wallet balance deltas.

## Known Limitations
- Targets **Stellar Testnet** only (`USDC` and `EURC` verified Testnet assets).
- Trustless Work requires the escrow `receiver` account to exist on Testnet and hold a trustline for the selected asset prior to deployment.
- Live on-chain deployment, funding, and release require manual user approval in Albedo or Varial/Freighter.
- Dispute resolution endpoints from Trustless Work are not wired in the MVP UI; rejected milestones remain in escrow pending revised evidence.
