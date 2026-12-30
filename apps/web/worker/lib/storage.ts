/**
 * Storage adapter: uses Cloudflare R2 when ASSETS_BUCKET is bound,
 * otherwise stores binary assets cleanly inside D1 SQLite (`stored_assets`)
 * so deployments run 100% free with zero credit card required.
 */

type StorageEnv = {
  DB: D1Database;
  ASSETS_BUCKET?: R2Bucket;
};

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function putStoredAsset(
  env: StorageEnv,
  key: string,
  data: ArrayBuffer | Uint8Array,
  contentType: string
): Promise<void> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (env.ASSETS_BUCKET) {
    await env.ASSETS_BUCKET.put(key, bytes, { httpMetadata: { contentType } });
    return;
  }

  // Keep D1 fallback rows safely under D1's 2 MB per-row limit (base64 adds ~33% overhead)
  if (bytes.byteLength > 1200 * 1024) {
    throw new Error('Image must be under 1.2 MB. Try a smaller or compressed image.');
  }

  const encoded = bytesToBase64(bytes);
  await env.DB.prepare(
    `INSERT INTO stored_assets (asset_key, content_type, data_base64, created_at)
     VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(asset_key) DO UPDATE SET content_type = excluded.content_type, data_base64 = excluded.data_base64, created_at = datetime('now')`
  )
    .bind(key, contentType, encoded)
    .run();
}

export async function getStoredAsset(
  env: StorageEnv,
  key: string,
  cacheControl: string
): Promise<Response | null> {
  if (env.ASSETS_BUCKET) {
    const obj = await env.ASSETS_BUCKET.get(key);
    if (!obj) return null;
    const headers = new Headers();
    obj.writeHttpMetadata(headers);
    headers.set('Cache-Control', cacheControl);
    return new Response(obj.body, { headers });
  }

  const row = await env.DB.prepare('SELECT content_type, data_base64 FROM stored_assets WHERE asset_key = ? LIMIT 1')
    .bind(key)
    .first<{ content_type: string; data_base64: string }>();
  if (!row) return null;

  const bytes = base64ToBytes(row.data_base64);
  const body = new Uint8Array(bytes.byteLength);
  body.set(bytes);
  return new Response(body.buffer, {
    headers: {
      'Content-Type': row.content_type || 'application/octet-stream',
      'Cache-Control': cacheControl,
    },
  });
}

export async function deleteStoredAsset(env: StorageEnv, key: string): Promise<void> {
  const trimmed = key.trim();
  if (!trimmed) return;
  if (env.ASSETS_BUCKET) {
    await env.ASSETS_BUCKET.delete(trimmed);
    return;
  }
  await env.DB.prepare('DELETE FROM stored_assets WHERE asset_key = ?').bind(trimmed).run();
}
