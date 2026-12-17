# GrantLock Verification Report

**Date:** 2026-12-17  
**Network:** Stellar Testnet (`Test SDF Network ; September 2015`)  
**Repository:** `https://github.com/akash-mondal-1/grantlock`  

---

## 1. Live Stellar Testnet Wallet Readiness

Queried directly from `https://horizon-testnet.stellar.org/accounts/{address}`:

| Role | Address | Exists | XLM Balance | USDC Trustline | USDC Issuer Verified | USDC Balance |
| --- | --- | --- | --- | --- | --- | --- |
| NGO (Albedo) | `GDJ4GBDSLN32MKBH4UR2M5YB6L5ACQKFGW3INDVRWXQ376FJ3D4HA2FE` | Yes | `9999.9999000` | Enabled | `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` | `0.0000000` |
| Provider (Varial/Freighter) | `GDWY6Q3NT3W42LJG7VN5WYODMYVSGQ3BXM2GFXPQYD6CEOJL5VT76IT4` | Yes | `9999.9999000` | Enabled | `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` | `0.0000000` |

**Status:** **PASS** for XLM & trustline readiness; **BLOCKED** for 5 USDC escrow funding until the NGO wallet receives at least `5 USDC` from the official Circle Testnet faucet (`https://faucet.circle.com/`).

---

## 2. Security Audit & Fixes Applied

| Audit Check | Result | Details |
| --- | --- | --- |
| `ChangeTrust` XDR Intent Validation | **PASS** | `inspectChangeTrustXdr` validates signature presence, source account, single `changeTrust` operation, exact asset code, and official Testnet issuer. |
| Trustless Work XDR Intent Binding | **PASS** | All 5 prep routes (`deploy`, `fund`, `milestone-status`, `approve`, `release`) record server-issued `tx_intent_prepared` events with `computeTxHashFromXdr(unsignedTransaction)`. `submit/route.ts` calls `inspectSorobanInvokeXdr` (`opType === "invokeHostFunction"`) and requires exact `innerTxHash`, `action_type`, `milestone_id`, and `signer_wallet` match. |
| DB-Authoritative Amounts & Approval Gate | **PASS** | `release_milestone_funds` derives amount from DB `milestone.amount`. `approve/route.ts` enforces `milestone.status === "approved"` (manual NGO review required). |
| Pending TX Recovery on Page Refresh | **PASS** | `ProjectDetailClient.tsx` automatically reconciles `submitted` transactions via `/api/trustless-work/confirm` on mount/refresh. |
| Private Evidence & Storage RLS (`0003`) | **PASS** | Verified live against Supabase: unauthorized storage uploads rejected (`new row violates row-level security policy`), public bucket URL returns HTTP 400, 120s signed URL returns HTTP 200, magic-byte validation enforced. |
| Cross-Organisation RLS Isolation | **PASS** | Verified live in browser E2E: User B receives `404` when querying User A's project or evidence. |
| Public Transparency Sanitization | **PASS** | Verified live: `/transparency/[id]` omits private evidence paths, internal notes, rejection reasons, and user emails. |
| Server-Side Secrets | **PASS** | `TRUSTLESS_WORK_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` remain server-only; `/api/health` returns only boolean readiness flags. |

---

## 3. Automated & Live E2E QA Results

| Check | Result | Evidence |
| --- | --- | --- |
| TypeScript (`npm run typecheck`) | **PASS** | 0 errors |
| ESLint (`npm run lint`) | **PASS** | 0 errors, 0 warnings |
| Unit & Security Tests (`npm test`) | **PASS** | 5 files, 24 tests passed (`validation`, `trustless-work`, `security`, `api-routes`, `wallet-readiness`) |
| Production Build (`npm run build`) | **PASS** | All 20 routes + middleware compiled |
| Invalid Credentials Login | **PASS** | Returned `Invalid login credentials` |
| Isolated Browser Auth & Project Creation | **PASS** | `POST /api/projects` returned HTTP `201` |
| Synthetic PDF Upload + SHA-256 + 120s Signed URL | **PASS** | Uploaded to private `grantlock-evidence` bucket, 64-char SHA-256 persisted, signed URL returned HTTP `200` |
| Short Rejection Reason Guard (`400`) & Reject -> Resubmit -> Approve | **PASS** | Short reason blocked (`400`), valid reject (`200`), revised PDF upload (`201`), approve (`200`) |
| Invalid Contract ID (`400`) | **PASS** | `/api/trustless-work/escrow?contractId=NOTACONTRACT` returned `400` |
| Demo Project Trustless Work Deploy Preflight | **PASS** | `POST /deployer/multi-release` for `Rural Education Support — Testnet Demonstration` returned HTTP `201`, `status: SUCCESS`, `hasUnsignedXdr: true` |

---

## 4. Demonstration Project State (Simulated Testnet Demo)

- **Organisation:** `GrantLock Demo Organisation` (`8ffbf6ee-a46f-4a1e-a873-0c29bd6fcf38`)
- **Project:** `Rural Education Support — Testnet Demonstration` (`05235d4f-0886-4c47-bf7b-7dcad3bff149`)
- **Engagement ID:** `GL-DEMO-MXRRE4EY`
- **Asset & Milestones:** `5 USDC` (`2 USDC` Educational Material Procurement + `3 USDC` Educational Material Distribution)
- **Public Transparency URL:** `/transparency/05235d4f-0886-4c47-bf7b-7dcad3bff149`
- **On-Chain Escrow Lifecycle (Deploy / Fund / Status / Approve / Release):** **BLOCKED** awaiting:
  1. Testnet USDC top-up on `GDJ4...A2FE` via `https://faucet.circle.com/` (user CAPTCHA).
  2. Explicit user wallet signatures in Albedo (`GDJ4...A2FE`) and Varial/Freighter (`GDWY...6IT4`).
- **Vercel Production Deployment:** **BLOCKED** (Vercel CLI / authenticated Vercel account not configured in this local environment).
