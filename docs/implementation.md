# KendAI — initial implementation

## Architecture
TanStack Start / React user interface with Tailwind semantic tokens and shadcn controls. Lovable Cloud owns authentication and PostgreSQL. Internal operations use authenticated server functions; raw AI streaming uses a same-origin server route which validates the bearer. The AI Gateway SDK owns provider calls. Separate feature modules contain authentication, profile, chat, and administrator logic.

## Structure and dependencies
- `src/components/kendai`: shared workspace, account, and settings views.
- `src/lib`: browser-safe schemas, server functions, and metadata.
- `src/routes`: workspace, module store, recovery, and streaming endpoint.
- `docs`: acceptance criteria and known limitations.
- React, TanStack Query/Router/Start, shadcn, Lucide, Zod, AI Gateway, react-markdown, remark-gfm. No parallel Next.js or Python runtime is installed.

## Initial database
Profiles (owner-only, automatic signup creation, preferences as profile fields), protected user roles, conversations/messages (owner-only), AI request records, audit events, read-only credit wallets and ledger. Future billing must reserve and settle credits atomically; no client-authorized debit or payments are enabled initially.

## Environment
Generated committed `.env` contains public browser configuration only. Lovable manages `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `LOVABLE_API_KEY` on the server. Never expose these secrets or request them from users. Run with `bun install` and `bun run dev`; test with `bun run test`.

## Acceptance checklist
- Sidebar starts closed, closes on navigation, outside click, and Escape; workspace expands.
- Signup requests email confirmation; password login and signout use real Cloud Auth.
- Recovery page validates recovery session and submits a new password.
- Profile changes save to owner-only rows; private details never appear in public reads.
- Appearance and animation settings save to profiles for signed-in users.
- AI chat returns real streamed text and saves conversation messages; failures never produce simulated replies.
- Roles live outside profiles; administrator functions validate role on every call.
- Wallet starts with the documented 100 trial units; users cannot change balances.
- Admin metrics come from actual rows, not demo statistics.
- All unfinished modules are clearly marked and do not run pretend generation.

## Known limitations / next phases
This is not the complete nine-phase product and is not certified production-ready. Payments, reservations/settlement, document parsing/RAG, PPTX creation, research verification, creative media, advanced admin controls, 2FA/device management, tenant workspace, and production audit are deferred. Initial AI chat is not billed against the trial wallet; the wallet is a foundation only, and no credit-consuming modules are activated. Advanced generation routes are disabled. Do not claim web search or reference verification in ordinary AI chat. Trial chat limits are enforced server-side. Logo derivatives preserve the official artwork.
