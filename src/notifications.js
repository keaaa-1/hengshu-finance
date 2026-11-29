import { int, jsonParse, nowIso } from './lib.js';
import { getSettings, renderMessage } from './data.js';

function timeoutSignal(ms = 10000) {
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

async function providerFetch(url, options, ms = 12000) {
  const response = await fetch(url, { ...options, signal: timeoutSignal(ms) });
  const text = await response.text().catch(() => '');
  if (!response.ok) {
    let detail = text.slice(0, 400);
    try {
      const parsed = JSON.parse(text);
      detail = parsed.message || parsed.error || parsed.errors?.[0]?.message || detail;
    } catch {
      // keep raw text
    }
    throw new Error(`邮件服务返回 ${response.status}${detail ? `：${detail}` : ''}`);
  }
  return text;
}

async function sendEmail(settings, { to, subject, html }) {
  if (settings.email_enabled !== '1') return { status: 'skipped', error: '邮件通知未启用', provider: settings.email_provider };
  const provider = settings.email_provider || 'resend';
  const key = settings.email_api_key || '';
  const fromEmail = settings.email_from || '';
  const fromName = settings.email_from_name || settings.site_name || '衡枢IDC';
  const from = fromName ? `${fromName} <${fromEmail}>` : fromEmail;
  if (!fromEmail) return { status: 'failed', error: '未配置发件邮箱', provider };
  if (provider === 'resend') {
    if (!key) return { status: 'failed', error: '未配置 Resend API Key', provider };
    await providerFetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, html }),
    });
    return { status: 'sent', provider };
  }
  if (provider === 'sendgrid') {
    if (!key) return { status: 'failed', error: '未配置 SendGrid API Key', provider };
    await providerFetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: to }] }],
        from: { email: fromEmail, name: fromName },
        subject,
        content: [{ type: 'text/html', value: html }],
      }),
    });
    return { status: 'sent', provider };
  }
  if (provider === 'mailgun') {
    if (!key) return { status: 'failed', error: '未配置 Mailgun API Key', provider };
    const domain = settings.email_api_domain;
    if (!domain) return { status: 'failed', error: '未配置 Mailgun 域名', provider };
    const form = new FormData();
    form.append('from', from);
    form.append('to', to);
    form.append('subject', subject);
    form.append('html', html);
    await providerFetch(`https://api.mailgun.net/v3/${domain}/messages`, {
      method: 'POST',
      headers: { Authorization: `Basic ${btoa(`api:${key}`)}` },
      body: form,
    });
    return { status: 'sent', provider };
  }
  if (provider === 'smtp' || provider === 'smtp_bridge') {
    const bridge = settings.smtp_bridge_url;
    if (!bridge) {
      return {
        status: 'failed',
        error: 'Cloudflare Workers 不支持直连 SMTP，请填写 SMTP HTTP 网关地址或改用 Resend / SendGrid / Mailgun',
        provider,
      };
    }
    await providerFetch(bridge, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        host: settings.smtp_host,
        port: int(settings.smtp_port, 465),
        secure: settings.smtp_secure === '1',
        user: settings.smtp_user,
        password: settings.smtp_password,
        from,
        to,
        subject,
        html,
      }),
    });
    return { status: 'sent', provider };
  }
  return { status: 'failed', error: `不支持的邮件服务商：${provider}`, provider };
}

async function sendSms(settings, { to, content }) {
  if (settings.sms_enabled !== '1') return { status: 'skipped', error: '短信通知未启用', provider: settings.sms_provider };
  const provider = settings.sms_provider || 'http';
  const url = settings.sms_api_url;
  const key = settings.sms_api_key;
  if (!url) return { status: 'failed', error: '未配置短信平台接口地址', provider };
  if (!key) return { status: 'failed', error: '未配置短信平台 API Key', provider };
  const sign = settings.sms_sign ? `【${settings.sms_sign}】` : '';
  await providerFetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: to, mobile: to, content: `${sign}${content}`, sign: settings.sms_sign || '' }),
  });
  return { status: 'sent', provider };
}

