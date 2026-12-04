import {
  HttpError,
  addDuration,
  addMinutes,
  bool,
  fail,
  formatMoney,
  int,
  invoiceNo,
  json,
  jsonParse,
  nowIso,
  num,
  ok,
  orderNo,
  parseDbDate,
  randomId,
  readJson,
  serviceNo,
  slugify,
  str,
  toSqlDate,
} from '../lib.js';
import {
  buildGroupTree,
  cycleLabel,
  flattenGroups,
  getSettings,
  groupCounts,
  kindLabel,
  normalizeCycles,
  productRowToJson,
  publicSiteSettings,
  settingBool,
  templateRow,
} from '../data.js';
import { audit, requireAdmin } from '../auth.js';
import { passwordList, pickServicePassword } from '../credentials.js';
import { handleSupportAdmin } from '../support.js';
import { handleDomainsAdmin } from '../domains.js';
import { pushOrderToSupplier, syncSupplierProducts, testSupplier } from '../connectors.js';
import {
  getNotificationConfigForAdmin,
  testNotification,
} from '../notifications.js';
import { serializeOrder } from './public.js';
import {
  allocateProductIps,
  attachIpsToService,
  countAvailableIps,
  getProductIpInfo,
  normalizeIpAddresses,
  releaseOrderIps,
  syncProductIps,
} from '../ips.js';

const KINDS = ['cloud', 'vhost', 'dedicated'];
const ORDER_STATUSES = ['pending_payment', 'paid', 'provisioning', 'active', 'cancelled', 'refunded'];
const SECRET_KEYS = ['email_api_key', 'sms_api_key'];
const SETTINGS_KEYS = [
  'site_name', 'site_short_name', 'site_tagline', 'site_description', 'company_name',
  'support_phone', 'support_email', 'support_hours', 'icp', 'announcement', 'notice_tag',
  'notice_enabled', 'active_template', 'currency', 'payment_methods', 'order_expire_minutes',
  'low_stock_threshold', 'registration_enabled', 'maintenance', 'email_enabled',
  'email_provider', 'email_from_name', 'email_from', 'email_api_key', 'email_api_domain',
  'sms_enabled', 'sms_provider', 'sms_api_url', 'sms_api_key', 'sms_sign', 'notify_events',
  'seo_title', 'seo_keywords', 'footer_statement',
];

function routeId(path, prefix) {
  const match = path.match(new RegExp(`^${prefix}/(\\d+)$`));
  return match ? int(match[1]) : null;
}

function sqlDate(value) {
  if (!value) return null;
  try {
    return toSqlDate(new Date(value));
  } catch {
    return null;
  }
}

export async function handleAdmin(request, env, ctx, url, path) {
  const db = env.DB;
  const user = await requireAdmin(db, request);
  const method = request.method.toUpperCase();
  const sub = path.replace(/^\/api\/admin/, '') || '/';

  if (sub === '/stats' && method === 'GET') return stats(db);
  if (sub === '/meta' && method === 'GET') return adminMeta(db);

  if (sub === '/groups' && method === 'GET') return listGroups(db);
  if (sub === '/groups' && method === 'POST') return createGroup(db, request, user);
  const groupId = routeId(sub, '/groups');
  if (groupId && method === 'PUT') return updateGroup(db, request, user, groupId);
  if (groupId && method === 'DELETE') return deleteGroup(db, request, user, groupId);

  if (sub === '/products' && method === 'GET') return listProducts(db, url);
  if (sub === '/products' && method === 'POST') return createProduct(db, request, user);
  const productId = routeId(sub, '/products');
  if (productId && method === 'GET') return getProduct(db, productId);
  if (productId && method === 'PUT') return updateProduct(db, request, user, productId);
  if (productId && method === 'DELETE') return deleteProduct(db, request, user, productId);

  if (sub === '/coupons' && method === 'GET') return listCoupons(db);
  if (sub === '/coupons' && method === 'POST') return createCoupon(db, request, user);
  const couponId = routeId(sub, '/coupons');
  if (couponId && method === 'PUT') return updateCoupon(db, request, user, couponId);
  if (couponId && method === 'DELETE') return deleteCoupon(db, request, user, couponId);

  if (sub === '/campaigns' && method === 'GET') return listCampaigns(db);
  if (sub === '/campaigns' && method === 'POST') return createCampaign(db, request, user);
  const campaignId = routeId(sub, '/campaigns');
  if (campaignId && method === 'PUT') return updateCampaign(db, request, user, campaignId);
  if (campaignId && method === 'DELETE') return deleteCampaign(db, request, user, campaignId);

  if (sub === '/templates' && method === 'GET') return listTemplates(db, url);
  if (sub === '/templates' && method === 'POST') return createTemplate(db, request, user);
  const templateId = routeId(sub, '/templates');
  if (templateId && method === 'PUT') return updateTemplate(db, request, user, templateId);
  if (templateId && method === 'DELETE') return deleteTemplate(db, request, user, templateId);
  const templateAction = sub.match(/^\/templates\/(\d+)\/(activate)$/);
  if (templateAction && method === 'POST') return activateTemplate(db, request, user, int(templateAction[1]));

  if (sub === '/settings' && method === 'GET') return getAdminSettings(db);
  if (sub === '/settings' && method === 'PUT') return updateSettings(db, request, user);

  if (sub === '/suppliers' && method === 'GET') return listSuppliers(db);
  if (sub === '/suppliers' && method === 'POST') return createSupplier(db, request, user);
  const supplierId = routeId(sub, '/suppliers');
  if (supplierId && method === 'PUT') return updateSupplier(db, request, user, supplierId);
  if (supplierId && method === 'DELETE') return deleteSupplier(db, request, user, supplierId);
  const supplierTest = sub.match(/^\/suppliers\/(\d+)\/test$/);
  if (supplierTest && method === 'POST') return runSupplierTest(db, request, user, int(supplierTest[1]));
  const supplierSync = sub.match(/^\/suppliers\/(\d+)\/sync$/);
  if (supplierSync && method === 'POST') return runSupplierSync(db, request, user, int(supplierSync[1]));
  const supplierProducts = sub.match(/^\/suppliers\/(\d+)\/products$/);
  if (supplierProducts && method === 'GET') return listUpstreamProducts(db, int(supplierProducts[1]));

  if (sub === '/orders' && method === 'GET') return listOrders(db, url);
  const adminOrderId = routeId(sub, '/orders');
  if (adminOrderId && method === 'GET') return getOrder(db, adminOrderId);
  const orderStatus = sub.match(/^\/orders\/(\d+)\/status$/);
  if (orderStatus && method === 'POST') return updateOrderStatus(db, request, user, int(orderStatus[1]));
  const orderProvision = sub.match(/^\/orders\/(\d+)\/provision$/);
  if (orderProvision && method === 'POST') return provisionOrder(db, request, user, int(orderProvision[1]));

  if (sub === '/users' && method === 'GET') return listUsers(db, url);
  const userId = routeId(sub, '/users');
  if (userId && method === 'PUT') return updateUser(db, request, user, userId);

  if (sub === '/payments' && method === 'GET') return listPaymentChannels(db);
  if (sub === '/payments' && method === 'POST') return createPaymentChannel(db, request, user);
  const paymentId = routeId(sub, '/payments');
  if (paymentId && method === 'PUT') return updatePaymentChannel(db, request, user, paymentId);
  if (paymentId && method === 'DELETE') return deletePaymentChannel(db, request, user, paymentId);
  const paymentTest = sub.match(/^\/payments\/(\d+)\/test$/);
  if (paymentTest && method === 'POST') return testPaymentChannel(db, user, int(paymentTest[1]));

  if (sub === '/notifications' && method === 'GET') return listNotifications(db);
  if (sub === '/notifications/test' && method === 'POST') return sendTest(db, request, user);

  if (sub === '/domains' || sub.startsWith('/domains/')) {
    const domains = await handleDomainsAdmin(request, db, user, path);
    if (domains) return domains;
  }

  if (sub.startsWith('/support')) {
    const support = await handleSupportAdmin(request, db, user, path);
    if (support) return support;
  }

  if (sub === '/logs' && method === 'GET') return listLogs(db, url);

  if (sub === '/tasks' && method === 'GET') return listServiceTasksAdmin(db, url);
  if (sub === '/services' && method === 'GET') return listAdminServices(db);

  if (sub === '/invoices' && method === 'GET') return listInvoices(db, url);

  return null;
}

