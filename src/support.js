import { HttpError, jsonParse, ok, randomId, str } from './lib.js';
import { currentUser, requireUser } from './auth.js';

const ADMIN_PATH = /^\/support(?:\/(\d+))?(?:\/(messages|status))?$/;

export function supportPath(path) {
  return path.startsWith('/api/support');
}

export async function handleSupport(request, db, url, path) {
  const method = request.method.toUpperCase();
  if (path === '/api/support/config' && method === 'GET') return publicConfig(db);
  if (path === '/api/support/conversations' && method === 'POST') return createConversation(db, request);
  const match = path.match(/^\/api\/support\/conversations\/(\d+)(?:\/messages)?$/);
  if (match && method === 'GET' && !path.endsWith('/messages')) return conversationDetail(db, request, Number(match[1]));
  if (match && method === 'POST' && path.endsWith('/messages')) return visitorMessage(db, request, Number(match[1]));
  return null;
}

export async function handleSupportAdmin(request, db, user, path) {
  const sub = path.slice('/api/admin'.length);
  const method = request.method.toUpperCase();
  if (sub === '/support/settings' && method === 'GET') return adminSettings(db);
  if (sub === '/support/settings' && method === 'PUT') return saveAdminSettings(db, request, user);
  if (sub === '/support/conversations' && method === 'GET') return adminConversations(db);
  const match = sub.match(/^\/support\/conversations\/(\d+)(?:\/(messages|status))?$/);
  if (match) {
    const id = Number(match[1]);
    const action = match[2];
    if (!action && method === 'GET') return adminConversation(db, id);
    if (action === 'messages' && method === 'POST') return adminReply(db, request, user, id);
    if (action === 'status' && method === 'PUT') return adminStatus(db, request, user, id);
  }
  return null;
}

async function settingsRow(db) {
  return db.prepare('SELECT * FROM support_settings WHERE id = 1').first();
}

async function publicConfig(db) {
  const row = await settingsRow(db);
  return ok({
    config: {
      enabled: !!row?.enabled,
      mode: row?.mode || 'manual',
      email: row?.email || '',
      phone: row?.phone || '',
      welcome: row?.welcome || '你好，有什么可以帮你？',
    },
  });
}

async function identity(db, request) {
  const user = await currentUser(db, request).catch(() => null);
  return user;
}

function visitorIdFrom(body, url) {
  return str(body?.visitor_id || url?.searchParams.get('visitor_id'), 100);
}

async function findConversation(db, id, request, { admin = false } = {}) {
  const row = await db.prepare('SELECT * FROM support_conversations WHERE id = ?').bind(id).first();
  if (!row) throw new HttpError('会话不存在', 404);
  if (admin) return row;
  const user = await identity(db, request);
  if (user && (row.user_id === user.id || user.role === 'admin')) return row;
  const visitor = request.headers.get('x-visitor-id') || new URL(request.url).searchParams.get('visitor_id');
  if (visitor && row.visitor_id === visitor) return row;
  throw new HttpError('无权访问该会话', 403);
}

async function messages(db, conversationId) {
  const { results } = await db
    .prepare('SELECT id, sender, content, created_at FROM support_messages WHERE conversation_id = ? ORDER BY id ASC LIMIT 300')
    .bind(conversationId)
    .all();
  return results || [];
}

async function createConversation(db, request) {
  const body = await request.json().catch(() => ({}));
  const user = await identity(db, request);
  const visitor = str(body.visitor_id, 100) || `v_${randomId(20)}`;
  const row = user
    ? await db.prepare("SELECT * FROM support_conversations WHERE user_id = ? AND status = 'open' ORDER BY id DESC LIMIT 1").bind(user.id).first()
    : await db.prepare("SELECT * FROM support_conversations WHERE visitor_id = ? AND status = 'open' ORDER BY id DESC LIMIT 1").bind(visitor).first();
  let conversation = row;
  if (!conversation) {
    const result = await db
      .prepare('INSERT INTO support_conversations (visitor_id, user_id, name, email) VALUES (?, ?, ?, ?)')
      .bind(visitor, user?.id || null, str(body.name, 80) || user?.name || null, str(body.email, 160) || user?.email || null)
      .run();
    conversation = await db.prepare('SELECT * FROM support_conversations WHERE id = ?').bind(result.meta.last_row_id).first();
    const settings = await settingsRow(db);
    await db
      .prepare("INSERT INTO support_messages (conversation_id, sender, content) VALUES (?, 'system', ?)")
      .bind(conversation.id, settings?.welcome || '你好，有什么可以帮你？')
      .run();
  }
  return ok({ conversation, visitor_id: visitor, messages: await messages(db, conversation.id) });
}

async function conversationDetail(db, request, id) {
  const conversation = await findConversation(db, id, request);
  return ok({ conversation, messages: await messages(db, id) });
}

