# GrantLock Integration Decisions

This document records verified protocol mechanics and engineering decisions made from official documentation before implementation.

## 1. Trustless Work API Architecture (Server-Side REST Proxy)

- **Decision**: Use a server-side REST client (`src/lib/trustless-work/`) calling `https://dev.api.trustlesswork.com` with Next.js API routes (`src/app/api/trustless-work/*`), rather than the `@trustless-work/escrow` React SDK.
- **Reason**: `@trustless-work/escrow@3.0.5` exposes `TrustlessWorkConfig` and `apiKey` in browser React context. GrantLock requires `TRUSTLESS_WORK_API_KEY` to remain strictly server-side (`x-api-key` header) and never enter browser bundles or React props.
- **Verification Source**: Live Testnet OpenAPI specification (`https://dev.api.trustlesswork.com/docs-json`) and `@trustless-work/escrow@3.0.5` package source.

## 2. Escrow Model: Multi-Release Escrow

- **Decision**: Use **Multi-Release Escrow** (`/deployer/multi-release` and `/escrow/multi-release/*`) as the primary escrow model for NGO projects.
- **Reason**: NGO community projects require staged funding where individual milestones have distinct amounts, independent evidence submission, independent approval, and incremental payout release.
- **Verified Multi-Release Endpoints**:
  - `POST /deployer/multi-release` — returns `{ status, unsignedTransaction }`
  - `POST /escrow/multi-release/fund-escrow` — `{ contractId, signer, amount }` -> `{ status, unsignedTransaction }`
  - `POST /escrow/multi-release/change-milestone-status` — `{ contractId, milestoneIndex, newStatus, newEvidence?, serviceProvider }` -> `{ status, unsignedTransaction }`
  - `POST /escrow/multi-release/approve-milestone` — `{ contractId, milestoneIndex, approver, newEvidence? }` -> `{ status, unsignedTransaction }`
  - `POST /escrow/multi-release/release-milestone-funds` — `{ contractId, releaseSigner, milestoneIndex }` -> `{ status, unsignedTransaction }`
  - `POST /helper/send-transaction` — `{ signedXdr }` -> submits signed XDR to Stellar and returns `{ status, message, contractId?, escrow? }`
  - `GET /helper/get-escrow-by-contract-ids` — query `contractIds`, `validateOnChain`
  - `GET /helper/get-multiple-escrow-balance` — query `addresses`
  - `PUT /indexer/update-from-txhash` — `{ txHash }` (verified in Swagger)
- **Important Indexing Detail**: `milestoneIndex` is passed as a **zero-based string** (`"0"`, `"1"`, ...), mapped from 1-based UI/database `sequence` (`String(sequence - 1)`).

## 3. Trustless Work Role Mapping for NGOs

In GrantLock's multi-release escrow workflow:
- `signer` (deployer): NGO creator wallet (`G...`) deploying the escrow contract.
- `approver`: NGO program reviewer / approver wallet (`G...`) authorised to approve milestones.
- `serviceProvider`: Assigned contractor / community delivery partner wallet (`G...`) submitting milestone completion & evidence hash.
- `receiver` (per milestone): Delivery partner wallet receiving milestone funds (defaults to `serviceProvider`).
- `releaseSigner`: NGO treasury / authorised release signer wallet (`G...`) signing fund release after approval.
- `platformAddress`: GrantLock / NGO platform fee wallet (`G...`).
- `disputeResolver`: Designated neutral resolver wallet (`G...`).

## 4. Supported Stellar Testnet Assets & Trustlines

Trustless Work `trustline` payloads during deployment use the **classic Stellar issuer address** (`G...`) and `symbol`, while indexer responses may return the Soroban **Stellar Asset Contract (SAC)** ID (`C...`).
- **USDC (Testnet, Recommended)**:
  - `symbol`: `"USDC"`
  - `issuer`: `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`
  - `sacAddress`: `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`
- **EURC (Testnet)**:
  - `symbol`: `"EURC"`
  - `issuer`: `GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO`

Before funding or receiving non-native assets on Stellar Testnet, GrantLock checks Stellar Horizon (`https://horizon-testnet.stellar.org/accounts/{address}`) to verify the signer/receiver has an active trustline for the selected asset.

## 5. Transaction Signing & On-Chain Verification

- **No Fake Confirmations**: Receiving `unsignedTransaction` from Trustless Work only prepares a transaction.
- **Deterministic TX Hash + Independent Verification**:
  1. Wallet signs `unsignedTransaction` locally via Stellar Wallets Kit v2 (`Albedo` or `Varial/Freighter`).
  2. Server computes the exact transaction hash from `signedXdr` using `@stellar/stellar-sdk` (`TransactionBuilder.fromXDR(signedXdr, Networks.TESTNET).hash().toString('hex')`).
  3. Server submits `signedXdr` via Trustless Work `POST /helper/send-transaction`.
  4. Server independently queries Stellar Horizon Testnet (`https://horizon-testnet.stellar.org/transactions/{txHash}`) and/or Soroban RPC (`https://soroban-testnet.stellar.org`) to confirm `successful === true` and capture `ledger`.
  5. Database state (`escrow_contract_id`, `funded_amount`, `milestone.status = 'released'`, `transaction_records.verification_status = 'verified'`) is updated **only after** verified submission and on-chain confirmation.

## 6. Stellar Wallet Connection (`@creit.tech/stellar-wallets-kit` v2.8.0)

- **Decision**: Use `@creit.tech/stellar-wallets-kit` v2.8.0 (`./sdk`, `./modules/albedo`, `./modules/varial`, `./types`).
- **Note**: In v2.8.0, Freighter is exported via `./modules/varial` (and aliased by `./modules/freighter` to `varial.module.js`), reflecting Freighter's transition to Varial. Both Albedo (web/popup — used by the owner for Trustless Work BackOffice) and Varial/Freighter (browser extension) are registered explicitly.
- **Network Enforcement**: GrantLock checks `Networks.TESTNET` (`"Test SDF Network ; September 2015"`) and warns/blocks signing if a wallet reports Mainnet or another passphrase.

## 7. Private Evidence Storage & Public Transparency

- Evidence files are uploaded server-side to a **private** Supabase Storage bucket (`grantlock-evidence`, `public = false`).
- SHA-256 hash is computed server-side from the uploaded file bytes and recorded in `evidence.sha256_hash` and `milestones.evidence_hash`.
- Authorised NGO members view private evidence only via short-lived signed URLs (60–120s TTL) generated server-side after verifying organisation membership.
- Public transparency pages (`/transparency/[id]`) expose only approved project metadata, milestone timelines, SHA-256 evidence hashes (when present), Trustless Work live escrow state, and independently verified Stellar Testnet transaction links (`https://stellar.expert/explorer/testnet/tx/{hash}`).
