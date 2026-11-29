-- 衡枢财务系统 · 演示数据
-- 演示管理员：admin@hengshu.cn / Hengshu@2026
-- 演示客户：client@hengshu.cn / Hengshu@2026

INSERT OR IGNORE INTO users (id, name, email, phone, password_hash, role, status, company)
VALUES
  (1, '衡枢运营', 'admin@hengshu.cn', '13800000001',
   'pbkdf2$100000$nEyGwJk6OdCZE2hx0Wg+jg==$/iIsLMZUs2d9UcI1IBBlFDHOUucIrPjwoLatAEFO0ZA=',
   'admin', 'active', '衡枢网络'),
  (2, '林屿', 'client@hengshu.cn', '13800000002',
   'pbkdf2$100000$nEyGwJk6OdCZE2hx0Wg+jg==$/iIsLMZUs2d9UcI1IBBlFDHOUucIrPjwoLatAEFO0ZA=',
   'customer', 'active', '屿见工作室'),
  (3, '周既白', 'zhou@example.com', '13800000003',
   'pbkdf2$100000$nEyGwJk6OdCZE2hx0Wg+jg==$/iIsLMZUs2d9UcI1IBBlFDHOUucIrPjwoLatAEFO0ZA=',
   'customer', 'active', '既白科技');

INSERT OR IGNORE INTO groups (id, parent_id, name, slug, description, icon, sort, visible) VALUES
  (1, NULL, '云服务器', 'cloud', 'KVM 虚拟化，按周期交付，可在线调整带宽与磁盘。', 'cloud', 10, 1),
  (2, 1, '香港云服务器', 'cloud-hongkong', 'CN2 GIA 回程，低延迟，适合面向大陆的业务。', 'location', 10, 1),
  (3, 1, '新加坡云服务器', 'cloud-singapore', '东南亚节点，国际 BGP 出口。', 'location', 20, 1),
  (4, 1, '日本云服务器', 'cloud-tokyo', '东京节点，面向东亚与北美。', 'location', 30, 1),
  (5, NULL, '虚拟主机', 'vhost', '共享资源，开箱即用，适合站点与轻量应用。', 'hosting', 20, 1),
  (6, 5, '香港虚拟主机', 'vhost-hongkong', '免备案，cPanel 管理面板。', 'location', 10, 1),
  (7, 5, '美国虚拟主机', 'vhost-us', '洛杉矶机房，大容量存储。', 'location', 20, 1),
  (8, NULL, '实体服务器', 'dedicated', '独立硬件，整机交付，可定制 RAID 与带宽。', 'server', 30, 1),
  (9, 8, '香港独立服务器', 'dedicated-hongkong', 'E5 平台，CN2 线路，整机独享。', 'location', 10, 1),
  (10, 8, '美国独立服务器', 'dedicated-us', '大带宽整机，适合下载与流媒体业务。', 'location', 20, 1);

INSERT OR IGNORE INTO suppliers
  (id, name, direction, type, base_url, username, api_key, api_secret, auto_provision, markup_percent, status, balance_cents, config_json, last_sync_at)
VALUES
  (1, '魔方财务 · 香港资源池', 'upstream', 'mofang', 'https://demo.idcsmart.com', 'admin@hengshu.cn', 'mf_demo_key_replace_me', '', 1, 12, 'active', 1286000,
   '{"product_path":"/api/v1/products","order_path":"/api/v1/orders","timeout":8000,"note":"演示配置，请在正式环境替换为上游地址与密钥"}',
   datetime('now', '-3 hours')),
  (2, '华南代理 · 下游结算', 'downstream', 'mofang', 'https://agent.example.com', 'agent_hengshu', 'down_demo_key_replace_me', '', 0, 8, 'active', 356000,
   '{"settlement":"monthly","note":"下游代理商按自然月结算"}', NULL);

INSERT OR IGNORE INTO products
  (id, group_id, supplier_id, name, slug, kind, summary, description, ip_address, location,
   specs_json, allow_config, config_json, cycles_json, price_cents, setup_fee_cents, stock, status, featured, sort)
