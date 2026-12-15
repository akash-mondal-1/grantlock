# GrantLock Security Architecture

## 1. Secret Management
- `TRUSTLESS_WORK_API_KEY` is read strictly on the server inside `src/lib/trustless-work/client.ts` (with a runtime guard rejecting browser instantiation). It is never prefixed with `NEXT_PUBLIC_`, never serialized in React props, and never returned in API responses.
- `SUPABASE_SERVICE_ROLE_KEY` is read strictly server-side in `src/lib/supabase/admin.ts` only for generating short-lived signed storage URLs (after verifying organisation membership) and loading explicitly public transparency projections (`is_public = true`).
- `.gitignore` excludes `.env`, `.env.local`, and `.env.*.local`.
- `next.config.ts` sets `poweredByHeader: false` and HTTP security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`).

## 2. Non-Custodial Wallet Signing & XDR Verification
- GrantLock never requests, accepts, or stores Stellar secret keys (`S...`) or recovery phrases.
- All escrow transactions (`deploy`, `fund`, `change-milestone-status`, `approve`, `release`) return an unsigned XDR from Trustless Work and are signed locally in the user's Albedo or Varial/Freighter wallet via `@creit.tech/stellar-wallets-kit`.
- Network verification enforces Stellar Testnet (`Test SDF Network ; September 2015`) before signing.
- On submission (`/api/trustless-work/submit`), the server parses the signed XDR with `@stellar/stellar-sdk` (`extractTxSourceAccount`), verifies signatures are present, enforces that the XDR source account matches the configured escrow role (`provider_wallet`, `approver_wallet`, or `release_signer_wallet`), and uses DB-authoritative milestone amounts rather than trusting client-supplied values.

## 3. On-Chain Truth & Duplicate Protection
- Receiving an `unsignedTransaction` from Trustless Work does not mark any database action complete.
- Submitting a signed XDR computes the deterministic Stellar transaction hash (`TransactionBuilder.fromXDR(...).hash()`), checks `transaction_records` for duplicate `tx_hash` *before* calling `/helper/send-transaction`, and independently queries Stellar Testnet Horizon (`/transactions/{hash}`) and Soroban RPC (`getTransaction`).
- Milestones are marked `released` only after verified on-chain confirmation, with guards preventing duplicate deployment or duplicate release.

## 4. Private Evidence Storage, Magic-Byte Validation & RLS
- PostgreSQL Row Level Security (RLS) is enabled across `organisations`, `organisation_members`, `projects`, `milestones`, `evidence`, `transaction_records`, and `audit_events`.
- `supabase/migrations/0002_grant_table_privileges.sql` grants explicit table/function privileges to `authenticated` and `service_role` (never granting direct table reads to `anon`).
- `supabase/migrations/0003_tighten_storage_and_security.sql` enforces that uploads and deletes in the private `grantlock-evidence` bucket (`public = false`) match `<organisation_id>/<project_id>/<milestone_id>/...` and require `owner` or `provider` organisation membership.
- Evidence uploads validate MIME type, file size (<= 10 MB), sanitized filename (stripping path traversal segments), and binary magic-byte signatures (`%PDF-`, PNG, JPEG, WebP `RIFF...WEBP`, or non-NUL UTF-8 text) before computing server-side SHA-256 digests.
- Authorised organisation members view private files exclusively through 120-second signed URLs generated on demand after prefix verification.
- Public transparency routes (`/transparency/[id]`) validate UUID format and expose only explicitly public project fields, approved public updates, SHA-256 digests, and verified Stellar transaction references.
