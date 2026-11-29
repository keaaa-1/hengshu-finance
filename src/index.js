import { HttpError, fail, json } from './lib.js';
import { assertSameOrigin } from './auth.js';
import { handlePublic } from './api/public.js';
import { handleAdmin } from './api/admin.js';

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'SAMEORIGIN',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

function withHeaders(response, { html = false } = {}) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) headers.set(key, value);
  if (html) headers.set('content-security-policy', CSP);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      if (!env.ASSETS) return new Response('Not found', { status: 404 });
      const asset = await env.ASSETS.fetch(request);
      const isHtml = (asset.headers.get('content-type') || '').includes('text/html');
      return withHeaders(asset, { html: isHtml });
    }

    try {
      assertSameOrigin(request);
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: {
            ...SECURITY_HEADERS,
            'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
            'access-control-allow-headers': 'content-type',
          },
        });
      }

      let response = null;
      if (url.pathname.startsWith('/api/admin/')) {
        response = await handleAdmin(request, env, ctx, url, url.pathname);
      } else {
        response = await handlePublic(request, env, ctx, url, url.pathname);
      }
      if (response) return withHeaders(response);
      return withHeaders(fail('接口不存在', 404));
    } catch (error) {
      if (error instanceof HttpError) {
        return withHeaders(fail(error.message, error.status, error.details ? { details: error.details } : {}));
      }
      console.error('Unhandled API error:', error);
      const message =
        env.APP_ENV === 'development' || env.DEV === '1'
          ? `服务器错误：${error.message}`
          : '服务器内部错误，请稍后重试';
      return withHeaders(fail(message, 500));
    }
  },

  async scheduled(event, env, ctx) {
    if (env.DB) ctx.waitUntil(runMaintenance(env.DB));
  },
};

async function runMaintenance(db) {
  const stale = await db
    .prepare(
      "UPDATE service_tasks SET status = 'failed', error = '任务超时：服务器 agent 超过 15 分钟未回报', finished_at = datetime('now') WHERE status = 'running' AND started_at < datetime('now','-15 minutes')",
    )
    .run();
  const queued = await db
    .prepare(
      "UPDATE service_tasks SET status = 'failed', error = '任务排队超时：agent 超过 2 小时未拉取', finished_at = datetime('now') WHERE status = 'queued' AND created_at < datetime('now','-2 hours')",
    )
    .run();
  const expired = await db
    .prepare(
      "UPDATE services SET status = 'expired' WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at < datetime('now')",
    )
    .run();
  await db
    .prepare("DELETE FROM sessions WHERE expires_at < datetime('now','-7 days')")
    .run();
  return {
    stale_tasks: stale.meta?.changes || 0,
    queued_tasks: queued.meta?.changes || 0,
    expired_services: expired.meta?.changes || 0,
  };
}