VALUES
  (1, 2, 1, '香港 CN2 轻量云', 'hk-cn2-lite', 'cloud',
   '面向独立站与轻量业务，CN2 GIA 回程，交付即用。',
   '2 vCPU / 4 GB 内存 / 80 GB NVMe / 30 Mbps 独享带宽。默认 1 个 IPv4，支持在线扩容带宽、磁盘与读写加速。资源位于香港荃湾机房，BGP 智能路由。',
   '203.0.113.21', '香港 · 荃湾',
   '{"cpu":"2 vCPU","memory":"4 GB","disk":"80 GB NVMe","bandwidth":"30 Mbps","traffic":"1 TB / 月","ipv4":"1 个","virtualization":"KVM","region":"香港","io":"标准"}',
   1,
   '[{"key":"bw50","label":"带宽升级至 50 Mbps","description":"独享带宽，不与他人共享","price_cents":2000},{"key":"disk160","label":"硬盘扩容至 160 GB","description":"企业级 NVMe，在线扩容","price_cents":3000},{"key":"io_fast","label":"高读写速度","description":"读写约 1.5 GB/s，适合数据库","price_cents":1500}]',
   '[{"unit":"day","qty":1,"price_cents":350},{"unit":"month","qty":1,"price_cents":6900},{"unit":"month","qty":3,"price_cents":19600},{"unit":"year","qty":1,"price_cents":69900}]',
   6900, 0, 24, 'active', 1, 10),
  (2, 2, 1, '香港计算型云', 'hk-compute', 'cloud',
   '更高主频与独享资源，适合 API、数据库与中型应用。',
   '4 vCPU / 8 GB 内存 / 160 GB NVMe / 50 Mbps。支持热升级 CPU 与内存，提供 3 个免费快照位。',
   '203.0.113.22', '香港 · 荃湾',
   '{"cpu":"4 vCPU","memory":"8 GB","disk":"160 GB NVMe","bandwidth":"50 Mbps","traffic":"3 TB / 月","ipv4":"1 个","virtualization":"KVM","region":"香港","io":"增强"}',
   1,
   '[{"key":"bw100","label":"带宽升级至 100 Mbps","description":"独享带宽，含 5 TB 流量","price_cents":5000},{"key":"disk320","label":"硬盘扩容至 320 GB","description":"双盘 NVMe 阵列","price_cents":6500},{"key":"io_fast","label":"高读写速度","description":"读写约 2 GB/s","price_cents":2200}]',
   '[{"unit":"day","qty":1,"price_cents":750},{"unit":"month","qty":1,"price_cents":15900},{"unit":"month","qty":3,"price_cents":45300},{"unit":"year","qty":1,"price_cents":159000}]',
   15900, 0, 8, 'active', 1, 20),
  (3, 3, 1, '新加坡轻量云', 'sg-lite', 'cloud',
   '东南亚业务入口，国际 BGP，适合跨境站点。',
   '2 vCPU / 4 GB 内存 / 80 GB NVMe / 30 Mbps。新加坡机房，支持 IPv4 + IPv6。',
   '198.51.100.31', '新加坡 · 樟宜',
   '{"cpu":"2 vCPU","memory":"4 GB","disk":"80 GB NVMe","bandwidth":"30 Mbps","traffic":"2 TB / 月","ipv4":"1 个","virtualization":"KVM","region":"新加坡","io":"标准"}',
   1,
   '[{"key":"bw50","label":"带宽升级至 50 Mbps","description":"国际出口优先级提升","price_cents":2400},{"key":"disk160","label":"硬盘扩容至 160 GB","description":"NVMe 在线扩容","price_cents":3200}]',
   '[{"unit":"day","qty":1,"price_cents":400},{"unit":"month","qty":1,"price_cents":7900},{"unit":"month","qty":3,"price_cents":22500},{"unit":"year","qty":1,"price_cents":79900}]',
   7900, 0, 16, 'active', 0, 30),
  (4, 4, 1, '东京计算型云', 'tokyo-compute', 'cloud',
   '东京节点，低延迟连接东亚与北美。',
   '4 vCPU / 8 GB 内存 / 160 GB NVMe / 50 Mbps。适合游戏服务、跨境 API 与实时应用。',
   '198.51.100.44', '日本 · 东京',
   '{"cpu":"4 vCPU","memory":"8 GB","disk":"160 GB NVMe","bandwidth":"50 Mbps","traffic":"3 TB / 月","ipv4":"1 个","virtualization":"KVM","region":"日本","io":"增强"}',
   1,
   '[{"key":"bw100","label":"带宽升级至 100 Mbps","description":"国际 BGP 独享","price_cents":5200},{"key":"io_fast","label":"高读写速度","description":"NVMe 读写加速","price_cents":2400}]',
   '[{"unit":"day","qty":1,"price_cents":820},{"unit":"month","qty":1,"price_cents":8900},{"unit":"month","qty":3,"price_cents":25200},{"unit":"year","qty":1,"price_cents":89900}]',
   8900, 0, 11, 'active', 0, 40),
  (5, 6, NULL, '香港一号虚拟主机', 'hk-vhost-01', 'vhost',
   '免备案，适合企业官网与内容站点。',
   '5 GB NVMe 存储 / 不限流量 / 1 个站点。cPanel 面板，含免费 SSL、每日备份与一键安装。',
   '203.0.113.80', '香港 · 新界',
   '{"cpu":"共享","memory":"1 GB","disk":"5 GB NVMe","bandwidth":"100 Mbps 共享","traffic":"不限","ipv4":"共享 IP","control_panel":"cPanel","region":"香港"}',
   0, '[]',
   '[{"unit":"month","qty":1,"price_cents":1900},{"unit":"year","qty":1,"price_cents":19000}]',
   1900, 0, 100, 'active', 0, 50),
  (6, 7, NULL, '美国二号虚拟主机', 'us-vhost-02', 'vhost',
   '大容量存储，面向欧美访客。',
   '20 GB NVMe 存储 / 不限流量 / 3 个站点。cPanel 面板，含免费 SSL 与每日备份。',
   '198.51.100.90', '美国 · 洛杉矶',
   '{"cpu":"共享","memory":"2 GB","disk":"20 GB NVMe","bandwidth":"1 Gbps 共享","traffic":"不限","ipv4":"共享 IP","control_panel":"cPanel","region":"美国"}',
   0, '[]',
   '[{"unit":"month","qty":1,"price_cents":1200},{"unit":"year","qty":1,"price_cents":12000}]',
   1200, 0, 80, 'active', 0, 60),
  (7, 9, NULL, '香港 E5 独立服务器', 'hk-e5-dedicated', 'dedicated',
   '整机独享，E5 双路平台，适合集群与高负载业务。',
   'Intel Xeon E5-2680 v4 × 2 / 64 GB ECC / 2 × 1 TB NVMe / 100 Mbps CN2。独立 IPMI，含 5 个 IPv4，可硬件定制。',
   '203.0.113.120', '香港 · 将军澳',
   '{"cpu":"E5-2680 v4 ×2","memory":"64 GB ECC","disk":"2 × 1 TB NVMe","bandwidth":"100 Mbps","traffic":"不限","ipv4":"5 个","virtualization":"物理机","region":"香港","raid":"硬件 RAID"}',
   0, '[]',
   '[{"unit":"month","qty":1,"price_cents":129900},{"unit":"month","qty":3,"price_cents":370000},{"unit":"year","qty":1,"price_cents":1299000}]',
   129900, 0, 5, 'active', 1, 70),
  (8, 10, NULL, '美国洛杉矶独立服务器', 'us-la-dedicated', 'dedicated',
   '大带宽整机，适合流媒体、下载与备份。',
   'AMD EPYC 7313 / 128 GB ECC / 2 × 2 TB NVMe / 1 Gbps 不限流量。含 1 个 /29 IPv4，可选高防。',
   '198.51.100.150', '美国 · 洛杉矶',
   '{"cpu":"AMD EPYC 7313","memory":"128 GB ECC","disk":"2 × 2 TB NVMe","bandwidth":"1 Gbps","traffic":"不限","ipv4":"/29","virtualization":"物理机","region":"美国","raid":"硬件 RAID"}',
   0, '[]',
   '[{"unit":"month","qty":1,"price_cents":89900},{"unit":"year","qty":1,"price_cents":899000}]',
   89900, 0, 4, 'active', 0, 80),
  (9, 2, 1, '香港高防云', 'hk-anti-ddos', 'cloud',
   '含 100 Gbps DDoS 清洗，面向公开业务。',
   '4 vCPU / 8 GB 内存 / 160 GB NVMe / 50 Mbps。默认 100 Gbps 高防清洗，支持弹性升级。',
   '203.0.113.23', '香港 · 荃湾',
   '{"cpu":"4 vCPU","memory":"8 GB","disk":"160 GB NVMe","bandwidth":"50 Mbps","traffic":"3 TB / 月","ipv4":"1 个","virtualization":"KVM","region":"香港","defense":"100 Gbps"}',
   1,
   '[{"key":"ddos300","label":"高防升级至 300 Gbps","description":"弹性清洗，按周期计费","price_cents":15000},{"key":"bw100","label":"带宽升级至 100 Mbps","description":"独享带宽","price_cents":5000}]',
   '[{"unit":"month","qty":1,"price_cents":29900},{"unit":"month","qty":3,"price_cents":85200},{"unit":"year","qty":1,"price_cents":299000}]',
   29900, 0, 6, 'active', 0, 25);

