-- 二级域名售卖
CREATE TABLE IF NOT EXISTS domain_zones (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  zone        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  price_cents INTEGER NOT NULL DEFAULT 0,
  years       INTEGER NOT NULL DEFAULT 1,
  stock       INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  description TEXT,
  sort        INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS domain_registrations (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  fqdn       TEXT NOT NULL UNIQUE,
  zone_id    INTEGER NOT NULL REFERENCES domain_zones(id),
  prefix     TEXT NOT NULL,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  order_no   TEXT,
  status     TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled')),
  expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO domain_zones (zone, name, price_cents, years, stock, description, sort)
VALUES ('ccwu.cc', 'ccwu.cc 二级域名', 4900, 1, 100, '适合站点、API 与内部服务，注册后即可使用。', 10);
