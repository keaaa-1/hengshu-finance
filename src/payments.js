import {
  HttpError,
  addDuration,
  base64ToBytes,
  bytesToBase64,
  formatMoney,
  jsonParse,
  randomId,
  serviceNo,
  str,
} from './lib.js';
import { audit } from './auth.js';
import { pickServicePassword } from './credentials.js';
import { notifyOrderPaid } from './notifications.js';
import { allocateProductIps, attachIpsToService, countAvailableIps, releaseOrderIps } from './ips.js';
import { md5 } from './md5.js';

export function paymentChannels(db) {
  return db.prepare('SELECT * FROM payment_channels ORDER BY sort ASC, id ASC').all();
}

export async function enabledPaymentChannels(db) {
  const { results } = await db
    .prepare('SELECT id, code, name, type, config_json FROM payment_channels WHERE enabled = 1 ORDER BY sort ASC, id ASC')
    .all();
  return (results || []).map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    type: row.type,
    config: jsonParse(row.config_json, {}),
  }));
}

export async function channelByCode(db, code) {
  const row = await db.prepare('SELECT * FROM payment_channels WHERE code = ?').bind(code).first();
  return row ? { ...row, config: jsonParse(row.config_json, {}) } : null;
}

export async function channelById(db, id) {
  const row = await db.prepare('SELECT * FROM payment_channels WHERE id = ?').bind(id).first();
  return row ? { ...row, config: jsonParse(row.config_json, {}) } : null;
}

function required(config, keys) {
  const missing = keys.filter((key) => !String(config[key] || '').trim());
  if (missing.length) throw new HttpError(`支付接口未配置完整：${missing.join('、')}`, 422);
}

function canonical(params, exclude = ['sign', 'sign_type']) {
  return Object.keys(params)
    .filter((key) => !exclude.includes(key) && params[key] !== undefined && params[key] !== null && String(params[key]) !== '')
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
}

function appendQuery(base, params) {
  const url = new URL(base);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  return url.toString();
}

function yuan(cents) {
  return (cents / 100).toFixed(2);
}

function amountToCents(value) {
  const number = Number.parseFloat(String(value ?? '').replace(/[^\d.]/g, ''));
  return Number.isFinite(number) ? Math.round(number * 100) : NaN;
}

async function hmacSha256Hex(secret, message) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function rsaSign(privateKey, message) {
  const der = base64ToBytes(String(privateKey).replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(message));
  return bytesToBase64(new Uint8Array(signature));
}

async function rsaVerify(publicKey, message, signature) {
  const der = base64ToBytes(String(publicKey).replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''));
  const key = await crypto.subtle.importKey('spki', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, base64ToBytes(signature), new TextEncoder().encode(message));
}

function paymentName(channel, order) {
  return `${channel.name} · ${order.product_name}`;
}

export async function createGatewayPayment(db, request, order, channel) {
  const config = channel.config || {};
  const origin = new URL(request.url).origin;
  const returnUrl = `${origin}/checkout?order=${encodeURIComponent(order.order_no)}`;
  const notifyUrl = `${origin}/api/payments/notify/${encodeURIComponent(channel.code)}`;
  const money = yuan(order.total_cents);
  const type = channel.type;

  if (type === 'demo') return { mode: 'demo', channel: channel.code };

  if (type === 'yipay') {
    required(config, ['gateway_url', 'merchant_id', 'api_key']);
    const params = {
      pid: config.merchant_id,
      type: config.pay_type || 'alipay',
      out_trade_no: order.order_no,
      notify_url: notifyUrl,
      return_url: returnUrl,
      name: paymentName(channel, order),
      money,
      sitename: config.sitename || '衡枢IDC',
      sign_type: config.sign_type || 'MD5',
    };
    params.sign = md5(`${canonical(params)}${config.api_key}`).toLowerCase();
    return { mode: 'redirect', channel: channel.code, url: appendQuery(config.gateway_url, params) };
  }

  if (type === 'mpay') {
    required(config, ['gateway_url', 'merchant_id', 'api_key']);
    const payload = {
      mch_id: config.merchant_id,
      out_trade_no: order.order_no,
      amount: money,
      subject: paymentName(channel, order),
      notify_url: notifyUrl,
      return_url: returnUrl,
      channel: config.pay_type || 'alipay',
      timestamp: Math.floor(Date.now() / 1000),
    };
    payload.sign = (config.sign_type || 'SHA256').toUpperCase() === 'MD5'
      ? md5(`${canonical(payload)}${config.api_key}`)
      : await hmacSha256Hex(config.api_key, canonical(payload));
    return await gatewayRequest(config, payload, channel);
  }

  if (type === 'official') {
    required(config, ['gateway_url', 'app_id', 'private_key', 'public_key']);
    const payload = {
      app_id: config.app_id,
      merchant_id: config.merchant_id || config.app_id,
      out_trade_no: order.order_no,
      total_amount: money,
      subject: paymentName(channel, order),
      notify_url: notifyUrl,
      return_url: returnUrl,
      channel: config.pay_type || 'alipay',
      timestamp: Math.floor(Date.now() / 1000),
    };
    payload.sign = await rsaSign(config.private_key, canonical(payload));
    payload.sign_type = 'RSA2';
    return await gatewayRequest(config, payload, channel);
  }

  throw new HttpError('不支持的支付接口类型', 422);
}