INSERT OR IGNORE INTO coupons
  (id, code, name, type, value, min_total, max_uses, used_count, per_user, scope_type, scope_id, starts_at, expires_at, status)
VALUES
  (1, 'HENGSHU10', '新客首单九折', 'percent', 10, 5000, 500, 3, 1, 'all', NULL, datetime('now', '-10 days'), datetime('now', '+120 days'), 'active'),
  (2, 'HK50', '香港云满 100 减 50', 'fixed', 5000, 10000, 100, 7, 2, 'group', 2, datetime('now', '-5 days'), datetime('now', '+60 days'), 'active'),
  (3, 'DEDICATED300', '独立服务器立减 300', 'fixed', 30000, 100000, 20, 1, 1, 'group', 8, datetime('now', '-2 days'), datetime('now', '+90 days'), 'active');

INSERT OR IGNORE INTO campaigns
  (id, name, banner, description, type, value, min_total, starts_at, ends_at, stackable, status)
VALUES
  (1, '年末资源补货 · 云服务器 9 折', '年末补货：云服务器整机 9 折，下单即减，不与其他活动叠加。', '适用于全部云服务器，系统自动匹配最优活动。', 'percent', 10, 5000, datetime('now', '-20 days'), datetime('now', '+45 days'), 0, 'active'),
  (2, '独立服务器 · 年付免 2 个月', '独立服务器年付立减 300 元，支持硬件定制。', '香港 / 美国独立服务器年付自动减免。', 'fixed', 30000, 89900, datetime('now', '-15 days'), datetime('now', '+75 days'), 0, 'active');

