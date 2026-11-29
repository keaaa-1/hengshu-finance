-- 衡枢财务系统 · Cloudflare D1 schema
-- 金额一律使用“分”存储，避免浮点误差。
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,
  email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  phone         TEXT,
  password_hash TEXT    NOT NULL,
  role          TEXT    NOT NULL DEFAULT 'customer' CHECK (role IN ('admin', 'customer')),
  status        TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  balance_cents INTEGER NOT NULL DEFAULT 0,
  company       TEXT,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT    NOT NULL UNIQUE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT    NOT NULL,
  user_agent TEXT,
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS groups (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  parent_id   INTEGER REFERENCES groups(id) ON DELETE CASCADE,
  name        TEXT    NOT NULL,
  slug        TEXT    NOT NULL UNIQUE,
  description TEXT,
  icon        TEXT    NOT NULL DEFAULT 'cloud',
  sort        INTEGER NOT NULL DEFAULT 0,
  visible     INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_groups_parent ON groups(parent_id);

CREATE TABLE IF NOT EXISTS suppliers (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT    NOT NULL,
  direction      TEXT    NOT NULL DEFAULT 'upstream' CHECK (direction IN ('upstream', 'downstream')),
  type           TEXT    NOT NULL DEFAULT 'mofang' CHECK (type IN ('mofang', 'custom')),
  base_url       TEXT,
  username       TEXT,
  api_key        TEXT,
  api_secret     TEXT,
  auto_provision INTEGER NOT NULL DEFAULT 0,
  markup_percent REAL    NOT NULL DEFAULT 0,
  status         TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  balance_cents  INTEGER NOT NULL DEFAULT 0,
  config_json    TEXT    NOT NULL DEFAULT '{}',
  last_sync_at   TEXT,
  last_test_at   TEXT,
  created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id        INTEGER REFERENCES groups(id) ON DELETE SET NULL,
  supplier_id     INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
  name            TEXT    NOT NULL,
  slug            TEXT    NOT NULL UNIQUE,
  kind            TEXT    NOT NULL DEFAULT 'cloud' CHECK (kind IN ('cloud', 'vhost', 'dedicated')),
  summary         TEXT,
  description     TEXT,
  ip_address      TEXT,
  location        TEXT,
  specs_json      TEXT    NOT NULL DEFAULT '{}',
  allow_config    INTEGER NOT NULL DEFAULT 0,
  config_json     TEXT    NOT NULL DEFAULT '[]',
  cycles_json     TEXT    NOT NULL DEFAULT '[]',
  price_cents     INTEGER NOT NULL DEFAULT 0,
  setup_fee_cents INTEGER NOT NULL DEFAULT 0,
  stock           INTEGER NOT NULL DEFAULT 0,
  status          TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'draft', 'sold_out')),
  featured        INTEGER NOT NULL DEFAULT 0,
  sort            INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_products_group ON products(group_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);

