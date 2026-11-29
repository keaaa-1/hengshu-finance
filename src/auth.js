import {
  HttpError,
  base64ToBytes,
  bytesToBase64,
  clearSessionCookie,
  getCookie,
  nowIso,
  sessionCookie,
  toSqlDate,
} from './lib.js';

const PBKDF2_ITERATIONS = 100000;

const encoder = new TextEncoder();

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPassword(password) {
  if (String(password).length < 8) throw new HttpError('密码至少 8 位字符', 422);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', encoder.encode(String(password)), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    key,
    256,
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(bits))}`;
}

export async function verifyPassword(password, stored) {
  try {
    const [scheme, iter, saltB64, hashB64] = String(stored).split('$');
    if (scheme !== 'pbkdf2') return false;
    const iterations = Number.parseInt(iter, 10);
    const salt = base64ToBytes(saltB64);
    const expected = base64ToBytes(hashB64);
    const key = await crypto.subtle.importKey('raw', encoder.encode(String(password)), 'PBKDF2', false, [
      'deriveBits',
    ]);
    const bits = new Uint8Array(
      await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
        key,
        256,
      ),
    );
    if (bits.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < bits.length; i += 1) diff |= bits[i] ^ expected[i];
    return diff === 0;
  } catch {
    return false;
  }
}

export async function createSession(db, userId, request) {
  const token = `${crypto.randomUUID()}.${crypto.randomUUID()}`;
  const tokenHash = await sha256Hex(token);
  const expires = toSqlDate(new Date(Date.now() + 7 * 86400000));
  await db
    .prepare(
      'INSERT INTO sessions (token_hash, user_id, expires_at, user_agent) VALUES (?, ?, ?, ?)',
    )
    .bind(tokenHash, userId, expires, (request.headers.get('user-agent') || '').slice(0, 300))
    .run();
  return { token, cookie: sessionCookie(token, request), expires };
}

export async function destroySession(db, request) {
  const token = getCookie(request, 'hs_session');
  if (token) {
    const tokenHash = await sha256Hex(token);
    await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
  }
  return clearSessionCookie(request);
}

export async function currentUser(db, request) {
  const token = getCookie(request, 'hs_session');
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await db
    .prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.status, u.balance_cents, u.company,
              u.created_at, u.last_login_at
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.expires_at > datetime('now')`,
    )
    .bind(tokenHash)
    .first();
  if (!row || row.status !== 'active') return null;
  return row;
}

export async function requireUser(db, request) {
  const user = await currentUser(db, request);
  if (!user) throw new HttpError('请先登录', 401);
  return user;
}

export async function requireAdmin(db, request) {
  const user = await requireUser(db, request);
  if (user.role !== 'admin') throw new HttpError('没有后台权限', 403);
  return user;
}

export function assertSameOrigin(request) {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;
  const origin = request.headers.get('origin');
  if (!origin) return;
  const requestOrigin = new URL(request.url).origin;
  if (origin !== requestOrigin) throw new HttpError('请求来源校验失败', 403);
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    company: user.company || '',
    balance_cents: user.balance_cents || 0,
    created_at: user.created_at,
    last_login_at: user.last_login_at,
  };
}

export async function audit(db, request, user, action, targetType, targetId, detail) {
  const ip =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '127.0.0.1';
  await db
    .prepare(
      `INSERT INTO audit_logs (user_id, actor, action, target_type, target_id, detail, ip)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      user?.id || null,
      user?.name || '系统',
      action,
      targetType || null,
      targetId === undefined || targetId === null ? null : String(targetId),
      detail ? String(detail).slice(0, 1200) : null,
      ip,
    )
    .run();
}

export async function markLogin(db, userId) {
  await db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").bind(userId).run();
}

export { nowIso };