INSERT OR IGNORE INTO templates (id, type, code, name, subject, content, config_json, is_default, status) VALUES
  (1, 'site', 'mono', '衡枢 · 纸面', NULL,
   '<p>纸面模板以细线、留白与黑白层级为主，强调库存与价格信息。</p>',
   '{"layout":"mono","accent":"#1e40af","hero_eyebrow":"香港 · 新加坡 · 东京 · 洛杉矶","hero_title":"轻量云服务器，按需购买","hero_desc":"香港、新加坡、东京、洛杉矶 多节点可选。KVM 虚拟化，NVMe 阵列，支持按天、月、年计费，随时升降配。","hero_note":"支付后即时交付 · 支持配置修改 · 账单与到期可查","show_ops":true,"density":"comfortable"}',
   1, 'active'),
  (2, 'site', 'compact', '衡枢 · 目录', NULL,
   '<p>目录模板压缩首屏，把更多机型直接放进视线。</p>',
   '{"layout":"compact","accent":"#166534","hero_eyebrow":"实时库存 · 按周期计费","hero_title":"机型、库存、价格，一页看完。","hero_desc":"适合 SKU 较多的 IDC 业务。首屏直接进入可售资源，减少选择前的等待。","hero_note":"香港 · 新加坡 · 东京 · 洛杉矶 · 可定制硬件","show_ops":true,"density":"compact"}',
   0, 'active'),
  (3, 'site', 'night', '衡枢 · 夜间', NULL,
   '<p>深色模板，适合运维与网络业务展示。</p>',
   '{"layout":"night","accent":"#60a5fa","hero_eyebrow":"BGP 多线 · 7×24 值守","hero_title":"网络是底座，账单是秩序。","hero_desc":"一套面向 IDC 业务的财务与交付系统。资源可售、订单可追、配置可改、上下游可接。","hero_note":"48U 机柜 · BGP 多线 · 7×24 值守","show_ops":true,"density":"comfortable"}',
   0, 'active'),
  (4, 'email', 'order_paid', '订单支付通知', '衡枢IDC · 订单 {{order_no}} 已支付',
   '<div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;color:#1e1e1e;line-height:1.7"><h2 style="font-size:20px;font-weight:600;margin:0 0 16px">订单已支付</h2><p>{{name}}，你好：</p><p>订单 <strong>{{order_no}}</strong> 已支付成功，金额 <strong>{{total}}</strong>。</p><p>资源：{{product_name}}<br>周期：{{cycle}}<br>状态：{{status}}</p><p style="color:#666;font-size:13px">如非本人操作，请立即联系客服。</p></div>',
   '{}', 1, 'active'),
  (5, 'email', 'welcome', '注册欢迎邮件', '欢迎来到衡枢IDC',
   '<div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;color:#1e1e1e;line-height:1.7"><h2 style="font-size:20px;font-weight:600;margin:0 0 16px">欢迎，{{name}}</h2><p>你的衡枢IDC账户已创建。你可以购买云服务器、虚拟主机与独立服务器，并在用户中心查看交付、账单与续费。</p><p style="color:#666;font-size:13px">这是一封系统邮件，请勿直接回复。</p></div>',
   '{}', 0, 'active'),
  (6, 'sms', 'order_paid', '订单支付短信', NULL,
   '【衡枢IDC】订单{{order_no}}已支付，金额{{total}}，资源正在交付。', '{}', 1, 'active'),
  (7, 'sms', 'expiry', '到期提醒短信', NULL,
   '【衡枢IDC】{{product_name}} 将于 {{expires_at}} 到期，请及时续费。', '{}', 0, 'active'),
  (8, 'machine', 'cloud-starter', '云服务器 · 起步型', NULL, NULL,
   '{"kind":"cloud","specs":{"cpu":"2 vCPU","memory":"4 GB","disk":"80 GB NVMe","bandwidth":"30 Mbps","traffic":"1 TB / 月","ipv4":"1 个","virtualization":"KVM","io":"标准"},"allow_config":1,"config":[{"key":"bw50","label":"带宽升级至 50 Mbps","description":"独享带宽","price_cents":2000},{"key":"io_fast","label":"高读写速度","description":"读写约 1.5 GB/s","price_cents":1500}],"cycles":[{"unit":"month","qty":1,"price_cents":6900},{"unit":"month","qty":3,"price_cents":19600},{"unit":"year","qty":1,"price_cents":69900}],"stock":20}',
   0, 'active'),
  (9, 'machine', 'vhost-standard', '虚拟主机 · 标准型', NULL, NULL,
   '{"kind":"vhost","specs":{"cpu":"共享","memory":"1 GB","disk":"10 GB NVMe","bandwidth":"100 Mbps 共享","traffic":"不限","ipv4":"共享 IP","control_panel":"cPanel"},"allow_config":0,"config":[],"cycles":[{"unit":"month","qty":1,"price_cents":2900},{"unit":"year","qty":1,"price_cents":29000}],"stock":100}',
   0, 'active'),
  (10, 'machine', 'dedicated-e5', '实体服务器 · E5 平台', NULL, NULL,
   '{"kind":"dedicated","specs":{"cpu":"E5-2680 v4 ×2","memory":"64 GB ECC","disk":"2 × 1 TB NVMe","bandwidth":"100 Mbps","traffic":"不限","ipv4":"5 个","virtualization":"物理机","raid":"硬件 RAID"},"allow_config":0,"config":[],"cycles":[{"unit":"month","qty":1,"price_cents":129900},{"unit":"year","qty":1,"price_cents":1299000}],"stock":5}',
   0, 'active');

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('site_name', '衡枢IDC'),
  ('site_short_name', '衡枢'),
  ('site_tagline', 'IDC 财务与交付系统'),
  ('site_description', '香港、新加坡、东京与洛杉矶的云服务器、虚拟主机和独立服务器。机器、账单与交付，一套系统说清楚。'),
  ('company_name', '衡枢网络科技有限公司'),
  ('support_phone', '400-888-0000'),
  ('support_email', 'support@hengshu.cn'),
  ('support_hours', '7×24 小时'),
  ('icp', '粤ICP备2026000000号'),
  ('announcement', '年末补货：云服务器 9 折，独立服务器年付立减 300 元。'),
  ('notice_tag', '活动'),
  ('notice_enabled', '1'),
  ('active_template', 'mono'),
  ('currency', 'CNY'),
  ('payment_methods', '[{"key":"alipay","name":"支付宝","enabled":true},{"key":"wechat","name":"微信支付","enabled":true},{"key":"bank","name":"对公转账","enabled":true},{"key":"balance","name":"账户余额","enabled":false}]'),
  ('order_expire_minutes', '30'),
  ('low_stock_threshold', '5'),
  ('registration_enabled', '1'),
  ('maintenance', '0'),
  ('email_enabled', '0'),
  ('email_provider', 'resend'),
  ('email_from_name', '衡枢IDC'),
  ('email_from', 'no-reply@hengshu.cn'),
  ('email_api_key', ''),
  ('email_api_domain', ''),
  ('smtp_host', ''),
  ('smtp_port', '465'),
  ('smtp_secure', '1'),
  ('smtp_user', ''),
  ('smtp_password', ''),
  ('smtp_bridge_url', ''),
  ('sms_enabled', '0'),
  ('sms_provider', 'http'),
  ('sms_api_url', ''),
  ('sms_api_key', ''),
  ('sms_sign', '衡枢IDC'),
  ('notify_events', '["order_paid","service_expiry","welcome"]'),
  ('seo_title', '衡枢IDC · 云服务器 / 虚拟主机 / 独立服务器'),
  ('seo_keywords', '香港云服务器,虚拟主机,独立服务器,IDC,衡枢'),
  ('footer_statement', '所有资源均为合规业务提供，禁止用于违法用途。');