async function adminMeta(db) {
  const groupRows = await db.prepare('SELECT * FROM groups ORDER BY sort ASC, id ASC').all();
  const counts = await groupCounts(db);
  const tree = buildGroupTree(groupRows.results || [], counts);
  const suppliers = await db.prepare("SELECT id, name, direction, type, status FROM suppliers ORDER BY id").all();
  const templates = await db
    .prepare("SELECT id, code, name, type, config_json, is_default, status FROM templates ORDER BY type, id")
    .all();
  const settings = await getSettings(db);
  return ok({
    groups: tree,
    group_flat: flattenGroups(tree),
    suppliers: suppliers.results || [],
    templates: (templates.results || []).map(templateRow),
    site: publicSiteSettings(settings),
    kinds: KINDS.map((kind) => ({ key: kind, label: kindLabel(kind) })),
  });
}

async function stats(db) {
  const settings = await getSettings(db);
  const threshold = int(settings.low_stock_threshold, 5);
  const counts = await db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM users WHERE role = 'customer') AS customers,
        (SELECT COUNT(*) FROM products WHERE status = 'active') AS products,
        (SELECT COALESCE(SUM(stock), 0) FROM products WHERE status = 'active') AS stock,
        (SELECT COUNT(*) FROM orders) AS orders,
        (SELECT COUNT(*) FROM orders WHERE status = 'pending_payment') AS pending_orders,
        (SELECT COUNT(*) FROM services WHERE status = 'active') AS active_services,
        (SELECT COUNT(*) FROM suppliers WHERE status = 'active') AS suppliers,
        (SELECT COUNT(*) FROM coupons WHERE status = 'active') AS coupons,
        (SELECT COUNT(*) FROM notifications WHERE status = 'failed') AS failed_notifications`,
    )
    .first();
  const revenue = await db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN status IN ('paid','provisioning','active') THEN total_cents END), 0) AS total,
        COALESCE(SUM(CASE WHEN status IN ('paid','provisioning','active') AND paid_at >= datetime('now','start of month') THEN total_cents END), 0) AS month,
        COALESCE(SUM(CASE WHEN status IN ('paid','provisioning','active') AND paid_at >= datetime('now','-7 days') THEN total_cents END), 0) AS week
       FROM orders`,
    )
    .first();
  const expiring = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM services
        WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at <= datetime('now','+30 days')`,
    )
    .first();
  const { results: recentOrders } = await db
    .prepare(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email
         FROM orders o JOIN users u ON u.id = o.user_id
        ORDER BY o.id DESC LIMIT 8`,
    )
    .all();
  const { results: lowStock } = await db
    .prepare(
      `SELECT id, name, stock, kind, location FROM products
        WHERE status = 'active' AND stock <= ? ORDER BY stock ASC LIMIT 6`,
    )
    .bind(threshold)
    .all();
  const { results: topProducts } = await db
    .prepare(
      `SELECT product_name, COUNT(*) AS orders, COALESCE(SUM(total_cents), 0) AS revenue
         FROM orders WHERE status IN ('paid','provisioning','active')
        GROUP BY product_name ORDER BY revenue DESC LIMIT 5`,
    )
    .all();
  const { results: expiringServices } = await db
    .prepare(
      `SELECT s.*, u.name AS customer_name FROM services s JOIN users u ON u.id = s.user_id
        WHERE s.status = 'active' AND s.expires_at IS NOT NULL AND s.expires_at <= datetime('now','+30 days')
        ORDER BY s.expires_at ASC LIMIT 6`,
    )
    .all();
  const { results: paidRows } = await db
    .prepare(
      `SELECT paid_at, total_cents FROM orders
        WHERE status IN ('paid','provisioning','active') AND paid_at >= datetime('now','-7 days')`,
    )
    .all();
  const daily = [];
  for (let i = 6; i >= 0; i -= 1) {
    const day = new Date();
    day.setUTCDate(day.getUTCDate() - i);
    const key = day.toISOString().slice(0, 10);
    const total = (paidRows || [])
      .filter((r) => String(r.paid_at || '').slice(0, 10) === key)
      .reduce((sum, r) => sum + r.total_cents, 0);
    daily.push({ date: key, total_cents: total });
  }
  return ok({
    counts: { ...counts, expiring_services: expiring?.n || 0 },
    revenue: {
      total_cents: revenue?.total || 0,
      month_cents: revenue?.month || 0,
      week_cents: revenue?.week || 0,
    },
    daily,
    recent_orders: (recentOrders || []).map((r) => serializeOrder(r)),
    low_stock: lowStock || [],
    top_products: topProducts || [],
    expiring_services: expiringServices || [],
  });
}

async function listGroups(db) {
  const { results } = await db.prepare('SELECT * FROM groups ORDER BY sort ASC, id ASC').all();
  const counts = await groupCounts(db);
  const tree = buildGroupTree(results || [], counts);
  return ok({
    groups: tree,
    flat: flattenGroups(tree),
  });
}

function validateGroupInput(body, { currentId = null } = {}) {
  const name = str(body.name, 80);
  if (!name) throw new HttpError('分组名称不能为空', 422);
  let parentId = body.parent_id === '' || body.parent_id === null || body.parent_id === undefined ? null : int(body.parent_id);
  if (currentId !== null && parentId === currentId) throw new HttpError('分组不能以自身为父级', 422);
  const slug = str(body.slug, 100) || slugify(name, `group-${Date.now().toString(36)}`);
  return {
    name,
    slug,
    parent_id: parentId,
    description: str(body.description, 500),
    icon: str(body.icon, 40) || 'cloud',
    sort: int(body.sort, 0),
    visible: bool(body.visible),
  };
}

