import {
  HttpError,
  addDuration,
  addMinutes,
  formatMoney,
  invoiceNo,
  jsonParse,
  ok,
  orderNo,
  readJson,
  str,
} from './lib.js';
import { requireUser, requireAdmin } from './auth.js';

const PREFIX_RE = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
const RESERVED = new Set(['www', 'mail', 'api', 'admin', 'smtp', 'ns', 'dns', 'ftp', 'cdn', 'app']);

export async function handleDomains(request, db, url, path) {
  const method = request.method.toUpperCase();
  if (path === '/api/domains' && method === 'GET') return publicZones(db);
  if (path === '/api/domains/register' && method === 'POST') return registerDomain(db, request);
  return null;
}

export async function handleDomainsAdmin(request, db, user, path) {
  const sub = path.slice('/api/admin'.length);
  const method = request.method.toUpperCase();
  if (sub === '/domains' && method === 'GET') return adminZones(db);
  if (sub === '/domains' && method === 'POST') return createZone(db, request, user);
  const zoneId = sub.match(/^\/domains\/(\d+)$/)?.[1];
  if (zoneId && method === 'PUT') return updateZone(db, request, user, Number(zoneId));
  if (zoneId && method === 'DELETE') return deleteZone(db, request, user, Number(zoneId));
  if (sub === '/domains/registrations' && method === 'GET') {
    const { results } = await db
      .prepare(
        `SELECT r.*, u.name AS user_name, u.email AS user_email
           FROM domain_registrations r LEFT JOIN users u ON u.id = r.user_id
          ORDER BY r.id DESC LIMIT 200`,
      )
      .all();
    return ok({ registrations: results || [] });
  }
  return null;
}

async function publicZones(db) {
  const { results } = await db
    .prepare("SELECT id, zone, name, price_cents, years, stock, description FROM domain_zones WHERE status = 'active' ORDER BY sort ASC, id ASC")
    .all();
  return ok({ zones: results || [] });
}

async function adminZones(db) {
  const [zones, registrations] = await Promise.all([
    db.prepare('SELECT * FROM domain_zones ORDER BY sort ASC, id ASC').all(),
    db.prepare('SELECT COUNT(*) AS n FROM domain_registrations').first(),
  ]);
  return ok({ zones: zones.results || [], registrations: registrations?.n || 0 });
}

function zoneInput(body) {
  const zone = str(body.zone, 120).toLowerCase().replace(/^\.+|\.+$/g, '');
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(zone)) throw new HttpError('域名后缀格式不正确，例如 ccwu.cc', 422);
  return {
    zone,
    name: str(body.name, 80) || `${zone} 二级域名`,
    price_cents: Math.max(0, Number(body.price_cents || 0)),
    years: Math.max(1, Number(body.years || 1)),
    stock: Math.max(0, Number(body.stock || 0)),
    status: body.status === 'disabled' ? 'disabled' : 'active',
    description: str(body.description, 300) || null,
    sort: Number(body.sort || 0),
  };
}

async function createZone(db, request, user) {
  const data = zoneInput(await readJson(request));
  try {
    const result = await db
      .prepare('INSERT INTO domain_zones (zone, name, price_cents, years, stock, status, description, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(data.zone, data.name, data.price_cents, data.years, data.stock, data.status, data.description, data.sort)
      .run();
    return ok({ id: result.meta.last_row_id }, 201);
  } catch (error) {
    if (String(error.message).includes('UNIQUE')) throw new HttpError('该域名后缀已存在', 409);
    throw error;
  }
}

async function updateZone(db, request, user, id) {
  const existing = await db.prepare('SELECT * FROM domain_zones WHERE id = ?').bind(id).first();
  if (!existing) throw new HttpError('域名后缀不存在', 404);
  const data = zoneInput(await readJson(request));
  await db
    .prepare('UPDATE domain_zones SET zone = ?, name = ?, price_cents = ?, years = ?, stock = ?, status = ?, description = ?, sort = ? WHERE id = ?')
    .bind(data.zone, data.name, data.price_cents, data.years, data.stock, data.status, data.description, data.sort, id)
    .run();
  return ok({});
}

async function deleteZone(db, request, user, id) {
  await db.prepare('DELETE FROM domain_zones WHERE id = ?').bind(id).run();
  return ok({});
}

async function registerDomain(db, request) {
  const user = await requireUser(db, request);
  const body = await readJson(request);
  const zone = await db.prepare("SELECT * FROM domain_zones WHERE id = ? AND status = 'active'").bind(Number(body.zone_id)).first();
  if (!zone) throw new HttpError('该域名后缀不可注册', 404);
  const prefix = str(body.prefix, 63).toLowerCase().trim();
  if (!PREFIX_RE.test(prefix)) throw new HttpError('前缀只能包含小写字母、数字和中间连字符，长度 1-40', 422);
  if (RESERVED.has(prefix)) throw new HttpError('该前缀为系统保留，请换一个', 422);
  if (zone.stock <= 0) throw new HttpError('该后缀库存不足', 409);
  const fqdn = `${prefix}.${zone.zone}`;
  const exists = await db.prepare('SELECT id FROM domain_registrations WHERE fqdn = ?').bind(fqdn).first();
  if (exists) throw new HttpError('该域名已被注册', 409);

  const no = orderNo();
  const expires = addDuration(new Date(), 'year', Number(zone.years || 1));
  const total = Number(zone.price_cents || 0);
  const invoice = invoiceNo();
  await db
    .prepare(
      `INSERT INTO orders (order_no, user_id, product_id, product_name, cycle_unit, cycle_qty, quantity,
         unit_price_cents, subtotal_cents, total_cents, config_json, specs_json, ip_address, status,
         payment_method, paid_at, expires_at, note)
       VALUES (?, ?, NULL, ?, 'year', ?, 1, ?, ?, ?, '[]', ?, NULL, 'active', 'domain', datetime('now'), ?, 'domain')`,
    )
    .bind(no, user.id, fqdn, Number(zone.years || 1), total, total, total, JSON.stringify({ domain: fqdn }), expires)
    .run();
  await db
    .prepare("INSERT INTO invoices (invoice_no, order_id, user_id, title, amount_cents, status, issued_at, paid_at) VALUES (?, (SELECT id FROM orders WHERE order_no = ?), ?, ?, ?, 'paid', datetime('now'), datetime('now'))")
    .bind(invoice, no, user.id, fqdn, total)
    .run();
  await db
    .prepare('INSERT INTO domain_registrations (fqdn, zone_id, prefix, user_id, order_no, status, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(fqdn, zone.id, prefix, user.id, no, 'active', expires)
    .run();
  await db.prepare('UPDATE domain_zones SET stock = stock - 1 WHERE id = ? AND stock > 0').bind(zone.id).run();
  return ok({ order_no: no, fqdn, total_cents: total, expires_at: expires }, 201);
}
