# Matka King — Full-Stack Android App & SaaS Admin Plan

## Goal
Build a free-tier-deployable, modern full-stack **Matka King** platform with a React Native (Expo) Android app and a React + shadcn/ui SaaS Admin Panel deployed on **Cloudflare Workers + D1 + R2**, preserving existing financial invariants with Demo Phone+MPIN auth ready for real OTP.

## Tasks
- [x] Task 1: Scaffold monorepo (`apps/mobile`, `apps/web`, `packages/shared`) with TypeScript, Vite + React + Tailwind + shadcn/ui + Hono on Cloudflare Workers, Expo, and `DESIGN.md` tokens → Verified: `npm run typecheck` passes across all workspaces.
- [x] Task 2: Provision Cloudflare D1 SQLite schema (migrating all 20 tables from `web app/database/schema.sql` with `CHECK` + `UNIQUE` financial constraints), R2 bucket config (`matka-king-assets` for QR/screenshots/APK), and seed markets/rates/charts JSON → Verified: local `cf d1 migrations apply ... --local` applies `0001_init.sql` & `0002_seed_charts.sql` cleanly.
- [x] Task 3: Build `packages/shared` Matka engine (all 21 games, `calculateAnkDigit`, Panna validators, payout multipliers, Zod API contracts) → Verified: unit tests pass and align with `web app/api/game_rules.php` outcomes.
- [x] Task 4: Implement Demo Auth + Phone Login + 4-digit MPIN + pluggable `AuthProvider` (`demo` now, `msg91`/`firebase` later) + Web Crypto JWT session endpoints → Verified: signup, demo OTP (`1234`), MPIN login, and PIN reset pass via API tests.
- [x] Task 5: Build financial & game APIs in `apps/web/worker/` (atomic D1 batch `place_bid`, `declare_result` & `correct_result`, deposit/withdrawal queues, ledger, paginated charts, R2 uploads, FCM push + Cron worker) → Verified: integration tests pass for concurrency, rollback, and idempotency.
- [x] Task 6: Build SaaS Admin Console (`apps/web/src/`) using `shadcn/ui` (responsive sidebar, KPI cards, TanStack DataTables, Deposit Screenshot Lightbox, Market Result + Bid Liability Drawer, Settings) → Verified: headless browser check at 1440px and 375px + dark/light mode, zero console/5xx errors.
- [x] Task 7: Build Android App (`apps/mobile/`) — Matka King Auth/MPIN/Biometric lock, Home/Markets Explorer, 21-Game Bidding & Review flow, 3-Step Deposit (UPI intents + UTR upload) & Withdrawals, Passbook, Paginated Charts, FCM Push → Verified: Expo Android Metro bundle exports cleanly + zero TypeScript errors.
- [ ] Task 8: Configure free deployment pipelines (Cloudflare Workers + D1 + R2 + Cron Triggers for `apps/web`, Firebase Spark FCM, Expo EAS Free cloud `.apk` build) → Configs (`cloudflare.config.ts`, `eas.json`, `DEPLOYMENT.md`) ready; live `*.workers.dev` deploy & EAS APK cloud build pending your `npx cf auth login` / `npx eas-cli login` session.

## Done When
- [ ] **Matka King** Android APK installs cleanly with Phone+MPIN Demo Auth, all 21 games, UPI deposit/withdraw flow, and live charts.
- [ ] SaaS Admin Panel + API run on Cloudflare Workers + D1 + R2 (`$0/mo` free tier) with real-time deposits, withdrawals, market management, and result settlement.
- [ ] Auth adapter isolates Demo OTP cleanly so swapping in real MSG91/Firebase OTP requires only env/provider configuration.

## Notes
- Keep `web app/` untouched as the legacy PHP reference until migration/verification completes.
- Never store unhashed MPINs or expose Cloudflare/JWT/FCM secrets to the mobile or SPA client.
