# 衡枢财务系统

一个可以直接部署到 **Cloudflare Workers + D1** 的 IDC 销售与财务平台。官方网站提供**衡枢财务系统源码下载与在线演示**，不销售服务器；IDC 商城只是官网中的在线演示：

- 官网：`/`，衡枢财务系统下载站，含产品能力、部署方式、开源下载与在线演示入口。
- 下载：GitHub ZIP / 源码，免费下载，自行部署到 Cloudflare。
- 在线演示：`/machines`，演示站与官网明确分开。
- 商城：`/shop`、`/machines`、`/product/*`，按产品原型重做。
- 用户中心：`/account`，客户可查看自己已分配的服务 IP。
- 运营后台：`/admin`，机器、IP 池、订单、账单、模板、通知、上下游与异步任务。

线上地址：**<https://hengshu.ccwu.cc>**  
GitHub：**<https://github.com/keaaa-1/hengshu-finance>**

![官网首页](screenshots/official.png)

![在线演示商城](screenshots/home.png)

![运营后台](screenshots/admin-dashboard.png)

![客户服务详情](screenshots/service-detail.png)

![二级域名](screenshots/domains.png)

![客服会话](screenshots/support-chat.png)

---

## 1. 功能清单

### 前台

- 首页：产品线卡片、热门套餐、活动横幅、公告、服务承诺。
- **在线演示**：`/shop`、`/machines`、`/product/*`，按产品原型重做，页面顶部明确标记为演示环境。
- 机器目录：按一级 / 二级分组筛选，按云服务器 / 虚拟主机 / 实体服务器筛选，支持搜索。
- 机器详情：CPU、内存、硬盘、带宽、流量、读写速度等规格展示；商品页 IP 打码，购买后用户中心显示完整 IP。
- IP 池：后台按机器维护多个 IP（每行一个）；订单按购买数量分配 IP，客户可在服务详情中点击切换，已分配 IP 不被删除。
- 配置修改：后台可对每台机器设置“允许修改配置”，例如带宽升级、硬盘扩容、高读写速度，并配置加价。
- 周期售价：每台机器可配置按天、按月、按年周期，周期价格独立。
- 订单结算：购买时长、数量、优惠码、活动自动匹配、服务端重新计算金额。
- 演示支付：支付后创建服务、发票、到期时间，扣减库存，更新订单状态。
- 服务详情：客户点击「我的服务」进入详情页，可查看订单号、IP 列表、CPU、内存、硬盘、带宽、系统、登录用户名与密码。
- 二级域名：`/domains`，选择后缀、输入前缀，通过 Cloudflare API 自动创建 DNS 记录并生成订单与发票。
- 服务控制：重启、关机、重装系统、运行命令与 SSH 连接；内网 IP 会明确提示无法远程操作。
- 配置拖动条：带宽、流量、硬盘可设置范围、步长、单位与每档加价，前台拖动实时改价。
- 客服：站内浮窗支持人工回复、AI API、邮箱与电话。
- 用户中心：我的服务、服务详情、订单、账单 / 发票下载、自动续费开关、账户资料、密码修改。
- 站点模板：多套站点主题，可在后台启用并立即影响商城首屏。

### 后台

- 概览：本月收入、待支付订单、运行中服务、库存、7 天收入图、最近订单、低库存、即将到期、机型排行。
- 机器与库存：新增 / 编辑 / 删除机器，配置 IP 池、规格、分组、上游供应商、可修改项、周期售价、库存、上架状态、推荐位。
- 机器控制：每台机器可独立开启“允许客户重启 / 关机 / 重装”和“允许客户执行命令”。
- 二级域名：后台维护后缀、价格、年限、库存、Cloudflare Zone ID / API Token / 解析目标。
- 商品分组：两级分组，例如 `云服务器 → 香港云服务器`。
- 订单：按状态筛选、搜索、查看详情、标记已支付、取消、退款、推送上游。
- 账单发票：订单支付后自动生成。
- 客户账户：查看消费、服务、登录时间，启用 / 停用账户。
- 优惠码：百分比 / 固定金额、最低消费、使用次数、每用户次数、分组 / 商品范围、有效期。
- 活动政策：自动匹配满足门槛的最优活动，支持前台横幅文案。
- 模板中心：站点模板、邮件模板、短信模板、机器预设。
- 通知设置：Resend / SendGrid / Mailgun API、短信 HTTP 接口、发送测试、发送记录。
- 客服支持：前台浮窗、人工会话、AI 接口（OpenAI 兼容）、邮箱与电话。
- 支付接口：易支付 / 官方接口 / MPay。
- 支付接口：后台配置易支付 / 官方接口 / MPay，支持异步回调自动交付。
- 上下游配置：上游供应商 / 下游代理，支持“魔方财务”类型与自定义 HTTP 接口，支持连通测试、商品同步、订单推送。
- 异步任务：客户重启 / 命令任务进入队列，服务器 agent 轮询执行并回报；后台可查看 token、接入命令与结果。
- Cloudflare Cron：每 5 分钟清理超时任务、标记到期服务与过期会话。
- 系统设置：站点身份、联系方式、公告、订单时限、低库存阈值、支付方式、注册开关。
- 审计日志：后台登录、机器、分组、订单、模板、供应商、设置变更记录。

