import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import worker from './src/index.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const dataDir = path.join(root, '.data');
const dbPath = path.join(dataDir, 'hengshu.db');
const PORT = Number(process.env.PORT || 8787);

fs.mkdirSync(dataDir, { recursive: true });
if (process.argv.includes('--reset') && fs.existsSync(dbPath)) {
  fs.rmSync(dbPath);
  console.log('已清空本地数据库');
}

class D1Statement {
  constructor(db, sql) {
    this.db = db;
    this.sql = sql;
    this.params = [];
  }

  bind(...params) {
    const next = new D1Statement(this.db, this.sql);
    next.params = params;
    return next;
  }

  async first() {
    const statement = this.db.prepare(this.sql);
    return statement.get(...this.params) || null;
  }

  async all() {
    const statement = this.db.prepare(this.sql);
    const results = [...statement.all(...this.params)];
    return { results, success: true, meta: {} };
  }

  async run() {
    const statement = this.db.prepare(this.sql);
    const result = statement.run(...this.params);
    return {
      success: true,
      meta: {
        changes: Number(result.changes || 0),
        last_row_id: Number(result.lastInsertRowid || 0),
      },
    };
  }
}

class D1Database {
  constructor(filename) {
    this.db = new DatabaseSync(filename);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
  }

  prepare(sql) {
    return new D1Statement(this.db, sql);
  }

  async batch(statements) {
    const results = [];
    this.db.exec('BEGIN');
    try {
      for (const statement of statements) results.push(await statement.run());
      this.db.exec('COMMIT');
      return results;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  exec(sql) {
    this.db.exec(sql);
  }
}

const db = new D1Database(dbPath);
db.exec(`CREATE TABLE IF NOT EXISTS _dev_migrations (
  name TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);`);
const migrationFiles = fs
  .readdirSync(path.join(root, 'migrations'))
  .filter((name) => name.endsWith('.sql'))
  .sort();
for (const name of migrationFiles) {
  const already = db.db.prepare('SELECT name FROM _dev_migrations WHERE name = ?').get(name);
  if (already) continue;
  const sql = fs.readFileSync(path.join(root, 'migrations', name), 'utf8');
  db.exec(sql);
  db.db.prepare('INSERT INTO _dev_migrations (name) VALUES (?)').run(name);
  console.log('已执行迁移:', name);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.sh': 'text/x-shellscript; charset=utf-8',
  '.woff2': 'font/woff2',
};

function serveAsset(request) {
  const url = new URL(request.url);
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  if (pathname === '/') pathname = '/index.html';
  let filePath = path.resolve(publicDir, `.${pathname}`);
  if (!filePath.startsWith(path.resolve(publicDir))) {
    return new Response('Forbidden', { status: 403 });
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    if (!path.extname(pathname)) filePath = path.join(publicDir, 'index.html');
    else return new Response('Not found', { status: 404 });
  }
  const body = fs.readFileSync(filePath);
  const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': type,
      'cache-control': 'no-store',
    },
  });
}

const env = {
  DB: db,
  ASSETS: { fetch: serveAsset },
  APP_ENV: 'development',
};

function collectBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = `http://${req.headers.host || `127.0.0.1:${PORT}`}${req.url}`;
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) for (const item of value) headers.append(key, item);
      else if (value !== undefined) headers.set(key, value);
    }
    const method = req.method || 'GET';
    const body = ['GET', 'HEAD'].includes(method) ? undefined : await collectBody(req);
    const request = new Request(url, { method, headers, body });
    const ctx = {
      waitUntil(promise) {
        Promise.resolve(promise).catch((error) => console.error('waitUntil error:', error));
      },
      passThroughOnException() {},
    };
    const response = await worker.fetch(request, env, ctx);
    res.statusCode = response.status;
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() !== 'set-cookie') res.setHeader(key, value);
    });
    const cookies = response.headers.getSetCookie?.() || [];
    if (cookies.length) res.setHeader('set-cookie', cookies);
    const buffer = Buffer.from(await response.arrayBuffer());
    res.end(buffer);
  } catch (error) {
    console.error(error);
    res.statusCode = 500;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end(`Dev server error: ${error.stack || error.message}`);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('');
  console.log('  衡枢财务系统 · 本地预览');
  console.log(`  前台  http://127.0.0.1:${PORT}`);
  console.log(`  后台  http://127.0.0.1:${PORT}/admin`);
  console.log('  管理员  admin@hengshu.cn / Hengshu@2026');
  console.log('  客户    client@hengshu.cn / Hengshu@2026');
  console.log('');
});

process.on('SIGINT', () => {
  server.close(() => {
    db.db.close();
    process.exit(0);
  });
});
