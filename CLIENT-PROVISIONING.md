# Deployment & Instance Provisioning Guide

This platform supports repeatable setup of isolated environments—each with its own Android package ID, Cloudflare Worker API, D1 SQLite database, R2 storage bucket, and Admin Console—at **$0/month initial cost**.

---

## 1. Exporting a Clean Source Archive

Always generate clean deployment archives from Git so local `.dev.vars`, `.cloudflare/state`, and `node_modules/` are never bundled:

```powershell
git archive --format=zip --output=matka-platform-source.zip HEAD
```

Included in the archive:
- Shared domain rules and Zod validation package (`packages/shared`)
- Cloudflare Worker API + React Admin Console (`apps/web`)
- React Native Expo Android client (`apps/mobile`)
- D1 schema migrations and market chart seeds (`apps/web/migrations/`)
- Automated instance setup CLI (`scripts/setup-client.mjs`) and deployment guide (`DEPLOYMENT.md`)

---

## 2. Provisioning a New Instance

Use separate Cloudflare resources (or account) and a unique Android application ID (`com.<slug>.app`) for each environment.

1. **Apply Instance Brand & Config (`npm run setup:client`):**
   ```powershell
   npm run setup:client -- --name "MATKA KING" --slug matka-king --api-url https://matka-king-platform.example.workers.dev --upi matkaking@upi --whatsapp 919876543210
   ```
   This updates:
   - `clients/<slug>.json`
   - `apps/mobile/app.json` (`name`, `slug`, `scheme`, `android.package`, `apiUrl`)
   - `packages/shared/src/tokens.ts` (`brandName`, `brandTagline`, `packageName`)
   - `apps/web/cloudflare.config.ts` (`worker.name`, `APP_NAME`, `AUTH_MODE`, `DB`, `ASSETS_BUCKET`)
   - `apps/web/index.html` (Console title)
   - `apps/web/migrations/0003_client_brand.sql` (D1 initial brand, auth mode, and UPI settings)

2. **Create Cloudflare D1 Database & R2 Bucket:**
   ```powershell
   cd apps/web
   npx cf auth login
   npx cf d1 create --name <slug>-db
   npx cf r2 buckets create --name <slug>-assets
   ```
   Bind the created D1 UUID and run migrations:
   ```powershell
   npm run setup:client -- --config clients/<slug>.json --db-id <D1_UUID>
   cd apps/web
   npx cf d1 migrations apply <D1_UUID>
   ```

3. **Configure Production Secrets & Deploy:**
   ```powershell
   npx wrangler secret put JWT_SECRET --name <slug>-platform
   npx wrangler secret put DATA_ENCRYPTION_KEY --name <slug>-platform
   npx wrangler secret put DEMO_ADMIN_PASSWORD --name <slug>-platform
   npm run deploy
   ```

4. **Build Android `.apk` via Expo EAS:**
   - Replace `apps/mobile/assets/{icon,adaptive-icon,splash-icon}.png` if customizing launcher icons for the instance.
   - Build the `.apk`:
     ```powershell
     cd apps/mobile
     npx eas-cli login
     npx eas-cli build -p android --profile preview
     ```

---

## 3. Ongoing Administration

All operational settings can be updated live in the deployed **Admin Console → Settings & Auth** without redeploying code:
- **Application Branding & APK Distribution:** Title, tagline, logo asset, and `.apk` download URL.
- **Authentication Mode:** Switch between Demo OTP (`1234`) and live MSG91 / Firebase Phone OTP.
- **Payments & Limits:** Merchant UPI ID, payee display name, WhatsApp support contact, QR code, and withdrawal thresholds.
- **Markets & Settlement:** Manage schedules, win rates, digit exposure, result declaration/correction, and announcements.
