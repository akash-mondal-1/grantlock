# GrantLock

**Transparent milestone funding for NGOs and community projects.**

GrantLock coordinates staged project funding through Trustless Work escrow on Stellar Testnet. Providers submit delivery evidence, an approver reviews it, and approved milestones can trigger escrow releases. Public pages will show verified payment references without exposing private evidence.

## Current status

This repository contains the initial Next.js application foundation, responsive dashboard shell, server-side integration health check, Supabase schema, and environment template. Escrow creation, wallet signing, evidence upload, approval, and on-chain release are the next implementation stages. The dashboard intentionally does not display fabricated project or transaction data.

## Stack

- Next.js 15, React 19, TypeScript, Tailwind CSS
- Supabase (Postgres + private Storage)
- Stellar Testnet / Soroban
- Trustless Work API
- Stellar wallet connection (Albedo and Freighter support will be wired through Stellar Wallets Kit)

## Run locally

1. Install Node.js 20+.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy the environment template:

   ```bash
   cp .env.example .env.local
   ```

4. Fill in `.env.local`:
   - `TRUSTLESS_WORK_API_KEY`: your Testnet API key. Keep it server-side; never use a `NEXT_PUBLIC_` prefix.
   - `TRUSTLESS_WORK_BASE_URL=https://dev.api.trustlesswork.com`
   - Supabase URL and anon key.
   - Keep `SUPABASE_SERVICE_ROLE_KEY` server-only if used.

5. Start the app:

   ```bash
   npm run dev
   ```

Open http://localhost:3000.

## Supabase setup

Run [supabase/schema.sql](./supabase/schema.sql) in the Supabase SQL Editor. Create a **private** Storage bucket for milestone evidence before enabling uploads. Do not make evidence files publicly readable.

## Security notes

- Never commit `.env.local`, API keys, wallet secret keys, or recovery phrases.
- The Trustless Work API key must remain on the server.
- Wallets sign transactions locally; the app must never request or store a user's secret key.
- A payment is marked released only after the Stellar transaction is confirmed and its hash is verified.
- Evidence content stays private; public transparency views expose only approved metadata, hashes, and verified transaction references.

## Network

The current build targets **Stellar Testnet** only. It is a prototype and does not handle real funds.
