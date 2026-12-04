import {
  HttpError,
  addDuration,
  addMinutes,
  bytesToBase64,
  fail,
  formatMoney,
  int,
  invoiceNo,
  isPrivateIp,
  json,
  jsonParse,
  nowIso,
  ok,
  orderNo,
  parseDbDate,
  randomId,
  readJson,
  serviceNo,
  serviceHasPrivateIp,
  str,
} from '../lib.js';
import {
  activeTemplate,
  applicableCampaigns,
  catalogGroups,
  cycleLabel,
  flattenGroups,
  getSettings,
  groupDescendantIds,
  kindLabel,
  priceQuote,
  productRowToJson,
  publicSiteSettings,
} from '../data.js';
import {
  audit,
  createSession,
  currentUser,
  destroySession,
  hashPassword,
  markLogin,
  publicUser,
  requireUser,
  verifyPassword,
} from '../auth.js';
import { pickServicePassword } from '../credentials.js';
import { notifyOrderPaid, sendTemplatedNotification, testNotification } from '../notifications.js';
import { allocateProductIps, assignIpToService, attachIpsToService, countAvailableIps, releaseOrderIps } from '../ips.js';
import { handleSupport } from '../support.js';
import { handleDomains } from '../domains.js';
import {
  channelByCode,
  channelById,
  createGatewayPayment,
  enabledPaymentChannels,
  fulfillPaidOrder,
  verifyPaymentNotify,
} from '../payments.js';

function includeRoute(path, prefix) {
  return path === prefix || path.startsWith(`${prefix}/`);
}

export async function handlePublic(request, env, ctx, url, path) {
  const db = env.DB;
  const method = request.method.toUpperCase();

  if (path === '/api/health' && method === 'GET') {
    return ok({ service: '衡枢财务系统', time: nowIso() });
  }

  if (path === '/api/home' && method === 'GET') return home(db);

  if (path.startsWith('/api/domains')) {
    const domain = await handleDomains(request, db, url, path);
    if (domain) return domain;
  }

  if (path.startsWith('/api/support')) {
    const support = await handleSupport(request, db, url, path);
    if (support) return support;
  }

  if (path === '/api/payments/channels' && method === 'GET') return publicPaymentChannels(db);
  const notifyMatch = path.match(/^\/api\/payments\/notify\/([^/]+)$/);
  if (notifyMatch && (method === 'GET' || method === 'POST')) return paymentNotify(db, ctx, notifyMatch[1], request);


  if (path === '/api/catalog' && method === 'GET') return catalog(db, url);

  const productMatch = path.match(/^\/api\/products\/([^/]+)$/);
  if (productMatch && method === 'GET') return productDetail(db, productMatch[1]);

  if (path === '/api/coupons/validate' && method === 'POST') return validateCoupon(db, request);

  if (path === '/api/auth/me' && method === 'GET') {
    const user = await currentUser(db, request);
    return ok({ user: publicUser(user) });
  }
  if (path === '/api/auth/login' && method === 'POST') return login(db, request);
  if (path === '/api/auth/register' && method === 'POST') return register(db, request, ctx);
  if (path === '/api/auth/logout' && method === 'POST') {
    const cookie = await destroySession(db, request);
    return json({ ok: true }, 200, { 'set-cookie': cookie });
  }

  if (path === '/api/orders' && method === 'POST') return createOrder(db, request, ctx);
  if (path === '/api/orders' && method === 'GET') return myOrders(db, request);

  const orderMatch = path.match(/^\/api\/orders\/([^/]+)$/);
  if (orderMatch && method === 'GET') return orderDetail(db, request, orderMatch[1]);

  const payMatch = path.match(/^\/api\/orders\/([^/]+)\/pay$/);
  if (payMatch && method === 'POST') return payOrder(db, request, ctx, payMatch[1]);

  const paymentMatch = path.match(/^\/api\/orders\/([^/]+)\/payments$/);
  if (paymentMatch && method === 'POST') return createOrderPayment(db, request, ctx, paymentMatch[1]);

  if (path === '/api/account' && method === 'GET') return account(db, request);
  if (path === '/api/account/profile' && method === 'PUT') return updateProfile(db, request);
  if (path === '/api/account/password' && method === 'PUT') return updatePassword(db, request);

  const serviceDetailMatch = path.match(/^\/api\/services\/(\d+)$/);
  if (serviceDetailMatch && method === 'GET') return serviceDetail(db, request, int(serviceDetailMatch[1]), env);

  const renewMatch = path.match(/^\/api\/services\/(\d+)\/auto-renew$/);
  if (renewMatch && method === 'PUT') return setAutoRenew(db, request, int(renewMatch[1]));

  const serviceTasksMatch = path.match(/^\/api\/services\/(\d+)\/tasks$/);
  if (serviceTasksMatch && method === 'GET') return listServiceTasks(db, request, int(serviceTasksMatch[1]));
  if (serviceTasksMatch && method === 'POST') return createServiceTask(db, request, int(serviceTasksMatch[1]));

  if (path === '/api/agent/heartbeat' && method === 'POST') return agentHeartbeat(db, request);
  if (path === '/api/agent/tasks' && method === 'GET') return agentTasks(db, request);
  const agentResultMatch = path.match(/^\/api\/agent\/tasks\/(\d+)\/result$/);
  if (agentResultMatch && method === 'POST') return agentTaskResult(db, request, int(agentResultMatch[1]));

  return null;
}