---

## 2. 本地预览

要求：**Node.js 22.5+**（使用 Node 内置 `node:sqlite` 模拟本地 D1）。

```bash
npm run dev
```

打开：

- 前台：<http://127.0.0.1:8787>
- 后台：<http://127.0.0.1:8787/admin>

演示账户：

| 角色 | 邮箱 | 密码 |
| --- | --- | --- |
| 管理员 | `admin@hengshu.cn` | `Hengshu@2026` |
| 客户 | `client@hengshu.cn` | `Hengshu@2026` |

本地数据库文件：`.data/hengshu.db`。重置为初始演示数据：

```bash
npm run dev:reset
```

本地预览不需要安装 wrangler；部署时才需要。

---

## 3. 部署到 Cloudflare Workers

### 3.1 安装依赖并登录

```bash
npm install
npx wrangler login
```

### 3.2 创建 D1 数据库

```bash
npx wrangler d1 create hengshu-idc
```

命令会输出一个 `database_id`，把它填入 `wrangler.jsonc`：

```jsonc
"d1_databases": [
  {
    "binding": "DB",
    "database_name": "hengshu-idc",
    "database_id": "这里替换为真实 ID",
    "migrations_dir": "migrations"
  }
]
```

### 3.3 执行迁移

```bash
npm run db:migrate
```

该命令会按顺序执行：

- `migrations/0001_schema.sql`：数据表结构
- `migrations/0002_seed.sql`：演示机器、分组、模板、优惠码、活动与账户
- `migrations/0003_ip_pool.sql`：多 IP 池
- `migrations/0004_service_controls.sql`：重启 / 命令任务队列
- `migrations/0005_control_seed.sql`：控制权限补充
- `migrations/0006_payment_channels.sql`：后台支付接口

如果不想在正式环境保留演示机器 / 订单，请在执行前编辑或删除 `0002_seed.sql`。

> 部署后如需要单独补种子数据：`npm run db:seed`。

### 3.4 部署

```bash
npm run deploy
```

部署完成后会得到一个 `*.workers.dev` 地址。当前项目已经绑定自定义域名：

```text
https://hengshu.ccwu.cc
```

`wrangler.jsonc` 已配置：

- `assets.binding = ASSETS`：静态资源由 Workers Assets 提供。
- `assets.not_found_handling = single-page-application`：刷新 `/admin/orders` 等 SPA 路径不会 404。
- `assets.run_worker_first = ["/api/*"]`：`/api/*` 先进入 Worker，不会被 SPA fallback 抢先返回 `index.html`。
- `routes[0].custom_domain = true`：绑定 `hengshu.ccwu.cc`。
- `triggers.crons = ["*/5 * * * *"]`：清理超时任务、标记到期服务。
- `D1` 绑定名：`DB`。

### 3.5 验证

```bash
curl https://hengshu.ccwu.cc/api/health
```

应返回：

```json
{"ok":true,"service":"衡枢财务系统","time":"..."}
```

然后用管理员账户登录 `/admin`。

### 3.6 GitHub 仓库

项目已推送到：

```text
https://github.com/keaaa-1/hengshu-finance
```

更新代码后：

```bash
git add .
git commit -m "update official site"
git push
```

不要把 `.dev.vars`、Cloudflare token、支付密钥或 D1 导出文件提交到仓库。

---

## 4. 关键配置说明

### 4.1 机器 / 商品

后台“机器与库存”里的一条记录既是资源，也是前台可售商品。字段包括：

