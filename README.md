# GrantLock

**Transparent milestone funding for NGOs and community projects.**

GrantLock is a project-funding workspace designed to connect milestone evidence with accountable payments. It is being built on Stellar, using Trustless Work escrow primitives rather than a custom escrow contract.

## Product workflow

1. An NGO creates a project, sets a funding target, and defines milestones.
2. The NGO assigns a provider and creates/funds a Trustless Work escrow on Stellar Testnet.
3. The provider submits milestone evidence. Private files are intended to live in a private storage bucket; public records should expose only safe metadata and evidence hashes/references.
4. An authorized reviewer approves or rejects the submission.
5. An approval initiates the escrow release flow.
6. GrantLock verifies the resulting on-chain transaction before showing it as completed.
7. A public transparency page shows project progress and verified transaction references without exposing private evidence.

## Current implementation status

- [x] Next.js + TypeScript application foundation
- [x] Responsive dashboard shell and empty states
- [x] Environment variable template
- [x] Varial (formerly Freighter) wallet connection and Testnet detection
- [ ] Supabase schema, authentication and private evidence storage
- [ ] Trustless Work Testnet create/fund/release integration
- [ ] Milestone evidence submission and review workflow
- [ ] Transaction verification and Stellar explorer links
- [ ] Public transparency page
- [ ] End-to-end tests and deployment

The dashboard currently contains empty-state UI only. It does **not** claim to display live balances, real projects, escrow activity, or completed transactions yet.

## Tech stack

- Next.js App Router, React and TypeScript
- CSS (responsive application styling)
- Stellar Testnet and Freighter wallet
- Trustless Work escrow API/SDK
- Supabase database and private Storage
- Vercel deployment

## Local development

Requirements: Node.js 20.9+ and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

Only configure credentials in local environment variables or the deployment provider's secret settings. Never commit `.env.local`, a Supabase service-role key, or the Trustless Work API key.

## Security and verification principles

- Trustless Work API credentials remain server-side.
- Evidence files are private by default.
- Never mark an escrow funded or a milestone released based only on a successful API response; verify the transaction on Stellar.
- Keep testnet activity clearly labeled until a production network is intentionally supported.
- Do not expose private evidence on public transparency pages.

## Repository workflow

The initial application work is being developed on `feat/grantlock-foundation`. The default `main` branch is kept separate until the foundation is reviewed.
