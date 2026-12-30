import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      args[key] = 'true';
    } else {
      args[key] = next;
      i++;
    }
  }
  return args;
}

function slugify(input) {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function sqlEscape(val) {
  return String(val).replace(/'/g, "''");
}

function validateConfig(cfg) {
  if (!cfg.clientName || cfg.clientName.trim().length < 2) {
    throw new Error('clientName must be at least 2 characters.');
  }
  if (!/^[a-z][a-z0-9-]{1,31}$/.test(cfg.slug)) {
    throw new Error(`Invalid slug "${cfg.slug}". Use lowercase letters, digits, and hyphens.`);
  }
  if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){1,4}$/.test(cfg.androidPackage)) {
    throw new Error(`Invalid Android package ID "${cfg.androidPackage}". Example: com.royalmatka.app`);
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(cfg.d1DatabaseId)) {
    throw new Error(`Invalid D1 UUID v4 "${cfg.d1DatabaseId}".`);
  }
  if (!/^https?:\/\/.+/.test(cfg.apiUrl)) {
    throw new Error(`Invalid apiUrl "${cfg.apiUrl}". Must start with http:// or https://`);
  }
  if (!['demo', 'msg91', 'firebase'].includes(cfg.authMode)) {
    throw new Error(`Invalid authMode "${cfg.authMode}". Expected demo | msg91 | firebase.`);
  }
}