async function home(db) {
  const settings = await getSettings(db);
  const template = await activeTemplate(db, settings);
  const groupsTree = await catalogGroups(db);
  const flat = flattenGroups(groupsTree);
  const { results: productRows } = await db
    .prepare(
      "SELECT * FROM products WHERE status = 'active' ORDER BY featured DESC, sort ASC, id ASC LIMIT 30",
    )
    .all();
  const products = (productRows || []).map((row) => productRowToJson(row, flat));
  const featured = products.filter((p) => p.featured).slice(0, 4);
  const fallback = products.slice(0, 4);
  const { results: campaignRows } = await db
    .prepare("SELECT * FROM campaigns WHERE status = 'active' ORDER BY id DESC")
    .all();
  const now = Date.now();
  const campaigns = (campaignRows || [])
    .filter((c) => {
      if (c.starts_at && parseDbDate(c.starts_at).getTime() > now) return false;
      if (c.ends_at && parseDbDate(c.ends_at).getTime() < now) return false;
      return true;
    })
    .slice(0, 3)
    .map((c) => ({
      id: c.id,
      name: c.name,
      banner: c.banner,
      description: c.description,
      type: c.type,
      value: c.value,
      min_total: c.min_total,
      ends_at: c.ends_at,
    }));
  const stock = products.reduce((sum, p) => sum + p.stock, 0);
  const locations = new Set(products.map((p) => p.location).filter(Boolean)).size;
  return ok({
    site: publicSiteSettings(settings),
    template,
    groups: groupsTree,
    products: featured.length ? featured : fallback,
    campaigns,
    stats: {
      available_stock: stock,
      locations,
      product_count: products.length,
      delivery_minutes: 6,
    },
  });
}

async function catalog(db, url) {
  const settings = await getSettings(db);
  const groupsTree = await catalogGroups(db);
  const flat = flattenGroups(groupsTree);
  const rawGroups = await db.prepare('SELECT * FROM groups WHERE visible = 1').all();
  const groupSlug = str(url.searchParams.get('group'), 100);
  const kind = str(url.searchParams.get('kind'), 20);
  const q = str(url.searchParams.get('q'), 100).toLowerCase();
  let groupIds = null;
  if (groupSlug) {
    const selected = (rawGroups.results || []).find((g) => g.slug === groupSlug);
    if (selected) groupIds = groupDescendantIds(rawGroups.results || [], selected.id);
  }
  const { results } = await db
    .prepare("SELECT * FROM products WHERE status = 'active' ORDER BY featured DESC, sort ASC, id ASC")
    .all();
  let products = (results || []).map((row) => productRowToJson(row, flat));
  if (groupIds) products = products.filter((p) => groupIds.has(p.group_id));
  if (kind && ['cloud', 'vhost', 'dedicated'].includes(kind)) products = products.filter((p) => p.kind === kind);
  if (q) {
    products = products.filter((p) =>
      [p.name, p.summary, p.location, p.kind_label, JSON.stringify(p.specs)]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }
  return ok({
    site: publicSiteSettings(settings),
    groups: groupsTree,
    products,
    filters: { group: groupSlug, kind, q },
    kinds: [
      { key: 'cloud', name: '云服务器' },
      { key: 'vhost', name: '虚拟主机' },
      { key: 'dedicated', name: '实体服务器' },
    ],
  });
}

async function productDetail(db, slug) {
  let key = slug;
  try { key = decodeURIComponent(slug); } catch { key = slug; }
  const settings = await getSettings(db);
  const groupsTree = await catalogGroups(db);
  const flat = flattenGroups(groupsTree);
  const row = await db
    .prepare("SELECT * FROM products WHERE (slug = ? OR CAST(id AS TEXT) = ?) AND status = 'active'")
    .bind(key, key)
    .first();
  if (!row) throw new HttpError('该机器不存在或已下架', 404);
  const product = productRowToJson(row, flat);
  const { results } = await db
    .prepare("SELECT * FROM products WHERE status = 'active' AND id != ? AND group_id = ? ORDER BY sort ASC LIMIT 3")
    .bind(row.id, row.group_id)
    .all();
  const related = (results || []).map((r) => productRowToJson(r, flat));
  const campaigns = await applicableCampaigns(db, product.price_cents);
  return ok({
    site: publicSiteSettings(settings),
    product,
    related,
    campaign: campaigns[0] || null,
  });
}

async function validateCoupon(db, request) {
  const body = await readJson(request);
  const user = await currentUser(db, request);
  const product = await db
    .prepare("SELECT * FROM products WHERE id = ? AND status = 'active'")
    .bind(int(body.product_id))
    .first();
  if (!product) throw new HttpError('机器不存在', 404);
  const groups = await db.prepare('SELECT * FROM groups').all();
  const serialized = productRowToJson(product, groups.results || []);
  const quote = await priceQuote(
    db,
    serialized,
    {
      cycleIndex: int(body.cycle_index),
      quantity: int(body.quantity, 1),
      configKeys: body.config_keys || [],
      configValues: body.config_values || {},
      coupon_code: str(body.coupon_code, 64),
    },
    user,
  );
  if (quote.coupon_error && !quote.coupon) {
    return ok({ valid: false, error: quote.coupon_error, quote });
  }
  return ok({ valid: !!quote.coupon, quote });
}

async function login(db, request) {
  const body = await readJson(request);
  const account = str(body.email || body.account, 160);
  const password = String(body.password || '');
  if (!account || !password) throw new HttpError('请输入账号和密码', 422);
  const user = await db
    .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR phone = ?')
    .bind(account, account)
    .first();
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    throw new HttpError('账号或密码不正确', 401);
  }
  if (user.status !== 'active') throw new HttpError('账户已被停用，请联系管理员', 403);
  const session = await createSession(db, user.id, request);
  await markLogin(db, user.id);
  await audit(db, request, user, 'auth.login', 'user', user.id, '登录系统');
  return json({ ok: true, user: publicUser(user) }, 200, { 'set-cookie': session.cookie });
}

