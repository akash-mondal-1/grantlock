# GrantLock Security Architecture

## 1. Secret Management
- `TRUSTLESS_WORK_API_KEY` is read strictly on the server inside `src/lib/trustless-work/client.ts` (with a runtime guard rejecting browser instantiation). It is never prefixed with `NEXT_PUBLIC_`, never serialized in React props, and never returned in API responses.
- `SUPABASE_SERVICE_ROLE_KEY` is read strictly server-side in `src/lib/supabase/admin.ts` only for generating short-lived signed storage URLs (after verifying organisation membership) and loading explicitly public transparency projections (`is_public = true`).
- `.gitignore` excludes `.env`, `.env.local`, and `.env.*.local`.

## 2. Non-Custodial Wallet Signing
- GrantLock never requests, accepts, or stores Stellar secret keys (`S...`) or recovery phrases.
- All escrow transactions (`deploy`, `fund`, `change-milestone-status`, `approve`, `release`) return an unsigned XDR from Trustless Work and are signed locally in the user's Albedo or Varial/Freighter wallet via `@creit.tech/stellar-wallets-kit`.
- Network verification enforces Stellar Testnet (`Test SDF Network ; September 2015`) before signing.
- Role verification checks that the connected signer matches the required Trustless Work escrow role (`serviceProvider`, `approver`, `releaseSigner`).

## 3. On-Chain Truth & Anti-Spoofing
- Receiving an `unsignedTransaction` from Trustless Work does not mark any database action complete.
- Submitting a signed XDR computes the deterministic Stellar transaction hash (`TransactionBuilder.fromXDR(...).hash()`), submits via `/helper/send-transaction`, and independently queries Stellar Testnet Horizon (`/transactions/{hash}`) and Soroban RPC (`getTransaction`).
- Milestones are marked `released` only after verified on-chain confirmation, with duplicate submission guards on `tx_hash` and `milestone.status !== 'released'`.

## 4. Private Evidence Storage & Row Level Security
- PostgreSQL Row Level Security (RLS) is enabled across `organisations`, `organisation_members`, `projects`, `milestones`, `evidence`, `transaction_records`, and `audit_events`.
- Uploaded delivery evidence files are hashed (SHA-256) server-side and stored in the private Supabase bucket `grantlock-evidence` (`public = false`).
- Authorised organisation members view private files exclusively through 120-second signed URLs generated on demand.
- Public transparency routes (`/transparency/[id]`) never expose private storage paths, files, internal rejection notes, or user emails.
