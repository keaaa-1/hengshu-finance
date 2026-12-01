export const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
};

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...extra },
  });
}

export function ok(data = {}, status = 200) {
  return json({ ok: true, ...data }, status);
}

export function fail(message, status = 400, extra = {}) {
  return json({ ok: false, error: message, ...extra }, status);
}

export async function readJson(request) {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new HttpError('请求格式必须为 application/json', 415);
  }
  const text = await request.text();
  if (text.length > 1024 * 200) throw new HttpError('请求体过大', 413);
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new HttpError('JSON 格式不正确', 400);
  }
}

export class HttpError extends Error {
  constructor(message, status = 400, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function str(value, max = 500) {
  if (value === null || value === undefined) return '';
  return String(value).trim().slice(0, max);
}

export function int(value, fallback = 0) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}

export function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function bool(value) {
  return value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0;
}

export function jsonParse(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function toSqlDate(date = new Date()) {
  return new Date(date).toISOString().slice(0, 19).replace('T', ' ');
}

export function parseDbDate(value) {
  if (!value) return new Date(Number.NaN);
  const text = String(value);
  if (text.includes('T')) return new Date(text);
  return new Date(`${text.replace(' ', 'T')}Z`);
}

export function nowIso() {
  return toSqlDate(new Date());
}

export function addMinutes(date, minutes) {
  return toSqlDate(new Date(parseDbDate(date).getTime() + minutes * 60_000));
}

export function addDuration(base, unit, qty) {
  const d = parseDbDate(base);
  const n = Math.max(1, int(qty, 1));
  if (unit === 'day') d.setUTCDate(d.getUTCDate() + n);
  else if (unit === 'month') d.setUTCMonth(d.getUTCMonth() + n);
  else if (unit === 'year') d.setUTCFullYear(d.getUTCFullYear() + n);
  else d.setUTCDate(d.getUTCDate() + n);
  return toSqlDate(d);
}

export function randomId(length = 10) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export function orderNo() {
  const d = new Date();
  const stamp = [
    d.getUTCFullYear(),
    String(d.getUTCMonth() + 1).padStart(2, '0'),
    String(d.getUTCDate()).padStart(2, '0'),
  ].join('');
  return `HS${stamp}${randomId(5)}`;
}

export function invoiceNo() {
  const d = new Date();
  const stamp = [
    d.getUTCFullYear(),
    String(d.getUTCMonth() + 1).padStart(2, '0'),
    String(d.getUTCDate()).padStart(2, '0'),
  ].join('');
  return `INV${stamp}${randomId(5)}`;
}

export function serviceNo() {
  const d = new Date();
  return `SVC${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${randomId(6)}`;
}

export function slugify(value, fallback = '') {
  const normalized = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || fallback;
}

export function bytesToBase64(bytes) {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function base64ToBytes(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export function clientIp(request) {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '127.0.0.1'
  );
}

export function formatMoney(cents) {
  return `¥${(int(cents) / 100).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function getCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function sessionCookie(token, request) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `hs_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${secure}`;
}

export function clearSessionCookie(request) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `hs_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export function daysAgoIso(days) {
  return toSqlDate(new Date(Date.now() - days * 86400000));
}

export function publicMaskIp(ip) {
  if (!ip) return '';
  const parts = String(ip).split('.');
  if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.*`;
  return String(ip).replace(/[a-f0-9]{2}(?=:|$)/gi, '**');
}


export function isPrivateIp(value) {
  const ip = String(value || '').trim().toLowerCase();
  if (!ip) return true;
  if (ip.includes(':')) {
    if (ip === '::1' || ip === '::') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;
    return false;
  }
  const parts = ip.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return true;
  if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
  if (parts[0] === 169 && parts[1] === 254) return true;
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  if (parts[0] === 192 && parts[1] === 168) return true;
  if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
  return false;
}

export function serviceHasPrivateIp(ipText) {
  const ips = String(ipText || '').split(/\s*,\s*/).filter(Boolean);
  return !ips.length || ips.some((ip) => isPrivateIp(ip));
}
