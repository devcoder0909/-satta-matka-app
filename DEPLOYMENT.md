# Matka King — Free Deployment Guide ($0/month Initial Setup)

Deploy the entire **Matka King** platform (Cloudflare Worker API + SaaS Admin Console + D1 SQLite Database + R2 Storage + Expo Android APK) on free tiers.

## 1. Backend, Database, Storage & SaaS Admin (Cloudflare Free)

### Option A: Cloudflare Dashboard (GitHub Auto-Deploy / Workers Builds)

If you connect this repository to **Cloudflare Workers Builds**, do **not** run `npx wrangler deploy` from the monorepo root. Set these exact values under **Settings → Build → Build configuration**:

| Setting | Value |
| :--- | :--- |
| **Root directory** | `apps/web` |
| **Build command** | `npm run build` |
| **Deploy command** | `npx cf deploy --prebuilt` |

*(If keeping Root directory as `/`, set Build command to `npm run build:web` and Deploy command to `npx --workspace=apps/web cf deploy --prebuilt`.)*

Before your first live request succeeds, also create your D1 database + R2 bucket (Step 2–3 below), update the real D1 `uuid` in `apps/web/cloudflare.config.ts`, and add `JWT_SECRET`, `DATA_ENCRYPTION_KEY`, and `DEMO_ADMIN_PASSWORD` under **Settings → Variables and Secrets**.

### Option B: Deploy from Terminal (`cf` CLI)

1. **Authenticate `cf` CLI** (from `apps/web`):
   ```powershell
   cd apps/web
   npx cf auth login
   ```
2. **Create Free D1 Database & R2 Bucket:**
   ```powershell
   npx cf d1 create --name matka-king-db
   npx cf r2 buckets create --name matka-king-assets
   ```
   Copy the returned D1 database `uuid` into `apps/web/cloudflare.config.ts`:
   `DB: bindings.d1({ id: "<YOUR_D1_UUID>", name: "matka-king-db" })`
3. **Apply Database Migrations & Recent 52-Week Chart Seed:**
   ```powershell
   npx cf d1 migrations apply <YOUR_D1_UUID>
   ```
   *(For local development against `.cloudflare/state`, run `npm --workspace=apps/web run db:migrate:local` using the placeholder local ID `00000000-0000-4000-8000-000000000000` before updating `cloudflare.config.ts`.)*
4. **Set Production Secrets (never commit secrets):**
   ```powershell
   npx wrangler secret put JWT_SECRET --name matka-king-platform
   npx wrangler secret put DATA_ENCRYPTION_KEY --name matka-king-platform
   npx wrangler secret put DEMO_ADMIN_PASSWORD --name matka-king-platform
   ```
   *(Alternative: upload a JSON/`.env` file during deploy via `npx cf deploy --prebuilt --secrets-file <PATH>`; optional push key: `FCM_SERVICE_ACCOUNT_JSON`.)*
5. **Deploy Worker + SaaS Admin Panel:**
   ```powershell
   npm --workspace=apps/web run deploy
   ```
   You receive your live HTTPS URL: `https://matka-king-platform.<your-subdomain>.workers.dev`.

---

## 2. Android APK Build (Expo EAS Free Cloud Build)

1. **Point the Android app to your deployed Cloudflare Worker URL** in `apps/mobile/app.json` (`expo.extra.apiUrl`), or configure `EXPO_PUBLIC_API_URL`.
2. **Log in to Expo (Free Account) & Build Signed Preview `.apk`:**
   ```powershell
   cd apps/mobile
   npx eas-cli login
   npx eas-cli build -p android --profile preview
   ```
   Download the generated `.apk` directly from Expo's link and install on any Android device (or upload it to Cloudflare R2 under `downloads/MatkaKing.apk`).

---

## 3. Switching From Demo Auth to Real SMS OTP Later

1. Sign in to your deployed **Matka King SaaS Admin Panel** (`https://matka-king-platform.<subdomain>.workers.dev`).
2. Open **Settings & Auth → Authentication & Demo OTP Mode**.
3. Switch **OTP Provider Mode** from `Demo Auth (1234)` to `MSG91 SMS OTP` or `Firebase Phone Auth` and add the provider secret via `npx wrangler secret put`.
