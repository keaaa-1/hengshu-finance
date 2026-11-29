import { int, jsonParse, nowIso } from './lib.js';

function timeoutSignal(ms = 10000) {
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

function joinUrl(base, path) {
  const cleanBase = String(base || '').replace(/\/+$/, '');
  const cleanPath = String(path || '').replace(/^\/+/, '');
  if (!cleanBase) throw new Error('未配置接口地址');
  if (!/^https?:\/\//i.test(cleanBase)) throw new Error('接口地址必须以 http:// 或 https:// 开头');
  return `${cleanBase}/${cleanPath}`;
}

function supplierHeaders(supplier, extra = {}) {
  const headers = {
    Accept: 'application/json',
    'User-Agent': 'Hengshu-Finance/1.0 (+Cloudflare-Workers)',
    ...extra,
  };
  if (supplier.api_key) {
    headers.Authorization = `Bearer ${supplier.api_key}`;
    headers['X-API-KEY'] = supplier.api_key;
  }
  if (supplier.api_secret) headers['X-API-SECRET'] = supplier.api_secret;
  return headers;
}

export async function testSupplier(supplier) {
  if (!supplier.base_url) throw new Error('请先填写接口地址');
  const config = jsonParse(supplier.config_json, {});
  const testPath = config.test_path || '';
  const url = joinUrl(supplier.base_url, testPath);
  const started = Date.now();
  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: supplierHeaders(supplier),
      redirect: 'follow',
      signal: timeoutSignal(int(config.timeout, 8000)),
    });
  } catch (error) {
    throw new Error(`连接失败：${error.name === 'TimeoutError' || error.name === 'AbortError' ? '请求超时' : error.message}`);
  }
  const elapsed = Date.now() - started;
  const text = await response.text().catch(() => '');
  const reachable = response.status < 500;
  return {
    reachable,
    status: response.status,
    elapsed_ms: elapsed,
    message:
      response.status === 401 || response.status === 403
        ? `接口可达（${response.status}），但鉴权未通过，请检查用户名与 API 密钥`
        : reachable
          ? `接口可达（HTTP ${response.status}，${elapsed}ms）`
          : `接口返回 HTTP ${response.status}，请检查地址`,
    preview: text.slice(0, 160),
  };
}

function pickArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  for (const key of ['data', 'products', 'list', 'rows', 'items', 'result']) {
    const value = payload[key];
    if (Array.isArray(value)) return value;
    if (value && typeof value === 'object') {
      for (const nested of ['data', 'list', 'rows', 'items']) {
        if (Array.isArray(value[nested])) return value[nested];
      }
    }
  }
  return [];
}

export async function syncSupplierProducts(db, supplier) {
  if (!supplier.base_url) throw new Error('请先填写接口地址');
  const config = jsonParse(supplier.config_json, {});
  const path = config.product_path || (supplier.type === 'mofang' ? '/api/v1/products' : '/products');
  const url = joinUrl(supplier.base_url, path);
  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: supplierHeaders(supplier),
      signal: timeoutSignal(int(config.timeout, 10000)),
    });
  } catch (error) {
    throw new Error(`同步失败：${error.name === 'TimeoutError' || error.name === 'AbortError' ? '请求超时' : error.message}`);
  }
  const text = await response.text().catch(() => '');
  if (!response.ok) throw new Error(`同步失败：上游返回 HTTP ${response.status}${text ? ` ${text.slice(0, 180)}` : ''}`);
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error('同步失败：上游返回的不是 JSON 数据');
  }
  const products = pickArray(payload);
  if (!products.length) throw new Error('同步完成，但没有解析到商品。请检查上游接口路径与数据结构。');
  let synced = 0;
  for (const item of products.slice(0, 500)) {
    const remoteId = String(item.id ?? item.product_id ?? item.gid ?? '').trim();
    if (!remoteId) continue;
    const name = String(item.name ?? item.product_name ?? item.title ?? `上游商品 ${remoteId}`).slice(0, 200);
    const groupName = String(item.group_name ?? item.group?.name ?? item.group ?? '').slice(0, 120);
    const priceCents = Number.isFinite(Number(item.price_cents))
      ? int(item.price_cents)
      : Math.round(Number(item.price || item.monthly_price || 0) * 100);
    await db
      .prepare(
        `INSERT INTO upstream_products (supplier_id, remote_id, name, group_name, price_cents, raw_json, synced_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (supplier_id, remote_id)
         DO UPDATE SET name = excluded.name, group_name = excluded.group_name,
                       price_cents = excluded.price_cents, raw_json = excluded.raw_json,
                       synced_at = excluded.synced_at`,
      )
      .bind(supplier.id, remoteId, name, groupName, priceCents, JSON.stringify(item).slice(0, 20000), nowIso())
      .run();
    synced += 1;
  }
  await db
    .prepare("UPDATE suppliers SET last_sync_at = datetime('now') WHERE id = ?")
    .bind(supplier.id)
    .run();
  return { synced, total: products.length, message: `已同步 ${synced} 个上游商品` };
}

export async function pushOrderToSupplier(supplier, order) {
  const config = jsonParse(supplier.config_json, {});
  const path = config.order_path || (supplier.type === 'mofang' ? '/api/v1/orders' : '/orders');
  const url = joinUrl(supplier.base_url, path);
  const payload = {
    downstream_order_no: order.order_no,
    product_id: order.product_id,
    product_name: order.product_name,
    quantity: order.quantity,
    cycle: { unit: order.cycle_unit, qty: order.cycle_qty },
    amount_cents: order.total_cents,
    config: jsonParse(order.config_json, []),
    customer: { name: order.customer_name, email: order.customer_email },
  };
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: supplierHeaders(supplier, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
      signal: timeoutSignal(int(config.timeout, 10000)),
    });
  } catch (error) {
    throw new Error(`推送失败：${error.name === 'TimeoutError' || error.name === 'AbortError' ? '请求超时' : error.message}`);
  }
  const text = await response.text().catch(() => '');
  if (!response.ok) throw new Error(`推送失败：上游返回 HTTP ${response.status}${text ? ` ${text.slice(0, 180)}` : ''}`);
  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text.slice(0, 300) };
  }
  return { message: '订单已推送至上游', data };
}