INSERT OR IGNORE INTO orders
  (id, order_no, user_id, product_id, product_name, cycle_unit, cycle_qty, quantity,
   unit_price_cents, subtotal_cents, addon_cents, campaign_discount, coupon_discount, discount_cents,
   total_cents, coupon_code, config_json, specs_json, ip_address, status, payment_method, paid_at, expires_at, created_at, updated_at)
VALUES
  (1, 'HS202611240001', 2, 1, '香港 CN2 轻量云', 'month', 3, 1, 19600, 19600, 2000, 2160, 0, 2160, 19440,
   NULL, '[{"key":"bw50","label":"带宽升级至 50 Mbps","price_cents":2000}]',
   '{"cpu":"2 vCPU","memory":"4 GB","disk":"80 GB NVMe","bandwidth":"50 Mbps"}',
   '203.0.113.21', 'active', 'alipay', datetime('now', '-4 days'), datetime('now', '+86 days'), datetime('now', '-4 days'), datetime('now', '-4 days')),
  (2, 'HS202611260002', 3, 7, '香港 E5 独立服务器', 'month', 1, 1, 129900, 129900, 0, 12990, 0, 12990, 116910,
   NULL, '[]',
   '{"cpu":"E5-2680 v4 ×2","memory":"64 GB ECC","disk":"2 × 1 TB NVMe","bandwidth":"100 Mbps"}',
   '203.0.113.120', 'active', 'bank', datetime('now', '-2 days'), datetime('now', '+28 days'), datetime('now', '-2 days'), datetime('now', '-2 days')),
  (3, 'HS202611280003', 2, 5, '香港一号虚拟主机', 'year', 1, 1, 19000, 19000, 0, 1900, 0, 1900, 17100,
   NULL, '[]',
   '{"disk":"5 GB NVMe","traffic":"不限"}',
   '203.0.113.80', 'active', 'wechat', datetime('now', '-6 hours'), datetime('now', '+359 days'), datetime('now', '-6 hours'), datetime('now', '-6 hours')),
  (4, 'HS202611280004', 3, 9, '香港高防云', 'month', 1, 1, 29900, 29900, 0, 2990, 0, 2990, 26910,
   NULL, '[]',
   '{"cpu":"4 vCPU","memory":"8 GB","disk":"160 GB NVMe","bandwidth":"50 Mbps"}',
   '203.0.113.23', 'pending_payment', NULL, NULL, datetime('now', '+20 minutes'), datetime('now', '-10 minutes'), datetime('now', '-10 minutes'));