- 机器类型：`cloud` 云服务器、`vhost` 虚拟主机、`dedicated` 实体服务器。
- IP 地址池：后台每行填写一个 IP。订单按购买数量从 `product_ips` 中分配，已分配的 IP 不会被删除；库存与 IP 池分别校验。
- 客户购买后，订单、服务和用户中心接口会返回完整 IP；未购买前商品目录只显示打码 IP。多 IP 会以逗号分隔展示。
- 规格 JSON：CPU、内存、硬盘、带宽、流量、IPv4、虚拟化、读写速度、面板、RAID。
- 是否允许修改配置，以及可修改项加价。
- 是否允许客户重启、是否允许执行命令。
- 周期售价数组，例如：
  ```json
  [
    {"unit": "day", "qty": 1, "price_cents": 350},
    {"unit": "month", "qty": 1, "price_cents": 6900},
    {"unit": "year", "qty": 1, "price_cents": 69900}
  ]
  ```
- 库存、分组、上游供应商、上架状态、推荐位、排序。

金额在数据库里统一使用“分”存储。

### 4.2 IP 池规则

- 一台机器可以有多个 IP，后台“机器与库存 → IP 地址池”每行一个。
- 订单支付前同时校验库存与可用 IP 数量；数量不足会提示补充。
- 客户购买 3 台机器会分配 3 个 IP，服务详情以列表展示，点击即可切换当前 IP。
- 退款时自动把该订单的 IP 释放回池中。
- 可以给库存 12 台的机器准备 12 个 IP，也可以先准备部分 IP，后续在后台补充。

### 4.3 异步任务 / 服务器 agent

Cloudflare Worker 不能直接 SSH 到服务器，因此系统使用“任务队列 + 服务器 agent”实现重启和命令：

1. 后台机器编辑中开启“允许客户重启”和/或“允许客户执行命令”。
2. 客户在用户中心发起任务，写入 `service_tasks`，状态为 `queued`。
3. 服务器上的 `agent.sh` 使用每台服务独立的 `agent_token` 轮询 `/api/agent/tasks`，拉取后执行。
4. agent 把输出回调到 `/api/agent/tasks/:id/result`。
5. Cloudflare Cron 每 5 分钟把超过 15 分钟未回报的 `running` 任务标记失败，并标记到期服务。

每台服务器的 agent 接入命令可在后台“异步任务 → Agent 接入”里复制，例如：

```bash
curl -fsSL https://hengshu.ccwu.cc/agent.sh | sudo sh -s -- \
  --token=YOUR_AGENT_TOKEN --url=https://hengshu.ccwu.cc
```

需要 `curl` 与 `jq`。agent 不监听公网端口，只主动拉取任务；建议使用 systemd 守护它。命令能力等同远程执行权限，请只对可信服务开启。

### 4.4 邮件与短信

后台“通知设置”支持：

- **Resend**：`https://api.resend.com/emails`
- **SendGrid**：`https://api.sendgrid.com/v3/mail/send`
- **Mailgun**：`https://api.mailgun.net/v3/{domain}/messages`
- **短信 HTTP 接口**：Workers 以 Bearer API Key POST `phone / mobile / content / sign`。

密钥保存在 D1 的 `settings` 表中，后台读取时只返回“已保存”标记，不回显明文。正式环境建议移到 Cloudflare Secrets，并在 `src/notifications.js` 中改为读取 `env`。

### 4.5 魔方财务上下游

供应商类型支持：

- `mofang`（魔方财务）
- `custom`（自定义 HTTP）

默认接口：

- 商品同步：`GET {base_url}/api/v1/products`
- 订单推送：`POST {base_url}/api/v1/orders`
- 连通测试：`GET {base_url}`，可通过高级配置 `test_path` 修改

高级配置 JSON：

```json
{
  "product_path": "/api/v1/products",
  "order_path": "/api/v1/orders",
  "test_path": "/",
  "timeout": 8000
}
```

请求会带上：

- `Authorization: Bearer {api_key}`
- `X-API-KEY: {api_key}`
- `X-API-SECRET: {api_secret}`（如填写）

不同版本的魔方财务接口路径可能不同，请以实际上游文档为准，在“供应商 → 编辑 → 高级配置”里调整路径。当前实现是一个可用的 HTTP 适配层，不绑定某个特定魔方版本的字段映射；如上游返回字段不同，可扩展 `src/connectors.js` 中的 `pickArray` 与订单推送 payload。

### 4.6 支付接口

后台「交易 → 支付接口」可以直接配置，不需要改代码：