async function register(db, request, ctx) {
  const settings = await getSettings(db);
  if (settings.registration_enabled === '0') throw new HttpError('当前未开放注册', 403);
  const body = await readJson(request);
  const name = str(body.name, 80);
  const email = str(body.email, 160).toLowerCase();
  const password = String(body.password || '');
  const phone = str(body.phone, 30);
  const company = str(body.company, 120);
  if (!name || !email) throw new HttpError('请填写姓名与邮箱', 422);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError('邮箱格式不正确', 422);
  if (password.length < 8) throw new HttpError('密码至少 8 位字符', 422);
  const exists = await db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').bind(email).first();
  if (exists) throw new HttpError('该邮箱已注册', 409);
  const passwordHash = await hashPassword(password);
  const result = await db
    .prepare(
      `INSERT INTO users (name, email, phone, company, password_hash, role, status)
       VALUES (?, ?, ?, ?, ?, 'customer', 'active')`,
    )
    .bind(name, email, phone || null, company || null, passwordHash)
    .run();
  const userId = result.meta?.last_row_id;
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();
  const session = await createSession(db, userId, request);
  await audit(db, request, user, 'auth.register', 'user', userId, '注册账户');
  if (ctx?.waitUntil) {
    ctx.waitUntil(
      sendTemplatedNotification(db, 'email', 'welcome', email, { name }, null).catch(() => {}),
    );
  }
  return json({ ok: true, user: publicUser(user) }, 201, { 'set-cookie': session.cookie });
}

async function createOrder(db, request, ctx) {
  const user = await requireUser(db, request);
  const body = await readJson(request);
  const product = await db.prepare('SELECT * FROM products WHERE id = ?').bind(int(body.product_id)).first();
  if (!product) throw new HttpError('机器不存在', 404);
  if (product.status !== 'active') throw new HttpError('该机器当前不可售', 409);
  const groups = await db.prepare('SELECT * FROM groups').all();
  const serialized = productRowToJson(product, groups.results || []);
  const quantity = Math.min(100, Math.max(1, int(body.quantity, 1)));
  if (product.stock < quantity) throw new HttpError('库存不足，请减少数量或联系客服', 409);
  const availableIps = await countAvailableIps(db, product.id);
  if (availableIps < quantity) throw new HttpError(`IP 池库存不足：需要 ${quantity} 个，当前可用 ${availableIps} 个，请联系客服补充`, 409);
  const quote = await priceQuote(
    db,
    serialized,
    {
      cycleIndex: int(body.cycle_index),
      quantity,
      configKeys: body.config_keys || [],
      configValues: body.config_values || {},
      coupon_code: str(body.coupon_code, 64),
    },
    user,
  );
  if (quote.coupon_error && !quote.coupon) throw new HttpError(quote.coupon_error, 422);
  const methods = jsonParse((await getSettings(db)).payment_methods, []);
  const method = str(body.payment_method, 30) || 'alipay';
  if (methods.length && !methods.some((m) => m.key === method && m.enabled !== false)) {
    throw new HttpError('支付方式不可用', 422);
  }
  if (method === 'balance' && user.balance_cents < quote.total_cents) {
    throw new HttpError('账户余额不足以支付该订单', 422);
  }
  const settings = await getSettings(db);
  const no = orderNo();
  const expires = addMinutes(new Date(), int(settings.order_expire_minutes, 30));
  const result = await db
    .prepare(
      `INSERT INTO orders
        (order_no, user_id, product_id, product_name, cycle_unit, cycle_qty, quantity,
         unit_price_cents, subtotal_cents, addon_cents, campaign_discount, coupon_discount,
         discount_cents, total_cents, coupon_code, config_json, specs_json, ip_address,
         status, payment_method, expires_at, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_payment', ?, ?, ?)`,
    )
    .bind(
      no,
      user.id,
      product.id,
      product.name,
      quote.cycle.unit,
      quote.cycle.qty,
      quantity,
      quote.unit_price_cents,
      quote.subtotal_cents,
      quote.addon_cents,
      quote.campaign_discount,
      quote.coupon_discount,
      quote.discount_cents,
      quote.total_cents,
      quote.coupon?.code || null,
      JSON.stringify(quote.config),
      JSON.stringify(serialized.specs),
      product.ip_address,
      method,
      expires,
      str(body.note, 500) || null,
    )
    .run();
  const orderId = result.meta?.last_row_id;
  await db
    .prepare(
      `INSERT INTO invoices (invoice_no, order_id, user_id, title, amount_cents, status, issued_at)
       VALUES (?, ?, ?, ?, ?, 'unpaid', datetime('now'))`,
    )
    .bind(invoiceNo(), orderId, user.id, user.company || user.name, quote.total_cents)
    .run();
  await audit(db, request, user, 'order.create', 'order', no, `创建订单 ${product.name}，金额 ${formatMoney(quote.total_cents)}`);
  return ok({
    order_no: no,
    total_cents: quote.total_cents,
    quote,
    expires_at: expires,
  }, 201);
}