INSERT OR IGNORE INTO invoices (id, invoice_no, order_id, user_id, title, amount_cents, status, issued_at, paid_at)
VALUES
  (1, 'INV202611240001', 1, 2, '屿见工作室', 19440, 'paid', datetime('now', '-4 days'), datetime('now', '-4 days')),
  (2, 'INV202611260002', 2, 3, '既白科技', 116910, 'paid', datetime('now', '-2 days'), datetime('now', '-2 days')),
  (3, 'INV202611280003', 3, 2, '屿见工作室', 17100, 'paid', datetime('now', '-6 hours'), datetime('now', '-6 hours')),
  (4, 'INV202611280004', 4, 3, '既白科技', 26910, 'unpaid', datetime('now', '-10 minutes'), NULL);

INSERT OR IGNORE INTO services
  (id, service_no, user_id, order_id, product_id, name, ip_address, specs_json, config_json, cycle_unit, cycle_qty, status, auto_renew, expires_at, created_at)
VALUES
  (1, 'SVC202611240001', 2, 1, 1, '香港 CN2 轻量云', '203.0.113.21',
   '{"cpu":"2 vCPU","memory":"4 GB","disk":"80 GB NVMe","bandwidth":"50 Mbps"}',
   '[{"key":"bw50","label":"带宽升级至 50 Mbps","price_cents":2000}]', 'month', 3, 'active', 1, datetime('now', '+86 days'), datetime('now', '-4 days')),
  (2, 'SVC202611260002', 3, 2, 7, '香港 E5 独立服务器', '203.0.113.120',
   '{"cpu":"E5-2680 v4 ×2","memory":"64 GB ECC","disk":"2 × 1 TB NVMe","bandwidth":"100 Mbps"}', '[]', 'month', 1, 'active', 0, datetime('now', '+28 days'), datetime('now', '-2 days')),
  (3, 'SVC202611280003', 2, 3, 5, '香港一号虚拟主机', '203.0.113.80',
   '{"disk":"5 GB NVMe","traffic":"不限"}', '[]', 'year', 1, 'active', 1, datetime('now', '+359 days'), datetime('now', '-6 hours'));

INSERT OR IGNORE INTO notifications (channel, recipient, subject, body, template_code, provider, status, related_order, created_at, sent_at)
VALUES
  ('email', 'client@hengshu.cn', '衡枢IDC · 订单 HS202611240001 已支付', '订单已支付，资源已交付。', 'order_paid', 'resend', 'skipped', 'HS202611240001', datetime('now', '-4 days'), NULL),
  ('sms', '13800000002', '订单支付短信', '【衡枢IDC】订单HS202611240001已支付。', 'order_paid', 'http', 'skipped', 'HS202611240001', datetime('now', '-4 days'), NULL);

INSERT OR IGNORE INTO audit_logs (id, user_id, actor, action, target_type, target_id, detail, ip, created_at)
VALUES
  (1, 1, '衡枢运营', 'product.create', 'product', '9', '创建商品「香港高防云」', '127.0.0.1', datetime('now', '-2 days')),
  (2, 1, '衡枢运营', 'supplier.test', 'supplier', '1', '测试魔方财务上游连通性', '127.0.0.1', datetime('now', '-3 hours')),
  (3, 2, '林屿', 'order.pay', 'order', '3', '支付订单 HS202611280003', '127.0.0.1', datetime('now', '-6 hours'));
