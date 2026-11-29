-- 服务控制 / 异步任务队列
-- 客户可发起重启或命令任务，服务器上的轻量 agent 拉取并回报结果。
ALTER TABLE products ADD COLUMN allow_reboot INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN allow_command INTEGER NOT NULL DEFAULT 0;

ALTER TABLE services ADD COLUMN agent_token TEXT;
ALTER TABLE services ADD COLUMN allow_reboot INTEGER NOT NULL DEFAULT 0;
ALTER TABLE services ADD COLUMN allow_command INTEGER NOT NULL DEFAULT 0;
ALTER TABLE services ADD COLUMN last_seen_at TEXT;

CREATE TABLE IF NOT EXISTS service_tasks (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  task_no      TEXT    NOT NULL UNIQUE,
  service_id   INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type         TEXT    NOT NULL CHECK (type IN ('reboot', 'command')),
  command      TEXT,
  status       TEXT    NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'success', 'failed', 'cancelled')),
  output       TEXT,
  error        TEXT,
  created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  started_at   TEXT,
  finished_at  TEXT
);

CREATE INDEX IF NOT EXISTS idx_service_tasks_service ON service_tasks(service_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_service_tasks_status ON service_tasks(status);

-- 为已有服务生成 agent 凭据，并同步机器控制权限。
UPDATE services
   SET agent_token = LOWER(HEX(randomblob(24)))
 WHERE agent_token IS NULL OR agent_token = '';

UPDATE services
   SET allow_reboot = COALESCE((SELECT allow_reboot FROM products WHERE products.id = services.product_id), 0),
       allow_command = COALESCE((SELECT allow_command FROM products WHERE products.id = services.product_id), 0);

CREATE UNIQUE INDEX IF NOT EXISTS idx_services_agent_token ON services(agent_token);

-- 默认给云服务器开放控制能力，管理员可在机器编辑里关闭。
UPDATE products SET allow_reboot = 1, allow_command = 1 WHERE kind = 'cloud';

-- 让演示中的云服务器服务继承控制权限。
UPDATE services
   SET allow_reboot = 1, allow_command = 1
 WHERE product_id IN (SELECT id FROM products WHERE kind = 'cloud');