- **演示支付**：点击后直接完成交付，仅用于本地体验。
- **易支付**：接口地址、商户 PID、商户密钥、支付宝/微信类型；按 MD5 签名跳转，异步通知自动验签。
- **官方接口**：网关地址、AppID、商户私钥、平台公钥；按 RSA2（SHA256withRSA）签名并以 JSON 提交，适用于官方/自建支付网关。
- **MPay**：网关地址、商户号、API Key；支持 MD5 或 HMAC-SHA256 签名。

启用后前台结算页自动显示。支付回调地址自动生成：

```text
https://你的域名/api/payments/notify/接口标识
```

例如易支付回调：`https://hengshu.ccwu.cc/api/payments/notify/yipay`。回调验签、金额校验通过后会自动创建服务、分配 IP、扣库存、开票并发送通知。

密钥保存在 D1 的 `payment_channels` 表，前台只返回接口名称，不返回配置。正式环境建议把密钥迁移到 Cloudflare Secrets。

![后台支付接口](screenshots/admin-payments.png)

### 4.7 模板

- **站点模板**：`mono`、`compact`、`night`，控制首屏文案、强调色与布局密度。
- **邮件 / 短信模板**：支持变量 `{{name}}`、`{{order_no}}`、`{{product_name}}`、`{{total}}`、`{{cycle}}`、`{{expires_at}}`。
- **机器预设**：用于新增机器时快速填充规格、配置项和周期。

### 4.8 服务详情与 SSH 连接

客户在「我的服务」点击服务卡片进入详情页，可看到：

- 订单号、IP、CPU、内存、硬盘、带宽、系统、SSH 端口
- 登录用户名 / 登录密码
- 重启、关机、重装系统、运行命令
- 黑底白字 SSH 连接终端（窗口内嵌）

后台新增机器时可以填写登录用户名、登录密码和默认系统，支付创建服务时会复制到服务记录。客户只看到自己的凭据。

