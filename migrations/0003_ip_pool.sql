-- 多 IP 池：一台机器可以维护多个公网 IP，支付时按数量分配。
CREATE TABLE IF NOT EXISTS product_ips (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  ip_address  TEXT    NOT NULL,
  status      TEXT    NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'assigned')),
  order_id    INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  service_id  INTEGER REFERENCES services(id) ON DELETE SET NULL,
  assigned_at TEXT,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (product_id, ip_address)
);

CREATE INDEX IF NOT EXISTS idx_product_ips_product ON product_ips(product_id, status);
CREATE INDEX IF NOT EXISTS idx_product_ips_order ON product_ips(order_id);

-- 兼容旧数据：把原有单个 IP 放入 IP 池。
INSERT OR IGNORE INTO product_ips (product_id, ip_address, status)
SELECT id, ip_address, 'available'
  FROM products
 WHERE ip_address IS NOT NULL AND TRIM(ip_address) <> '';

-- 演示额外 IP，方便测试多 IP 池（正式环境请在后台按库存补充）。
INSERT OR IGNORE INTO product_ips (product_id, ip_address, status)
SELECT id, '203.0.113.' || (200 + id), 'available' FROM products;

INSERT OR IGNORE INTO product_ips (product_id, ip_address, status)
SELECT id, '198.51.100.' || (200 + id), 'available' FROM products;

-- 已交付的演示服务占用对应 IP，避免重复分配。
UPDATE product_ips
   SET status = 'assigned',
       order_id = (SELECT s.order_id FROM services s WHERE s.product_id = product_ips.product_id AND instr(s.ip_address, product_ips.ip_address) > 0 LIMIT 1),
       service_id = (SELECT s.id FROM services s WHERE s.product_id = product_ips.product_id AND instr(s.ip_address, product_ips.ip_address) > 0 LIMIT 1),
       assigned_at = datetime('now')
 WHERE EXISTS (SELECT 1 FROM services s WHERE s.product_id = product_ips.product_id AND instr(s.ip_address, product_ips.ip_address) > 0);