async function loadOrderForUser(db, request, no) {
  const user = await requireUser(db, request);
  const order = await db
    .prepare(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone
         FROM orders o JOIN users u ON u.id = o.user_id
        WHERE o.order_no = ?`,
    )
    .bind(no)
    .first();
  if (!order) throw new HttpError('订单不存在', 404);
  if (order.user_id !== user.id && user.role !== 'admin') throw new HttpError('无权查看该订单', 403);
  return { order, user };
}

function publicServiceRow(service, { admin = false, tasks = [] } = {}) {
  if (!service) return null;
  const { agent_token, ...safe } = service;
  return {
    ...safe,
    ip_address: service.ip_address || null,
    ip_assigned: !!service.ip_address,
    allow_reboot: !!service.allow_reboot,
    allow_command: !!service.allow_command,
    specs: jsonParse(service.specs_json, {}),
    config: jsonParse(service.config_json, []),
    tasks,
  };
}

export function serializeOrder(row, { admin = false } = {}) {
  if (!row) return null;
  return {
    id: row.id,
    order_no: row.order_no,
    user_id: row.user_id,
    customer_name: row.customer_name || '',
    customer_email: row.customer_email || '',
    customer_phone: row.customer_phone || '',
    product_id: row.product_id,
    product_name: row.product_name,
    cycle_unit: row.cycle_unit,
    cycle_qty: row.cycle_qty,
    cycle_label: cycleLabel({ unit: row.cycle_unit, qty: row.cycle_qty }),
    quantity: row.quantity,
    unit_price_cents: row.unit_price_cents,
    subtotal_cents: row.subtotal_cents,
    addon_cents: row.addon_cents,
    campaign_discount: row.campaign_discount,
    coupon_discount: row.coupon_discount,
    discount_cents: row.discount_cents,
    total_cents: row.total_cents,
    coupon_code: row.coupon_code,
    config: jsonParse(row.config_json, []),
    specs: jsonParse(row.specs_json, {}),
    ip_address: row.ip_address || null,
    ip_assigned: !!row.ip_address,
    status: row.status,
    payment_method: row.payment_method,
    paid_at: row.paid_at,
    expires_at: row.expires_at,
    note: row.note,
    created_at: row.created_at,
    updated_at: row.updated_at,
    invoice_no: row.invoice_no || null,
    invoice_status: row.invoice_status || null,
    service_no: row.service_no || null,
    service_status: row.service_status || null,
    service_expires_at: row.service_expires_at || null,
  };
}

async function orderDetail(db, request, no) {
  const { order, user } = await loadOrderForUser(db, request, no);
  const invoice = await db.prepare('SELECT * FROM invoices WHERE order_id = ?').bind(order.id).first();
  const service = await db.prepare('SELECT * FROM services WHERE order_id = ?').bind(order.id).first();
  return ok({
    order: serializeOrder({
      ...order,
      invoice_no: invoice?.invoice_no,
      invoice_status: invoice?.status,
      service_no: service?.service_no,
      service_status: service?.status,
      service_expires_at: service?.expires_at,
    }),
    invoice: invoice || null,
    service: publicServiceRow(service, { admin: user.role === 'admin' }),
  });
}

async function publicPaymentChannels(db) {
  const channels = await enabledPaymentChannels(db);
  return ok({
    channels: channels.map(({ id, code, name, type }) => ({ id, code, name, type })),
  });
}

async function createOrderPayment(db, request, ctx, no) {
  const { order } = await loadOrderForUser(db, request, no);
  if (order.status === 'active') return ok({ already_paid: true });
  if (order.status !== 'pending_payment') throw new HttpError('当前订单状态不能支付', 409);
  const body = await readJson(request);
  let channel = int(body.channel_id) ? await channelById(db, int(body.channel_id)) : null;
  if (!channel && body.channel) channel = await channelByCode(db, str(body.channel, 40));
  if (!channel) channel = (await enabledPaymentChannels(db))[0];
  if (!channel || !channel.enabled) throw new HttpError('支付接口未启用，请联系管理员', 422);
  const payment = await createGatewayPayment(db, request, order, channel);
  await db
    .prepare("UPDATE orders SET payment_method = ?, updated_at = datetime('now') WHERE id = ? AND status = 'pending_payment'")
    .bind(channel.code, order.id)
    .run();
  return ok({ ...payment, channel: { id: channel.id, code: channel.code, name: channel.name, type: channel.type } });
}

async function paymentNotify(db, ctx, code, request) {
  const channel = await channelByCode(db, code);
  if (!channel || !channel.enabled) throw new HttpError('支付接口不存在或未启用', 404);
  const url = new URL(request.url);
  const params = Object.fromEntries(url.searchParams.entries());
  if (request.method === 'POST') {
    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      Object.assign(params, await readJson(request).catch(() => ({})));
    } else {
      const form = await request.formData().catch(() => null);
      if (form) for (const [key, value] of form.entries()) params[key] = String(value);
    }
  }
  const result = await verifyPaymentNotify(db, channel, params);
  if (!result.orderNo) throw new HttpError('回调缺少订单号', 422);
  const order = await db.prepare('SELECT * FROM orders WHERE order_no = ?').bind(result.orderNo).first();
  if (!order) throw new HttpError('订单不存在', 404);
  if (order.status === 'active') {
    return channel.type === 'yipay' ? new Response('success') : ok({ ok: true, already_paid: true });
  }
  if (order.status !== 'pending_payment') throw new HttpError('订单状态不能交付', 409);
  if (!Number.isFinite(result.amountCents) || Math.abs(result.amountCents - order.total_cents) > 1) {
    throw new HttpError('回调金额与订单金额不一致', 409);
  }
  await fulfillPaidOrder(db, order, { method: channel.code, ctx });
  return channel.type === 'yipay' ? new Response('success') : ok({ ok: true });
}

async function payOrder(db, request, ctx, no) {
  const { order, user } = await loadOrderForUser(db, request, no);
  const canSeeIp = user.role === 'admin';
  const safeService = (service) => publicServiceRow(service, { admin: canSeeIp });
  if (order.status === 'active') {
    const service = await db.prepare('SELECT * FROM services WHERE order_id = ?').bind(order.id).first();
    return ok({ already_paid: true, service: safeService(service) });
  }
  if (order.status !== 'pending_payment') throw new HttpError('当前订单状态不能支付', 409);
  if (order.expires_at && parseDbDate(order.expires_at).getTime() < Date.now()) {
    await db.prepare("UPDATE orders SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").bind(order.id).run();
    throw new HttpError('订单已超过支付时限，请重新下单', 409);
  }
  const body = await readJson(request).catch(() => ({}));
  const method = str(body.payment_method, 30) || order.payment_method || 'alipay';
  if (method === 'balance' && user.balance_cents < order.total_cents) {
    throw new HttpError('账户余额不足', 422);
  }
  const product = order.product_id
    ? await db.prepare('SELECT * FROM products WHERE id = ?').bind(order.product_id).first()
    : null;
  if (!product) throw new HttpError('订单关联的机器不存在', 409);
  const availableIps = await countAvailableIps(db, product.id);
  if (availableIps < order.quantity) {
    throw new HttpError(`IP 池库存不足：需要 ${order.quantity} 个，当前可用 ${availableIps} 个，请联系管理员补充`, 409);
  }

  let stockTaken = false;
  let balanceTaken = false;
  let allocated = [];
  try {
    const stockUpdate = await db
      .prepare("UPDATE products SET stock = stock - ?, updated_at = datetime('now') WHERE id = ? AND stock >= ?")
      .bind(order.quantity, order.product_id, order.quantity)
      .run();
    if ((stockUpdate.meta?.changes || 0) < 1) throw new HttpError('库存不足，支付未完成', 409);
    stockTaken = true;

    if (method === 'balance') {
      const balanceUpdate = await db
        .prepare('UPDATE users SET balance_cents = balance_cents - ? WHERE id = ? AND balance_cents >= ?')
        .bind(order.total_cents, user.id, order.total_cents)
        .run();
      if ((balanceUpdate.meta?.changes || 0) < 1) throw new HttpError('账户余额不足', 422);
      balanceTaken = true;
    }

    allocated = await allocateProductIps(db, product.id, order.quantity, order.id);
    const ipText = allocated.map((ip) => ip.ip_address).join(', ');
    const servicePassword = await pickServicePassword(db, product);
    let service = await db.prepare('SELECT * FROM services WHERE order_id = ?').bind(order.id).first();
    if (!service) {
      const svcNo = serviceNo();
      const expires = addDuration(new Date(), order.cycle_unit, order.cycle_qty);
      await db
        .prepare(
          `INSERT INTO services
            (service_no, user_id, order_id, product_id, name, ip_address, specs_json, config_json,
             cycle_unit, cycle_qty, status, auto_renew, expires_at, agent_token, allow_reboot, allow_command,
             login_username, login_password, os_name)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 1, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          svcNo,
          order.user_id,
          order.id,
          order.product_id,
          order.product_name,
          ipText,
          order.specs_json,
          order.config_json,
          order.cycle_unit,
          order.cycle_qty,
          expires,
          randomId(40),
          product.allow_reboot ? 1 : 0,
          product.allow_command ? 1 : 0,
          product.login_username || 'root',
          servicePassword,
          product.os_name || 'Debian 12',
        )
        .run();
      service = await db.prepare('SELECT * FROM services WHERE service_no = ?').bind(svcNo).first();
      if (service) await attachIpsToService(db, allocated, service.id);
    } else if (service) {
      await assignIpToService(db, order.id, service.id);
    }
    await db
      .prepare(
        `UPDATE orders SET status = 'active', payment_method = ?, paid_at = datetime('now'),
          ip_address = ?, updated_at = datetime('now')
          WHERE id = ? AND status = 'pending_payment'`,
      )
      .bind(method, ipText, order.id)
      .run();
    await db.prepare("UPDATE invoices SET status = 'paid', paid_at = datetime('now') WHERE order_id = ?").bind(order.id).run();
    if (order.coupon_code) {
      await db
        .prepare('UPDATE coupons SET used_count = used_count + 1 WHERE UPPER(code) = UPPER(?)')
        .bind(order.coupon_code)
        .run();
    }
    if (!service) {
      service = await db.prepare('SELECT * FROM services WHERE order_id = ?').bind(order.id).first();
    }
    await audit(db, request, user, 'order.pay', 'order', order.order_no, `支付订单，金额 ${formatMoney(order.total_cents)}`);
    if (ctx?.waitUntil) ctx.waitUntil(notifyOrderPaid(db, order, user).catch(() => {}));
    return ok({
      order_no: order.order_no,
      total_cents: order.total_cents,
      service: safeService(service),
      payment_method: method,
    });
  } catch (error) {
    if (allocated.length) await releaseOrderIps(db, order.id).catch(() => {});
    if (stockTaken && order.product_id) {
      await db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').bind(order.quantity, order.product_id).run().catch(() => {});
    }
    if (balanceTaken) {
      await db.prepare('UPDATE users SET balance_cents = balance_cents + ? WHERE id = ?').bind(order.total_cents, user.id).run().catch(() => {});
    }
    throw error;
  }
}

