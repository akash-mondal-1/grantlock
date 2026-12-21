# GrantLock Verification Report

**Date:** 2026-12-21  
**Network:** Stellar Testnet (`Test SDF Network ; September 2015`)  
**Repository:** `https://github.com/akash-mondal-1/grantlock`  
**Demo Project ID:** `05235d4f-0886-4c47-bf7b-7dcad3bff149` (`Rural Education Support — Testnet Demonstration`, `GL-DEMO-MXRRE4EY`)  
**Public Transparency URL:** `/transparency/05235d4f-0886-4c47-bf7b-7dcad3bff149`

> *Note: All balances, transaction hashes, ledger numbers, and SHA-256 digests below were recorded from live Stellar Testnet Horizon queries, Trustless Work Testnet API (`https://dev.api.trustlesswork.com`), and live Chrome browser execution with real Albedo and Varial/Freighter signatures.*

---

## 1. Live Stellar Testnet Wallet Balances (Before vs After)

Queried directly from `https://horizon-testnet.stellar.org/accounts/{address}`:

| Role / Wallet | Address | USDC Trustline (`GBBD...LLA5`) | Pre-Escrow USDC | Final USDC Balance | Net Delta | Final XLM Balance |
| --- | --- | --- | --- | --- | --- | --- |
| **NGO (Albedo)** — `approver`, `releaseSigner`, `platform`, `disputeResolver` | `GDJ4GBDSLN32MKBH4UR2M5YB6L5ACQKFGW3INDVRWXQ376FJ3D4HA2FE` | Enabled | `20.0000000` | `15.0000000` | `-5.0000000 USDC` (locked in escrow) | `9999.7643370` |
| **Provider (Varial / Freighter)** — `serviceProvider`, `receiver` | `GDWY6Q3NT3W42LJG7VN5WYODMYVSGQ3BXM2GFXPQYD6CEOJL5VT76IT4` | Enabled | `20.0000000` | `24.9850000` | `+4.9850000 USDC` (`+1.994` M1 + `+2.991` M2) | `9999.9860759` |

*Note on Trustless Work protocol fee (verified from Horizon `/transactions/{hash}/effects`):*
- Milestone 1 (`2 USDC` gross): `1.9940000 USDC` credited to `GDWY6…6IT4` and `0.0060000 USDC` (`0.3%`) protocol fee credited to `GA6KH5VWPCHBOEF63X57SPX6T4H366YFFKKGCVDBTXT2N7JVL6PJCK7G`.
- Milestone 2 (`3 USDC` gross): `2.9910000 USDC` credited to `GDWY6…6IT4` and `0.0090000 USDC` (`0.3%`) protocol fee credited to `GA6KH5VWPCHBOEF63X57SPX6T4H366YFFKKGCVDBTXT2N7JVL6PJCK7G`.

---

## 2. Verified On-Chain Escrow Contract & Transactions