CREATE TABLE IF NOT EXISTS coupons (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  code          TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT    NOT NULL,
  type          TEXT    NOT NULL DEFAULT 'percent' CHECK (type IN ('percent', 'fixed')),
  value         INTEGER NOT NULL DEFAULT 0,
  min_total     INTEGER NOT NULL DEFAULT 0,
  max_uses      INTEGER NOT NULL DEFAULT 0,
  used_count    INTEGER NOT NULL DEFAULT 0,
  per_user      INTEGER NOT NULL DEFAULT 1,
  scope_type    TEXT    NOT NULL DEFAULT 'all' CHECK (scope_type IN ('all', 'group', 'product')),
  scope_id      INTEGER,
  starts_at     TEXT,
  expires_at    TEXT,
  status        TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled', 'expired')),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS campaigns (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,
  banner        TEXT,
  description   TEXT,
  type          TEXT    NOT NULL DEFAULT 'percent' CHECK (type IN ('percent', 'fixed')),
  value         INTEGER NOT NULL DEFAULT 0,
  min_total     INTEGER NOT NULL DEFAULT 0,
  starts_at     TEXT,
  ends_at       TEXT,
  stackable     INTEGER NOT NULL DEFAULT 0,
  status        TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled', 'ended')),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no              TEXT    NOT NULL UNIQUE,
  user_id               INTEGER NOT NULL REFERENCES users(id),
  product_id            INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name          TEXT    NOT NULL,
  cycle_unit            TEXT    NOT NULL DEFAULT 'month',
  cycle_qty             INTEGER NOT NULL DEFAULT 1,
  quantity              INTEGER NOT NULL DEFAULT 1,
  unit_price_cents      INTEGER NOT NULL DEFAULT 0,
  subtotal_cents        INTEGER NOT NULL DEFAULT 0,
  addon_cents           INTEGER NOT NULL DEFAULT 0,
  campaign_discount     INTEGER NOT NULL DEFAULT 0,
  coupon_discount       INTEGER NOT NULL DEFAULT 0,
  discount_cents        INTEGER NOT NULL DEFAULT 0,
  total_cents           INTEGER NOT NULL DEFAULT 0,
  coupon_code           TEXT,
  config_json           TEXT    NOT NULL DEFAULT '[]',
  specs_json            TEXT    NOT NULL DEFAULT '{}',
  ip_address            TEXT,
  status                TEXT    NOT NULL DEFAULT 'pending_payment'
                        CHECK (status IN ('pending_payment', 'paid', 'provisioning', 'active', 'cancelled', 'refunded')),
  payment_method        TEXT,
  paid_at               TEXT,
  expires_at            TEXT,
  note                  TEXT,
  created_at            TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at            TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS invoices (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_no    TEXT    NOT NULL UNIQUE,
  order_id      INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  user_id       INTEGER NOT NULL REFERENCES users(id),
  title         TEXT,
  amount_cents  INTEGER NOT NULL DEFAULT 0,
  status        TEXT    NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'paid', 'refunded')),
  issued_at     TEXT    NOT NULL DEFAULT (datetime('now')),
  paid_at       TEXT
);
CREATE INDEX IF NOT EXISTS idx_invoices_user ON invoices(user_id);

CREATE TABLE IF NOT EXISTS services (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  service_no  TEXT    NOT NULL UNIQUE,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  order_id    INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  product_id  INTEGER REFERENCES products(id) ON DELETE SET NULL,
  name        TEXT    NOT NULL,
  ip_address  TEXT,
  specs_json  TEXT    NOT NULL DEFAULT '{}',
  config_json TEXT    NOT NULL DEFAULT '[]',
  cycle_unit  TEXT    NOT NULL DEFAULT 'month',
  cycle_qty   INTEGER NOT NULL DEFAULT 1,
  status      TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'suspended', 'expired')),
  auto_renew  INTEGER NOT NULL DEFAULT 1,
  expires_at  TEXT,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_services_user ON services(user_id);

CREATE TABLE IF NOT EXISTS templates (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type        TEXT    NOT NULL CHECK (type IN ('site', 'email', 'sms', 'machine')),
  code        TEXT    NOT NULL UNIQUE,
  name        TEXT    NOT NULL,
  subject     TEXT,
  content     TEXT,
  config_json TEXT    NOT NULL DEFAULT '{}',
  is_default  INTEGER NOT NULL DEFAULT 0,
  status      TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  channel       TEXT    NOT NULL CHECK (channel IN ('email', 'sms')),
  recipient     TEXT    NOT NULL,
  subject       TEXT,
  body          TEXT,
  template_code TEXT,
  provider      TEXT,
  status        TEXT    NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed', 'skipped')),
  error         TEXT,
  related_order TEXT,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  sent_at       TEXT
);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER,
  actor       TEXT,
  action      TEXT    NOT NULL,
  target_type TEXT,
  target_id   TEXT,
  detail      TEXT,
  ip          TEXT,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);

CREATE TABLE IF NOT EXISTS upstream_products (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  supplier_id    INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
  remote_id      TEXT    NOT NULL,
  name           TEXT    NOT NULL,
  group_name     TEXT,
  price_cents    INTEGER NOT NULL DEFAULT 0,
  raw_json       TEXT    NOT NULL DEFAULT '{}',
  synced_at      TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (supplier_id, remote_id)
);
