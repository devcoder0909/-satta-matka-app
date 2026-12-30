-- Card-free asset storage fallback (used automatically when R2 ASSETS_BUCKET is not bound)
CREATE TABLE IF NOT EXISTS stored_assets (
  asset_key TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
