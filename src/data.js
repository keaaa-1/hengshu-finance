import {
  addDuration,
  int,
  jsonParse,
  parseDbDate,
  publicMaskIp,
  str,
} from './lib.js';

export async function getSettings(db) {
  const { results } = await db.prepare('SELECT key, value FROM settings').all();
  const map = {};
  for (const row of results || []) map[row.key] = row.value;
  return map;
}

export async function getSetting(db, key, fallback = '') {
  const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first();
  return row ? row.value : fallback;
}

export function settingBool(settings, key, fallback = false) {
  if (!(key in settings)) return fallback;
  return settings[key] === '1' || settings[key] === 'true';
}

export function parsePaymentMethods(settings) {
  const parsed = jsonParse(settings.payment_methods, []);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((p) => p && p.enabled !== false);
}

export function publicSiteSettings(settings) {
  return {
    site_name: settings.site_name || '衡枢IDC',
    site_short_name: settings.site_short_name || '衡枢',
    site_tagline: settings.site_tagline || '',
    site_description: settings.site_description || '',
    company_name: settings.company_name || '',
    support_phone: settings.support_phone || '',
    support_email: settings.support_email || '',
    support_hours: settings.support_hours || '',
    icp: settings.icp || '',
    announcement: settings.announcement || '',
    notice_tag: settings.notice_tag || '',
    notice_enabled: settings.notice_enabled !== '0',
    currency: settings.currency || 'CNY',
    payment_methods: parsePaymentMethods(settings),
    registration_enabled: settings.registration_enabled !== '0',
    maintenance: settings.maintenance === '1',
    seo_title: settings.seo_title || '',
    seo_keywords: settings.seo_keywords || '',
    footer_statement: settings.footer_statement || '',
    low_stock_threshold: int(settings.low_stock_threshold, 5),
  };
}

export async function activeTemplate(db, settings) {
  const code = settings.active_template || 'mono';
  const row = await db
    .prepare("SELECT * FROM templates WHERE type = 'site' AND code = ? AND status = 'active'")
    .bind(code)
    .first();
  if (!row) {
    const fallback = await db
      .prepare("SELECT * FROM templates WHERE type = 'site' AND status = 'active' ORDER BY is_default DESC, id LIMIT 1")
      .first();
    return templateRow(fallback);
  }
  return templateRow(row);
}

export function templateRow(row) {
  if (!row) {
    return {
      id: null,
      code: 'mono',
      name: '衡枢 · 纸面',
      subject: null,
      content: '',
      config: {},
    };
  }
  return {
    id: row.id,
    type: row.type,
    code: row.code,
    name: row.name,
    subject: row.subject,
    content: row.content,
    config: jsonParse(row.config_json, {}),
    status: row.status,
    is_default: row.is_default,
    updated_at: row.updated_at,
  };
}

export async function allGroups(db, { visibleOnly = true } = {}) {
  const sql = visibleOnly
    ? 'SELECT * FROM groups WHERE visible = 1 ORDER BY sort ASC, id ASC'
    : 'SELECT * FROM groups ORDER BY sort ASC, id ASC';
  const { results } = await db.prepare(sql).all();
  return results || [];
}

export function buildGroupTree(groups, counts = new Map()) {
  const nodes = groups.map((g) => ({
    ...g,
    children: [],
    product_count: 0,
    stock: 0,
    min_price_cents: 0,
  }));
  const map = new Map(nodes.map((n) => [n.id, n]));
  const roots = [];
  for (const node of nodes) {
    if (node.parent_id && map.has(node.parent_id)) map.get(node.parent_id).children.push(node);
    else roots.push(node);
  }
  const apply = (node) => {
    const own = counts.get(node.id);
    let productCount = own?.product_count || 0;
    let stock = own?.stock || 0;
    let minPrice = own?.min_price_cents || 0;
    node.children.sort((a, b) => a.sort - b.sort || a.id - b.id);
    for (const child of node.children) {
      apply(child);
      productCount += child.product_count;
      stock += child.stock;
      if (child.min_price_cents && (!minPrice || child.min_price_cents < minPrice)) {
        minPrice = child.min_price_cents;
      }
    }
    node.product_count = productCount;
    node.stock = stock;
    node.min_price_cents = minPrice;
    return node;
  };
  for (const root of roots) apply(root);
  roots.sort((a, b) => a.sort - b.sort || a.id - b.id);
  return roots;
}

