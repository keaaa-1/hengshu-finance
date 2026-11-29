import { HttpError } from './lib.js';

export function normalizeIpAddresses(input) {
  const raw = Array.isArray(input) ? input : String(input || '').split(/\r?\n|,/);
  const seen = new Set();
  const result = [];
  for (const item of raw) {
    const ip = String(item || '').trim();
    if (!ip) continue;
    if (!/^[0-9a-fA-F:.]+$/.test(ip)) continue;
    if (!ip.includes('.') && !ip.includes(':')) continue;
    if (seen.has(ip)) continue;
    seen.add(ip);
    result.push(ip);
    if (result.length >= 300) break;
  }
  return result;
}

export async function syncProductIps(db, productId, input) {
  const desired = normalizeIpAddresses(input);
  const { results: existing } = await db
    .prepare('SELECT id, ip_address, status FROM product_ips WHERE product_id = ? ORDER BY id ASC')
    .bind(productId)
    .all();
  const existingMap = new Map((existing || []).map((row) => [row.ip_address, row]));
  const desiredSet = new Set(desired);

  // 已分配的 IP 永远保留；未分配的 IP 如果从文本池里删除，则同步删除。
  for (const row of existing || []) {
    if (row.status === 'available' && !desiredSet.has(row.ip_address)) {
      await db.prepare('DELETE FROM product_ips WHERE id = ?').bind(row.id).run();
    }
  }
  for (const ip of desired) {
    if (existingMap.has(ip)) continue;
    await db
      .prepare("INSERT OR IGNORE INTO product_ips (product_id, ip_address, status) VALUES (?, ?, 'available')")
      .bind(productId, ip)
      .run();
  }
  const first = desired[0] || existing?.find((row) => row.status === 'available')?.ip_address || existing?.[0]?.ip_address || '';
  await db.prepare('UPDATE products SET ip_address = ? WHERE id = ?').bind(first, productId).run();
  return { total: desired.length, ip_address: first };
}

export async function getProductIpInfo(db, productId) {
  const { results } = await db
    .prepare(
      `SELECT id, ip_address, status, order_id, service_id, assigned_at
         FROM product_ips WHERE product_id = ? ORDER BY status ASC, id ASC`,
    )
    .bind(productId)
    .all();
  const rows = results || [];
  return {
    ip_addresses: rows.map((row) => row.ip_address),
    ip_rows: rows,
    ip_total: rows.length,
    ip_available: rows.filter((row) => row.status === 'available').length,
  };
}

export async function getIpSummaries(db) {
  const { results } = await db
    .prepare(
      `SELECT product_id,
              COUNT(*) AS total,
              SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS available
         FROM product_ips GROUP BY product_id`,
    )
    .all();
  return new Map(
    (results || []).map((row) => [
      row.product_id,
      { ip_total: row.total, ip_available: row.available || 0 },
    ]),
  );
}

export async function countAvailableIps(db, productId) {
  const row = await db
    .prepare("SELECT COUNT(*) AS n FROM product_ips WHERE product_id = ? AND status = 'available'")
    .bind(productId)
    .first();
  return row?.n || 0;
}

export async function allocateProductIps(db, productId, quantity, orderId) {
  const need = Math.max(1, Number(quantity) || 1);
  const available = await countAvailableIps(db, productId);
  if (available < need) {
    throw new HttpError(`IP 库存不足：需要 ${need} 个，当前可用 ${available} 个，请联系管理员补充 IP 池`, 409);
  }
  const { results } = await db
    .prepare("SELECT id, ip_address FROM product_ips WHERE product_id = ? AND status = 'available' ORDER BY id ASC LIMIT ?")
    .bind(productId, need)
    .all();
  const rows = results || [];
  if (rows.length < need) throw new HttpError('IP 分配失败，请稍后重试', 409);
  for (const row of rows) {
    const updated = await db
      .prepare("UPDATE product_ips SET status = 'assigned', order_id = ?, assigned_at = datetime('now') WHERE id = ? AND status = 'available'")
      .bind(orderId, row.id)
      .run();
    if ((updated.meta?.changes || 0) < 1) throw new HttpError('IP 分配冲突，请重试', 409);
  }
  return rows;
}

export async function attachIpsToService(db, ips, serviceId) {
  for (const ip of ips || []) {
    await db
      .prepare('UPDATE product_ips SET service_id = ? WHERE id = ? AND order_id IS NOT NULL')
      .bind(serviceId, ip.id)
      .run();
  }
}

export async function releaseOrderIps(db, orderId) {
  await db
    .prepare(
      "UPDATE product_ips SET status = 'available', order_id = NULL, service_id = NULL, assigned_at = NULL WHERE order_id = ?",
    )
    .bind(orderId)
    .run();
}

export async function assignIpToService(db, orderId, serviceId) {
  await db
    .prepare('UPDATE product_ips SET service_id = ? WHERE order_id = ?')
    .bind(serviceId, orderId)
    .run();
}