async function myOrders(db, request) {
  const user = await requireUser(db, request);
  const { results } = await db
    .prepare(
      `SELECT o.*, i.invoice_no, i.status AS invoice_status, s.service_no, s.status AS service_status
         FROM orders o
         LEFT JOIN invoices i ON i.order_id = o.id
         LEFT JOIN services s ON s.order_id = o.id
        WHERE o.user_id = ? ORDER BY o.id DESC LIMIT 100`,
    )
    .bind(user.id)
    .all();
  return ok({ orders: (results || []).map((r) => serializeOrder(r)) });
}

async function account(db, request) {
  const user = await requireUser(db, request);
  const { results: services } = await db
    .prepare('SELECT * FROM services WHERE user_id = ? ORDER BY id DESC LIMIT 100')
    .bind(user.id)
    .all();
  const { results: orders } = await db
    .prepare(
      `SELECT o.*, i.invoice_no, i.status AS invoice_status
         FROM orders o LEFT JOIN invoices i ON i.order_id = o.id
        WHERE o.user_id = ? ORDER BY o.id DESC LIMIT 50`,
    )
    .bind(user.id)
    .all();
  const { results: invoices } = await db
    .prepare('SELECT * FROM invoices WHERE user_id = ? ORDER BY id DESC LIMIT 50')
    .bind(user.id)
    .all();
  const { results: tasks } = await db
    .prepare('SELECT id, task_no, service_id, type, command, status, output, error, created_at, started_at, finished_at FROM service_tasks WHERE user_id = ? ORDER BY id DESC LIMIT 60')
    .bind(user.id)
    .all();
  const stats = {
    active_services: services.filter((s) => s.status === 'active').length,
    expiring_services: services.filter((s) => {
      if (!s.expires_at) return false;
      const diff = parseDbDate(s.expires_at).getTime() - Date.now();
      return diff > 0 && diff < 30 * 86400000;
    }).length,
    total_spent: orders
      .filter((o) => ['active', 'paid', 'provisioning'].includes(o.status))
      .reduce((sum, o) => sum + o.total_cents, 0),
    pending_orders: orders.filter((o) => o.status === 'pending_payment').length,
  };
  return ok({
    user: publicUser(user),
    services: services.map((service) => ({
      ...publicServiceRow(service, {
        tasks: (tasks || []).filter((task) => task.service_id === service.id).slice(0, 6),
      }),
      cycle_label: cycleLabel({ unit: service.cycle_unit, qty: service.cycle_qty }),
    })),
    orders: orders.map((o) => serializeOrder(o)),
    invoices,
    stats,
  });
}