export async function groupCounts(db) {
  const { results } = await db
    .prepare(
      `SELECT group_id, COUNT(*) AS product_count, COALESCE(SUM(stock), 0) AS stock,
              MIN(price_cents) AS min_price_cents
         FROM products WHERE status = 'active' GROUP BY group_id`,
    )
    .all();
  return new Map((results || []).map((r) => [r.group_id, r]));
}

export async function catalogGroups(db, options = {}) {
  const groups = await allGroups(db, options);
  const counts = await groupCounts(db);
  return buildGroupTree(groups, counts);
}

export function flattenGroups(tree, depth = 0, output = []) {
  for (const node of tree) {
    output.push({
      id: node.id,
      name: node.name,
      slug: node.slug,
      parent_id: node.parent_id,
      depth,
      product_count: node.product_count,
      visible: node.visible,
    });
    if (node.children?.length) flattenGroups(node.children, depth + 1, output);
  }
  return output;
}

export function groupPath(groups, groupId) {
  const byId = new Map(groups.map((g) => [g.id, g]));
  const node = byId.get(groupId);
  if (!node) return [];
  const path = [node];
  let current = node;
  while (current.parent_id && byId.has(current.parent_id)) {
    current = byId.get(current.parent_id);
    path.unshift(current);
  }
  return path.map((g) => ({ id: g.id, name: g.name, slug: g.slug }));
}

export function groupDescendantIds(groups, groupId) {
  const result = new Set([groupId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const group of groups) {
      if (group.parent_id && result.has(group.parent_id) && !result.has(group.id)) {
        result.add(group.id);
        changed = true;
      }
    }
  }
  return result;
}