async function promptConfig(base) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const ask = async (label, fallback) => {
      const answer = (await rl.question(`${label} [${fallback}]: `)).trim();
      return answer || fallback;
    };

    const clientName = (await ask('Client Brand Name (e.g. ROYAL MATKA)', base.clientName)).toUpperCase();
    const defaultSlug = slugify(clientName) || base.slug;
    const slug = await ask('Project Slug (lowercase)', defaultSlug);
    const tagline = await ask('Tagline', base.tagline);
    const pkgSlug = slug.replace(/-/g, '');
    const androidPackage = await ask('Android Package ID', `com.${pkgSlug}.app`);
    const scheme = await ask('Deep-Link URL Scheme', pkgSlug);
    const workerName = await ask('Cloudflare Worker Name', `${slug}-platform`);
    const d1DatabaseName = await ask('Cloudflare D1 DB Name', `${slug}-db`);
    const d1DatabaseId = await ask('Cloudflare D1 UUID (leave default until cf d1 create)', base.d1DatabaseId);
    const r2BucketName = await ask('Cloudflare R2 Bucket Name', `${slug}-assets`);
    const apiUrl = await ask('Deployed Worker API URL', base.apiUrl);
    const authMode = await ask('Auth Mode (demo | msg91 | firebase)', base.authMode);
    const upiId = await ask('Merchant UPI ID', `${pkgSlug}@upi`);
    const payeeName = await ask('UPI Payee Display Name', clientName);
    const supportWhatsapp = await ask('Support WhatsApp (digits w/ country code)', base.supportWhatsapp);
    const apkUrl = await ask('Optional Public APK Download URL', base.apkUrl || '');

    return {
      clientName,
      slug,
      tagline,
      androidPackage,
      scheme,
      workerName,
      d1DatabaseName,
      d1DatabaseId,
      r2BucketName,
      apiUrl,
      authMode,
      upiId,
      payeeName,
      supportWhatsapp,
      apkUrl,
    };
  } finally {
    rl.close();
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const defaultPath = path.join(rootDir, 'clients', 'matka-king.json');
  const base = JSON.parse(fs.readFileSync(defaultPath, 'utf8'));

  let cfg = { ...base };
  if (args.config) {
    const cfgPath = path.resolve(rootDir, args.config);
    cfg = { ...cfg, ...JSON.parse(fs.readFileSync(cfgPath, 'utf8')) };
  }

  const hasDirectFlags = Boolean(args.name || args.slug || args.package || args.worker || args['api-url']);
  if (args.name) cfg.clientName = args.name.toUpperCase();
  if (args.slug) cfg.slug = slugify(args.slug);
  else if (args.name && !args.config) cfg.slug = slugify(args.name);
  if (args.tagline) cfg.tagline = args.tagline;
  if (args.package) cfg.androidPackage = args.package;
  else if ((args.name || args.slug) && !args.config) cfg.androidPackage = `com.${cfg.slug.replace(/-/g, '')}.app`;
  if (args.scheme) cfg.scheme = args.scheme;
  else if ((args.name || args.slug) && !args.config) cfg.scheme = cfg.slug.replace(/-/g, '');
  if (args.worker) cfg.workerName = args.worker;
  else if ((args.name || args.slug) && !args.config) cfg.workerName = `${cfg.slug}-platform`;
  if (args['db-name']) cfg.d1DatabaseName = args['db-name'];
  else if ((args.name || args.slug) && !args.config) cfg.d1DatabaseName = `${cfg.slug}-db`;
  if (args['db-id']) cfg.d1DatabaseId = args['db-id'];
  if (args.bucket) cfg.r2BucketName = args.bucket;
  else if ((args.name || args.slug) && !args.config) cfg.r2BucketName = `${cfg.slug}-assets`;
  if (args['api-url']) cfg.apiUrl = args['api-url'].replace(/\/+$/, '');
  if (args['auth-mode']) cfg.authMode = args['auth-mode'];
  if (args.upi) cfg.upiId = args.upi;
  if (args.payee) cfg.payeeName = args.payee;
  if (args.whatsapp) cfg.supportWhatsapp = args.whatsapp;
  if (args['apk-url']) cfg.apkUrl = args['apk-url'];

  if (!args.config && !hasDirectFlags && !args['non-interactive']) {
    cfg = await promptConfig(cfg);
  }

  validateConfig(cfg);

  // 1. Save reproducible client profile
  const savedProfilePath = path.join(rootDir, 'clients', `${cfg.slug}.json`);
  fs.writeFileSync(savedProfilePath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');

  // 2. Update apps/mobile/app.json
  const appJsonPath = path.join(rootDir, 'apps', 'mobile', 'app.json');
  const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
  appJson.expo.name = cfg.clientName;
  appJson.expo.slug = cfg.slug;
  appJson.expo.scheme = cfg.scheme;
  appJson.expo.android.package = cfg.androidPackage;
  appJson.expo.extra = { ...(appJson.expo.extra || {}), apiUrl: cfg.apiUrl };
  fs.writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`, 'utf8');

  // 3. Update packages/shared/src/tokens.ts brand identity fields
  const tokensPath = path.join(rootDir, 'packages', 'shared', 'src', 'tokens.ts');
  let tokensSrc = fs.readFileSync(tokensPath, 'utf8');
  tokensSrc = tokensSrc
    .replace(/brandName:\s*'[^']*'/, `brandName: '${cfg.clientName.replace(/'/g, "\\'")}'`)
    .replace(/brandTagline:\s*'[^']*'/, `brandTagline: '${cfg.tagline.replace(/'/g, "\\'")}'`)
    .replace(/packageName:\s*'[^']*'/, `packageName: '${cfg.androidPackage.replace(/'/g, "\\'")}'`);
  fs.writeFileSync(tokensPath, tokensSrc, 'utf8');

  // 4. Update apps/web/cloudflare.config.ts
  const cfCfgPath = path.join(rootDir, 'apps', 'web', 'cloudflare.config.ts');
  let cfCfg = fs.readFileSync(cfCfgPath, 'utf8');
  cfCfg = cfCfg
    .replace(/name:\s*'[^']*'/, `name: '${cfg.workerName}'`)
    .replace(/APP_NAME:\s*bindings\.text\('[^']*'\)/, `APP_NAME: bindings.text('${cfg.clientName.replace(/'/g, "\\'")}')`)
    .replace(/AUTH_MODE:\s*bindings\.text\('[^']*'\)/, `AUTH_MODE: bindings.text('${cfg.authMode}')`)
    .replace(/DB:\s*bindings\.d1\(\{[^}]*\}\)/, `DB: bindings.d1({ id: '${cfg.d1DatabaseId}', name: '${cfg.d1DatabaseName}' })`)
    .replace(/ASSETS_BUCKET:\s*bindings\.r2\(\{[^}]*\}\)/, `ASSETS_BUCKET: bindings.r2({ name: '${cfg.r2BucketName}' })`);
  fs.writeFileSync(cfCfgPath, cfCfg, 'utf8');

  // 5. Update apps/web/index.html title
  const indexHtmlPath = path.join(rootDir, 'apps', 'web', 'index.html');
  let indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  indexHtml = indexHtml.replace(/<title>[^<]*<\/title>/, `<title>${cfg.clientName} | Admin Console &amp; Platform</title>`);
  fs.writeFileSync(indexHtmlPath, indexHtml, 'utf8');

  // 6. Generate idempotent client seed migration 0003_client_brand.sql
  const brandJson = sqlEscape(
    JSON.stringify({
      brandName: cfg.clientName,
      tagline: cfg.tagline,
      brandColor: '#A8C7FA',
      logoKey: '',
      apkUrl: cfg.apkUrl || '',
    })
  );
  const authJson = sqlEscape(
    JSON.stringify({
      mode: cfg.authMode,
      otpEnabled: true,
      demoCodeHint: '1234',
    })
  );
  const paymentJson = sqlEscape(
    JSON.stringify({
      upiId: cfg.upiId,
      payeeName: cfg.payeeName,
      whatsapp: cfg.supportWhatsapp,
      directUpiEnabled: true,
      qrKey: '',
    })
  );
  const migrationSql = `-- Auto-generated by scripts/setup-client.mjs for ${cfg.clientName} (${cfg.slug})
INSERT INTO system_settings (setting_key, setting_value, updated_at)
VALUES ('brand_config', '${brandJson}', datetime('now'))
ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now');

INSERT INTO system_settings (setting_key, setting_value, updated_at)
VALUES ('auth_config', '${authJson}', datetime('now'))
ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now');

INSERT INTO system_settings (setting_key, setting_value, updated_at)
VALUES ('payment_config', '${paymentJson}', datetime('now'))
ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now');
`;
  const migPath = path.join(rootDir, 'apps', 'web', 'migrations', '0003_client_brand.sql');
  fs.writeFileSync(migPath, migrationSql, 'utf8');

  console.log(`\nProvisioned instance configuration for "${cfg.clientName}" (${cfg.slug}):`);
  console.log(`- Profile saved:      clients/${cfg.slug}.json`);
  console.log(`- Android app config: apps/mobile/app.json (${cfg.androidPackage})`);
  console.log(`- Cloudflare Worker:  apps/web/cloudflare.config.ts (${cfg.workerName})`);
  console.log(`- D1 brand migration: apps/web/migrations/0003_client_brand.sql`);
  console.log('\nNext deployment steps for this client:');
  console.log(`1. cd apps/web && npx cf d1 create --name ${cfg.d1DatabaseName}`);
  console.log(`2. npx cf r2 buckets create --name ${cfg.r2BucketName}`);
  console.log(`3. Paste D1 UUID into clients/${cfg.slug}.json and re-run setup:client --config clients/${cfg.slug}.json`);
  console.log(`4. npx cf d1 migrations apply <D1_UUID>`);
  console.log(`5. npm run build:web && npx cf deploy --prebuilt --secrets-file .dev.vars`);
  console.log(`6. cd ../mobile && npx eas-cli build -p android --profile preview\n`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