async function updateProfile(db, request) {
  const user = await requireUser(db, request);
  const body = await readJson(request);
  const name = str(body.name, 80);
  if (!name) throw new HttpError('姓名不能为空', 422);
  const phone = str(body.phone, 30);
  const company = str(body.company, 120);
  await db.prepare('UPDATE users SET name = ?, phone = ?, company = ? WHERE id = ?').bind(name, phone || null, company || null, user.id).run();
  const updated = await db.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first();
  await audit(db, request, user, 'account.profile', 'user', user.id, '更新账户资料');
  return ok({ user: publicUser(updated) });
}

async function updatePassword(db, request) {
  const user = await requireUser(db, request);
  const body = await readJson(request);
  const current = String(body.current_password || '');
  const next = String(body.new_password || '');
  const row = await db.prepare('SELECT password_hash FROM users WHERE id = ?').bind(user.id).first();
  if (!(await verifyPassword(current, row.password_hash))) throw new HttpError('当前密码不正确', 422);
  if (next.length < 8) throw new HttpError('新密码至少 8 位字符', 422);
  const hash = await hashPassword(next);
  await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(hash, user.id).run();
  await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id).run();
  await audit(db, request, user, 'account.password', 'user', user.id, '修改密码');
  const session = await createSession(db, user.id, request);
  return json({ ok: true }, 200, { 'set-cookie': session.cookie });
}

