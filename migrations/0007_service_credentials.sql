-- 服务器登录凭据与服务详情 / 关机 / 重装
ALTER TABLE products ADD COLUMN login_username TEXT;
ALTER TABLE products ADD COLUMN login_password TEXT;
ALTER TABLE products ADD COLUMN os_name TEXT;

ALTER TABLE services ADD COLUMN login_username TEXT;
ALTER TABLE services ADD COLUMN login_password TEXT;
ALTER TABLE services ADD COLUMN os_name TEXT;

UPDATE products
   SET login_username = COALESCE(login_username, 'root'),
       login_password = COALESCE(login_password, 'Hengshu@2026'),
       os_name = COALESCE(os_name, 'Debian 12');

UPDATE services
   SET login_username = COALESCE(login_username, (SELECT login_username FROM products WHERE products.id = services.product_id), 'root'),
       login_password = COALESCE(login_password, (SELECT login_password FROM products WHERE products.id = services.product_id), 'Hengshu@2026'),
       os_name = COALESCE(os_name, (SELECT os_name FROM products WHERE products.id = services.product_id), 'Debian 12');

-- service_tasks 的 type 需要扩展 shutdown / reinstall。
DROP INDEX IF EXISTS idx_service_tasks_service;
DROP INDEX IF EXISTS idx_service_tasks_status;

ALTER TABLE service_tasks RENAME TO service_tasks_0007_old;

CREATE TABLE service_tasks (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  task_no      TEXT    NOT NULL UNIQUE,
  service_id   INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type         TEXT    NOT NULL CHECK (type IN ('reboot', 'shutdown', 'reinstall', 'command')),
  command      TEXT,
  status       TEXT    NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'success', 'failed', 'cancelled')),
  output       TEXT,
  error        TEXT,
  created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  started_at   TEXT,
  finished_at  TEXT
);

INSERT INTO service_tasks (id, task_no, service_id, user_id, type, command, status, output, error, created_at, started_at, finished_at)
SELECT id, task_no, service_id, user_id, type, command, status, output, error, created_at, started_at, finished_at
  FROM service_tasks_0007_old;

DROP TABLE service_tasks_0007_old;

CREATE INDEX IF NOT EXISTS idx_service_tasks_service ON service_tasks(service_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_service_tasks_status ON service_tasks(status);