async function visitorMessage(db, request, id) {
  const body = await request.json().catch(() => ({}));
  const conversation = await findConversation(db, id, request);
  const content = str(body.content, 2000);
  if (!content) throw new HttpError('请输入消息', 422);
  await db.prepare("INSERT INTO support_messages (conversation_id, sender, content) VALUES (?, 'visitor', ?)").bind(id, content).run();
  await db.prepare("UPDATE support_conversations SET last_message_at = datetime('now') WHERE id = ?").bind(id).run();
  const settings = await settingsRow(db);
  if (settings?.mode === 'ai' && settings.ai_base_url && settings.ai_api_key) {
    try {
      const history = await messages(db, id);
      const reply = await callAI(settings, history);
      if (reply) {
        await db.prepare("INSERT INTO support_messages (conversation_id, sender, content) VALUES (?, 'ai', ?)").bind(id, reply).run();
      }
    } catch {
      await db
        .prepare("INSERT INTO support_messages (conversation_id, sender, content) VALUES (?, 'system', ?)")
        .bind(id, 'AI 客服暂时不可用。你可以留言，或通过邮箱 / 电话联系人工客服。')
        .run();
    }
  }
  await db.prepare("UPDATE support_conversations SET last_message_at = datetime('now') WHERE id = ?").bind(id).run();
  return ok({ messages: await messages(db, id) });
}

async function callAI(settings, history) {
  const base = String(settings.ai_base_url || '').replace(/\/+$/, '');
  const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
  const system = settings.ai_system || '你是衡枢财务系统的客服。回答简洁、准确，不承诺无法确认的服务。遇到账户、退款、服务器故障，建议转人工。';
  const messages = [
    { role: 'system', content: system },
    ...history
      .filter((m) => m.sender === 'visitor' || m.sender === 'ai')
      .slice(-12)
      .map((m) => ({ role: m.sender === 'ai' ? 'assistant' : 'user', content: m.content })),
  ];
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${settings.ai_api_key}` },
    body: JSON.stringify({ model: settings.ai_model || 'gpt-4o-mini', messages, temperature: 0.4 }),
    signal: AbortSignal.timeout?.(15000),
  });
  if (!response.ok) throw new Error(`AI ${response.status}`);
  const data = await response.json();
  return str(data.choices?.[0]?.message?.content, 2000);
}

async function adminSettings(db) {
  const row = await settingsRow(db);
  return ok({ settings: row || {} });
}

async function saveAdminSettings(db, request, user) {
  const body = await request.json();
  const mode = body.mode === 'ai' ? 'ai' : 'manual';
  await db
    .prepare(
      `UPDATE support_settings SET enabled = ?, mode = ?, ai_base_url = ?, ai_api_key = ?, ai_model = ?, ai_system = ?,
       email = ?, phone = ?, welcome = ?, updated_at = datetime('now') WHERE id = 1`,
    )
    .bind(
      body.enabled ? 1 : 0,
      mode,
      str(body.ai_base_url, 300),
      str(body.ai_api_key, 500),
      str(body.ai_model, 100),
      str(body.ai_system, 2000),
      str(body.email, 160),
      str(body.phone, 60),
      str(body.welcome, 300) || '你好，有什么可以帮你？',
    )
    .run();
  return ok({ saved: true });
}

async function adminConversations(db) {
  const { results } = await db
    .prepare(
      `SELECT c.*, (SELECT content FROM support_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
              (SELECT COUNT(*) FROM support_messages m WHERE m.conversation_id = c.id AND m.sender = 'visitor') AS visitor_count
         FROM support_conversations c ORDER BY c.last_message_at DESC, c.id DESC LIMIT 200`,
    )
    .all();
  return ok({ conversations: results || [] });
}

async function adminConversation(db, id) {
  const conversation = await db.prepare('SELECT * FROM support_conversations WHERE id = ?').bind(id).first();
  if (!conversation) throw new HttpError('会话不存在', 404);
  return ok({ conversation, messages: await messages(db, id) });
}

async function adminReply(db, request, user, id) {
  const conversation = await db.prepare('SELECT * FROM support_conversations WHERE id = ?').bind(id).first();
  if (!conversation) throw new HttpError('会话不存在', 404);
  const body = await request.json();
  const content = str(body.content, 2000);
  if (!content) throw new HttpError('请输入回复', 422);
  await db.prepare("INSERT INTO support_messages (conversation_id, sender, content) VALUES (?, 'admin', ?)").bind(id, content).run();
  await db.prepare("UPDATE support_conversations SET last_message_at = datetime('now') WHERE id = ?").bind(id).run();
  return ok({ messages: await messages(db, id) });
}

async function adminStatus(db, request, user, id) {
  const body = await request.json();
  const status = body.status === 'closed' ? 'closed' : 'open';
  await db.prepare('UPDATE support_conversations SET status = ? WHERE id = ?').bind(status, id).run();
  return ok({ status });
}