- **Deployed Escrow Contract ID:** [`CBHMD2P7TRRUB6YQ64AN23A5AS27XWQJF3BQT22BNRYFUW5FSMPB77P5`](https://stellar.expert/explorer/testnet/contract/CBHMD2P7TRRUB6YQ64AN23A5AS27XWQJF3BQT22BNRYFUW5FSMPB77P5)
- **Trustless Work Factory Contract:** [`CAZZOSFFNQQSDOLPPGN5BDITMNSLZITXW4S7V5ISM5EAB2THBD7F2AHR`](https://stellar.expert/explorer/testnet/contract/CAZZOSFFNQQSDOLPPGN5BDITMNSLZITXW4S7V5ISM5EAB2THBD7F2AHR)
- **Final Live Escrow Balance (`GET /helper/get-escrow-by-contract-ids`):** `0 USDC`
- **Trustless Work Contract Audit:** `inconsistencyFound: false` (`"No inconsistencies were found in this escrow."`), both milestones `status: "Completed"`, `flags.approved: true`, `flags.released: true`.

| # | Lifecycle Action | Signer | Amount | Ledger | Verified TX Hash |
| --- | --- | --- | --- | --- | --- |
| 1 | `deploy_escrow` | `GDJ4…A2FE` (Albedo) | `5 USDC` target | `#6361389` | [`81d30f386b3a0922a61be17271a1832eefd1406b4800f7cebb5e76a0faec9191`](https://stellar.expert/explorer/testnet/tx/81d30f386b3a0922a61be17271a1832eefd1406b4800f7cebb5e76a0faec9191) |
| 2 | `fund_escrow` | `GDJ4…A2FE` (Albedo) | `5 USDC` | `#6361490` | [`578282479ada53c9beea9f1c83d05c3a12d3d542c8a5cc253054533b3c709149`](https://stellar.expert/explorer/testnet/tx/578282479ada53c9beea9f1c83d05c3a12d3d542c8a5cc253054533b3c709149) |
| 3 | `change_milestone_status` (M1) | `GDWY6…6IT4` (Varial) | — | `#6361647` | [`09bfe56b444afdc0e3825d64fe61490116a4d5ef291e27ab59dbce439cc0f731`](https://stellar.expert/explorer/testnet/tx/09bfe56b444afdc0e3825d64fe61490116a4d5ef291e27ab59dbce439cc0f731) |
| 4 | `approve_milestone` (M1) | `GDJ4…A2FE` (Albedo) | — | `#6361777` | [`7ac1243512a108449009637b8e4a46d99bb6bc59444efd32081bed51c52e8649`](https://stellar.expert/explorer/testnet/tx/7ac1243512a108449009637b8e4a46d99bb6bc59444efd32081bed51c52e8649) |
| 5 | `release_milestone_funds` (M1) | `GDJ4…A2FE` (Albedo) | `2 USDC` | `#6361808` | [`44fc26c7bca38114c0a45b19294b4165db2743ee0b24f1aab563a904e18589d5`](https://stellar.expert/explorer/testnet/tx/44fc26c7bca38114c0a45b19294b4165db2743ee0b24f1aab563a904e18589d5) |
| 6 | `change_milestone_status` (M2) | `GDWY6…6IT4` (Varial) | — | `#6361885` | [`0b6c6a1f33190f8b3574cb9721557851ed48b19892e19de6c73b24f5d0ee5ef5`](https://stellar.expert/explorer/testnet/tx/0b6c6a1f33190f8b3574cb9721557851ed48b19892e19de6c73b24f5d0ee5ef5) |
| 7 | `approve_milestone` (M2) | `GDJ4…A2FE` (Albedo) | — | `#6361957` | [`8ed2a8bca56ff3e00c5d6e159b3b0fc7f7b8ad338d7aed2302c67865b90290d7`](https://stellar.expert/explorer/testnet/tx/8ed2a8bca56ff3e00c5d6e159b3b0fc7f7b8ad338d7aed2302c67865b90290d7) |
| 8 | `release_milestone_funds` (M2) | `GDJ4…A2FE` (Albedo) | `3 USDC` | `#6361989` | [`1d51cf0c0a50fa6fdc3b5eb17fdadb9eec97615ba0889697feb52b924eafb707`](https://stellar.expert/explorer/testnet/tx/1d51cf0c0a50fa6fdc3b5eb17fdadb9eec97615ba0889697feb52b924eafb707) |

---

## 3. Private Evidence & Review Verification

| Milestone | File | SHA-256 Digest | Private Signed URL Check | Manual Review |
| --- | --- | --- | --- | --- |
| **M01:** Educational Material Procurement (`2 USDC`) | `milestone-1-synthetic-evidence.txt` (`1,112` bytes, synthetic QA data) | `0cbf951d7df635470cdb2b450deb3630995943566b7ce32b7d5186bb1e1db61d` | `120s` signed URL returned `200 OK`; SHA-256 matched byte-for-byte | Approved manually in `/review` (`200 OK`) |
| **M02:** Educational Material Distribution (`3 USDC`) | `milestone-2-synthetic-evidence.txt` (`1,072` bytes, synthetic QA data) | `7631fc3a5f40203648c85cc6ab4e4991962874f76f71c89ab44e451824e5e0a0` | `120s` signed URL returned `200 OK`; SHA-256 matched byte-for-byte | Approved manually in `/review` (`200 OK`) |

---

## 4. Bugs Discovered & Fixed During Live Execution

1. **`/api/trustless-work/approve` `400 Validation failed` (`newEvidence` rejected by Trustless Work):**
   - *Discovery:* During M1 on-chain approval, `POST /escrow/multi-release/approve-milestone` rejected `newEvidence` (`"property newEvidence should not exist"`). Verified against live `https://dev.api.trustlesswork.com/docs-json` Swagger schema: `ApproveMilestone` accepts `{ contractId, milestoneIndex, approver }` only (`newEvidence` belongs solely on `change-milestone-status`).
   - *Fix:* Removed `newEvidence` from `ApproveMilestonePayload` (`src/lib/trustless-work/types.ts`), `approveMilestoneSchema` (`src/lib/trustless-work/schemas.ts`), and `src/app/api/trustless-work/approve/route.ts`, and added a Vitest regression test in `tests/trustless-work.test.ts`.
2. **Stellar `tx_too_late` Failure Handling:**
   - *Discovery:* When Albedo approval exceeded Stellar's transaction timebound on the first fund attempt, `/api/trustless-work/submit` returned `400` (`Transaction rejected by Stellar: tx_too_late`) without corrupting DB balances or showing fake success; re-preparing a fresh XDR succeeded cleanly.
3. **Transparency Page Horizon Check Limit & Client Date Hydration:**
   - *Discovery:* `/transparency/[id]` previously live-verified only the newest `6` transactions on Horizon (leaving rows 7–8 as `Not queried`) and logged React `#418` locale timestamp hydration mismatches.
   - *Fix:* Expanded Horizon live verification slice to `12` in `src/lib/data/workspace.ts` and added `suppressHydrationWarning` on client-rendered `.toLocaleString()` timestamps in `ProjectDetailClient.tsx` and `MilestoneReviewClient.tsx`.

---

## 5. Security, Negative Scenarios & Automated Checks

| Check | Result | Evidence |
| --- | --- | --- |
| Unauthenticated API requests (`/evidence`, `/deploy`, `/release`) | **PASS** | All returned HTTP `401` (`UNAUTHENTICATED`) |
| Invalid contract ID (`/api/trustless-work/escrow?contractId=NOTACONTRACT`) | **PASS** | Returned HTTP `400` (`INVALID_CONTRACT_ID`) |
| Public Transparency Sanitization (`/transparency/05235d4f-0886-4c47-bf7b-7dcad3bff149`) | **PASS** | 0 leaks of email, storage bucket/paths, signed URLs, or secrets in DOM or HTML |
| Private Storage RLS (`0003`) & Cross-Org Isolation | **PASS** | Verified in Supabase: unauthorised uploads & cross-org queries rejected |
| TypeScript (`npm run typecheck`) | **PASS** | 0 errors |
| ESLint (`npm run lint`) | **PASS** | 0 errors, 0 warnings |
| Unit & Regression Tests (`npm test`) | **PASS** | 5 files, 25 tests passed |
| Production Build (`npm run build`) | **PASS** | All 20 routes + middleware compiled |
| Vercel Production Deployment | **BLOCKED** | No local Vercel CLI or Vercel credentials in execution environment |
