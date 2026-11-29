-- 演示环境补充：多 IP 池与控制权限。
-- 0003 / 0004 已包含同等逻辑；本迁移也用于已经执行过旧版本迁移的远程数据库。
INSERT OR IGNORE INTO product_ips (product_id, ip_address, status)
SELECT id, '203.0.113.' || (200 + id), 'available' FROM products;

INSERT OR IGNORE INTO product_ips (product_id, ip_address, status)
SELECT id, '198.51.100.' || (200 + id), 'available' FROM products;

UPDATE product_ips
   SET status = 'assigned',
       order_id = (SELECT s.order_id FROM services s WHERE s.product_id = product_ips.product_id AND instr(s.ip_address, product_ips.ip_address) > 0 LIMIT 1),
       service_id = (SELECT s.id FROM services s WHERE s.product_id = product_ips.product_id AND instr(s.ip_address, product_ips.ip_address) > 0 LIMIT 1),
       assigned_at = COALESCE(assigned_at, datetime('now'))
 WHERE EXISTS (SELECT 1 FROM services s WHERE s.product_id = product_ips.product_id AND instr(s.ip_address, product_ips.ip_address) > 0);

UPDATE products SET allow_reboot = 1, allow_command = 1 WHERE kind = 'cloud';

UPDATE services
   SET allow_reboot = 1, allow_command = 1
 WHERE product_id IN (SELECT id FROM products WHERE kind = 'cloud');