async function gatewayRequest(config, payload, channel) {
  const method = String(config.method || 'POST').toUpperCase();
  if (method === 'GET') {
    return { mode: 'redirect', channel: channel.code, url: appendQuery(config.gateway_url, payload) };
  }
  const response = await fetch(config.gateway_url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout?.(Number(config.timeout) || 12000),
  });
  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new HttpError(`支付网关返回非 JSON（HTTP ${response.status}）`, 502);
  }
  const url = data.pay_url || data.url || data.data?.pay_url || data.data?.url || data.result?.pay_url;
  if (!response.ok || !url) throw new HttpError(data.message || data.msg || '支付网关未返回支付地址', 502);
  return { mode: 'redirect', channel: channel.code, url };
}

export async function verifyPaymentNotify(db, channel, params) {
  const config = channel.config || {};
  const type = channel.type;
  if (type === 'yipay') {
    required(config, ['api_key']);
    const sign = String(params.sign || '').toLowerCase();
    const expected = md5(`${canonical(params)}${config.api_key}`).toLowerCase();
    if (!sign || sign !== expected) throw new HttpError('支付回调签名不正确', 401);
    const status = String(params.trade_status || params.status || '').toUpperCase();
    if (!['TRADE_SUCCESS', 'SUCCESS', 'PAID'].includes(status)) throw new HttpError('支付未成功', 409);
    return { orderNo: str(params.out_trade_no, 80), amountCents: amountToCents(params.money) };
  }
  if (type === 'mpay') {
    required(config, ['api_key']);
    const sign = String(params.sign || '').toLowerCase();
    const expected = String(config.sign_type || 'SHA256').toUpperCase() === 'MD5'
      ? md5(`${canonical(params)}${config.api_key}`)
      : await hmacSha256Hex(config.api_key, canonical(params));
    if (!sign || sign !== expected) throw new HttpError('支付回调签名不正确', 401);
    const status = String(params.status || params.trade_status || params.state || '').toLowerCase();
    if (!['success', 'paid', 'trade_success', '1'].includes(status)) throw new HttpError('支付未成功', 409);
    return { orderNo: str(params.out_trade_no, 80), amountCents: amountToCents(params.amount || params.money || params.total_amount) };
  }
  if (type === 'official') {
    required(config, ['public_key']);
    const signature = String(params.sign || '');
    if (!signature || !(await rsaVerify(config.public_key, canonical(params), signature))) {
      throw new HttpError('支付回调签名不正确', 401);
    }
    const status = String(params.trade_status || params.status || '').toLowerCase();
    if (!['trade_success', 'success', 'paid'].includes(status)) throw new HttpError('支付未成功', 409);
    return { orderNo: str(params.out_trade_no, 80), amountCents: amountToCents(params.total_amount || params.amount || params.money) };
  }
  throw new HttpError('该支付接口不支持异步回调', 422);
}

export async function fulfillPaidOrder(db, order, { method, ctx, request = null, user = null } = {}) {
  const current = await db.prepare('SELECT * FROM services WHERE order_id = ?').bind(order.id).first();
  if (order.status === 'active' && current) return current;
  if (order.status !== 'pending_payment') throw new HttpError('订单状态不能交付', 409);

  const product = order.product_id
    ? await db.prepare('SELECT * FROM products WHERE id = ?').bind(order.product_id).first()
    : null;
  if (!product) throw new HttpError('订单关联的机器不存在', 409);
  const available = await countAvailableIps(db, product.id);
  if (available < order.quantity) throw new HttpError(`IP 池库存不足：需要 ${order.quantity} 个，当前可用 ${available} 个，请联系管理员补充`, 409);

  let stockTaken = false;
  let allocated = [];
  try {
    const stock = await db
      .prepare("UPDATE products SET stock = stock - ?, updated_at = datetime('now') WHERE id = ? AND stock >= ?")
      .bind(order.quantity, order.product_id, order.quantity)
      .run();
    if ((stock.meta?.changes || 0) < 1) throw new HttpError('库存不足', 409);
    stockTaken = true;
    allocated = await allocateProductIps(db, product.id, order.quantity, order.id);
    const ipText = allocated.map((ip) => ip.ip_address).join(', ');
    const servicePassword = await pickServicePassword(db, product);
    let service = current;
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
    } else {
      await attachIpsToService(db, allocated, service.id);
    }
    await db
      .prepare(
        `UPDATE orders SET status = 'active', payment_method = ?, paid_at = datetime('now'),
          ip_address = ?, updated_at = datetime('now') WHERE id = ? AND status = 'pending_payment'`,
      )
      .bind(method || order.payment_method || 'online', ipText, order.id)
      .run();
    await db.prepare("UPDATE invoices SET status = 'paid', paid_at = datetime('now') WHERE order_id = ?").bind(order.id).run();
    if (order.coupon_code) {
      await db.prepare('UPDATE coupons SET used_count = used_count + 1 WHERE UPPER(code) = UPPER(?)').bind(order.coupon_code).run();
    }
    if (!service) service = await db.prepare('SELECT * FROM services WHERE order_id = ?').bind(order.id).first();
    const owner = user || (await db.prepare('SELECT * FROM users WHERE id = ?').bind(order.user_id).first());
    if (request && owner) await audit(db, request, owner, 'order.paid', 'order', order.order_no, `支付成功，金额 ${formatMoney(order.total_cents)}`);
    if (owner) {
      const promise = notifyOrderPaid(db, order, owner).catch(() => {});
      if (ctx?.waitUntil) ctx.waitUntil(promise);
      else await promise;
    }
    return service;
  } catch (error) {
    if (allocated.length) await releaseOrderIps(db, order.id).catch(() => {});
    if (stockTaken && order.product_id) {
      await db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').bind(order.quantity, order.product_id).run().catch(() => {});
    }
    throw error;
  }
}