SSH 连接底层使用独立部署的 [cmliu/CF-Workers-WebSSH](https://github.com/cmliu/CF-Workers-WebSSH)，前台不再跳转外部页面，而是在 IDC 服务详情内嵌终端：

```text
https://ssh.hengshu.ccwu.cc
```

主 Worker 通过 `WEBSSH_KEY` 生成连接凭据；浏览器端使用 xterm.js 直连网关，失败自动重试最多 3 次，第 3 次失败后停止。内网 IP 会提示：

```text
若 IP 是内网 IP，无法进行操作，请自行通过 SSH 连接
```

### 4.9 二级域名与 Cloudflare DNS

后台「资源 → 二级域名」需要为每个后缀配置：

- Cloudflare Zone ID
- API Token（需要 Zone.DNS Edit 权限）
- 记录类型（A / AAAA / CNAME）
- 解析目标（服务器 IP 或 CNAME）
- 是否开启 Cloudflare 代理

没有配置这几项时，前台注册按钮显示「暂未配置 DNS」，接口也会拒绝注册。配置后客户注册会真实调用 Cloudflare DNS API 创建记录；创建成功才写入域名记录、订单和发票。

### 4.10 客服支持

后台「客服支持」可以配置：

- 启用 / 关闭前台客服浮窗
- 人工回复
- AI 自动回复：OpenAI 兼容的 Base URL、API Key、模型、系统提示词
- 客服邮箱与电话

会话与消息保存在 `support_conversations` / `support_messages`，后台可以进入会话人工回复或关闭会话。

![后台客服支持](screenshots/admin-support.png)

---

## 5. 项目结构

```text
衡枢财务系统/
├─ migrations/
│  ├─ 0001_schema.sql        # D1 表结构
│  ├─ 0002_seed.sql          # 演示数据
│  ├─ 0003_ip_pool.sql       # 多 IP 池
│  ├─ 0004_service_controls.sql # 服务控制 / 异步任务
│  ├─ 0007_service_credentials.sql # 登录凭据 / 关机 / 重装
│  ├─ 0008_support_chat.sql    # 内置客服
│  ├─ 0009_domains.sql         # 二级域名
│  ├─ 0010_range_defaults.sql  # 云服务器默认拖动条配置
│  ├─ 0011_range_cloud.sql     # 云服务器统一拖动条
│  └─ 0012_domain_cloudflare.sql # 二级域名 CF DNS
│  ├─ 0005_control_seed.sql  # 控制权限补充
│  └─ 0006_payment_channels.sql # 支付接口
├─ public/
│  ├─ index.html             # SPA 入口
│  ├─ favicon.svg
│  ├─ agent.sh               # 服务器 agent
│  └─ assets/
│     ├─ app.css             # 前台 + 后台设计系统
│     ├─ core.js             # 前端工具、API、图标
│     ├─ app.js              # 前台、用户中心、路由
│     └─ admin.js            # 运营后台
├─ src/
│  ├─ index.js               # Worker 入口 / 路由
│  ├─ lib.js                 # 通用工具、金额、日期
│  ├─ auth.js                # PBKDF2、Cookie 会话、权限
│  ├─ data.js                # 分组树、商品序列化、价格计算
│  ├─ ips.js                 # IP 池分配、释放与同步
│  ├─ notifications.js       # 邮件 / 短信发送与记录
│  ├─ connectors.js          # 魔方财务 / 自定义 HTTP 适配
│  ├─ payments.js            # 支付接口、签名与回调交付
│  ├─ support.js             # 客服会话 / AI 回复
│  ├─ credentials.js         # 登录密码池与分配
│  ├─ domains.js             # 二级域名售卖
│  ├─ md5.js                 # 支付 MD5 签名
│  └─ api/
│     ├─ public.js           # 前台 + 用户 API
│     └─ admin.js            # 运营后台 API
├─ dev-server.mjs            # 本地预览（node:http + node:sqlite 模拟 D1）
├─ wrangler.jsonc            # Cloudflare Workers / D1 / Assets 配置
├─ package.json
├─ LICENSE                    # Apache 2.0
├─ 产品原型.html              # 原始视觉参考
└─ README.md
```

---

## 6. 数据表

| 表 | 用途 |
| --- | --- |
| `users` | 管理员 / 客户账户、PBKDF2 密码、余额、状态 |
| `sessions` | HttpOnly Cookie 会话 |
| `groups` | 两级商品分组 |
| `products` | 机器 / 商品、规格、可改配置、周期售价、库存、控制开关 |
| `product_ips` | 多 IP 池、分配状态、绑定订单与服务 |
| `orders` | 订单金额、配置快照、状态、支付时间 |
| `invoices` | 账单 / 发票 |
| `services` | 已交付服务、IP、登录凭据、到期时间、自动续费、agent_token |
| `service_tasks` | 重启 / 关机 / 重装 / 命令任务与 agent 回报 |
| `coupons` | 优惠码、范围、门槛、有效期 |
| `campaigns` | 自动活动与前台横幅 |
| `templates` | 站点 / 邮件 / 短信 / 机器预设 |
| `settings` | 站点、通知、上下游等键值配置 |
| `payment_channels` | 易支付 / 官方接口 / MPay 配置与启用状态 |
| `support_conversations` | 客服会话 |
| `support_messages` | 客服消息 |
| `support_settings` | 客服开关 / AI / 邮箱 / 电话 |
| `domain_zones` | 可售二级域名后缀、价格与库存 |
| `domain_registrations` | 已注册二级域名与到期时间 |
| `suppliers` | 上游 / 下游供应商与 API 配置 |
| `upstream_products` | 同步到的上游商品缓存 |
| `notifications` | 邮件 / 短信发送记录 |
| `audit_logs` | 后台操作审计 |

---

## 7. 安全与上线前检查

- 生产环境的 `admin@hengshu.cn` 密码已在部署时更换，不写入仓库；本地演示密码见上方表格。
- 不要在生产环境公开后台演示账号；官网上的后台入口只作为演示链接。
- 将邮件 / 短信 API Key 移到 Cloudflare Secrets，而不是明文 D1。
- 支付接口在后台配置；生产环境关闭「演示支付」，启用真实网关并核对回调验签。
- 当前已绑定 `hengshu.ccwu.cc`；可在 Cloudflare Dashboard 的 Worker 设置里查看 Custom Domain 与证书状态。
- 对后台 IP 做访问限制，或接入 Cloudflare Access。
- 定期备份 D1；为订单表与审计日志保留至少 180 天。
- 在正式条款中补充主体信息、退款、SLA、滥用处理与数据保留策略。

---

## 8. 截图

运行本地预览后可对照：

- 前台首页：`/`
- 机器目录：`/machines`
- 产品详情：`/product/hk-cn2-lite`
- 用户中心：`/account`
- 运营后台：`/admin`
- 机器与库存：`/admin/products`
- 通知设置：`/admin/notifications`
- 上下游：`/admin/suppliers`