async function setAutoRenew(db, request, serviceId) {
  const user = await requireUser(db, request);
  const body = await readJson(request);
  const service = await db.prepare('SELECT * FROM services WHERE id = ? AND user_id = ?').bind(serviceId, user.id).first();
  if (!service) throw new HttpError('服务不存在', 404);
  const autoRenew = body.auto_renew ? 1 : 0;
  await db.prepare('UPDATE services SET auto_renew = ? WHERE id = ?').bind(autoRenew, serviceId).run();
  return ok({ auto_renew: !!autoRenew });
}


/* ============================================================
   服务控制 / 异步任务
   ============================================================ */
async function serviceDetail(db, request, id, env = {}) {
  const user = await requireUser(db, request);
  const service = await db
    .prepare('SELECT * FROM services WHERE id = ? AND (user_id = ? OR ? = \'admin\')')
    .bind(id, user.id, user.role)
    .first();
  if (!service) throw new HttpError('服务不存在', 404);
  const order = service.order_id
    ? await db.prepare('SELECT * FROM orders WHERE id = ?').bind(service.order_id).first()
    : null;
  const { results: tasks } = await db
    .prepare(
      `SELECT id, task_no, type, command, status, output, error, created_at, started_at, finished_at
         FROM service_tasks WHERE service_id = ? ORDER BY id DESC LIMIT 30`,
    )
    .bind(id)
    .all();
  const ipList = String(service.ip_address || '')
    .split(/\s*,\s*/)
    .filter(Boolean)
    .map((address) => {
      const privateIp = isPrivateIp(address);
      let websshUrl = null;
      if (!privateIp && env.WEBSSH_KEY) {
        const target = new URL(env.WEBSSH_URL || 'https://ssh.hengshu.ccwu.cc/');
        target.searchParams.set('host', address);
        target.searchParams.set('username', service.login_username || 'root');
        target.searchParams.set('password', bytesToBase64(new TextEncoder().encode(service.login_password || '')));
        target.searchParams.set('key', env.WEBSSH_KEY);
        websshUrl = target.toString();
      }
      return { address, private: privateIp, webssh_url: websshUrl };
    });
  const websshUrl = ipList.find((ip) => ip.webssh_url)?.webssh_url || null;
  return ok({
    service: { ...publicServiceRow(service), cycle_label: cycleLabel({ unit: service.cycle_unit, qty: service.cycle_qty }) },
    ips: ipList,
    webssh_url: websshUrl,
    order: order ? serializeOrder(order) : null,
    tasks: tasks || [],
    private_ip: serviceHasPrivateIp(service.ip_address),
    controls: {
      power: !!service.allow_reboot,
      command: !!service.allow_command,
      online: service.last_seen_at ? Date.now() - parseDbDate(service.last_seen_at).getTime() < 180000 : false,
      last_seen_at: service.last_seen_at || null,
      webssh: !!service.ip_address && !serviceHasPrivateIp(service.ip_address),
    },
  });
}

async function listServiceTasks(db, request, serviceId) {
  const user = await requireUser(db, request);
  const service = await db
    .prepare('SELECT * FROM services WHERE id = ? AND user_id = ?')
    .bind(serviceId, user.id)
    .first();
  if (!service) throw new HttpError('服务不存在', 404);
  const { results } = await db
    .prepare(
      `SELECT id, task_no, type, command, status, output, error, created_at, started_at, finished_at
         FROM service_tasks WHERE service_id = ? ORDER BY id DESC LIMIT 30`,
    )
    .bind(serviceId)
    .all();
  return ok({
    service: publicServiceRow(service),
    tasks: results || [],
    controls: {
      reboot: !!service.allow_reboot,
      command: !!service.allow_command,
      online: service.last_seen_at ? (Date.now() - parseDbDate(service.last_seen_at).getTime() < 180000) : false,
      last_seen_at: service.last_seen_at || null,
    },
  });
}

