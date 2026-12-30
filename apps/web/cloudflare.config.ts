import { bindings, defineConfig, triggers } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'satta-matka-app',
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
      DB: bindings.d1({ id: 'a779c29b-0166-43fd-ab4c-63a72791f6ff', name: 'matka-king-db' }),
      ASSETS_BUCKET: bindings.r2({ name: 'matka-king-assets' }),
      JWT_SECRET: bindings.secret(),
      DATA_ENCRYPTION_KEY: bindings.secret(),
      DEMO_ADMIN_PASSWORD: bindings.secret(),
    },
    triggers: [triggers.scheduled({ schedule: '* * * * *' })],
  },
});