async function createGroup(db, request, user) {
  const body = await readJson(request);
  const data = validateGroupInput(body);
  if (data.parent_id) {
    const parent = await db.prepare('SELECT * FROM groups WHERE id = ?').bind(data.parent_id).first();
    if (!parent) throw new HttpError('父级分组不存在', 404);
    if (parent.parent_id) throw new HttpError('最多支持两级分组', 422);
  }
  const duplicate = await db.prepare('SELECT id FROM groups WHERE slug = ?').bind(data.slug).first();
  if (duplicate) throw new HttpError('分组标识已存在', 409);
  const result = await db
    .prepare('INSERT INTO groups (parent_id, name, slug, description, icon, sort, visible) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(data.parent_id, data.name, data.slug, data.description, data.icon, data.sort, data.visible)
    .run();
  await audit(db, request, user, 'group.create', 'group', result.meta?.last_row_id, `创建分组「${data.name}」`);
  return ok({ id: result.meta?.last_row_id });
}

async function updateGroup(db, request, user, id) {
  const existing = await db.prepare('SELECT * FROM groups WHERE id = ?').bind(id).first();
  if (!existing) throw new HttpError('分组不存在', 404);
  const body = await readJson(request);
  const data = validateGroupInput(body, { currentId: id });
  if (data.parent_id) {
    const parent = await db.prepare('SELECT * FROM groups WHERE id = ?').bind(data.parent_id).first();
    if (!parent) throw new HttpError('父级分组不存在', 404);
    if (parent.parent_id) throw new HttpError('最多支持两级分组', 422);
    const child = await db.prepare('SELECT id FROM groups WHERE parent_id = ? LIMIT 1').bind(id).first();
    if (child) throw new HttpError('该分组下还有子分组，不能移到二级分组下', 422);
  }
  const duplicate = await db.prepare('SELECT id FROM groups WHERE slug = ? AND id != ?').bind(data.slug, id).first();
  if (duplicate) throw new HttpError('分组标识已存在', 409);
  await db
    .prepare('UPDATE groups SET parent_id = ?, name = ?, slug = ?, description = ?, icon = ?, sort = ?, visible = ? WHERE id = ?')
    .bind(data.parent_id, data.name, data.slug, data.description, data.icon, data.sort, data.visible, id)
    .run();
  await audit(db, request, user, 'group.update', 'group', id, `更新分组「${data.name}」`);
  return ok({});
}

async function deleteGroup(db, request, user, id) {
  const group = await db.prepare('SELECT * FROM groups WHERE id = ?').bind(id).first();
  if (!group) throw new HttpError('分组不存在', 404);
  const child = await db.prepare('SELECT id FROM groups WHERE parent_id = ? LIMIT 1').bind(id).first();
  if (child) throw new HttpError('请先删除子分组', 409);
  const product = await db.prepare('SELECT id FROM products WHERE group_id = ? LIMIT 1').bind(id).first();
  if (product) throw new HttpError('分组下还有机器，不能删除', 409);
  await db.prepare('DELETE FROM groups WHERE id = ?').bind(id).run();
  await audit(db, request, user, 'group.delete', 'group', id, `删除分组「${group.name}」`);
  return ok({});
}

function sanitizeSpecs(input) {
  const allowed = ['cpu', 'memory', 'disk', 'bandwidth', 'traffic', 'ipv4', 'virtualization', 'region', 'io', 'control_panel', 'raid', 'defense'];
  const specs = {};
  const source = input && typeof input === 'object' ? input : {};
  for (const key of allowed) {
    if (source[key] !== undefined && source[key] !== null && String(source[key]).trim()) {
      specs[key] = str(source[key], 120);
    }
  }
  return specs;
}

function sanitizeConfig(input) {
  if (!Array.isArray(input)) return [];
  const seen = new Set();
  return input
    .map((item) => {
      const label = str(item?.label, 80);
      if (!label) return null;
      let key = str(item?.key, 60) || slugify(label, `opt-${randomId(4).toLowerCase()}`);
      if (seen.has(key)) key = `${key}-${randomId(3).toLowerCase()}`;
      seen.add(key);
      const type = item?.type === 'range' ? 'range' : 'checkbox';
      return {
        key,
        label,
        description: str(item?.description, 200),
        price_cents: Math.max(0, int(item?.price_cents, 0)),
        type,
        min: type === 'range' ? Math.max(0, int(item?.min, 0)) : null,
        max: type === 'range' ? Math.max(1, int(item?.max, 100)) : null,
        step: type === 'range' ? Math.max(1, int(item?.step, 1)) : null,
        unit: type === 'range' ? str(item?.unit, 20) : '',
      };
    })
    .filter(Boolean)
    .slice(0, 20);
}

function validateProductInput(body) {
  const name = str(body.name, 120);
  if (!name) throw new HttpError('机器名称不能为空', 422);
  const kind = KINDS.includes(body.kind) ? body.kind : 'cloud';
  const cycles = normalizeCycles(body.cycles);
  if (!cycles.length) throw new HttpError('至少配置一个有效的计费周期与售价', 422);
  const config = sanitizeConfig(body.config);
  const specs = sanitizeSpecs(body.specs);
  const status = ['active', 'draft', 'sold_out'].includes(body.status) ? body.status : 'draft';
  return {
    name,
    slug: str(body.slug, 100) || slugify(name, `machine-${Date.now().toString(36)}`),
    group_id: body.group_id ? int(body.group_id) : null,
    supplier_id: body.supplier_id ? int(body.supplier_id) : null,
    kind,
    summary: str(body.summary, 300),
    description: str(body.description, 4000),
    ip_address: normalizeIpAddresses(body.ip_addresses ?? body.ip_address)[0] || str(body.ip_address, 80),
    ip_addresses: normalizeIpAddresses(body.ip_addresses ?? body.ip_address),
    location: str(body.location, 100),
    login_username: str(body.login_username, 80),
    login_password: (() => {
      const values = passwordList(body.login_password);
      if (values.length !== String(body.login_password || '').split(/\r?\n/).filter((item) => item.trim()).length) {
        throw new HttpError('登录密码不能重复，请每行填写一个不同的密码', 422);
      }
      return values.join('\n');
    })(),
    os_name: str(body.os_name, 80),
    specs,
    allow_config: bool(body.allow_config),
    allow_reboot: bool(body.allow_reboot),
    allow_command: bool(body.allow_command),
    config,
    cycles,
    price_cents: (cycles.find((c) => c.unit === 'month' && c.qty === 1) || cycles.find((c) => c.unit === 'month') || cycles[0])?.price_cents || 0,
    setup_fee_cents: Math.max(0, int(body.setup_fee_cents, 0)),
    stock: Math.max(0, int(body.stock, 0)),
    status,
    featured: bool(body.featured),
    sort: int(body.sort, 0),
  };
}

async function ensureUniqueSlug(db, slug, currentId = null) {
  let candidate = slug;
  let n = 1;
  while (true) {
    const row = currentId
      ? await db.prepare('SELECT id FROM products WHERE slug = ? AND id != ?').bind(candidate, currentId).first()
      : await db.prepare('SELECT id FROM products WHERE slug = ?').bind(candidate).first();
    if (!row) return candidate;
    n += 1;
    candidate = `${slug}-${n}`;
  }
}

async function listProducts(db, url) {
  const settings = await getSettings(db);
  const { results } = await db
    .prepare(
      `SELECT p.*, g.name AS group_name, s.name AS supplier_name
         FROM products p
         LEFT JOIN groups g ON g.id = p.group_id
         LEFT JOIN suppliers s ON s.id = p.supplier_id
        ORDER BY p.sort ASC, p.id DESC`,
    )
    .all();
  const groupRows = await db.prepare('SELECT * FROM groups').all();
  const { results: ipRows } = await db.prepare('SELECT product_id, ip_address, status FROM product_ips ORDER BY id ASC').all();
  const ipMap = new Map();
  for (const ip of ipRows || []) {
    if (!ipMap.has(ip.product_id)) ipMap.set(ip.product_id, []);
    ipMap.get(ip.product_id).push(ip);
  }
  const products = (results || []).map((row) => {
    const ips = ipMap.get(row.id) || [];
    return {
      ...productRowToJson(row, groupRows.results || [], { admin: true }),
      group_name: row.group_name,
      ip_addresses: ips.map((ip) => ip.ip_address),
      ip_total: ips.length,
      ip_available: ips.filter((ip) => ip.status === 'available').length,
      low_stock: row.stock <= int(settings.low_stock_threshold, 5),
    };
  });
  return ok({ products, total: products.length });
}

async function getProduct(db, id) {
  const row = await db
    .prepare(
      `SELECT p.*, g.name AS group_name, s.name AS supplier_name
         FROM products p LEFT JOIN groups g ON g.id = p.group_id
         LEFT JOIN suppliers s ON s.id = p.supplier_id WHERE p.id = ?`,
    )
    .bind(id)
    .first();
  if (!row) throw new HttpError('机器不存在', 404);
  const groups = await db.prepare('SELECT * FROM groups').all();
  const ipInfo = await getProductIpInfo(db, id);
  return ok({ product: { ...productRowToJson(row, groups.results || [], { admin: true }), ...ipInfo, group_name: row.group_name } });
}

async function createProduct(db, request, user) {
  const body = await readJson(request);
  const data = validateProductInput(body);
  if (data.group_id) {
    const group = await db.prepare('SELECT id FROM groups WHERE id = ?').bind(data.group_id).first();
    if (!group) throw new HttpError('分组不存在', 404);
  }
  data.slug = await ensureUniqueSlug(db, data.slug);
  const result = await db
    .prepare(
      `INSERT INTO products
        (group_id, supplier_id, name, slug, kind, summary, description, ip_address, location, login_username, login_password, os_name,
         specs_json, allow_config, allow_reboot, allow_command, config_json, cycles_json,
         price_cents, setup_fee_cents, stock, status, featured, sort)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      data.group_id, data.supplier_id, data.name, data.slug, data.kind, data.summary, data.description,
      data.ip_address, data.location, data.login_username, data.login_password, data.os_name, JSON.stringify(data.specs), data.allow_config,
      data.allow_reboot, data.allow_command, JSON.stringify(data.config), JSON.stringify(data.cycles),
      data.price_cents, data.setup_fee_cents, data.stock, data.status, data.featured, data.sort,
    )
    .run();
  const productId = result.meta?.last_row_id;
  await syncProductIps(db, productId, data.ip_addresses.length ? data.ip_addresses : data.ip_address);
  await audit(db, request, user, 'product.create', 'product', productId, `新增机器「${data.name}」`);
  return ok({ id: productId });
}

async function updateProduct(db, request, user, id) {
  const existing = await db.prepare('SELECT * FROM products WHERE id = ?').bind(id).first();
  if (!existing) throw new HttpError('机器不存在', 404);
  const body = await readJson(request);
  const data = validateProductInput(body);
  if (data.group_id) {
    const group = await db.prepare('SELECT id FROM groups WHERE id = ?').bind(data.group_id).first();
    if (!group) throw new HttpError('分组不存在', 404);
  }
  data.slug = await ensureUniqueSlug(db, data.slug, id);
  await db
    .prepare(
      `UPDATE products SET
        group_id = ?, supplier_id = ?, name = ?, slug = ?, kind = ?, summary = ?, description = ?,
        ip_address = ?, location = ?, login_username = ?, login_password = ?, os_name = ?, specs_json = ?, allow_config = ?, allow_reboot = ?,
        allow_command = ?, config_json = ?, cycles_json = ?, price_cents = ?, setup_fee_cents = ?,
        stock = ?, status = ?, featured = ?, sort = ?, updated_at = datetime('now')
       WHERE id = ?`,
    )
    .bind(
      data.group_id, data.supplier_id, data.name, data.slug, data.kind, data.summary, data.description,
      data.ip_address, data.location, data.login_username, data.login_password, data.os_name, JSON.stringify(data.specs), data.allow_config,
      data.allow_reboot, data.allow_command, JSON.stringify(data.config), JSON.stringify(data.cycles),
      data.price_cents, data.setup_fee_cents, data.stock, data.status, data.featured, data.sort, id,
    )
    .run();
  await syncProductIps(db, id, data.ip_addresses.length ? data.ip_addresses : data.ip_address);
  await audit(db, request, user, 'product.update', 'product', id, `更新机器「${data.name}」`);
  return ok({});
}

async function deleteProduct(db, request, user, id) {
  const existing = await db.prepare('SELECT * FROM products WHERE id = ?').bind(id).first();
  if (!existing) throw new HttpError('机器不存在', 404);
  await db.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
  await audit(db, request, user, 'product.delete', 'product', id, `删除机器「${existing.name}」`);
  return ok({});
}

async function listCoupons(db) {
  const { results } = await db.prepare('SELECT * FROM coupons ORDER BY id DESC').all();
  return ok({ coupons: results || [] });
}

function validateCouponInput(body) {
  const code = str(body.code, 40).toUpperCase().replace(/\s+/g, '');
  if (!code) throw new HttpError('优惠码不能为空', 422);
  const type = body.type === 'fixed' ? 'fixed' : 'percent';
  const value = Math.max(0, int(body.value, 0));
  if (type === 'percent' && (value < 1 || value > 100)) throw new HttpError('折扣比例应为 1-100', 422);
  const scopeType = ['all', 'group', 'product'].includes(body.scope_type) ? body.scope_type : 'all';
  return {
    code,
    name: str(body.name, 100) || code,
    type,
    value,
    min_total: Math.max(0, int(body.min_total, 0)),
    max_uses: Math.max(0, int(body.max_uses, 0)),
    per_user: Math.max(0, int(body.per_user, 1)),
    scope_type: scopeType,
    scope_id: scopeType === 'all' ? null : int(body.scope_id) || null,
    starts_at: sqlDate(body.starts_at),
    expires_at: sqlDate(body.expires_at),
    status: ['active', 'disabled', 'expired'].includes(body.status) ? body.status : 'active',
  };
}

async function createCoupon(db, request, user) {
  const body = await readJson(request);
  const data = validateCouponInput(body);
  const dup = await db.prepare('SELECT id FROM coupons WHERE UPPER(code) = ?').bind(data.code).first();
  if (dup) throw new HttpError('优惠码已存在', 409);
  const result = await db
    .prepare(
      `INSERT INTO coupons (code, name, type, value, min_total, max_uses, per_user, scope_type, scope_id, starts_at, expires_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(data.code, data.name, data.type, data.value, data.min_total, data.max_uses, data.per_user,
      data.scope_type, data.scope_id, data.starts_at, data.expires_at, data.status)
    .run();
  await audit(db, request, user, 'coupon.create', 'coupon', result.meta?.last_row_id, `创建优惠码「${data.code}」`);
  return ok({ id: result.meta?.last_row_id });
}

async function updateCoupon(db, request, user, id) {
  const existing = await db.prepare('SELECT * FROM coupons WHERE id = ?').bind(id).first();
  if (!existing) throw new HttpError('优惠码不存在', 404);
  const data = validateCouponInput(await readJson(request));
  const dup = await db.prepare('SELECT id FROM coupons WHERE UPPER(code) = ? AND id != ?').bind(data.code, id).first();
  if (dup) throw new HttpError('优惠码已存在', 409);
  await db
    .prepare(
      `UPDATE coupons SET code = ?, name = ?, type = ?, value = ?, min_total = ?, max_uses = ?,
        per_user = ?, scope_type = ?, scope_id = ?, starts_at = ?, expires_at = ?, status = ? WHERE id = ?`,
    )
    .bind(data.code, data.name, data.type, data.value, data.min_total, data.max_uses, data.per_user,
      data.scope_type, data.scope_id, data.starts_at, data.expires_at, data.status, id)
    .run();
  await audit(db, request, user, 'coupon.update', 'coupon', id, `更新优惠码「${data.code}」`);
  return ok({});
}

async function deleteCoupon(db, request, user, id) {
  await db.prepare('DELETE FROM coupons WHERE id = ?').bind(id).run();
  await audit(db, request, user, 'coupon.delete', 'coupon', id, '删除优惠码');
  return ok({});
}

async function listCampaigns(db) {
  const { results } = await db.prepare('SELECT * FROM campaigns ORDER BY id DESC').all();
  return ok({ campaigns: results || [] });
}

function validateCampaignInput(body) {
  const name = str(body.name, 100);
  if (!name) throw new HttpError('活动名称不能为空', 422);
  return {
    name,
    banner: str(body.banner, 300),
    description: str(body.description, 1000),
    type: body.type === 'fixed' ? 'fixed' : 'percent',
    value: Math.max(0, int(body.value, 0)),
    min_total: Math.max(0, int(body.min_total, 0)),
    starts_at: sqlDate(body.starts_at),
    ends_at: sqlDate(body.ends_at),
    stackable: bool(body.stackable),
    status: ['active', 'disabled', 'ended'].includes(body.status) ? body.status : 'active',
  };
}

async function createCampaign(db, request, user) {
  const data = validateCampaignInput(await readJson(request));
  const result = await db
    .prepare(
      `INSERT INTO campaigns (name, banner, description, type, value, min_total, starts_at, ends_at, stackable, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(data.name, data.banner, data.description, data.type, data.value, data.min_total,
      data.starts_at, data.ends_at, data.stackable, data.status)
    .run();
  await audit(db, request, user, 'campaign.create', 'campaign', result.meta?.last_row_id, `创建活动「${data.name}」`);
  return ok({ id: result.meta?.last_row_id });
}

async function updateCampaign(db, request, user, id) {
  const existing = await db.prepare('SELECT * FROM campaigns WHERE id = ?').bind(id).first();
  if (!existing) throw new HttpError('活动不存在', 404);
  const data = validateCampaignInput(await readJson(request));
  await db
    .prepare(
      `UPDATE campaigns SET name = ?, banner = ?, description = ?, type = ?, value = ?, min_total = ?,
        starts_at = ?, ends_at = ?, stackable = ?, status = ? WHERE id = ?`,
    )
    .bind(data.name, data.banner, data.description, data.type, data.value, data.min_total,
      data.starts_at, data.ends_at, data.stackable, data.status, id)
    .run();
  await audit(db, request, user, 'campaign.update', 'campaign', id, `更新活动「${data.name}」`);
  return ok({});
}

async function deleteCampaign(db, request, user, id) {
  await db.prepare('DELETE FROM campaigns WHERE id = ?').bind(id).run();
  await audit(db, request, user, 'campaign.delete', 'campaign', id, '删除活动');
  return ok({});
}

async function listTemplates(db, url) {
  const type = str(url.searchParams.get('type'), 20);
  const query = type
    ? db.prepare('SELECT * FROM templates WHERE type = ? ORDER BY id ASC').bind(type)
    : db.prepare('SELECT * FROM templates ORDER BY type ASC, id ASC');
  const { results } = await query.all();
  return ok({ templates: (results || []).map(templateRow) });
}

function validateTemplateInput(body) {
  const type = ['site', 'email', 'sms', 'machine'].includes(body.type) ? body.type : 'email';
  const name = str(body.name, 100);
  if (!name) throw new HttpError('模板名称不能为空', 422);
  const code = str(body.code, 80) || `${type}-${Date.now().toString(36)}`;
  return {
    type,
    code,
    name,
    subject: str(body.subject, 200) || null,
    content: str(body.content, 30000) || null,
    config_json: typeof body.config === 'object' ? JSON.stringify(body.config) : str(body.config_json, 30000) || '{}',
    status: body.status === 'disabled' ? 'disabled' : 'active',
  };
}

async function createTemplate(db, request, user) {
  const data = validateTemplateInput(await readJson(request));
  const dup = await db.prepare('SELECT id FROM templates WHERE code = ?').bind(data.code).first();
  if (dup) throw new HttpError('模板标识已存在', 409);
  const result = await db
    .prepare('INSERT INTO templates (type, code, name, subject, content, config_json, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(data.type, data.code, data.name, data.subject, data.content, data.config_json, data.status)
    .run();
  await audit(db, request, user, 'template.create', 'template', result.meta?.last_row_id, `创建模板「${data.name}」`);
  return ok({ id: result.meta?.last_row_id });
}

async function updateTemplate(db, request, user, id) {
  const existing = await db.prepare('SELECT * FROM templates WHERE id = ?').bind(id).first();
  if (!existing) throw new HttpError('模板不存在', 404);
  const data = validateTemplateInput(await readJson(request));
  if (data.code !== existing.code) {
    const dup = await db.prepare('SELECT id FROM templates WHERE code = ? AND id != ?').bind(data.code, id).first();
    if (dup) throw new HttpError('模板标识已存在', 409);
  }
  await db
    .prepare('UPDATE templates SET type = ?, code = ?, name = ?, subject = ?, content = ?, config_json = ?, status = ?, updated_at = datetime(\'now\') WHERE id = ?')
    .bind(data.type, data.code, data.name, data.subject, data.content, data.config_json, data.status, id)
    .run();
  await audit(db, request, user, 'template.update', 'template', id, `更新模板「${data.name}」`);
  return ok({});
}

async function deleteTemplate(db, request, user, id) {
  const template = await db.prepare('SELECT * FROM templates WHERE id = ?').bind(id).first();
  if (!template) throw new HttpError('模板不存在', 404);
  if (template.is_default) throw new HttpError('默认模板不能删除', 409);
  if (template.type === 'site') {
    const active = await db.prepare("SELECT value FROM settings WHERE key = 'active_template'").first();
    if (active?.value === template.code) throw new HttpError('正在使用的站点模板不能删除', 409);
  }
  await db.prepare('DELETE FROM templates WHERE id = ?').bind(id).run();
  await audit(db, request, user, 'template.delete', 'template', id, `删除模板「${template.name}」`);
  return ok({});
}

async function activateTemplate(db, request, user, id) {
  const template = await db.prepare('SELECT * FROM templates WHERE id = ?').bind(id).first();
  if (!template) throw new HttpError('模板不存在', 404);
  if (template.type !== 'site') throw new HttpError('只有站点模板可以启用', 422);
  await db.prepare("UPDATE templates SET is_default = 0 WHERE type = 'site'").run();
  await db.prepare('UPDATE templates SET is_default = 1 WHERE id = ?').bind(id).run();
  await db
    .prepare("INSERT INTO settings (key, value, updated_at) VALUES ('active_template', ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')")
    .bind(template.code)
    .run();
  await audit(db, request, user, 'template.activate', 'template', id, `启用站点模板「${template.name}」`);
  return ok({ code: template.code });
}

async function getAdminSettings(db) {
  const settings = await getSettings(db);
  const safe = { ...settings };
  for (const key of SECRET_KEYS) {
    safe[`${key}_set`] = !!String(settings[key] || '').trim();
    safe[key] = '';
  }
  return ok({
    settings: safe,
    notifications: getNotificationConfigForAdmin(settings),
    site: publicSiteSettings(settings),
  });
}

async function updateSettings(db, request, user) {
  const body = await readJson(request);
  const updates = {};
  for (const key of SETTINGS_KEYS) {
    if (!(key in body)) continue;
    let value = body[key];
    if (SECRET_KEYS.includes(key)) {
      if (value === '__CLEAR__') value = '';
      else if (!String(value || '').trim()) continue;
      else value = String(value);
    } else if (key === 'payment_methods' || key === 'notify_events') {
      value = typeof value === 'string' ? value : JSON.stringify(value);
    } else if (typeof value === 'boolean') {
      value = value ? '1' : '0';
    } else {
      value = String(value ?? '');
    }
    updates[key] = value;
  }
  if (!Object.keys(updates).length) throw new HttpError('没有可更新的设置', 422);
  for (const [key, value] of Object.entries(updates)) {
    await db
      .prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
      )
      .bind(key, value)
      .run();
  }
  await audit(db, request, user, 'settings.update', 'settings', null, `更新系统设置：${Object.keys(updates).join(', ')}`);
  return ok({ updated: Object.keys(updates) });
}

async function listSuppliers(db) {
  const { results } = await db
    .prepare(
      `SELECT s.*,
        (SELECT COUNT(*) FROM upstream_products p WHERE p.supplier_id = s.id) AS product_count,
        (SELECT COUNT(*) FROM products pr WHERE pr.supplier_id = s.id) AS linked_products
       FROM suppliers s ORDER BY s.direction ASC, s.id DESC`,
    )
    .all();
  const suppliers = (results || []).map((s) => ({
    ...s,
    api_key: '',
    api_secret: '',
    api_key_set: !!String(s.api_key || '').trim(),
    api_secret_set: !!String(s.api_secret || '').trim(),
    config: jsonParse(s.config_json, {}),
  }));
  return ok({ suppliers });
}

function supplierData(body, existing = null) {
  const name = str(body.name, 100);
  if (!name) throw new HttpError('供应商名称不能为空', 422);
  const apiKey = String(body.api_key || '');
  const apiSecret = String(body.api_secret || '');
  return {
    name,
    direction: body.direction === 'downstream' ? 'downstream' : 'upstream',
    type: body.type === 'custom' ? 'custom' : 'mofang',
    base_url: str(body.base_url, 300),
    username: str(body.username, 160),
    api_key: apiKey === '__CLEAR__' ? '' : apiKey || existing?.api_key || '',
    api_secret: apiSecret === '__CLEAR__' ? '' : apiSecret || existing?.api_secret || '',
    auto_provision: bool(body.auto_provision),
    markup_percent: Math.max(0, num(body.markup_percent, 0)),
    status: body.status === 'disabled' ? 'disabled' : 'active',
    balance_cents: Math.max(0, int(body.balance_cents, existing?.balance_cents || 0)),
    config_json: typeof body.config === 'object' ? JSON.stringify(body.config) : str(body.config_json, 10000) || '{}',
  };
}

async function createSupplier(db, request, user) {
  const data = supplierData(await readJson(request));
  const result = await db
    .prepare(
      `INSERT INTO suppliers (name, direction, type, base_url, username, api_key, api_secret, auto_provision, markup_percent, status, balance_cents, config_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(data.name, data.direction, data.type, data.base_url, data.username, data.api_key,
      data.api_secret, data.auto_provision, data.markup_percent, data.status, data.balance_cents, data.config_json)
    .run();
  await audit(db, request, user, 'supplier.create', 'supplier', result.meta?.last_row_id, `新增供应商「${data.name}」`);
  return ok({ id: result.meta?.last_row_id });
}

async function updateSupplier(db, request, user, id) {
  const existing = await db.prepare('SELECT * FROM suppliers WHERE id = ?').bind(id).first();
  if (!existing) throw new HttpError('供应商不存在', 404);
  const data = supplierData(await readJson(request), existing);
  await db
    .prepare(
      `UPDATE suppliers SET name = ?, direction = ?, type = ?, base_url = ?, username = ?,
        api_key = ?, api_secret = ?, auto_provision = ?, markup_percent = ?, status = ?,
        balance_cents = ?, config_json = ? WHERE id = ?`,
    )
    .bind(data.name, data.direction, data.type, data.base_url, data.username, data.api_key,
      data.api_secret, data.auto_provision, data.markup_percent, data.status,
      data.balance_cents, data.config_json, id)
    .run();
  await audit(db, request, user, 'supplier.update', 'supplier', id, `更新供应商「${data.name}」`);
  return ok({});
}

async function deleteSupplier(db, request, user, id) {
  const linked = await db.prepare('SELECT id FROM products WHERE supplier_id = ? LIMIT 1').bind(id).first();
  if (linked) throw new HttpError('仍有机器绑定该供应商，不能删除', 409);
  await db.prepare('DELETE FROM suppliers WHERE id = ?').bind(id).run();
  await audit(db, request, user, 'supplier.delete', 'supplier', id, '删除供应商');
  return ok({});
}

async function runSupplierTest(db, request, user, id) {
  const supplier = await db.prepare('SELECT * FROM suppliers WHERE id = ?').bind(id).first();
  if (!supplier) throw new HttpError('供应商不存在', 404);
  const result = await testSupplier(supplier);
  await db.prepare("UPDATE suppliers SET last_test_at = datetime('now') WHERE id = ?").bind(id).run();
  await audit(db, request, user, 'supplier.test', 'supplier', id, result.message);
  return ok({ result });
}

async function runSupplierSync(db, request, user, id) {
  const supplier = await db.prepare('SELECT * FROM suppliers WHERE id = ?').bind(id).first();
  if (!supplier) throw new HttpError('供应商不存在', 404);
  const result = await syncSupplierProducts(db, supplier);
  await audit(db, request, user, 'supplier.sync', 'supplier', id, result.message);
  return ok({ result });
}

async function listUpstreamProducts(db, supplierId) {
  const { results } = await db
    .prepare('SELECT * FROM upstream_products WHERE supplier_id = ? ORDER BY synced_at DESC LIMIT 100')
    .bind(supplierId)
    .all();
  return ok({ products: results || [] });
}

async function listOrders(db, url) {
  const status = str(url.searchParams.get('status'), 30);
  const q = str(url.searchParams.get('q'), 100);
  let sql = `SELECT o.*, u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone,
                    i.invoice_no, i.status AS invoice_status, s.service_no, s.status AS service_status
               FROM orders o
               JOIN users u ON u.id = o.user_id
               LEFT JOIN invoices i ON i.order_id = o.id
               LEFT JOIN services s ON s.order_id = o.id`;
  const clauses = [];
  const binds = [];
  if (status) {
    clauses.push('o.status = ?');
    binds.push(status);
  }
  if (q) {
    clauses.push('(o.order_no LIKE ? OR u.email LIKE ? OR o.product_name LIKE ?)');
    binds.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (clauses.length) sql += ` WHERE ${clauses.join(' AND ')}`;
  sql += ' ORDER BY o.id DESC LIMIT 200';
  const { results } = await db.prepare(sql).bind(...binds).all();
  const counts = await db
    .prepare('SELECT status, COUNT(*) AS n FROM orders GROUP BY status')
    .all();
  return ok({
    orders: (results || []).map((r) => serializeOrder(r, { admin: true })),
    counts: Object.fromEntries((counts.results || []).map((r) => [r.status, r.n])),
  });
}

async function getOrder(db, id) {
  const order = await db
    .prepare(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone,
              i.invoice_no, i.status AS invoice_status, s.service_no, s.status AS service_status, s.expires_at AS service_expires_at
         FROM orders o JOIN users u ON u.id = o.user_id
         LEFT JOIN invoices i ON i.order_id = o.id
         LEFT JOIN services s ON s.order_id = o.id WHERE o.id = ?`,
    )
    .bind(id)
    .first();
  if (!order) throw new HttpError('订单不存在', 404);
  const product = order.product_id
    ? await db.prepare('SELECT id, name, kind, ip_address, group_id FROM products WHERE id = ?').bind(order.product_id).first()
    : null;
  return ok({ order: serializeOrder(order, { admin: true }), product });
}

async function updateOrderStatus(db, request, user, id) {
  const order = await db
    .prepare(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone
         FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = ?`,
    )
    .bind(id)
    .first();
  if (!order) throw new HttpError('订单不存在', 404);
  const body = await readJson(request);
  const status = str(body.status, 30);
  if (!ORDER_STATUSES.includes(status)) throw new HttpError('订单状态不合法', 422);
  if (status === 'active' && order.status === 'pending_payment') {
    const product = await db.prepare('SELECT * FROM products WHERE id = ?').bind(order.product_id).first();
    if (!product) throw new HttpError('订单关联的机器不存在', 409);
    const availableIps = await countAvailableIps(db, product.id);
    if (availableIps < order.quantity) throw new HttpError(`IP 池库存不足：需要 ${order.quantity} 个，当前可用 ${availableIps} 个`, 409);
    const stockResult = await db
      .prepare('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?')
      .bind(order.quantity, order.product_id, order.quantity)
      .run();
    if ((stockResult.meta?.changes || 0) < 1) throw new HttpError('库存不足，无法标记支付', 409);
    const ips = await allocateProductIps(db, product.id, order.quantity, id);
    const ipText = ips.map((ip) => ip.ip_address).join(', ');
    const servicePassword = await pickServicePassword(db, product);
    await db.prepare("UPDATE orders SET status = 'active', paid_at = datetime('now'), payment_method = 'admin', ip_address = ?, updated_at = datetime('now') WHERE id = ?").bind(ipText, id).run();
    await db.prepare("UPDATE invoices SET status = 'paid', paid_at = datetime('now') WHERE order_id = ?").bind(id).run();
    if (order.coupon_code) {
      await db.prepare('UPDATE coupons SET used_count = used_count + 1 WHERE UPPER(code) = UPPER(?)').bind(order.coupon_code).run();
    }
    let service = await db.prepare('SELECT id FROM services WHERE order_id = ?').bind(id).first();
    if (!service) {
      const svcNo = serviceNo();
      await db
        .prepare(
          `INSERT INTO services (service_no, user_id, order_id, product_id, name, ip_address, specs_json, config_json, cycle_unit, cycle_qty, status, auto_renew, expires_at, agent_token, allow_reboot, allow_command, login_username, login_password, os_name)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 1, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(svcNo, order.user_id, id, order.product_id, order.product_name, ipText,
          order.specs_json, order.config_json, order.cycle_unit, order.cycle_qty,
          addDuration(new Date(), order.cycle_unit, order.cycle_qty), randomId(40),
          product.allow_reboot ? 1 : 0, product.allow_command ? 1 : 0, product.login_username || 'root', servicePassword, product.os_name || 'Debian 12')
        .run();
      service = await db.prepare('SELECT id FROM services WHERE service_no = ?').bind(svcNo).first();
      if (service) await attachIpsToService(db, ips, service.id);
    } else {
      await db.prepare('UPDATE product_ips SET service_id = ? WHERE order_id = ?').bind(service.id, id).run();
    }
  } else if (status === 'refunded' && order.status !== 'refunded') {
    if (!['paid', 'provisioning', 'active'].includes(order.status)) throw new HttpError('只有已支付订单可以退款', 409);
    await db.prepare("UPDATE orders SET status = 'refunded', updated_at = datetime('now') WHERE id = ?").bind(id).run();
    await db.prepare("UPDATE invoices SET status = 'refunded' WHERE order_id = ?").bind(id).run();
    await db.prepare("UPDATE services SET status = 'suspended' WHERE order_id = ?").bind(id).run();
    await releaseOrderIps(db, id);
    if (order.product_id) {
      await db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').bind(order.quantity, order.product_id).run();
    }
  } else if (status === 'cancelled') {
    if (!['pending_payment', 'cancelled'].includes(order.status)) throw new HttpError('只有待支付订单可以取消，已支付订单请走退款', 409);
    await db.prepare("UPDATE orders SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").bind(id).run();
    await db.prepare("UPDATE invoices SET status = 'unpaid' WHERE order_id = ? AND status = 'unpaid'").bind(id).run();
  } else {
    await db.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?").bind(status, id).run();
  }
  await audit(db, request, user, 'order.status', 'order', id, `订单状态变更为 ${status}`);
  return ok({ status });
}

async function provisionOrder(db, request, user, id) {
  const order = await db
    .prepare(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email
         FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = ?`,
    )
    .bind(id)
    .first();
  if (!order) throw new HttpError('订单不存在', 404);
  if (!order.product_id) throw new HttpError('订单未关联机器', 422);
  const product = await db.prepare('SELECT * FROM products WHERE id = ?').bind(order.product_id).first();
  if (!product?.supplier_id) throw new HttpError('该机器未绑定上游供应商', 422);
  const supplier = await db.prepare('SELECT * FROM suppliers WHERE id = ?').bind(product.supplier_id).first();
  if (!supplier) throw new HttpError('供应商不存在', 404);
  try {
    const result = await pushOrderToSupplier(supplier, order);
    await db.prepare("UPDATE orders SET status = 'provisioning', updated_at = datetime('now') WHERE id = ?").bind(id).run();
    await db.prepare("UPDATE services SET status = 'pending' WHERE order_id = ?").bind(id).run();
    await audit(db, request, user, 'order.provision', 'order', id, result.message);
    return ok({ result });
  } catch (error) {
    await audit(db, request, user, 'order.provision_failed', 'order', id, error.message);
    throw new HttpError(error.message, 502);
  }
}

async function listUsers(db, url) {
  const q = str(url.searchParams.get('q'), 100);
  let sql = `SELECT u.id, u.name, u.email, u.phone, u.company, u.role, u.status, u.balance_cents, u.created_at, u.last_login_at,
                    (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count,
                    (SELECT COALESCE(SUM(o.total_cents), 0) FROM orders o WHERE o.user_id = u.id AND o.status IN ('paid','provisioning','active')) AS spent_cents,
                    (SELECT COUNT(*) FROM services s WHERE s.user_id = u.id AND s.status = 'active') AS service_count
               FROM users u`;
  if (q) sql += ' WHERE u.name LIKE ? OR u.email LIKE ? OR u.company LIKE ?';
  sql += ' ORDER BY u.id DESC LIMIT 200';
  const statement = q ? db.prepare(sql).bind(`%${q}%`, `%${q}%`, `%${q}%`) : db.prepare(sql);
  const { results } = await statement.all();
  return ok({ users: results || [] });
}

async function updateUser(db, request, user, id) {
  const target = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
  if (!target) throw new HttpError('用户不存在', 404);
  if (target.id === user.id) throw new HttpError('不能修改自己的账户状态', 422);
  const body = await readJson(request);
  const status = body.status === 'disabled' ? 'disabled' : 'active';
  await db.prepare('UPDATE users SET status = ? WHERE id = ?').bind(status, id).run();
  await audit(db, request, user, 'user.status', 'user', id, `将用户状态设为 ${status}`);
  return ok({ status });
}

const PAYMENT_TYPES = ['demo', 'yipay', 'official', 'mpay'];

function paymentChannelRow(row) {
  return {
    ...row,
    config: jsonParse(row.config_json, {}),
    config_json: undefined,
    enabled: !!row.enabled,
  };
}

function paymentChannelInput(body) {
  const type = PAYMENT_TYPES.includes(body.type) ? body.type : 'demo';
  const name = str(body.name, 60) || ({ demo: '演示支付', yipay: '易支付', official: '官方接口', mpay: 'MPay' }[type]);
  let code = str(body.code, 40).toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!code) code = type === 'demo' ? 'demo' : `${type}_${Date.now().toString(36)}`;
  const config = typeof body.config === 'string' ? jsonParse(body.config, {}) : body.config && typeof body.config === 'object' ? body.config : {};
  return {
    code,
    name,
    type,
    config,
    enabled: body.enabled === true || body.enabled === 1 || body.enabled === '1' ? 1 : 0,
    sort: int(body.sort) || 0,
  };
}

async function listPaymentChannels(db) {
  const { results } = await db.prepare('SELECT * FROM payment_channels ORDER BY sort ASC, id ASC').all();
  return ok({ channels: (results || []).map(paymentChannelRow) });
}

async function createPaymentChannel(db, request, user) {
  const body = await readJson(request);
  const data = paymentChannelInput(body);
  if (!data.name) throw new HttpError('请填写支付接口名称', 422);
  try {
    const result = await db
      .prepare('INSERT INTO payment_channels (code, name, type, config_json, enabled, sort) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(data.code, data.name, data.type, JSON.stringify(data.config), data.enabled, data.sort)
      .run();
    await audit(db, request, user, 'payment.create', 'payment', result.meta.last_row_id, `新增支付接口 ${data.name}`);
    return ok({ id: result.meta.last_row_id }, 201);
  } catch (error) {
    if (String(error.message).includes('UNIQUE')) throw new HttpError('支付接口标识已存在', 409);
    throw error;
  }
}

async function updatePaymentChannel(db, request, user, id) {
  const row = await db.prepare('SELECT * FROM payment_channels WHERE id = ?').bind(id).first();
  if (!row) throw new HttpError('支付接口不存在', 404);
  const data = paymentChannelInput(await readJson(request));
  if (!data.name) throw new HttpError('请填写支付接口名称', 422);
  try {
    await db
      .prepare("UPDATE payment_channels SET code = ?, name = ?, type = ?, config_json = ?, enabled = ?, sort = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(data.code, data.name, data.type, JSON.stringify(data.config), data.enabled, data.sort, id)
      .run();
    await audit(db, request, user, 'payment.update', 'payment', id, `修改支付接口 ${data.name}`);
    return ok({ id });
  } catch (error) {
    if (String(error.message).includes('UNIQUE')) throw new HttpError('支付接口标识已存在', 409);
    throw error;
  }
}

async function deletePaymentChannel(db, request, user, id) {
  const row = await db.prepare('SELECT * FROM payment_channels WHERE id = ?').bind(id).first();
  if (!row) throw new HttpError('支付接口不存在', 404);
  await db.prepare('DELETE FROM payment_channels WHERE id = ?').bind(id).run();
  await audit(db, request, user, 'payment.delete', 'payment', id, `删除支付接口 ${row.name}`);
  return ok({ deleted: true });
}

async function testPaymentChannel(db, user, id) {
  const row = await db.prepare('SELECT * FROM payment_channels WHERE id = ?').bind(id).first();
  if (!row) throw new HttpError('支付接口不存在', 404);
  const config = jsonParse(row.config_json, {});
  const required = {
    demo: [],
    yipay: ['gateway_url', 'merchant_id', 'api_key'],
    official: ['gateway_url', 'app_id', 'private_key', 'public_key'],
    mpay: ['gateway_url', 'merchant_id', 'api_key'],
  }[row.type] || [];
  const missing = required.filter((key) => !String(config[key] || '').trim());
  if (missing.length) throw new HttpError(`缺少配置：${missing.join('、')}`, 422);
  return ok({ ok: true, type: row.type });
}

async function listNotifications(db) {
  const settings = await getSettings(db);
  const { results } = await db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 100').all();
  return ok({
    notifications: results || [],
    config: getNotificationConfigForAdmin(settings),
  });
}

async function sendTest(db, request, user) {
  const body = await readJson(request);
  const channel = body.channel === 'sms' ? 'sms' : 'email';
  const recipient = str(body.recipient, 160);
  if (!recipient) throw new HttpError('请输入测试收件人', 422);
  const result = await testNotification(db, { channel, recipient });
  await audit(db, request, user, 'notification.test', channel, null, `测试${channel === 'email' ? '邮件' : '短信'}发送至 ${recipient}`);
  if (result.status === 'failed') throw new HttpError(result.error || '发送失败', 502);
  return ok({ result });
}

async function listAdminServices(db) {
  const { results } = await db
    .prepare(
      `SELECT s.id, s.service_no, s.name, s.ip_address, s.agent_token, s.allow_reboot,
              s.allow_command, s.last_seen_at, s.status, s.expires_at,
              u.name AS customer_name, u.email AS customer_email
         FROM services s JOIN users u ON u.id = s.user_id
        ORDER BY s.id DESC LIMIT 100`,
    )
    .all();
  return ok({
    services: (results || []).map((service) => ({
      ...service,
      online: service.last_seen_at ? Date.now() - new Date(service.last_seen_at.replace(' ', 'T') + 'Z').getTime() < 180000 : false,
    })),
  });
}

async function listServiceTasksAdmin(db, url) {
  const status = str(url.searchParams.get('status'), 20);
  let sql = `SELECT t.*, s.service_no, s.name AS service_name, u.name AS customer_name, u.email AS customer_email
               FROM service_tasks t
               JOIN services s ON s.id = t.service_id
               JOIN users u ON u.id = t.user_id`;
  const binds = [];
  if (status) {
    sql += ' WHERE t.status = ?';
    binds.push(status);
  }
  sql += ' ORDER BY t.id DESC LIMIT 200';
  const { results } = await db.prepare(sql).bind(...binds).all();
  return ok({ tasks: results || [] });
}

async function listLogs(db, url) {
  const limit = Math.min(500, Math.max(20, int(url.searchParams.get('limit'), 100)));
  const { results } = await db
    .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?')
    .bind(limit)
    .all();
  return ok({ logs: results || [] });
}

async function listInvoices(db, url) {
  const { results } = await db
    .prepare(
      `SELECT i.*, u.name AS customer_name, u.email AS customer_email, o.order_no
         FROM invoices i JOIN users u ON u.id = i.user_id JOIN orders o ON o.id = i.order_id
        ORDER BY i.id DESC LIMIT 200`,
    )
    .all();
  return ok({ invoices: results || [] });
}
