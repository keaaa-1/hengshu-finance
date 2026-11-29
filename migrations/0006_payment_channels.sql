-- 后台可配置支付接口：演示 / 易支付 / 官方接口 / MPay
CREATE TABLE IF NOT EXISTS payment_channels (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  code       TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  type       TEXT NOT NULL CHECK (type IN ('demo', 'yipay', 'official', 'mpay')),
  config_json TEXT NOT NULL DEFAULT '{}',
  enabled    INTEGER NOT NULL DEFAULT 0,
  sort       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO payment_channels (code, name, type, config_json, enabled, sort) VALUES
  ('demo', '演示支付', 'demo', '{}', 1, 10),
  ('yipay', '易支付', 'yipay', '{"gateway_url":"","merchant_id":"","api_key":"","pay_type":"alipay","sign_type":"MD5"}', 0, 20),
  ('official', '官方接口', 'official', '{"gateway_url":"","app_id":"","merchant_id":"","private_key":"","public_key":"","pay_type":"alipay"}', 0, 30),
  ('mpay', 'MPay', 'mpay', '{"gateway_url":"","merchant_id":"","api_key":"","pay_type":"alipay","sign_type":"SHA256"}', 0, 40);
