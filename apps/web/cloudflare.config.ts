import { bindings, defineConfig, triggers } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'matka-king-platform',
    compatibilityDate: '2026-12-01',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: './worker/index.ts',
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*', '/health'],
    },
    observability: {
      enabled: true,
      logs: { enabled: true, headSamplingRate: 1 },
      traces: { enabled: true, headSamplingRate: 0.1 },
    },
    env: {
      APP_NAME: bindings.text('MATKA KING'),
      AUTH_MODE: bindings.text('demo'),
      DEMO_OTP_CODE: bindings.text('1234'),
      DEMO_ADMIN_USER: bindings.text('admin'),
      DB: bindings.d1({ id: '00000000-0000-4000-8000-000000000000', name: 'matka-king-db' }),
      ASSETS_BUCKET: bindings.r2({ name: 'matka-king-assets' }),
      JWT_SECRET: bindings.secret(),
      DATA_ENCRYPTION_KEY: bindings.secret(),
      DEMO_ADMIN_PASSWORD: bindings.secret(),
    },
    triggers: [triggers.scheduled({ schedule: '* * * * *' })],
  },
});
