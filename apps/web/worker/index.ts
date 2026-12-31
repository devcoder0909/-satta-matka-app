import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { processPendingPushJobs } from './lib/fcm.ts';
import { adminRoutes } from './routes/admin.ts';
import { authRoutes } from './routes/auth.ts';
import { playerRoutes } from './routes/player.ts';
import { publicRoutes } from './routes/public.ts';
import type { AppHonoEnv } from './types.ts';

const app = new Hono<AppHonoEnv>();

app.use('/api/*', cors({ origin: '*', allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], allowHeaders: ['Content-Type', 'Authorization'] }));

app.use('/api/*', async (c, next) => {
  const start = Date.now();
  await next();
  const durationMs = Date.now() - start;
  c.header('Server-Timing', `worker;dur=${durationMs}`);
  console.log(
    JSON.stringify({
      message: 'api_request',
      method: c.req.method,
      path: new URL(c.req.url).pathname,
      status: c.res.status,
      durationMs,
    })
  );
});

app.get('/health', (c) => c.json({ status: 'ok', app: c.env.APP_NAME || 'MATKA KING' }));

app.route('/api/v1/auth', authRoutes);
app.route('/api/v1/public', publicRoutes);
app.route('/api/v1/player', playerRoutes);
app.route('/api/v1/admin', adminRoutes);

app.onError((err, c) => {
  console.error(JSON.stringify({ message: 'unhandled_worker_error', error: err.message }));
  return c.json({ status: 'error', message: 'Internal server error.' }, 500);
});

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    return app.fetch(request, env, ctx);
  },
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    const fcmJson = (env as unknown as Record<string, string | undefined>).FCM_SERVICE_ACCOUNT_JSON;
    if (fcmJson) {
      ctx.waitUntil(processPendingPushJobs(env.DB, fcmJson));
    }
  },
} satisfies ExportedHandler<Env>;
