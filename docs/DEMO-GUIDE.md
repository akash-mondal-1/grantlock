# GrantLock — 3-Minute Judge Demo Guide

## Pre-Demo Readiness Checklist
1. `.env.local` (or Vercel Environment Variables) configured with:
   - `TRUSTLESS_WORK_API_KEY` (Testnet)
   - `TRUSTLESS_WORK_BASE_URL=https://dev.api.trustlesswork.com`
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL`, `STELLAR_NETWORK=testnet`
2. Database migrations applied in Supabase SQL Editor (`supabase/schema.sql`, `0002_grant_table_privileges.sql`, `0003_tighten_storage_and_security.sql`).
3. Testnet wallets funded with XLM ([Stellar Lab Friendbot](https://lab.stellar.org/account/fund)) and holding a Testnet `USDC` trustline (`GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`) + Testnet USDC.
   *(Note: Trustless Work validates at deployment time that the escrow receiver/provider account already exists on Testnet and holds the asset trustline.)*

---

## 10-Step Judge Demo Flow (3 Minutes)

1. **Introduce the accountability problem (`/`, 15s)**
   - Open `/` and highlight *"Funding with proof. Impact you can verify."* Explain how NGOs need milestone escrow without leaking private beneficiary documents.
2. **Create an NGO project with milestones (`/projects/new`, 30s)**
   - Sign in with Supabase Auth on `/dashboard` (auto-provisions NGO organisation + `owner` role).
   - Navigate to `/projects/new`, enter project details, Testnet `USDC`, role `G...` addresses, and staged milestones summing to the goal budget. Review the summary and save.
3. **Connect Albedo (`/projects/[id]`, 15s)**
   - Click **Connect wallet** in the top bar (centered portal dialog), select **Albedo**, and approve the Testnet connection prompt *(requires live user wallet approval)*.
4. **Deploy a real Testnet escrow (`/projects/[id]`, 25s)**
   - Click **Check provider** to confirm the receiver wallet has an active `USDC` trustline on Stellar Horizon.
   - Click **Deploy escrow on Stellar Testnet**, review the confirmation dialog, and sign the unsigned XDR in Albedo *(requires live wallet signature)*.
   - GrantLock submits via `/helper/send-transaction`, verifies on Horizon Testnet, and persists the Soroban `C...` contract ID.
5. **Fund it with Testnet assets (`/projects/[id]`, 20s)**
   - Click **Check my trustline**, then **Fund escrow** and sign the deposit XDR in Albedo *(requires live wallet signature)*.
6. **Submit private milestone evidence (`/projects/[id]`, 20s)**
   - On Milestone 1, click **Submit evidence** and upload a PDF/image proof. GrantLock validates file magic bytes, computes SHA-256, and stores the file in the private `grantlock-evidence` bucket.
7. **Review and approve evidence (`/projects/[id]/review`, 20s)**
   - Open **Evidence Review Queue**, click **Generate signed view URL** (120s TTL), add a public transparency update, and click **Approve milestone** (manual NGO sign-off).
   - Back on `/projects/[id]`, sign the on-chain approval with the `approver` wallet *(requires live wallet signature)*.
8. **Release a milestone using the authorised wallet (`/projects/[id]`, 15s)**
   - Ensure the connected wallet matches `releaseSigner`, click **Release funds**, and sign in Albedo *(requires live wallet signature)*.
9. **Verify the real transaction on Stellar (`/projects/[id]` or `/activity`, 10s)**
   - Confirm the ledger number and **verified** badge appear only after Horizon Testnet confirms inclusion, and click the **Stellar Expert** link.
10. **Open the public transparency page (`/transparency/[id]`, 10s)**
    - Share `/transparency/[id]`: judges immediately see what was promised, funded, approved, and paid—distinguishing GrantLock DB state, Trustless Work live contract balance, and Horizon-verified transactions, while private evidence files remain locked.

---

## Verified Reference Walkthrough (Simulated Testnet Demo)
- **Project Transparency Route:** `/transparency/05235d4f-0886-4c47-bf7b-7dcad3bff149` (`GL-DEMO-MXRRE4EY`, `5 USDC` across 2 milestones)
- **Verified Escrow Contract:** [`CBHMD2P7TRRUB6YQ64AN23A5AS27XWQJF3BQT22BNRYFUW5FSMPB77P5`](https://stellar.expert/explorer/testnet/contract/CBHMD2P7TRRUB6YQ64AN23A5AS27XWQJF3BQT22BNRYFUW5FSMPB77P5) (`0 USDC` remaining after 100% release)
- **Full Ledger & Hash Proof:** See [VERIFICATION-REPORT.md](./VERIFICATION-REPORT.md) for all 8 Stellar Testnet transaction hashes (`#6361389`–`#6361989`), private evidence SHA-256 digests, and provider balance changes.
