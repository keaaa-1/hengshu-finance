-- 内置客服：人工 / AI / 邮箱 / 手机
CREATE TABLE IF NOT EXISTS support_settings (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  enabled    INTEGER NOT NULL DEFAULT 1,
  mode       TEXT    NOT NULL DEFAULT 'manual' CHECK (mode IN ('manual', 'ai')),
  ai_base_url TEXT,
  ai_api_key TEXT,
  ai_model   TEXT,
  ai_system  TEXT,
  email      TEXT,
  phone      TEXT,
  welcome    TEXT NOT NULL DEFAULT '你好，有什么可以帮你？',
  updated_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO support_settings (id, enabled, mode, email, phone, welcome)
VALUES (1, 1, 'manual', 'support@hengshu.cn', '400-888-0000', '你好，有什么可以帮你？');

CREATE TABLE IF NOT EXISTS support_conversations (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  visitor_id      TEXT,
  user_id         INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name            TEXT,
  email           TEXT,
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  last_message_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS support_messages (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL REFERENCES support_conversations(id) ON DELETE CASCADE,
  sender          TEXT NOT NULL CHECK (sender IN ('visitor', 'admin', 'ai', 'system')),
  content         TEXT NOT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_support_conversations_last ON support_conversations(last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_messages_conversation ON support_messages(conversation_id, id DESC);
