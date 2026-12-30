# White-Label Selling, Client Onboarding & Management Guide

This repository is structured so you can **sell the source code directly** OR **provision and manage isolated client instances** (separate Android `.apk`, Cloudflare Worker API, D1 SQLite DB, R2 bucket, and Admin Panel) in minutes on `$0/month` free tiers.

---

## A. Selling Clean Source Code Bundles

Never zip the working folder manually (that risks including `.dev.vars`, `.cloudflare/state`, or `node_modules`). Instead, export a clean source archive from Git:

```powershell
git archive --format=zip --output=matka-platform-source.zip HEAD
```

Included for buyers:
- Full monorepo (`packages/shared`, `apps/web`, `apps/mobile`)
- Example secrets template (`apps/web/.dev.vars.example`)
- D1 SQL migrations & 52-week market chart seeds
- White-label setup CLI (`npm run setup:client`) and deployment guide (`DEPLOYMENT.md`)

---

## B. Provisioning a New Paying Client in 5 Minutes

Keep each client isolated on their own Cloudflare account (or separate Worker + D1 + R2 names) and Android package ID (`com.<client>.app`).

1. **Create Client Preset & Rebrand Entire Monorepo:**
   Run the interactive configurator (or copy `clients/matka-king.json` to `clients/<client-slug>.json` and pass `--config`):
   ```powershell
   npm run setup:client -- --name "ROYAL MATKA" --slug royal-matka --api-url https://royal-matka-platform.example.workers.dev --upi royal@upi --whatsapp 919876543210
   ```
   This updates:
   - `clients/royal-matka.json`
   - `apps/mobile/app.json` (`name`, `slug`, `scheme`, `android.package`, `apiUrl`)
   - `packages/shared/src/tokens.ts` (`brandName`, `brandTagline`, `packageName`)
   - `apps/web/cloudflare.config.ts` (`worker.name`, `APP_NAME`, `AUTH_MODE`, `DB`, `ASSETS_BUCKET`)
   - `apps/web/index.html` (Admin `<title>`)
   - `apps/web/migrations/0003_client_brand.sql` (D1 settings seed)

2. **Provision Client Cloudflare Resources (Free Tier):**
   ```powershell
   cd apps/web
   npx cf auth login
   npx cf d1 create --name royal-matka-db
   npx cf r2 buckets create --name royal-matka-assets
   ```
   Update `--db-id` in your config and apply D1 migrations:
   ```powershell
   npm run setup:client -- --config clients/royal-matka.json --db-id <CLIENT_D1_UUID>
   cd apps/web
   npx cf d1 migrations apply <CLIENT_D1_UUID>
   ```

3. **Set Client Secrets & Deploy Worker + SaaS Admin Console:**
   ```powershell
   npx wrangler secret put JWT_SECRET --name royal-matka-platform
   npx wrangler secret put DATA_ENCRYPTION_KEY --name royal-matka-platform
   npx wrangler secret put DEMO_ADMIN_PASSWORD --name royal-matka-platform
   npm run deploy
   ```

4. **Replace Launcher Icons (Optional per Client) & Build Client APK:**
   - Replace `apps/mobile/assets/icon.png`, `adaptive-icon.png`, `splash-icon.png` with the client's 1024×1024 PNGs.
   - Build APK on Expo EAS Free Tier:
     ```powershell
     cd apps/mobile
     npx eas-cli login
     npx eas-cli build -p android --profile preview
     ```

---

## C. Day-to-Day Client Management (Zero Code Edits)

Once deployed, each client owner signs in to their **SaaS Admin Console** (`https://<client-worker>.workers.dev`) to self-manage everything under **Settings & Auth**:
- **Client Brand & App Distribution:** Update Brand Name, Tagline, R2 Logo, and APK Download URL dynamically.
- **Auth & Demo OTP Switch:** Toggle between **Demo Auth (`1234`)** and live **MSG91 / Firebase SMS OTP** anytime.
- **Payments & Support:** Update Merchant UPI ID, Payee Name, WhatsApp Support number, QR code image, and Direct UPI intents.
- **Markets, Rates & Operations:** Add/edit Day & Night markets, adjust game win rates (`10 ka 95`), inspect digit exposure before declaring/correcting results, verify deposit UTR screenshots, reveal/settle withdrawals, post announcements, and audit every admin action.