export async function logNotification(db, data) {
  const result = await db
    .prepare(
      `INSERT INTO notifications (channel, recipient, subject, body, template_code, provider, status, error, related_order, sent_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      data.channel,
      data.recipient || '',
      data.subject || null,
      data.body || null,
      data.template_code || null,
      data.provider || null,
      data.status || 'queued',
      data.error || null,
      data.related_order || null,
      data.status === 'sent' ? nowIso() : null,
    )
    .run();
  return result.meta?.last_row_id || null;
}

export async function sendNotification(db, { channel, recipient, subject, body, templateCode = null, orderNo = null }) {
  if (!recipient) {
    return { status: 'skipped', error: '收件人为空' };
  }
  const settings = await getSettings(db);
  let result;
  try {
    result =
      channel === 'email'
        ? await sendEmail(settings, { to: recipient, subject: subject || settings.site_name || '衡枢IDC', html: body || '' })
        : await sendSms(settings, { to: recipient, content: body || '' });
  } catch (error) {
    result = { status: 'failed', error: error.message, provider: channel === 'email' ? settings.email_provider : settings.sms_provider };
  }
  await logNotification(db, {
    channel,
    recipient,
    subject,
    body,
    template_code: templateCode,
    provider: result.provider,
    status: result.status,
    error: result.error,
    related_order: orderNo,
  });
  return result;
}

export async function sendTemplatedNotification(db, channel, templateCode, recipient, vars, orderNo) {
  if (!recipient) return { status: 'skipped', error: '收件人为空' };
  const template = await db
    .prepare('SELECT * FROM templates WHERE type = ? AND code = ?')
    .bind(channel, templateCode)
    .first();
  if (!template) return { status: 'skipped', error: '通知模板不存在' };
  const rendered = renderMessage(template, vars);
  return sendNotification(db, {
    channel,
    recipient,
    subject: rendered.subject,
    body: rendered.body,
    templateCode,
    orderNo,
  });
}

export async function notifyOrderPaid(db, order, user) {
  const vars = {
    name: user?.name || '客户',
    order_no: order.order_no,
    product_name: order.product_name,
    total: `¥${(order.total_cents / 100).toFixed(2)}`,
    cycle: `${order.cycle_qty}${order.cycle_unit === 'day' ? '天' : order.cycle_unit === 'month' ? '个月' : '年'}`,
    status: '已支付，正在交付',
  };
  const results = [];
  if (user?.email) results.push(await sendTemplatedNotification(db, 'email', 'order_paid', user.email, vars, order.order_no));
  if (user?.phone) results.push(await sendTemplatedNotification(db, 'sms', 'order_paid', user.phone, vars, order.order_no));
  return results;
}

export async function testNotification(db, { channel, recipient, subject, body }) {
  return sendNotification(db, {
    channel,
    recipient,
    subject: subject || '衡枢IDC · 通知测试',
    body:
      body ||
      (channel === 'email'
        ? '<p>这是一封来自衡枢财务系统的测试邮件。SMTP / 邮件平台配置可正常调用。</p>'
        : '这是一条来自衡枢财务系统的测试短信。'),
    templateCode: 'test',
  });
}

export function getNotificationConfigForAdmin(settings) {
  const secret = (key) => ({ [`${key}_set`]: !!(settings[key] || '').trim() });
  return {
    email_enabled: settings.email_enabled === '1',
    email_provider: settings.email_provider || 'resend',
    email_from_name: settings.email_from_name || '',
    email_from: settings.email_from || '',
    email_api_domain: settings.email_api_domain || '',
    ...secret('email_api_key'),
    smtp_host: settings.smtp_host || '',
    smtp_port: int(settings.smtp_port, 465),
    smtp_secure: settings.smtp_secure === '1',
    smtp_user: settings.smtp_user || '',
    ...secret('smtp_password'),
    smtp_bridge_url: settings.smtp_bridge_url || '',
    sms_enabled: settings.sms_enabled === '1',
    sms_provider: settings.sms_provider || 'http',
    sms_api_url: settings.sms_api_url || '',
    sms_sign: settings.sms_sign || '',
    ...secret('sms_api_key'),
    notify_events: jsonParse(settings.notify_events, []),
  };
}
