# GrantLock — 3-Minute Judge Demo Guide

## Setup Checklist Before Demo
1. Fill `.env.local` from `.env.example` with:
   - `TRUSTLESS_WORK_API_KEY` (your Testnet API key from Trustless Work BackOffice)
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
2. Run `supabase/schema.sql` in the Supabase SQL Editor (creates tables, RLS policies, and the private `grantlock-evidence` bucket).
3. Ensure your Albedo or Varial (Freighter) wallet has Testnet XLM (via Stellar Lab Friendbot) and a Testnet `USDC` trustline (`GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`) + Testnet USDC (Circle Faucet).

---

## Live Walkthrough (3 Minutes)

1. **Frame the Problem (`/`, 20s)**
   - Open `http://localhost:3000`.
   - Highlight the core thesis: *"Funding should follow proof."* NGOs need milestone accountability without exposing beneficiary evidence publicly.

2. **Sign In & Connect Wallet (`/dashboard`, 25s)**
   - Sign in with your Supabase NGO account on `/dashboard` (or `/settings`).
   - Click **Connect wallet** in the top bar and connect **Albedo** (or **Varial / Freighter**) on **Stellar Testnet**.

3. **Create a Milestone Project (`/projects/new`, 30s)**
   - Click **Create project**.
   - Enter project title, social purpose, target amount (e.g., `20 USDC`), and 2 milestones (`10 USDC` + `10 USDC`).
   - Assign the Service Provider, Approver, and Release Signer Stellar Testnet `G...` addresses and save.

4. **Deploy & Fund Real Testnet Escrow (`/projects/[id]`, 45s)**
   - Click **Deploy escrow on Stellar Testnet** -> review the confirmation dialog -> **sign the XDR in Albedo/Varial**.
   - GrantLock submits via Trustless Work `/helper/send-transaction`, verifies on Horizon Testnet, and records the `C...` Soroban contract ID.
   - Click **Check trustline** to confirm Testnet USDC readiness, then click **Fund escrow** -> **sign in wallet** -> observe verified funded balance.

5. **Upload Private Evidence & Review (`/projects/[id]` -> `/projects/[id]/review`, 30s)**
   - Upload a PDF/photo delivery proof on Milestone 1. Show that GrantLock computes a **SHA-256 digest** and saves the file in the private bucket.
   - Open `/projects/[id]/review`, click **Generate signed view URL** (120s TTL), add a public update, and click **Approve milestone** (manual human sign-off).

6. **On-Chain Approval, Release & Public Transparency (`/transparency/[id]`, 30s)**
   - Back on `/projects/[id]`, sign the on-chain approval (`approver`) and **Release funds** (`releaseSigner`).
   - Open **Public Transparency** (`/transparency/[id]`).
   - Show judges how one URL immediately answers: *What was promised, what was funded, what was approved, and what was actually paid*—distinguishing GrantLock DB state, Trustless Work live escrow state, and Horizon-verified Stellar Expert transaction links, with private evidence kept off-limits.