async function createServiceTask(db, request, serviceId) {
  const user = await requireUser(db, request);
  const service = await db
    .prepare('SELECT * FROM services WHERE id = ? AND user_id = ?')
    .bind(serviceId, user.id)
    .first();
  if (!service) throw new HttpError('服务不存在', 404);
  if (service.status !== 'active') throw new HttpError('当前服务状态不能执行操作', 409);
  const body = await readJson(request);
  const type = ['reboot', 'shutdown', 'reinstall', 'command'].includes(body.type) ? body.type : '';
  if (!type) throw new HttpError('任务类型不合法', 422);
  if (['reboot', 'shutdown', 'reinstall'].includes(type) && !service.allow_reboot) throw new HttpError('该服务未开放电源操作', 403);
  if (type === 'command' && !service.allow_command) throw new HttpError('该服务未开放命令执行', 403);
  if (serviceHasPrivateIp(service.ip_address)) throw new HttpError('若 IP 是内网 IP，无法进行操作，请自行通过 SSH 连接', 422);
  const command = type === 'command' ? str(body.command, 500) : type === 'reinstall' ? (str(body.os, 80) || service.os_name || 'Debian 12') : null;
  if (type === 'command' && !command) throw new HttpError('请输入要执行的命令', 422);
  const pending = await db
    .prepare("SELECT COUNT(*) AS n FROM service_tasks WHERE service_id = ? AND status IN ('queued','running')")
    .bind(serviceId)
    .first();
  if ((pending?.n || 0) >= 3) throw new HttpError('当前有任务正在执行，请稍后再试', 429);
  const taskNo = `TASK${new Date().toISOString().slice(0, 10).replaceAll('-', '')}${randomId(6)}`;
  const result = await db
    .prepare(
      `INSERT INTO service_tasks (task_no, service_id, user_id, type, command, status)
       VALUES (?, ?, ?, ?, ?, 'queued')`,
    )
    .bind(taskNo, serviceId, user.id, type, command)
    .run();
  await audit(db, request, user, `service.task.${type}`, 'service', serviceId, type === 'reboot' ? '提交重启任务' : `提交命令任务：${command}`);
  const task = await db
    .prepare('SELECT id, task_no, type, command, status, created_at FROM service_tasks WHERE id = ?')
    .bind(result.meta?.last_row_id)
    .first();
  return ok({ task }, 201);
}

async function agentService(db, request) {
  const token = request.headers.get('x-agent-token') || '';
  if (!token || token.length < 20) throw new HttpError('缺少 agent 凭据', 401);
  const service = await db.prepare('SELECT * FROM services WHERE agent_token = ?').bind(token).first();
  if (!service) throw new HttpError('agent 凭据无效', 401);
  return service;
}

async function agentHeartbeat(db, request) {
  const service = await agentService(db, request);
  await db.prepare("UPDATE services SET last_seen_at = datetime('now') WHERE id = ?").bind(service.id).run();
  const queued = await db
    .prepare("SELECT COUNT(*) AS n FROM service_tasks WHERE service_id = ? AND status = 'queued'")
    .bind(service.id)
    .first();
  return ok({ service_no: service.service_no, queued: queued?.n || 0, server_time: nowIso() });
}

async function agentTasks(db, request) {
  const service = await agentService(db, request);
  await db.prepare("UPDATE services SET last_seen_at = datetime('now') WHERE id = ?").bind(service.id).run();
  const { results } = await db
    .prepare(
      `SELECT id, task_no, type, command, created_at
         FROM service_tasks WHERE service_id = ? AND status = 'queued'
         ORDER BY id ASC LIMIT 5`,
    )
    .bind(service.id)
    .all();
  const tasks = results || [];
  for (const task of tasks) {
    await db
      .prepare("UPDATE service_tasks SET status = 'running', started_at = datetime('now') WHERE id = ? AND status = 'queued'")
      .bind(task.id)
      .run();
  }
  return ok({ tasks });
}

async function agentTaskResult(db, request, taskId) {
  const service = await agentService(db, request);
  const task = await db
    .prepare('SELECT * FROM service_tasks WHERE id = ? AND service_id = ?')
    .bind(taskId, service.id)
    .first();
  if (!task) throw new HttpError('任务不存在', 404);
  const body = await readJson(request);
  const status = body.status === 'success' ? 'success' : 'failed';
  const output = str(body.output, 5000) || null;
  const error = str(body.error, 1000) || null;
  await db
    .prepare(
      "UPDATE service_tasks SET status = ?, output = ?, error = ?, finished_at = datetime('now') WHERE id = ?",
    )
    .bind(status, output, error, taskId)
    .run();
  await db.prepare("UPDATE services SET last_seen_at = datetime('now') WHERE id = ?").bind(service.id).run();
  return ok({ task_id: taskId, status });
}
