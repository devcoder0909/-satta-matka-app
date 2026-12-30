interface ServiceAccountJson {
  type: string;
  project_id: string;
  client_email: string;
  private_key: string;
}

const encoder = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const clean = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

async function getFcmAccessToken(sa: ServiceAccountJson): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(encoder.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const claim = b64url(
    encoder.encode(
      JSON.stringify({
        iss: sa.client_email,
        scope: 'https://www.googleapis.com/auth/firebase.messaging',
        aud: 'https://oauth2.googleapis.com/token',
        iat: now,
        exp: now + 3600,
      })
    )
  );
  const signingInput = `${header}.${claim}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, encoder.encode(signingInput)));
  const jwt = `${signingInput}.${b64url(sig)}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  if (!res.ok) throw new Error(`FCM token error: ${res.status}`);
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) throw new Error('Missing FCM access_token');
  return data.access_token;
}

export async function processPendingPushJobs(db: D1Database, fcmJsonRaw?: string): Promise<number> {
  if (!fcmJsonRaw) return 0;
  let sa: ServiceAccountJson;
  try {
    sa = JSON.parse(fcmJsonRaw) as ServiceAccountJson;
    if (sa.type !== 'service_account' || !sa.project_id || !sa.private_key || !sa.client_email) return 0;
  } catch {
    return 0;
  }

  const now = Math.floor(Date.now() / 1000);
  const { results } = await db
    .prepare(
      `SELECT j.id AS job_id, j.attempts, n.id AS event_id, n.kind, n.title, n.message, d.id AS device_id, d.token
       FROM result_push_jobs j
       INNER JOIN result_notifications n ON n.id = j.event_id
       INNER JOIN native_devices d ON d.id = j.device_id
       WHERE j.status = 'pending' AND j.available_at <= ? AND d.enabled = 1
       ORDER BY j.id ASC LIMIT 25`
    )
    .bind(now)
    .all<{
      job_id: number;
      attempts: number;
      event_id: number;
      kind: string;
      title: string;
      message: string;
      device_id: number;
      token: string;
    }>();

  if (!results.length) return 0;

  let accessToken: string;
  try {
    accessToken = await getFcmAccessToken(sa);
  } catch (err) {
    console.error(JSON.stringify({ message: 'fcm auth failed', error: err instanceof Error ? err.message : String(err) }));
    return 0;
  }

  let processed = 0;
  for (const job of results) {
    try {
      const resp = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            token: job.token,
            notification: { title: job.title, body: job.message },
            data: { event_id: String(job.event_id), type: job.kind === 'win' ? 'winnings' : 'results' },
            android: {
              priority: 'HIGH',
              notification: {
                channel_id: job.kind === 'win' ? 'channel_winnings' : 'channel_market_results',
                color: '#C31E26',
              },
            },
          },
        }),
      });

      if (resp.ok) {
        await db.prepare("UPDATE result_push_jobs SET status = 'sent' WHERE id = ?").bind(job.job_id).run();
        processed++;
      } else if (resp.status === 404 || resp.status === 400) {
        await db.batch([
          db.prepare("UPDATE result_push_jobs SET status = 'failed' WHERE id = ?").bind(job.job_id),
          db.prepare('UPDATE native_devices SET enabled = 0 WHERE id = ?').bind(job.device_id),
        ]);
      } else {
        const nextAttempts = job.attempts + 1;
        await db
          .prepare('UPDATE result_push_jobs SET status = ?, attempts = ?, available_at = ? WHERE id = ?')
          .bind(nextAttempts >= 5 ? 'failed' : 'pending', nextAttempts, now + 60 * nextAttempts, job.job_id)
          .run();
      }
    } catch {
      const nextAttempts = job.attempts + 1;
      await db
        .prepare('UPDATE result_push_jobs SET attempts = ?, available_at = ? WHERE id = ?')
        .bind(nextAttempts, now + 60 * nextAttempts, job.job_id)
        .run();
    }
  }
  return processed;
}