export function productRowToJson(row, groups, { admin = false } = {}) {
  if (!row) return null;
  const specs = jsonParse(row.specs_json, {});
  const config = jsonParse(row.config_json, []);
  const cycles = normalizeCycles(jsonParse(row.cycles_json, []));
  const path = groupPath(groups, row.group_id);
  return {
    id: row.id,
    group_id: row.group_id,
    group: {
      id: row.group_id,
      name: path[path.length - 1]?.name || '未分组',
      path,
    },
    name: row.name,
    slug: row.slug,
    kind: row.kind,
    kind_label: kindLabel(row.kind),
    summary: row.summary || '',
    description: row.description || '',
    ip_address: admin ? row.ip_address || '' : undefined,
    ip_masked: publicMaskIp(row.ip_address),
    login_username: admin ? row.login_username || '' : undefined,
    login_password: admin ? row.login_password || '' : undefined,
    os_name: row.os_name || '',
    location: row.location || specs.region || '',
    specs,
    allow_config: !!row.allow_config,
    allow_reboot: !!row.allow_reboot,
    allow_command: !!row.allow_command,
    config: Array.isArray(config) ? config : [],
    cycles,
    price_cents: row.price_cents,
    setup_fee_cents: row.setup_fee_cents,
    stock: row.stock,
    status: row.status,
    featured: !!row.featured,
    sort: row.sort,
    supplier_id: admin ? row.supplier_id : undefined,
    supplier_name: admin ? row.supplier_name || null : undefined,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function normalizeCycles(cycles) {
  if (!Array.isArray(cycles)) return [];
  return cycles
    .map((c) => ({
      unit: ['day', 'month', 'year'].includes(c?.unit) ? c.unit : 'month',
      qty: Math.max(1, int(c?.qty, 1)),
      price_cents: Math.max(0, int(c?.price_cents, 0)),
    }))
    .filter((c) => c.price_cents > 0)
    .sort((a, b) => unitDays(a.unit) * a.qty - unitDays(b.unit) * b.qty);
}

function unitDays(unit) {
  return unit === 'day' ? 1 : unit === 'month' ? 30 : 365;
}

export function kindLabel(kind) {
  return { cloud: '云服务器', vhost: '虚拟主机', dedicated: '实体服务器' }[kind] || '资源';
}

export function cycleLabel(cycle) {
  if (!cycle) return '';
  const unit = { day: '天', month: '个月', year: '年' }[cycle.unit] || cycle.unit;
  return `${cycle.qty} ${unit}`;
}

export function quoteProduct(product, { cycleIndex = 0, quantity = 1, configKeys = [], configValues = {} } = {}) {
  const cycles = product.cycles || [];
  const index = Math.min(Math.max(0, int(cycleIndex, 0)), Math.max(0, cycles.length - 1));
  const cycle = cycles[index];
  if (!cycle) return null;
  const qty = Math.min(100, Math.max(1, int(quantity, 1)));
  const allowed = new Set((product.config || []).map((c) => c.key));
  const keys = [...new Set(Array.isArray(configKeys) ? configKeys : [])].filter((k) => allowed.has(k));
  const allConfig = product.config || [];
  const selected = [];
  let addonPerUnit = 0;
  for (const c of allConfig) {
    if (c.type === 'range') {
      const min = Number(c.min ?? 0);
      const max = Number(c.max ?? min);
      const step = Math.max(1, Number(c.step ?? 1));
      const raw = Number(configValues?.[c.key] ?? min);
      const value = Math.min(max, Math.max(min, Number.isFinite(raw) ? raw : min));
      const steps = Math.max(0, Math.round((value - min) / step));
      addonPerUnit += steps * int(c.price_cents);
      selected.push({ ...c, value, addon_cents: steps * int(c.price_cents) });
    } else if (keys.includes(c.key)) {
      addonPerUnit += int(c.price_cents);
      selected.push({ ...c, addon_cents: int(c.price_cents) });
    }
  }
  const subtotal = cycle.price_cents * qty;
  const addon = addonPerUnit * qty;
  const gross = subtotal + addon;
  return {
    cycle,
    cycle_index: index,
    cycle_label: cycleLabel(cycle),
    quantity: qty,
    config: selected.map((c) => ({
      key: c.key,
      label: c.label,
      description: c.description || '',
      price_cents: int(c.price_cents),
      addon_cents: c.addon_cents ?? int(c.price_cents),
      type: c.type || 'checkbox',
      value: c.value ?? null,
      min: c.min ?? null,
      max: c.max ?? null,
      step: c.step ?? null,
      unit: c.unit || '',
    })),
    unit_price_cents: cycle.price_cents,
    subtotal_cents: subtotal,
    addon_cents: addon,
    gross_cents: gross,
  };
}

export async function applicableCampaigns(db, gross) {
  const { results } = await db
    .prepare("SELECT * FROM campaigns WHERE status = 'active' ORDER BY id DESC")
    .all();
  const now = Date.now();
  return (results || [])
    .filter((c) => {
      if (c.starts_at && parseDbDate(c.starts_at).getTime() > now) return false;
      if (c.ends_at && parseDbDate(c.ends_at).getTime() < now) return false;
      return gross >= c.min_total;
    })
    .map((c) => {
      const discount =
        c.type === 'percent'
          ? Math.round((gross * int(c.value)) / 100)
          : Math.min(gross, int(c.value));
      return { ...c, discount_cents: discount };
    })
    .filter((c) => c.discount_cents > 0)
    .sort((a, b) => b.discount_cents - a.discount_cents);
}

export async function resolveCoupon(db, code, gross, { user = null, product = null } = {}) {
  const raw = str(code, 64).toUpperCase();
  if (!raw) return { coupon: null, discount_cents: 0 };
  const coupon = await db
    .prepare("SELECT * FROM coupons WHERE UPPER(code) = ? AND status = 'active'")
    .bind(raw)
    .first();
  if (!coupon) return { coupon: null, discount_cents: 0, error: '优惠码不存在或已停用' };
  const now = Date.now();
  if (coupon.starts_at && parseDbDate(coupon.starts_at).getTime() > now) {
    return { coupon: null, discount_cents: 0, error: '优惠码尚未生效' };
  }
  if (coupon.expires_at && parseDbDate(coupon.expires_at).getTime() < now) {
    return { coupon: null, discount_cents: 0, error: '优惠码已过期' };
  }
  if (coupon.max_uses > 0 && coupon.used_count >= coupon.max_uses) {
    return { coupon: null, discount_cents: 0, error: '优惠码使用次数已满' };
  }
  if (gross < coupon.min_total) {
    return {
      coupon: null,
      discount_cents: 0,
      error: `订单满 ¥${(coupon.min_total / 100).toFixed(2)} 可用`,
    };
  }
  if (coupon.scope_type === 'group' && product?.group_id) {
    const { results: groupRows } = await db.prepare('SELECT id, parent_id FROM groups').all();
    const allowed = new Set([int(coupon.scope_id)]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const group of groupRows || []) {
        if (group.parent_id && allowed.has(group.parent_id) && !allowed.has(group.id)) {
          allowed.add(group.id);
          changed = true;
        }
      }
    }
    if (!allowed.has(int(product.group_id))) {
      return { coupon: null, discount_cents: 0, error: '该优惠码不适用于当前分组' };
    }
  }
  if (coupon.scope_type === 'product' && product?.id) {
    if (int(coupon.scope_id) !== int(product.id)) {
      return { coupon: null, discount_cents: 0, error: '该优惠码不适用于当前机器' };
    }
  }
  if (user && coupon.per_user > 0) {
    const used = await db
      .prepare(
        "SELECT COUNT(*) AS n FROM orders WHERE user_id = ? AND UPPER(coupon_code) = ? AND status != 'cancelled'",
      )
      .bind(user.id, raw)
      .first();
    if ((used?.n || 0) >= coupon.per_user) {
      return { coupon: null, discount_cents: 0, error: '你的账户已使用过该优惠码' };
    }
  }
  const discount =
    coupon.type === 'percent'
      ? Math.round((gross * int(coupon.value)) / 100)
      : Math.min(gross, int(coupon.value));
  return {
    coupon: {
      id: coupon.id,
      code: coupon.code,
      name: coupon.name,
      type: coupon.type,
      value: coupon.value,
    },
    discount_cents: discount,
  };
}

export async function priceQuote(db, product, input, user = null) {
  const quote = quoteProduct(product, input);
  if (!quote) throw new Error('该机器没有可用的计费周期');
  const campaigns = await applicableCampaigns(db, quote.gross_cents);
  const campaign = campaigns[0] || null;
  const campaignDiscount = campaign ? campaign.discount_cents : 0;
  const afterCampaign = Math.max(0, quote.gross_cents - campaignDiscount);
  const couponResult = await resolveCoupon(db, input.coupon_code, afterCampaign, { user, product });
  const couponDiscount = couponResult.coupon ? couponResult.discount_cents : 0;
  const discountTotal = Math.min(quote.gross_cents, campaignDiscount + couponDiscount);
  return {
    ...quote,
    campaign: campaign
      ? {
          id: campaign.id,
          name: campaign.name,
          type: campaign.type,
          value: campaign.value,
          discount_cents: campaignDiscount,
          banner: campaign.banner,
        }
      : null,
    campaign_discount: campaignDiscount,
    coupon: couponResult.coupon,
    coupon_discount: couponDiscount,
    coupon_error: couponResult.error || null,
    discount_cents: discountTotal,
    total_cents: Math.max(0, quote.gross_cents - discountTotal),
    expires_at: addDuration(new Date(), quote.cycle.unit, quote.cycle.qty),
  };
}

export function renderMessage(template, vars) {
  let subject = template?.subject || '';
  let body = template?.content || '';
  for (const [key, value] of Object.entries(vars || {})) {
    const token = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g');
    subject = subject.replace(token, String(value ?? ''));
    body = body.replace(token, String(value ?? ''));
  }
  return { subject, body };
}

export function isExpired(value) {
  if (!value) return false;
  return parseDbDate(value).getTime() < Date.now();
}
