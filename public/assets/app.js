import {
  ApiError,
  api,
  applyTheme,
  debounce,
  esc,
  formatDate,
  icon,
  initials,
  loadBootstrap,
  logoMark,
  money,
  navigate,
  state,
  statusClass,
  statusText,
  toast,
  unitText,
} from './core.js';

const app = document.getElementById('app');
const GITHUB_URL = 'https://github.com/keaaa-1/hengshu-finance';
const modalRegion = document.getElementById('modal-region');

function isActive(path) {
  return window.location.pathname === path;
}

function headerHTML() {
  const site = state.site || {};
  const user = state.user;
  const notice = site.notice_enabled && site.announcement
    ? `<div class="notice-bar">
        <div class="container">
          <div class="notice-inner">
            <div class="notice-left">
              <span class="notice-tag">${esc(site.notice_tag || '公告')}</span>
              <span>${esc(site.announcement)}</span>
            </div>
            <a href="/machines" class="notice-link">查看资源 ${icon('arrowRight', 14)}</a>
          </div>
        </div>
      </div>`
    : '';
  return `
    <header class="site-header">
      <div class="container">
        <nav class="navbar" aria-label="主导航">
          <a href="/shop" class="logo" aria-label="${esc(site.site_name || '衡枢IDC')} 演示站">
            <span class="logo-mark">${logoMark(30)}</span>
            <span class="logo-name">${esc(site.site_name || '衡枢IDC')}</span>
          </a>
          <div class="nav-links">
            <a href="/" class="${isActive('/') ? 'active' : ''}">官网</a>
            <a href="/machines" class="${isActive('/machines') ? 'active' : ''}">机器目录</a>
            <a href="/domains" class="${isActive('/domains') ? 'active' : ''}">二级域名</a>
            <a href="/machines?kind=cloud">云服务器</a>
            <a href="/machines?kind=dedicated">独立服务器</a>
            <a href="/status" class="${isActive('/status') ? 'active' : ''}">服务状态</a>
          </div>
          <div class="auth-buttons">
            ${user
              ? `<a href="/account" class="user-chip"><span class="avatar">${esc(initials(user.name))}</span><span class="user-chip-name">${esc(user.name)}</span></a>
                 ${user.role === 'admin' ? `<a href="/admin" class="btn btn-outline btn-sm">运营后台</a>` : ''}`
              : `<a href="/login" class="btn btn-outline">登录</a><a href="/register" class="btn btn-primary">注册</a>`}
            <button class="btn btn-icon mobile-toggle" data-action="toggle-nav" aria-label="打开导航">${icon('menu', 19)}</button>
          </div>
        </nav>
      </div>
    </header>
    ${notice}
    <div class="mobile-menu" id="mobile-menu">
      <div class="container">
        <a href="/">官网 ${icon('chevronRight', 16)}</a>
        <a href="/machines">机器目录 ${icon('chevronRight', 16)}</a>
        <a href="/domains">二级域名 ${icon('chevronRight', 16)}</a>
        <a href="/machines?kind=cloud">云服务器 ${icon('chevronRight', 16)}</a>
        <a href="/machines?kind=vhost">虚拟主机 ${icon('chevronRight', 16)}</a>
        <a href="/machines?kind=dedicated">独立服务器 ${icon('chevronRight', 16)}</a>
        <a href="/status">服务状态 ${icon('chevronRight', 16)}</a>
        <a href="/account">用户中心 ${icon('chevronRight', 16)}</a>
        <div class="mobile-menu-actions">
          ${user ? `<a href="/account" class="btn btn-primary btn-block">进入用户中心</a>` : `<a href="/login" class="btn btn-outline">登录</a><a href="/register" class="btn btn-primary">注册</a>`}
        </div>
      </div>
    </div>
  `;
}

function footerHTML() {
  const site = state.site || {};
  return `
    <footer class="footer">
      <div class="container">
        <div class="footer-inner">
          <div class="footer-brand">
            <a href="/shop" class="logo">
              <span class="logo-mark">${logoMark(24)}</span>
              <span class="logo-name">${esc(site.site_name || '衡枢IDC')}</span>
            </a>
            <p>${esc(site.company_name || '衡枢网络科技有限公司')}${site.icp ? ` · ${esc(site.icp)}` : ''}</p>
          </div>
          <div class="footer-links">
            <a href="/">官网</a>
            <a href="/machines">机器目录</a>
            <a href="/domains">二级域名</a>
            <a href="/status">服务状态</a>
            <a href="/policy">服务条款</a>
            <a href="mailto:${esc(site.support_email || 'support@hengshu.cn')}">联系客服</a>
          </div>
          <div class="footer-copy">© ${new Date().getFullYear()} ${esc(site.site_name || '衡枢IDC')}</div>
        </div>
        <div class="footer-note">${esc(site.footer_statement || '')}</div>
      </div>
    </footer>
  `;
}

function bindShell() {
  document.querySelector('[data-action="toggle-nav"]')?.addEventListener('click', () => {
    document.getElementById('mobile-menu')?.classList.toggle('open');
    document.body.classList.toggle('menu-open');
  });
}

function renderShell(content) {
  document.body.className = 'site-body';
  app.innerHTML = `<div class="demo-strip"><div class="container"><span>衡枢财务系统 · IDC 在线演示</span><a href="/">← 返回官网</a></div></div>${headerHTML()}<main>${content}</main>${footerHTML()}<div class="support-widget" id="support-widget" hidden><button class="support-fab" id="support-toggle" type="button"><span>在线客服</span><b>1</b></button><aside class="support-panel" id="support-panel"><header><div><strong>衡枢客服</strong><small id="support-mode">人工客服</small></div><button type="button" id="support-close">${icon('close', 16)}</button></header><div class="support-log" id="support-log"></div><form id="support-form"><input name="content" placeholder="输入消息…" autocomplete="off" required><button type="submit">${icon('arrowRight', 15)}</button></form><div class="support-contact" id="support-contact"></div></aside></div>`;
  bindShell();
  mountSupportWidget();
}

let supportPoll = null;

async function mountSupportWidget() {
  const root = document.getElementById('support-widget');
  if (!root) return;
  if (supportPoll) { clearInterval(supportPoll); supportPoll = null; }
  let config;
  try { config = (await api('/api/support/config')).config; } catch { return; }
  if (!config?.enabled) return;
  root.hidden = false;
  const log = root.querySelector('#support-log');
  const form = root.querySelector('#support-form');
  const toggle = root.querySelector('#support-toggle');
  const mode = root.querySelector('#support-mode');
  const contact = root.querySelector('#support-contact');
  mode.textContent = config.mode === 'ai' ? 'AI + 人工客服' : '人工客服';
  const visitorKey = 'hs_support_visitor';
  let visitor = localStorage.getItem(visitorKey);
  if (!visitor) {
    visitor = (crypto.randomUUID ? crypto.randomUUID() : `v_${Date.now()}_${Math.random().toString(36).slice(2)}`).replaceAll('-', '');
    localStorage.setItem(visitorKey, visitor);
  }
  contact.innerHTML = [config.email ? `<a href="mailto:${esc(config.email)}">${icon('mail', 13)} ${esc(config.email)}</a>` : '', config.phone ? `<a href="tel:${esc(config.phone)}">${icon('sms', 13)} ${esc(config.phone)}</a>` : ''].join('');
  let conversation = null;
  const headers = { 'x-visitor-id': visitor };
  const renderMessages = (messages) => {
    log.innerHTML = (messages || []).map((m) => `<div class="support-msg ${m.sender}"><div>${esc(m.content)}</div><span>${m.sender === 'admin' ? '客服' : m.sender === 'ai' ? 'AI' : m.sender === 'system' ? '系统' : '我'} · ${formatDate(m.created_at)}</span></div>`).join('');
    if (messages?.length) log.querySelector('.support-msg:last-child')?.scrollIntoView({ block: 'nearest' });
  };
  const openConversation = async () => {
    if (!conversation) {
      const created = await api('/api/support/conversations', { method: 'POST', body: { visitor_id: visitor, name: state.user?.name, email: state.user?.email } });
      conversation = created.conversation;
      renderMessages(created.messages);
    } else {
      const data = await api(`/api/support/conversations/${conversation.id}`, { headers });
      renderMessages(data.messages);
    }
  };
  const open = async () => {
    root.classList.add('open');
    try { await openConversation(); } catch (error) { toast(error.message, 'error'); }
    if (!supportPoll) supportPoll = setInterval(async () => {
      if (!root.classList.contains('open') || !conversation) return;
      try {
        const data = await api(`/api/support/conversations/${conversation.id}`, { headers });
        renderMessages(data.messages);
      } catch {}
    }, 5000);
  };
  toggle.addEventListener('click', () => root.classList.contains('open') ? root.classList.remove('open') : open());
  root.querySelector('#support-close').addEventListener('click', () => root.classList.remove('open'));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = form.elements.content;
    const content = input.value.trim();
    if (!content) return;
    input.value = '';
    try {
      if (!conversation) await openConversation();
      const data = await api(`/api/support/conversations/${conversation.id}/messages`, { method: 'POST', body: { content }, headers });
      renderMessages(data.messages);
    } catch (error) { toast(error.message, 'error'); }
  });
}

function errorPage(error) {
  return `<div class="container"><div class="error-page">
    <div class="error-code">${error?.status || 500}</div>
    <h1>${esc(error?.status === 404 ? '页面不存在' : '页面暂时无法加载')}</h1>
    <p>${esc(error?.message || '请稍后重试，或返回首页。')}</p>
    <a href="/" class="btn btn-primary">返回首页 ${icon('arrowRight', 15)}</a>
  </div></div>`;
}

function displayCycle(product) {
  const cycles = product.cycles || [];
  return cycles.find((c) => c.unit === 'month' && c.qty === 1) || cycles.find((c) => c.unit === 'month') || cycles[0] || { unit: 'month', qty: 1, price_cents: product.price_cents || 0 };
}

function cycleShortUnit(cycle) {
  return cycle?.unit === 'day' ? '天' : cycle?.unit === 'year' ? '年' : '月';
}

function serverSpecs(product) {
  const specs = product.specs || {};
  return [
    ['CPU', specs.cpu], ['内存', specs.memory], ['硬盘', specs.disk],
    ['带宽', specs.bandwidth], ['流量', specs.traffic], ['IPv4', specs.ipv4],
  ].filter(([, value]) => value).map(([label, value]) => `<li><span>${esc(label)}</span><span>${esc(value)}</span></li>`).join('');
}

function heroTitleHTML(title) {
  const text = String(title || '轻量云服务器，按需购买');
  const parts = text.split('，');
  if (parts.length > 1) return `${esc(parts.slice(0, -1).join('，'))}，<br><span>${esc(parts[parts.length - 1])}</span>`;
  return esc(text);
}

function lineIcon(name) {
  return { cloud: 'cloud', hosting: 'hosting', server: 'server', location: 'location', globe: 'globe' }[name] || 'box';
}

/* ============================================================
   官网首页
   ============================================================ */
async function renderOfficialHome() {
  await loadBootstrap();
  const site = state.site || {};
  const downloadUrl = `${GITHUB_URL}/archive/refs/heads/main.zip`;
  document.body.className = 'official-body';
  document.title = '衡枢财务 · 轻量开源 IDC 系统 · Cloudflare Workers 原生部署';
  const features = [
    ['cloud', 'Workers 原生', '零服务器运维。代码运行在全球边缘，自动扩缩容，按请求计费，闲时成本趋近于零。'],
    ['database', 'D1 内置计费', '基于 D1 SQLite 构建。机器、IP 池、周期售价、订单与发票模型开箱即用。'],
    ['box', '机器与 IP 池', '云服务器 / 虚拟主机 / 实体服务器三种交付形态；一台机器可维护多个 IP，按购买数量分配，详情页可点击切换。'],
    ['plug', '魔方财务上下游', '支持魔方财务与自定义 HTTP，连通测试、商品同步、订单推送都有记录。'],
    ['activity', '异步任务队列', '客户重启与命令任务进入队列，服务器 agent 拉取执行；Cron 清理超时任务。'],
    ['layout', '模板与主题', '站点模板、邮件模板、短信模板与机器预设都可以在后台配置。'],
  ].map(([iconName, title, copy]) => `<div class="off-feature">
    <div class="off-feature-icon">${icon(iconName, 25)}</div>
    <h3>${title}</h3><p>${copy}</p>
  </div>`).join('');

  app.innerHTML = `
    <div class="off-page">
      <div class="off-site">
        <nav class="off-navbar">
          <a class="off-logo" href="/">
            <span class="off-logo-symbol">衡枢</span>
            <span class="off-logo-text">财务系统 <span>IDC · 轻量开源</span></span>
          </a>
          <div class="off-nav-links">
            <a href="#features">特性</a>
            <a href="#deploy">部署</a>
            <a href="#opensource">开源</a>
            <a href="/machines">在线演示</a>
            <a href="${downloadUrl}" target="_blank" rel="noopener">下载系统</a>
          </div>
          <a class="off-cf-badge" href="/status">${icon('activity', 13)} Workers Ready</a>
        </nav>

        <section class="off-hero">
          <div class="off-hero-left">
            <div class="off-highlight">CLOUDFLARE WORKERS 原生部署</div>
            <h1>跑在边缘的<br>IDC 财务系统</h1>
            <div class="off-subhead">基于 Workers + D1 + Assets 构建。无需自备服务器，下载源码后 <code>wrangler deploy</code> 一键上线，全球边缘节点即开即用。</div>
            <div class="off-hero-actions">
              <a href="${downloadUrl}" class="off-primary-btn" target="_blank" rel="noopener">下载系统 ZIP →</a>
              <a href="/machines" class="off-secondary-btn">在线演示 →</a>
            </div>
            <div class="off-hero-note">Apache 2.0 开源 · 免费下载 · 可自行部署到 Cloudflare 账号</div>
          </div>
          <div class="off-hero-right">
            <div class="off-terminal-head"><span></span><span></span><span></span></div>
            <div class="off-terminal-line"><b>$</b> git clone ${GITHUB_URL}.git</div>
            <div class="off-terminal-line"><b>$</b> cd hengshu-finance</div>
            <div class="off-terminal-line"><b>$</b> wrangler d1 create hengshu-idc</div>
            <div class="off-terminal-line"><b>$</b> wrangler deploy</div>
            <div class="off-terminal-line off-terminal-ok"><b>&gt;</b> Deployed hengshu-idc<br>&nbsp;&nbsp;https://hengshu.ccwu.cc<span class="off-cursor"></span></div>
            <div class="off-stats-grid">
              <div><span>业务模块</span><strong>9</strong></div>
              <div><span>运行容器</span><strong>0</strong></div>
              <div><span>Worker</span><strong>1</strong></div>
              <div><span>开源许可</span><strong>Apache 2.0</strong></div>
            </div>
          </div>
        </section>

        <section class="off-features" id="features">
          <div class="off-section-title">// 核心特性</div>
          <div class="off-feature-grid">${features}</div>
        </section>

        <section class="off-deploy" id="deploy">
          <div class="off-section-title">// 三步部署到 Cloudflare Workers</div>
          <div class="off-deploy-steps">
            <div class="off-step"><div class="off-step-num">01</div><h4>准备账号与 CLI</h4><p>注册 Cloudflare 账号，安装 Wrangler 并登录：</p><code>npm i -g wrangler &amp;&amp; wrangler login</code></div>
            <div class="off-step"><div class="off-step-num">02</div><h4>创建 D1 与迁移</h4><p>创建数据库并执行结构与演示数据：</p><code>wrangler d1 create hengshu-idc</code><code>wrangler d1 migrations apply hengshu-idc --remote</code></div>
            <div class="off-step"><div class="off-step-num">03</div><h4>部署</h4><p>填写 database_id 后发布，绑定自己的域名：</p><code>wrangler deploy</code><code>你的域名 → Custom Domain</code></div>
          </div>
          <div class="off-wrangler">
            <div><i># wrangler.jsonc</i></div>
            <div><b>name</b> = <span>"hengshu-idc"</span></div>
            <div><b>main</b> = <span>"src/index.js"</span></div>
            <div><b>compatibility_date</b> = <span>"2026-06-01"</span></div>
            <div>&nbsp;</div>
            <div><b>[[d1_databases]]</b></div>
            <div><b>binding</b> = <span>"DB"</span></div>
            <div><b>database_name</b> = <span>"hengshu-idc"</span></div>
            <div><b>database_id</b> = <span>"your-d1-id"</span></div>
            <div>&nbsp;</div>
            <div><b>assets</b> = <span>{ directory: "./public", run_worker_first: ["/api/*"] }</span></div>
          </div>
        </section>

        <div class="off-metrics">
          <div><strong>9</strong><span>业务模块</span></div>
          <div><strong>1</strong><span>Worker</span></div>
          <div><strong>0</strong><span>容器</span></div>
          <div><strong>Apache 2.0</strong><span>开源许可</span></div>
        </div>

        <section class="off-demo" id="demo">
          <div class="off-section-title">// 在线演示</div>
          <div class="off-demo-head">
            <div><h2>先跑一遍，再下载部署。</h2><p>演示站是衡枢财务系统的一个租户示例，机器、库存、订单和客户都是演示数据。官网提供源码下载，不销售服务器。</p></div>
            <a href="${downloadUrl}" class="off-secondary-btn" target="_blank" rel="noopener">下载系统 →</a>
          </div>
          <div class="off-demo-grid">
            <a class="off-demo-card" href="/machines"><span>前台演示</span><strong>机器目录 / 配置下单 / 用户中心</strong><p>查看云服务器、虚拟主机与独立服务器如何展示、配置、结算和交付。</p><div>进入前台演示 →</div></a>
            <a class="off-demo-card" href="/admin"><span>后台演示</span><strong>机器 / IP 池 / 订单 / 模板 / 上下游</strong><p>查看运营后台如何配置机器、IP 池、优惠活动、通知、模板与异步任务。</p><div>进入后台演示 →</div></a>
          </div>
          <div class="off-demo-accounts">演示客户：client@hengshu.cn / Hengshu@2026<span>·</span>后台演示账号请联系项目所有者</div>
        </section>

        <section class="off-opensource" id="opensource">
          <div class="off-open-text">
            <div class="off-section-title">// 开源下载</div>
            <h2>代码可以审计，<br>也可以自己部署。</h2>
            <p>衡枢财务系统采用 Apache 2.0 协议，允许商业使用、修改、分发。整套系统围绕 Cloudflare Workers 生态设计，你不需要维护任何容器或虚拟机。</p>
            <div class="off-tech-stack"><span>Workers</span><span>D1 SQLite</span><span>Workers Assets</span><span>Cron Triggers</span><span>Apache 2.0</span></div>
            <div class="off-open-links"><a href="${downloadUrl}" target="_blank" rel="noopener">下载 ZIP →</a><a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub 仓库 →</a><a href="${GITHUB_URL}/blob/main/README.md" target="_blank" rel="noopener">阅读部署文档 →</a></div>
          </div>
          <div class="off-code">
            <div><i># 下载并部署</i></div>
            <div><b>git</b> clone ${GITHUB_URL}.git</div>
            <div><b>cd</b> hengshu-finance</div>
            <div><b>wrangler</b> d1 create hengshu-idc</div>
            <div><b>wrangler</b> d1 migrations apply hengshu-idc --remote</div>
            <div><b>wrangler</b> deploy</div>
            <div class="off-code-note">// 部署到自己的 Cloudflare 账号</div>
          </div>
        </section>

        <footer class="off-footer">
          <div class="off-footer-left"><span>© ${new Date().getFullYear()} ${esc(site.company_name || '衡枢网络')} · 衡枢财务系统官网</span><a href="${downloadUrl}" target="_blank" rel="noopener">下载</a><a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a><a href="/status">状态</a></div>
          <div class="off-footer-right"><a href="/machines">前台演示</a><span>·</span><a href="/login">用户中心</a><span>·</span><a href="/admin">演示后台</a></div>
        </footer>
      </div>
    </div>
  `;
}


/* ============================================================
   首页
   ============================================================ */
async function renderHome() {
  await loadBootstrap();
  const site = state.site;
  const config = state.template?.config || {};
  const home = state.home;
  const groups = home.groups || [];
  const featured = (home.products || []).slice(0, 3);
  const campaign = home.campaigns?.[0];

  const modelCards = groups.map((group) => `
    <a href="/machines?group=${encodeURIComponent(group.slug)}" class="model-card">
      <div class="model-icon">${icon(lineIcon(group.icon), 26)}</div>
      <div class="model-heading"><h3>${esc(group.name)}</h3><span class="free-tag">${group.product_count} 款在售</span></div>
      <p>${esc(group.description || '')}</p>
      <div class="model-meta"><span>${group.stock} 台可售</span><span>${group.min_price_cents ? `${money(group.min_price_cents)} 起` : '联系询价'}</span></div>
      <div class="model-footer">查看${esc(group.name)} ${icon('arrowRight', 14)}</div>
    </a>
  `).join('');

  const serverCards = featured.map((product, index) => `
    <article class="server-card ${index === 1 ? 'popular' : ''}">
      ${index === 1 ? '<div class="popular-badge">最受欢迎</div>' : ''}
      <div class="server-card-top">
        <span class="server-region">${esc(product.location || '')}</span>
        <span class="free-tag">${product.stock > 0 ? `${product.stock} 台可售` : '补货中'}</span>
      </div>
      <h3>${esc(product.name)}</h3>
      <div class="server-sub">${esc(product.summary || '')}</div>
      <div class="price">${money(product.price_cents)}<span class="unit"> / ${esc(cycleShortUnit(displayCycle(product)))}</span></div>
      <ul class="server-specs">${serverSpecs(product)}</ul>
      <a class="btn ${index === 1 ? 'btn-primary' : 'btn-outline'}" href="/product/${encodeURIComponent(product.slug)}">立即购买</a>
    </article>
  `).join('');

  const features = [
    ['globe', '全球多节点', '香港、新加坡、东京与洛杉矶机房，BGP 智能路由，按业务选择最近的网络入口。'],
    ['database', 'NVMe 存储', '全系 NVMe 固态硬盘，数据库与高并发场景也能保持稳定读写。'],
    ['shield', '基础 DDoS 防护', '免费提供基础清洗能力，高防机型可弹性升级到更高防护。'],
    ['activity', '99.9% 可用性', '冗余电源与网络，资源状态、库存和到期时间都在用户中心可查。'],
    ['settings', '配置可修改', '带宽、硬盘和读写速度可按需加购，价格在下单前明确计算。'],
    ['life', '7×24 技术支持', '工单与邮件支持，交付、续费、配置变更都有记录可追溯。'],
  ].map(([iconName, title, copy]) => `
    <div class="feature-card">
      <div class="feature-icon">${icon(iconName, 24)}</div>
      <h3>${esc(title)}</h3>
      <p>${esc(copy)}</p>
    </div>
  `).join('');

  const content = `
    <div class="container">
      <section class="hero">
        <div class="hero-kicker">${esc(config.hero_eyebrow || '香港 · 新加坡 · 东京 · 洛杉矶')}</div>
        <h1>${heroTitleHTML(config.hero_title || '轻量云服务器，按需购买')}</h1>
        <p>${esc(config.hero_desc || site.site_description || '')}</p>
        <div class="hero-cta">
          <a href="/machines" class="btn btn-primary btn-large">立即购买 ${icon('arrowRight', 16)}</a>
          <a href="/machines" class="btn btn-outline btn-large">查看全部套餐</a>
        </div>
        <div class="hero-note">
          <span>${icon('checkCircle', 15)} 支付后即时交付</span>
          <span>${icon('checkCircle', 15)} 支持配置修改</span>
          <span>${icon('checkCircle', 15)} 账单与到期可查</span>
        </div>
      </section>
      <div class="model-showcase">${modelCards}</div>
    </div>

    <section class="section features-section">
      <div class="container">
        <div class="section-heading">
          <span class="section-kicker">为什么选择衡枢</span>
          <h2>机器、账单与交付，放在同一个地方</h2>
          <p>从选配下单到服务到期，所有信息都能在用户中心找到。</p>
        </div>
        <div class="feature-grid">${features}</div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-heading with-link">
          <div><span class="section-kicker">热门套餐</span><h2>本周可交付资源</h2></div>
          <a href="/machines" class="link-more">查看全部机器 ${icon('arrowRight', 14)}</a>
        </div>
        <div class="server-grid">${serverCards}</div>
      </div>
    </section>

    ${campaign ? `
      <div class="container">
        <div class="promo-card">
          <div class="promo-copy">
            <span class="notice-tag">${esc(campaign.name || '活动')}</span>
            <h2>${esc(campaign.banner || campaign.name)}</h2>
            <p>${esc(campaign.description || '系统会自动匹配当前最优活动。')}</p>
          </div>
          <a href="/machines" class="btn btn-primary">查看参与机型 ${icon('arrowRight', 14)}</a>
        </div>
      </div>
    ` : ''}
  `;
  renderShell(content);
}

/* ============================================================
   机器目录
   ============================================================ */
async function renderCatalog() {
  await loadBootstrap();
  const params = new URLSearchParams(window.location.search);
  const data = await api(`/api/catalog?${params.toString()}`);
  const groups = data.groups || [];
  const products = data.products || [];
  const kinds = data.kinds || [];
  const groupSlug = params.get('group') || '';
  const kind = params.get('kind') || '';
  const q = params.get('q') || '';
  const activeGroup = groups.flatMap((g) => [g, ...(g.children || [])]).find((g) => g.slug === groupSlug);

  const groupPills = [
    `<a class="filter-pill ${!groupSlug ? 'active' : ''}" href="/machines${kind ? `?kind=${kind}` : ''}">全部</a>`,
    ...groups.flatMap((group) => [
      `<a class="filter-pill ${groupSlug === group.slug ? 'active' : ''}" href="/machines?${new URLSearchParams({ group: group.slug, ...(kind ? { kind } : {}) })}">${esc(group.name)}<span>${group.product_count}</span></a>`,
      ...(group.children || []).map((child) => `<a class="filter-pill sub ${groupSlug === child.slug ? 'active' : ''}" href="/machines?${new URLSearchParams({ group: child.slug, ...(kind ? { kind } : {}) })}">${esc(child.name)}<span>${child.product_count}</span></a>`),
    ]),
  ].join('');

  const cards = products.map((product, index) => `
    <article class="server-card catalog-card ${index === 0 ? 'popular' : ''}">
      ${index === 0 ? '<div class="popular-badge">推荐</div>' : ''}
      <div class="server-card-top">
        <span class="server-region">${esc(product.location || '')} · ${esc(product.kind_label)}</span>
        <span class="free-tag">${product.stock > 0 ? `${product.stock} 台可售` : '暂时售罄'}</span>
      </div>
      <h3><a href="/product/${encodeURIComponent(product.slug)}">${esc(product.name)}</a></h3>
      <div class="server-sub">${esc(product.summary || '')}</div>
      <div class="price">${money(product.price_cents)}<span class="unit"> / ${esc(cycleShortUnit(displayCycle(product)))}</span></div>
      <ul class="server-specs">${serverSpecs(product)}</ul>
      <div class="catalog-card-foot">
        <span class="stock-text ${product.stock <= 5 ? 'low' : ''}">${product.stock > 0 ? `库存 ${product.stock} 台` : '请联系客服补货'}</span>
        <a class="btn ${product.stock > 0 ? 'btn-primary' : 'btn-outline'} btn-sm" href="/product/${encodeURIComponent(product.slug)}">${product.stock > 0 ? '选择配置' : '查看详情'} ${icon('arrowRight', 13)}</a>
      </div>
    </article>
  `).join('');

  const content = `
    <div class="container">
      <section class="page-hero">
        <span class="section-kicker">${activeGroup ? '产品分组' : '全部机器'}</span>
        <h1>${activeGroup ? esc(activeGroup.name) : '选择你的服务器'}</h1>
        <p>${activeGroup?.description || '云服务器、虚拟主机与实体服务器，按天、月、年计费。所有价格与库存实时来自后台。'}</p>
      </section>

      <div class="catalog-filter-card">
        <div class="catalog-search-row">
          <form class="search-box" id="catalog-search">
            ${icon('search', 18)}
            <input type="search" name="q" value="${esc(q)}" placeholder="搜索机型、节点或配置">
            ${groupSlug ? `<input type="hidden" name="group" value="${esc(groupSlug)}">` : ''}
            ${kind ? `<input type="hidden" name="kind" value="${esc(kind)}">` : ''}
            <button type="submit" class="btn btn-primary btn-sm">搜索</button>
          </form>
          <div class="kind-switch">
            <a class="${!kind ? 'active' : ''}" href="/machines${groupSlug ? `?group=${groupSlug}` : ''}">全部</a>
            ${kinds.map((item) => `<a class="${kind === item.key ? 'active' : ''}" href="/machines?${new URLSearchParams({ ...(groupSlug ? { group: groupSlug } : {}), kind: item.key })}">${esc(item.name)}</a>`).join('')}
          </div>
        </div>
        <div class="filter-pills">${groupPills}</div>
      </div>

      <div class="catalog-result-head">
        <p>共 <strong>${products.length}</strong> 款机器${q ? `，搜索“${esc(q)}”` : ''}</p>
        <span>${activeGroup ? esc(activeGroup.name) : '全部产品'}</span>
      </div>

      ${products.length ? `<div class="server-grid catalog-grid">${cards}</div>` : `
        <div class="empty-state">
          ${icon('search', 30)}<h3>没有找到匹配的机器</h3><p>可以换个关键词，或查看全部机器。</p>
          <a href="/machines" class="btn btn-primary btn-sm">查看全部</a>
        </div>`}
    </div>
  `;
  renderShell(content);
  document.getElementById('catalog-search')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const search = new FormData(event.currentTarget).get('q');
    const next = new URLSearchParams();
    if (search) next.set('q', search);
    if (groupSlug) next.set('group', groupSlug);
    if (kind) next.set('kind', kind);
    navigate(`/machines${next.toString() ? `?${next}` : ''}`);
  });
}

/* ============================================================
   产品详情
   ============================================================ */
async function renderProduct(slug) {
  await loadBootstrap();
  const data = await api(`/api/products/${encodeURIComponent(slug)}`);
  const product = data.product;
  const site = state.site;
  const cycles = product.cycles || [];
  const config = product.config || [];
  const defaultCycleIndex = Math.max(0, cycles.findIndex((cycle) => cycle.unit === 'month' && cycle.qty === 1));
  let cycleIndex = defaultCycleIndex;
  let quantity = 1;
  let configKeys = new Set();
  const configValues = {};
  for (const option of config) {
    if (option.type === 'range') configValues[option.key] = Number(option.min || 0);
  }
  let couponCode = '';
  let busy = false;

  const cycleHTML = cycles.map((cycle, index) => `
    <button type="button" class="option-item cycle-option ${index === defaultCycleIndex ? 'active' : ''}" data-cycle-index="${index}">
      <strong>${esc(unitText(cycle.unit, cycle.qty))}</strong>
      <span class="opt-desc">${money(cycle.price_cents)}</span>
    </button>
  `).join('');

  const configHTML = product.allow_config && config.length
    ? `<div class="order-card">
        <div class="card-heading"><h2>可修改配置</h2><span>按周期计费</span></div>
        <p class="card-sub">拖动或勾选配置，费用会实时加入订单总额。</p>
        <div class="config-option-list" id="config-options">
          ${config.map((option) => option.type === 'range' ? `<div class="config-range" data-range-key="${esc(option.key)}">
            <div class="config-range-head"><strong>${esc(option.label)}</strong><span data-range-price>+ ¥0</span></div>
            <input type="range" min="${Number(option.min || 0)}" max="${Number(option.max || 100)}" step="${Number(option.step || 1)}" value="${Number(option.min || 0)}" data-range-input>
            <div class="config-range-meta"><span><b data-range-value>${Number(option.min || 0)}</b> ${esc(option.unit || '')}</span><span>${esc(option.description || '拖动调整')}</span></div>
          </div>` : `<label class="config-option">
            <input type="checkbox" value="${esc(option.key)}" data-config-key="${esc(option.key)}">
            <span class="config-check">${icon('check', 12)}</span>
            <span class="config-option-copy"><strong>${esc(option.label)}</strong><small>${esc(option.description || '随订单一起生效')}</small></span>
            <span class="config-price">+ ${money(option.price_cents)}</span>
          </label>`).join('')}
        </div>
      </div>`
    : `<div class="order-card">
        <div class="card-heading"><h2>标准配置</h2><span>固定规格</span></div>
        <p class="card-sub">该机型暂不支持在线修改配置。如需定制 CPU、内存、硬盘或带宽，请联系客服获取方案。</p>
      </div>`;

  const related = data.related || [];
  const relatedHTML = related.length
    ? `<div class="order-card">
        <div class="card-heading"><h2>同组其他机器</h2><a href="/machines?group=${encodeURIComponent(product.group?.path?.slice(-1)[0]?.slug || '')}" class="card-link">查看分组 ${icon('arrowRight', 13)}</a></div>
        <div class="related-list">
          ${related.map((item) => `<a class="related-item" href="/product/${encodeURIComponent(item.slug)}">
            <div><strong>${esc(item.name)}</strong><span>${esc(item.specs.cpu || '')} / ${esc(item.specs.memory || '')} / ${esc(item.specs.disk || '')}</span></div>
            <div class="related-price">${money(item.price_cents)} <small>/ 月起</small></div>
          </a>`).join('')}
        </div>
      </div>`
    : '';

  const specLabels = { cpu: 'CPU', memory: '内存', disk: '硬盘', bandwidth: '带宽', traffic: '流量', ipv4: 'IPv4', virtualization: '虚拟化', region: '地域', io: '读写速度', control_panel: '控制面板', raid: 'RAID', defense: '防护', os_name: '默认系统' };
  const specOrder = ['cpu', 'memory', 'disk', 'bandwidth', 'traffic', 'ipv4', 'virtualization', 'io', 'control_panel', 'defense', 'raid', 'region'];
  const specEntries = Object.entries(product.specs || {})
    .filter(([, value]) => value)
    .sort(([a], [b]) => (specOrder.indexOf(a) < 0 ? 99 : specOrder.indexOf(a)) - (specOrder.indexOf(b) < 0 ? 99 : specOrder.indexOf(b)));
  if (product.os_name) specEntries.push(['os_name', product.os_name]);
  const content = `
    <div class="container">
      <div class="breadcrumb">
        <a href="/shop">首页</a><span>/</span><a href="/machines">机器目录</a>
        ${product.group?.path?.map((group) => `<span>/</span><a href="/machines?group=${encodeURIComponent(group.slug)}">${esc(group.name)}</a>`).join('') || ''}
      </div>
      <section class="product-header">
        <div>
          <div class="product-tags">
            <span class="tag tag-blue">${esc(product.kind_label)}</span>
            <span class="tag">${esc(product.location || '')}</span>
            <span class="tag">${product.allow_config ? '支持改配' : '标准配置'}</span>
          </div>
          <h1>${esc(product.name)}</h1>
          <p>${esc(product.summary || '')}</p>
          <div class="product-meta">
            <span>${icon('box', 15)} 库存 ${product.stock} 台</span>
            <span>${icon('globe', 15)} IP ${esc(product.ip_masked || '—')}</span>
            <span>${icon('shield', 15)} 独享 IPv4</span>
          </div>
        </div>
        <div class="product-header-price">
          <span>起售价</span>
          <strong>${money(product.price_cents)}</strong>
          <small>/ ${esc(cycleShortUnit(displayCycle(product)))} 起</small>
        </div>
      </section>

      <div class="order-grid">
        <div class="order-main">
          <div class="order-card">
            <div class="card-heading"><h2>机器配置</h2><span>${esc(product.location || '')}</span></div>
            <div class="product-spec-grid">
              ${specEntries.map(([key, value]) => `<div class="product-spec"><span>${esc(specLabels[key] || key)}</span><strong>${esc(value)}</strong></div>`).join('')}
            </div>
          </div>

          ${configHTML}

          <div class="order-card">
            <div class="card-heading"><h2>交付说明</h2><span>支付后开通</span></div>
            <div class="card-copy">
              <p>${esc(product.description || '').replaceAll('\n', '<br>')}</p>
              <p>支付成功后系统会创建服务记录并分配 IP。云服务器可选择常用系统，独立服务器按订单配置上架。如遇库存调整，客服会在 30 分钟内与你联系。</p>
            </div>
            <div class="delivery-notes">
              <div>${icon('clock', 18)}<span><strong>平均 6 分钟交付</strong><small>库存资源即时开通</small></span></div>
              <div>${icon('refresh', 18)}<span><strong>支持升降配</strong><small>下一周期可调整</small></span></div>
              <div>${icon('file', 18)}<span><strong>自动生成账单</strong><small>支付后可下载记录</small></span></div>
            </div>
          </div>

          ${relatedHTML}
        </div>

        <aside class="order-aside">
          <div class="order-card summary-card">
            <div class="summary-head">
              <div><h2>配置订单</h2><span>${esc(site.currency || 'CNY')} 计价</span></div>
              <span class="status-pill ${product.stock > 0 ? 'success' : 'danger'}">${product.stock > 0 ? '可售' : '售罄'}</span>
            </div>
            <div class="buy-price"><strong id="buy-total">${money(cycles[defaultCycleIndex]?.price_cents || product.price_cents)}</strong><span id="buy-unit">/ ${esc(cycles[defaultCycleIndex] ? unitText(cycles[defaultCycleIndex].unit, cycles[defaultCycleIndex].qty) : '')}</span></div>

            <div class="config-section">
              <label class="config-label">购买时长</label>
              <div class="option-grid" id="cycle-list">${cycleHTML}</div>
            </div>

            <div class="config-section">
              <label class="config-label">数量</label>
              <div class="qty-row">
                <div class="qty-control">
                  <button type="button" data-action="qty-minus" aria-label="减少">−</button>
                  <span id="qty-value">1</span>
                  <button type="button" data-action="qty-plus" aria-label="增加">+</button>
                </div>
                <span class="muted small">最多 ${Math.min(100, product.stock)} 台</span>
              </div>
            </div>

            <div class="config-section">
              <label class="config-label">优惠码</label>
              <div class="coupon-row">
                <input type="text" id="coupon-input" placeholder="输入优惠码" autocomplete="off" maxlength="40">
                <button type="button" class="btn btn-outline btn-sm" id="coupon-apply">应用</button>
              </div>
              <div class="coupon-hint" id="coupon-hint">活动优惠会自动匹配，可与优惠码叠加。</div>
            </div>

            <div class="summary-lines" id="buy-summary">
              <div class="summary-row"><span>机器小计</span><span id="sum-subtotal">${money(cycles[defaultCycleIndex]?.price_cents || product.price_cents)}</span></div>
              <div id="sum-extra"></div>
              <div class="summary-row discount" id="sum-campaign-row" style="display:none"><span>活动优惠</span><span id="sum-campaign">—</span></div>
              <div class="summary-row discount" id="sum-coupon-row" style="display:none"><span>优惠码</span><span id="sum-coupon">—</span></div>
            </div>
            <div class="summary-total"><span>合计</span><strong id="sum-total">${money(cycles[defaultCycleIndex]?.price_cents || product.price_cents)}</strong></div>
            <button class="btn btn-primary btn-large buy-button" id="buy-button" ${product.stock <= 0 ? 'disabled' : ''}>立即购买 ${icon('arrowRight', 16)}</button>
            <p class="summary-note">${icon('lock', 12)} 支付接口由后台配置，支付成功后自动创建服务并分配 IP。<br>点击购买即表示同意《服务条款》。</p>
          </div>
        </aside>
      </div>
      <div class="product-cta-mobile">
        <div><span>合计</span><strong id="mobile-total">${money(cycles[defaultCycleIndex]?.price_cents || product.price_cents)}</strong></div>
        <button class="btn btn-primary" id="mobile-buy-button" ${product.stock <= 0 ? 'disabled' : ''}>立即购买</button>
      </div>
    </div>
  `;
  renderShell(content);

  const localTotal = () => {
    const cycle = cycles[cycleIndex];
    if (!cycle) return 0;
    const addon = config.filter((item) => configKeys.has(item.key)).reduce((sum, item) => sum + Number(item.price_cents || 0), 0);
    return (Number(cycle.price_cents) + addon) * quantity;
  };

  const updateLocal = () => {
    const cycle = cycles[cycleIndex];
    document.getElementById('buy-total').textContent = money(localTotal());
    document.getElementById('buy-unit').textContent = `/ ${unitText(cycle.unit, cycle.qty)}`;
    document.getElementById('qty-value').textContent = quantity;
    document.getElementById('sum-subtotal').textContent = money(cycle.price_cents * quantity);
    document.getElementById('sum-total').textContent = money(localTotal());
    document.getElementById('mobile-total').textContent = money(localTotal());
    document.querySelectorAll('.cycle-option').forEach((button, index) => button.classList.toggle('active', index === cycleIndex));
  };

  const setQuote = (quote) => {
    if (!quote) return;
    document.getElementById('buy-total').textContent = money(quote.gross_cents);
    document.getElementById('buy-unit').textContent = `/ ${quote.cycle_label}`;
    document.getElementById('sum-subtotal').textContent = money(quote.subtotal_cents);
    document.getElementById('sum-extra').innerHTML = quote.config.map((item) => `<div class="summary-row"><span>${esc(item.label)}</span><span>${money((item.addon_cents ?? item.price_cents) * quote.quantity)}</span></div>`).join('');
    const campaignRow = document.getElementById('sum-campaign-row');
    campaignRow.style.display = quote.campaign?.discount_cents ? 'flex' : 'none';
    document.getElementById('sum-campaign').textContent = quote.campaign?.discount_cents ? `− ${money(quote.campaign.discount_cents)}` : '—';
    const couponRow = document.getElementById('sum-coupon-row');
    couponRow.style.display = quote.coupon?.code ? 'flex' : 'none';
    document.getElementById('sum-coupon').textContent = quote.coupon?.code ? `− ${money(quote.coupon_discount)}` : '—';
    document.getElementById('sum-total').textContent = money(quote.total_cents);
    document.getElementById('mobile-total').textContent = money(quote.total_cents);
    const hint = document.getElementById('coupon-hint');
    if (quote.coupon_error) {
      hint.className = 'coupon-hint error';
      hint.textContent = quote.coupon_error;
    } else if (quote.coupon) {
      hint.className = 'coupon-hint success';
      hint.textContent = `已使用 ${quote.coupon.code}，减免 ${money(quote.coupon_discount)}`;
    } else if (quote.campaign) {
      hint.className = 'coupon-hint';
      hint.textContent = `已自动匹配活动：${quote.campaign.name}`;
    } else {
      hint.className = 'coupon-hint';
      hint.textContent = '活动优惠会自动匹配，可与优惠码叠加。';
    }
  };

  const refreshQuote = debounce(async () => {
    try {
      const dataQuote = await api('/api/coupons/validate', {
        method: 'POST',
        body: { product_id: product.id, cycle_index: cycleIndex, quantity, config_keys: [...configKeys], config_values: configValues, coupon_code: couponCode },
      });
      setQuote(dataQuote.quote);
    } catch {
      toast('价格计算失败，请刷新重试', 'error');
    }
  }, 150);

  document.getElementById('cycle-list')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-cycle-index]');
    if (!button) return;
    cycleIndex = Number(button.dataset.cycleIndex);
    updateLocal();
    refreshQuote();
  });
  document.getElementById('config-options')?.addEventListener('change', (event) => {
    const input = event.target.closest('[data-config-key]');
    if (!input) return;
    if (input.checked) configKeys.add(input.value);
    else configKeys.delete(input.value);
    updateLocal();
    refreshQuote();
  });
  document.getElementById('config-options')?.addEventListener('input', (event) => {
    const input = event.target.closest('[data-range-input]');
    if (!input) return;
    const range = input.closest('[data-range-key]');
    const key = range.dataset.rangeKey;
    const value = Number(input.value);
    configValues[key] = value;
    const option = config.find((item) => item.key === key);
    const valueEl = range.querySelector('[data-range-value]');
    if (valueEl) valueEl.textContent = String(value);
    const priceEl = range.querySelector('[data-range-price]');
    if (priceEl && option) {
      const steps = Math.max(0, Math.round((value - Number(option.min || 0)) / Math.max(1, Number(option.step || 1))));
      priceEl.textContent = `+ ${money(steps * Number(option.price_cents || 0))}`;
    }
    refreshQuote();
  });
  document.querySelector('[data-action="qty-minus"]')?.addEventListener('click', () => {
    quantity = Math.max(1, quantity - 1);
    updateLocal();
    refreshQuote();
  });
  document.querySelector('[data-action="qty-plus"]')?.addEventListener('click', () => {
    quantity = Math.min(Math.min(100, product.stock), quantity + 1);
    updateLocal();
    refreshQuote();
  });
  document.getElementById('coupon-apply')?.addEventListener('click', () => {
    couponCode = document.getElementById('coupon-input').value.trim();
    refreshQuote();
  });
  document.getElementById('coupon-input')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      couponCode = event.currentTarget.value.trim();
      refreshQuote();
    }
  });

  const buy = async () => {
    if (busy) return;
    if (!state.user) return navigate(`/login?next=${encodeURIComponent(`/product/${product.slug}`)}`);
    if (product.stock <= 0) return toast('该机器暂时售罄', 'error');
    busy = true;
    const buttons = [document.getElementById('buy-button'), document.getElementById('mobile-buy-button')].filter(Boolean);
    buttons.forEach((button) => (button.disabled = true));
    try {
      const result = await api('/api/orders', {
        method: 'POST',
        body: {
          product_id: product.id,
          cycle_index: cycleIndex,
          quantity,
          config_keys: [...configKeys],
          config_values: configValues,
          coupon_code: couponCode,
          payment_method: state.site?.payment_methods?.[0]?.key || 'alipay',
        },
      });
      sessionStorage.setItem('hs_last_order', result.order_no);
      navigate(`/checkout?order=${encodeURIComponent(result.order_no)}`);
    } catch (error) {
      toast(error.message, 'error');
      busy = false;
      buttons.forEach((button) => (button.disabled = false));
    }
  };
  document.getElementById('buy-button')?.addEventListener('click', buy);
  document.getElementById('mobile-buy-button')?.addEventListener('click', buy);
  refreshQuote();
}

/* ============================================================
   结算
   ============================================================ */
function paymentIcon(key, type = '') {
  if (type === 'yipay') return 'receipt';
  if (type === 'official') return 'shield';
  if (type === 'mpay') return 'activity';
  return { alipay: 'receipt', wechat: 'sms', bank: 'file', balance: 'database', demo: 'receipt' }[key] || 'receipt';
}

async function renderCheckout() {
  await loadBootstrap();
  const orderNo = new URLSearchParams(window.location.search).get('order') || sessionStorage.getItem('hs_last_order');
  if (!orderNo) return renderEmpty('没有待支付的订单', '请先选择机器与配置。', '/machines', '浏览机器');
  let data;
  try {
    data = await api(`/api/orders/${encodeURIComponent(orderNo)}`);
  } catch (error) {
    return renderEmpty(error.message, '订单可能已过期，或不属于当前账户。', '/machines', '重新选择机器');
  }
  const order = data.order;
  if (order.status === 'active') return renderSuccess(order, data.service);

  const channelData = await api('/api/payments/channels').catch(() => ({ channels: [] }));
  const methods = (channelData.channels || []).length
    ? channelData.channels.map((channel) => ({ key: channel.code, name: channel.name, type: channel.type }))
    : (state.site?.payment_methods || []).map((method) => ({ ...method, type: method.key === 'balance' ? 'balance' : 'manual' }));
  const selectedMethod = order.payment_method && methods.some((method) => method.key === order.payment_method)
    ? order.payment_method
    : methods[0]?.key || 'demo';
  const methodCopy = (method) => method.type === 'demo'
    ? '演示支付，点击后直接完成交付'
    : method.type === 'balance'
      ? `余额 ${money(state.user?.balance_cents || 0)}`
      : method.type === 'manual'
        ? '转账后由客服确认交付'
        : '跳转到支付网关完成付款';
  const methodHTML = methods.map((method) => `
    <label class="pay-method ${method.key === selectedMethod ? 'active' : ''}">
      <input type="radio" name="payment_method" value="${esc(method.key)}" ${method.key === selectedMethod ? 'checked' : ''}>
      <span class="pm-radio"></span>
      <span class="pm-copy"><strong>${esc(method.name)}</strong><small>${methodCopy(method)}</small></span>
      <span class="pm-icon">${icon(paymentIcon(method.key, method.type), 20)}</span>
    </label>
  `).join('');

  const content = `
    <div class="container">
      <section class="page-hero compact">
        <div class="breadcrumb"><a href="/shop">首页</a><span>/</span><a href="/machines">机器目录</a><span>/</span><span>结算</span></div>
        <h1>确认订单</h1>
        <p>订单 ${esc(order.order_no)} 已创建，请在 ${formatDate(order.expires_at)} 前完成支付。</p>
      </section>

      <div class="order-grid checkout-grid">
        <div class="order-main">
          <div class="order-card">
            <div class="card-heading"><h2>购买方</h2><span>账户信息</span></div>
            <div class="buyer-info">
              <div><span>姓名 / 企业</span><strong>${esc(state.user?.name || '')}${state.user?.company ? ` · ${esc(state.user.company)}` : ''}</strong></div>
              <div><span>邮箱</span><strong>${esc(state.user?.email || '')}</strong></div>
            </div>
          </div>

          <div class="order-card">
            <div class="card-heading"><h2>支付方式</h2><span>后台已配置</span></div>
            <div class="pay-method-list" id="pay-methods">${methodHTML}</div>
            <div class="inline-note">${icon('lock', 15)} 支付接口由后台「支付接口」统一配置；异步回调成功后自动交付。</div>
          </div>

          <div class="order-card">
            <div class="card-heading"><h2>交付信息</h2><span>支付后开通</span></div>
            <p class="card-sub">支付完成后会立即创建服务记录，订单状态会更新为“正常”。IP 与到期时间可以在用户中心查看。</p>
          </div>
        </div>

        <aside class="order-aside">
          <div class="order-card summary-card">
            <div class="checkout-product">
              <div><h3>${esc(order.product_name)}</h3><p>${esc(order.cycle_label)} · ${order.quantity} 台</p></div>
              <strong>${money(order.total_cents)}</strong>
            </div>
            <div class="summary-lines">
              <div class="summary-row"><span>机器小计</span><span>${money(order.subtotal_cents)}</span></div>
              ${order.addon_cents ? `<div class="summary-row"><span>配置加价</span><span>${money(order.addon_cents)}</span></div>` : ''}
              ${order.campaign_discount ? `<div class="summary-row discount"><span>活动优惠</span><span>− ${money(order.campaign_discount)}</span></div>` : ''}
              ${order.coupon_discount ? `<div class="summary-row discount"><span>优惠码 ${esc(order.coupon_code || '')}</span><span>− ${money(order.coupon_discount)}</span></div>` : ''}
              <div class="summary-row"><span>发票</span><span>支付后自动生成</span></div>
            </div>
            <div class="summary-total"><span>应付总额</span><strong>${money(order.total_cents)}</strong></div>
            <button class="btn btn-primary btn-large buy-button" id="pay-button">确认支付 ${money(order.total_cents)}</button>
            <p class="summary-note">订单号 ${esc(order.order_no)}<br>点击支付即表示同意《服务条款》。</p>
          </div>
        </aside>
      </div>
    </div>
  `;
  renderShell(content);
  document.getElementById('pay-methods')?.addEventListener('change', (event) => {
    document.querySelectorAll('.pay-method').forEach((item) => item.classList.remove('active'));
    event.target.closest('.pay-method')?.classList.add('active');
  });
  document.getElementById('pay-button')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = '正在支付…';
    const methodKey = document.querySelector('input[name="payment_method"]:checked')?.value || 'demo';
    const method = methods.find((item) => item.key === methodKey) || methods[0];
    try {
      if (method?.type === 'demo' || method?.type === 'balance' || method?.type === 'manual') {
        const result = await api(`/api/orders/${encodeURIComponent(order.order_no)}/pay`, { method: 'POST', body: { payment_method: method.key } });
        toast('支付成功，服务已开通', 'success');
        renderSuccess(order, result.service);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const payment = await api(`/api/orders/${encodeURIComponent(order.order_no)}/payments`, { method: 'POST', body: { channel: method.key } });
      if (payment.mode === 'redirect' && payment.url) {
        window.location.href = payment.url;
        return;
      }
      throw new Error('支付接口没有返回支付地址');
    } catch (error) {
      toast(error.message, 'error');
      button.disabled = false;
      button.textContent = `确认支付 ${money(order.total_cents)}`;
    }
  });
}

function renderSuccess(order, service) {
  const serviceNo = service?.service_no || order.service_no || '—';
  const expires = service?.expires_at || order.service_expires_at;
  const content = `
    <div class="container">
      <div class="success-card">
        <div class="success-icon">${icon('check', 28)}</div>
        <span class="section-kicker">支付完成</span>
        <h1>服务已开通</h1>
        <p>订单已支付，资源信息可以在用户中心查看。</p>
        <div class="success-info">
          <div><span>订单号</span><strong>${esc(order.order_no)}</strong></div>
          <div><span>服务编号</span><strong>${esc(serviceNo)}</strong></div>
          <div><span>产品</span><strong>${esc(order.product_name)}</strong></div>
          <div><span>到期时间</span><strong>${formatDate(expires, { time: false })}</strong></div>
          <div><span>支付金额</span><strong>${money(order.total_cents)}</strong></div>
          <div><span>状态</span><strong class="text-green">已交付</strong></div>
        </div>
        <div class="success-actions">
          <a href="/account" class="btn btn-primary">进入用户中心 ${icon('arrowRight', 15)}</a>
          <a href="/machines" class="btn btn-outline">继续选购</a>
          <a href="mailto:${esc(state.site?.support_email || '')}" class="btn btn-ghost">联系客服</a>
        </div>
      </div>
    </div>
  `;
  renderShell(content);
}

function renderEmpty(title, message, href, label) {
  renderShell(`<div class="container"><div class="empty-state large">${icon('box', 32)}<h3>${esc(title)}</h3><p>${esc(message)}</p><a href="${href}" class="btn btn-primary">${esc(label)}</a></div></div>`);
}

/* ============================================================
   登录 / 注册
   ============================================================ */
async function renderLogin() {
  await loadBootstrap();
  if (state.user) {
    const next = new URLSearchParams(window.location.search).get('next') || '/account';
    return navigate(next.startsWith('/') ? next : '/account', { replace: true });
  }
  const next = new URLSearchParams(window.location.search).get('next') || '/account';
  const content = `
    <div class="container">
      <div class="auth-page">
        <div class="auth-box">
          <div class="auth-logo">${logoMark(34)}</div>
          <span class="section-kicker">欢迎回来</span>
          <h1>登录衡枢IDC</h1>
          <p class="auth-sub">查看服务器、账单与到期时间。</p>
          <form class="auth-form" id="login-form">
            <div class="field"><label for="login-email">邮箱或手机号</label><input id="login-email" name="email" autocomplete="username" placeholder="you@example.com" required></div>
            <div class="field"><label for="login-password">密码</label><input id="login-password" name="password" type="password" autocomplete="current-password" placeholder="至少 8 位字符" required></div>
            <div id="login-error"></div>
            <button class="btn btn-primary btn-large btn-block" type="submit">登录 ${icon('arrowRight', 15)}</button>
          </form>
          <div class="auth-switch">还没有账号？<a href="/register?next=${encodeURIComponent(next)}">立即注册</a></div>
          <div class="demo-account">
            <strong>演示账户</strong>
            <span>客户：client@hengshu.cn / Hengshu@2026</span>
            <span>后台演示账号请联系销售获取</span>
          </div>
        </div>
      </div>
    </div>
  `;
  renderShell(content);
  document.getElementById('login-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    const errorBox = document.getElementById('login-error');
    errorBox.innerHTML = '';
    button.disabled = true;
    button.textContent = '登录中…';
    try {
      const data = await api('/api/auth/login', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
      state.user = data.user;
      toast('登录成功', 'success');
      navigate(next.startsWith('/') ? next : '/account', { replace: true });
    } catch (error) {
      errorBox.innerHTML = `<div class="form-error">${esc(error.message)}</div>`;
      button.disabled = false;
      button.innerHTML = `登录 ${icon('arrowRight', 15)}`;
    }
  });
}

async function renderRegister() {
  await loadBootstrap();
  if (state.user) return navigate('/account', { replace: true });
  const next = new URLSearchParams(window.location.search).get('next') || '/account';
  const content = `
    <div class="container">
      <div class="auth-page">
        <div class="auth-box register-box">
          <div class="auth-logo">${logoMark(34)}</div>
          <span class="section-kicker">创建账户</span>
          <h1>注册衡枢IDC</h1>
          <p class="auth-sub">注册后即可选择机器并下单。</p>
          <form class="auth-form" id="register-form">
            <div class="field-row">
              <div class="field"><label for="reg-name">姓名</label><input id="reg-name" name="name" autocomplete="name" placeholder="你的名字" required></div>
              <div class="field"><label for="reg-phone">手机号</label><input id="reg-phone" name="phone" autocomplete="tel" placeholder="可选"></div>
            </div>
            <div class="field"><label for="reg-email">邮箱</label><input id="reg-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required></div>
            <div class="field"><label for="reg-company">公司 / 团队</label><input id="reg-company" name="company" placeholder="可选"></div>
            <div class="field"><label for="reg-password">密码</label><input id="reg-password" name="password" type="password" autocomplete="new-password" placeholder="至少 8 位字符" minlength="8" required></div>
            <div id="register-error"></div>
            <button class="btn btn-primary btn-large btn-block" type="submit">创建账户 ${icon('arrowRight', 15)}</button>
          </form>
          <div class="auth-switch">已有账号？<a href="/login?next=${encodeURIComponent(next)}">返回登录</a></div>
          <p class="auth-tip">演示环境不会发送验证邮件，账户与订单会写入当前数据库。</p>
        </div>
      </div>
    </div>
  `;
  renderShell(content);
  document.getElementById('register-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    const errorBox = document.getElementById('register-error');
    errorBox.innerHTML = '';
    button.disabled = true;
    button.textContent = '创建中…';
    try {
      const data = await api('/api/auth/register', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
      state.user = data.user;
      toast('账户已创建', 'success');
      navigate(next.startsWith('/') ? next : '/account', { replace: true });
    } catch (error) {
      errorBox.innerHTML = `<div class="form-error">${esc(error.message)}</div>`;
      button.disabled = false;
      button.innerHTML = `创建账户 ${icon('arrowRight', 15)}`;
    }
  });
}

/* ============================================================
   用户中心
   ============================================================ */
function ipSummary(value) {
  const ips = String(value || '').split(/\s*,\s*/).filter(Boolean);
  return !ips.length ? 'IP 待分配' : ips.length === 1 ? ips[0] : `${ips.length} 个 IP`;
}

function taskTypeLabel(type) {
  return { reboot: '重启服务', shutdown: '关机', reinstall: '重装系统', command: '执行命令' }[type] || type;
}

function taskStatusText(status) {
  return { queued: '排队中', running: '执行中', success: '已完成', failed: '失败', cancelled: '已取消' }[status] || status;
}

function confirmTask(title, message, onConfirm) {
  openModal({
    title,
    subtitle: '异步任务 · 需要服务器 agent 在线',
    body: `<div class="task-confirm"><div class="task-confirm-icon">${icon('activity', 22)}</div><p>${esc(message)}</p><div class="inline-note">${icon('clock', 14)} 任务会进入队列，由服务器 agent 拉取执行。客户不需要开放 SSH 端口。</div></div>`,
    footer: `<button class="btn btn-outline" data-modal-close>取消</button><button class="btn btn-primary" id="confirm-task-button">确认下发</button>`,
  });
  document.getElementById('confirm-task-button')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = '提交中…';
    try {
      await onConfirm();
      closeModal();
    } catch (error) {
      toast(error.message, 'error');
      button.disabled = false;
      button.textContent = '确认下发';
    }
  });
}

function openTaskCommand(service) {
  openModal({
    title: '执行命令',
    subtitle: `${service.name} · ${service.service_no}`,
    body: `<form id="task-command-form">
      <div class="field"><label>命令内容</label><textarea name="command" maxlength="500" placeholder="例如：systemctl status nginx" required></textarea><span class="help">命令由服务器上的 agent 以服务账号执行，最长 500 字符。请确认命令安全。</span></div>
      <div class="inline-note">${icon('warning', 15)} 这是管理员为该机器开启的异步任务能力。执行结果会保留在任务记录中。</div>
    </form>`,
    footer: `<button class="btn btn-outline" data-modal-close>取消</button><button class="btn btn-primary" type="submit" form="task-command-form">下发命令</button>`,
  });
  document.getElementById('task-command-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = document.querySelector('[form="task-command-form"]');
    button.disabled = true;
    button.textContent = '提交中…';
    try {
      await api(`/api/services/${service.id}/tasks`, { method: 'POST', body: { type: 'command', command: new FormData(form).get('command') } });
      toast('命令任务已排队', 'success');
      closeModal();
      await renderAccount();
    } catch (error) {
      toast(error.message, 'error');
      button.disabled = false;
      button.textContent = '下发命令';
    }
  });
}

function openTaskHistory(data) {
  const tasks = data.tasks || [];
  openModal({
    title: '任务记录',
    subtitle: `${data.service?.name || '服务'} · agent ${data.controls?.online ? '在线' : '未连接'}`,
    body: tasks.length ? `<div class="task-history">${tasks.map((task) => `<div class="task-history-item">
      <div class="task-history-head"><span class="task-badge ${task.status}">${taskStatusText(task.status)}</span><strong>${esc(taskTypeLabel(task.type))}</strong><small>${formatDate(task.created_at)}</small></div>
      ${task.command ? `<pre>${esc(task.command)}</pre>` : ''}
      ${task.output ? `<pre class="task-output">${esc(task.output)}</pre>` : ''}
      ${task.error ? `<div class="task-error">${esc(task.error)}</div>` : ''}
    </div>`).join('')}</div>` : `<div class="empty-state" style="padding:30px 10px">${icon('clock', 28)}<h3>还没有任务</h3><p>重启或执行命令后会显示在这里。</p></div>`,
    footer: `<button class="btn btn-outline" data-modal-close>关闭</button>`,
  });
}

function accountNav(tab) {
  return [
    ['services', '我的服务'],
    ['orders', '订单记录'],
    ['invoices', '账单与发票'],
    ['profile', '账户资料'],
  ].map(([key, label]) => `<a href="/account?tab=${key}" class="${tab === key ? 'active' : ''}">${label} ${icon('chevronRight', 14)}</a>`).join('');
}

function accountSpecs(specs = {}) {
  return [['CPU', specs.cpu], ['内存', specs.memory], ['硬盘', specs.disk], ['带宽', specs.bandwidth]]
    .filter(([, value]) => value)
    .map(([label, value]) => `<span>${label}<strong>${esc(value)}</strong></span>`).join('');
}

async function renderDomains() {
  await loadBootstrap();
  const data = await api('/api/domains');
  const zones = data.zones || [];
  const cards = zones.map((zone) => `<form class="domain-card" data-domain-zone="${zone.id}">
    <div class="domain-card-head"><div><span class="section-kicker">二级域名</span><h2>${esc(zone.name || zone.zone)}</h2></div><span class="status-pill success">${zone.stock} 个库存</span></div>
    <p>${esc(zone.description || '输入前缀即可注册，按年计费。')}</p>
    <div class="domain-input-row"><span>.</span><input name="prefix" placeholder="yourname" pattern="[a-z0-9][a-z0-9-]*" maxlength="40" required><strong>.${esc(zone.zone)}</strong></div>
    <div class="domain-card-foot"><div><strong>${money(zone.price_cents)}</strong><span>/ ${zone.years} 年</span></div><button class="btn btn-primary" type="submit" ${zone.cf_ready ? '' : 'disabled'}>${zone.cf_ready ? `立即注册 ${icon('arrowRight', 13)}` : '暂未配置 DNS'}</button></div>
  </form>`).join('');
  const content = `<div class="container domains-page">
    <section class="page-hero compact"><span class="section-kicker">DOMAIN / 二级域名</span><h1>给项目一个短名字</h1><p>选择后缀，输入前缀，注册后自动创建 Cloudflare DNS 记录、订单与发票。</p></section>
    <div class="domain-grid">${cards || '<div class="empty-state"><h3>暂时没有可售后缀</h3><p>管理员添加后缀后会显示在这里。</p></div>'}</div>
  </div>`;
  renderShell(content);
  document.querySelectorAll('[data-domain-zone]').forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!state.user) return navigate(`/login?next=${encodeURIComponent('/domains')}`);
      const zoneId = Number(form.dataset.domainZone);
      const prefix = form.elements.prefix.value.trim().toLowerCase();
      if (!/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(prefix)) return toast('前缀只能包含小写字母、数字和中间连字符', 'error');
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        const result = await api('/api/domains/register', { method: 'POST', body: { zone_id: zoneId, prefix } });
        toast(`${result.fqdn} 注册成功`, 'success');
        form.innerHTML = `<div class="domain-success"><strong>${esc(result.fqdn)}</strong><p>注册成功，有效期至 ${formatDate(result.expires_at, { time: false })}。订单号 ${esc(result.order_no)}。</p><a href="/account?tab=orders" class="btn btn-outline">查看订单</a></div>`;
      } catch (error) {
        toast(error.message, 'error');
        button.disabled = false;
      }
    });
  });
}

async function renderServiceDetail() {
  await loadBootstrap();
  if (!state.user) return navigate(`/login?next=${encodeURIComponent(window.location.pathname)}`, { replace: true });
  const id = window.location.pathname.split('/').pop();
  const data = await api(`/api/services/${encodeURIComponent(id)}`);
  const service = data.service;
  const order = data.order;
  const privateIp = data.private_ip;
  const locked = privateIp ? '若 IP 是内网 IP，无法进行操作，请自行通过 SSH 连接' : '';
  const taskTypes = { reboot: '重启', shutdown: '关机', reinstall: '重装系统', command: '运行命令' };
  const taskRows = (data.tasks || []).map((task) => `
    <div class="task-detail-row">
      <div><span class="task-badge ${task.status}">${taskStatusText(task.status)}</span><strong>${taskTypes[task.type] || task.type}</strong><small>${formatDate(task.created_at)}</small></div>
      ${task.command ? `<code>${esc(task.command)}</code>` : ''}
      ${task.output ? `<pre>${esc(task.output)}</pre>` : ''}
      ${task.error ? `<div class="form-error">${esc(task.error)}</div>` : ''}
    </div>
  `).join('');
  const ips = (data.ips && data.ips.length ? data.ips : String(service.ip_address || '').split(/\s*,\s*/).filter(Boolean).map((address) => ({ address, private: false, webssh_url: '' })));
  const firstIp = ips[0]?.address || '待分配';
  const content = `
    <div class="container service-detail-page">
      <div class="breadcrumb"><a href="/account">用户中心</a><span>/</span><a href="/account?tab=services">我的服务</a><span>/</span><span>${esc(service.name)}</span></div>
      <section class="service-detail-head">
        <div><span class="section-kicker">SERVICE / ${esc(service.service_no)}</span><h1>${esc(service.name)}</h1><p>${esc(service.service_no)} · ${esc(service.cycle_label)} 计费 · 到期 ${service.expires_at ? formatDate(service.expires_at, { time: false }) : '长期'}</p></div>
        <span class="status-pill ${service.status === 'active' ? 'success' : 'warning'}">${statusText(service.status)}</span>
      </section>
      ${privateIp ? `<div class="notice-box warning">${icon('warning', 16)}<div><strong>内网 IP 无法远程操作</strong><p>若 IP 是内网 IP，无法进行操作，请自行通过 SSH 连接。</p></div></div>` : ''}
      <div class="service-detail-grid">
        <div class="order-card">
          <div class="card-heading"><h2>连接信息</h2><span>服务器凭据</span></div>
          <div class="credential-grid">
            <div class="ip-field"><span>IP 地址</span><div class="ip-list" id="service-ip-list">${ips.map((ip, index) => `<button type="button" class="ip-item ${index === 0 ? 'active' : ''}" data-ip-index="${index}" data-webssh-url="${esc(ip.webssh_url || '')}"><span>${esc(ip.address)}</span>${ip.private ? '<em>内网</em>' : ''}</button>`).join('') || '<strong class="mono">待分配</strong>'}</div></div>
            <div><span>登录用户名</span><strong class="mono">${esc(service.login_username || 'root')}</strong></div>
            <div><span>登录密码</span><strong class="mono">${esc(service.login_password || '未设置')}</strong></div>
            <div><span>系统</span><strong>${esc(service.os_name || '—')}</strong></div>
            <div><span>SSH 端口</span><strong class="mono">22</strong></div>
            <div><span>订单号</span><strong class="mono">${esc(order?.order_no || '—')}</strong></div>
          </div>
          <p class="card-sub">SSH 连接使用 22 端口和密码直接登录：<code id="service-ssh-command">ssh ${esc(service.login_username || 'root')}@${esc(firstIp)}</code>。agent 仅用于电源、重装和命令任务，不参与 SSH 终端。</p>
        </div>
        <div class="order-card">
          <div class="card-heading"><h2>服务规格</h2><span>已交付</span></div>
          <div class="spec-list">
            <div><span>CPU</span><strong>${esc(service.specs?.cpu || '—')}</strong></div>
            <div><span>内存</span><strong>${esc(service.specs?.memory || '—')}</strong></div>
            <div><span>硬盘</span><strong>${esc(service.specs?.disk || '—')}</strong></div>
            <div><span>带宽</span><strong>${esc(service.specs?.bandwidth || '—')}</strong></div>
            <div><span>流量</span><strong>${esc(service.specs?.traffic || '—')}</strong></div>
            <div><span>到期时间</span><strong>${service.expires_at ? formatDate(service.expires_at, { time: false }) : '—'}</strong></div>
          </div>
          <div class="service-agent-state"><span class="agent-state ${data.controls.online ? 'online' : ''}"><i></i>${data.controls.online ? 'agent 在线' : 'agent 未连接'}</span><span>最近心跳 ${data.controls.last_seen_at ? formatDate(data.controls.last_seen_at) : '—'}</span></div>
        </div>
      </div>
      <div class="service-detail-grid wide">
        <div class="order-card">
          <div class="card-heading"><h2>服务器操作</h2><span>实时下发</span></div>
          <div class="service-action-grid">
            <button class="action-tile" data-service-action="reboot" ${!data.controls.power || locked ? 'disabled' : ''}>${icon('refresh', 22)}<strong>重启</strong><small>重启服务器</small></button>
            <button class="action-tile" data-service-action="shutdown" ${!data.controls.power || locked ? 'disabled' : ''}>${icon('activity', 22)}<strong>关机</strong><small>安全关机</small></button>
            <button class="action-tile" data-service-action="reinstall" ${!data.controls.power || locked ? 'disabled' : ''}>${icon('download', 22)}<strong>重装系统</strong><small>选择系统模板</small></button>
            <button class="action-tile" data-service-action="command" ${!data.controls.command || locked ? 'disabled' : ''}>${icon('play', 22)}<strong>运行命令</strong><small>通过 agent 执行</small></button>
            <button type="button" class="action-tile ${locked || !data.webssh_url ? 'disabled' : ''}" id="service-webssh" data-service-ssh ${locked || !data.webssh_url ? 'aria-disabled="true"' : ''}>${icon('square-terminal', 22)}<strong>SSH 连接</strong><small>黑底白字终端</small></button>
          </div>
          ${locked ? `<div class="inline-note">${icon('warning', 14)} ${locked}</div>` : ''}
        </div>
        <div class="order-card">
          <div class="card-heading"><h2>操作记录</h2><span>${data.tasks?.length || 0} 条</span></div>
          <div class="task-detail-list">${taskRows || '<div class="empty-inline">还没有操作记录</div>'}</div>
        </div>
      </div>
    </div>
  `;
  renderShell(content);
  document.querySelectorAll('[data-service-action]').forEach((button) => {
    button.addEventListener('click', () => {
      if (locked) return toast(locked, 'error');
      const action = button.dataset.serviceAction;
      if (action === 'command') return openTaskCommand(service);
      if (action === 'reinstall') return openReinstall(service);
      const labels = { reboot: '重启', shutdown: '关机' };
      confirmTask(`${labels[action]}服务`, `确认对 ${service.name} 执行${labels[action]}？`, async () => {
        await api(`/api/services/${service.id}/tasks`, { method: 'POST', body: { type: action } });
        toast(`${labels[action]}任务已排队`, 'success');
        await renderServiceDetail();
      });
    });
  });
  document.querySelectorAll('[data-ip-index]').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('[data-ip-index]').forEach((item) => item.classList.remove('active'));
      button.classList.add('active');
      const ip = ips[Number(button.dataset.ipIndex)];
      document.getElementById('service-ssh-command').textContent = `ssh ${service.login_username || 'root'}@${ip.address}`;
      const webssh = document.getElementById('service-webssh');
      if (webssh) {
        webssh.href = ip.webssh_url || '#';
        webssh.classList.toggle('disabled', !ip.webssh_url);
        webssh.setAttribute('aria-disabled', ip.webssh_url ? 'false' : 'true');
      }
    });
  });
  document.querySelector('[data-service-ssh]')?.addEventListener('click', () => {
    if (locked) return toast(locked, 'error');
    const active = document.querySelector('[data-ip-index].active');
    const ip = ips[Number(active?.dataset.ipIndex || 0)];
    if (!ip?.webssh_url) return toast('当前 IP 无法建立 SSH 连接', 'error');
    openSshTerminal(service, ip);
  });
}

let sshCleanup = null;
let xtermPromise = null;

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

function loadXterm() {
  if (!xtermPromise) xtermPromise = Promise.all([loadScriptOnce('/assets/vendor/xterm.js'), loadScriptOnce('/assets/vendor/addon-fit.js')]);
  return xtermPromise;
}

async function openSshTerminal(service, ip) {
  if (sshCleanup) { sshCleanup(); sshCleanup = null; }
  try { await loadXterm(); } catch { return toast('终端组件加载失败，请刷新页面', 'error'); }
  const TerminalCtor = window.Terminal || window.xterm?.Terminal;
  const FitAddonCtor = window.FitAddon?.FitAddon;
  if (!TerminalCtor) return toast('终端组件不可用', 'error');
  const target = new URL(ip.webssh_url);
  const key = target.searchParams.get('key') || '';
  const apiOrigin = target.origin;
  const wsOrigin = apiOrigin.replace(/^http/, 'ws');
  let socket = null;
  let term = null;
  let fit = null;
  let attempts = 0;
  let ready = false;
  let closed = false;
  let retrying = false;
  let statusTimer = null;
  openModal({
    title: 'SSH 连接',
    className: 'ssh-modal',
    subtitle: `${service.name} · ${ip.address}`,
    body: `<div class="ssh-terminal-shell"><div class="ssh-terminal-bar"><span class="ssh-dot"></span><span id="ssh-terminal-status">正在建立 SSH 连接…</span><span class="ssh-terminal-target">${esc(service.login_username || 'root')}@${esc(ip.address)}</span></div><div id="ssh-term-mount" class="ssh-term-mount"></div><div id="ssh-terminal-overlay" class="ssh-terminal-overlay"><strong>正在连接</strong><span>最多自动重试 3 次</span></div></div><p class="ssh-terminal-note">黑底白字终端 · 失败 3 次后停止重试 · 关闭窗口即断开</p>`,
    footer: '<button class="btn btn-outline" data-modal-close>关闭联机</button>',
  });
  const mount = document.getElementById('ssh-term-mount');
  const statusEl = document.getElementById('ssh-terminal-status');
  const overlay = document.getElementById('ssh-terminal-overlay');
  if (!mount || !TerminalCtor) return;
  term = new TerminalCtor({
    cursorBlink: true,
    fontSize: 14,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
    lineHeight: 1.18,
    scrollback: 5000,
    theme: { background: '#050505', foreground: '#f4f3ef', cursor: '#ff3b30', selectionBackground: '#3a3a3a', black: '#050505', white: '#f4f3ef', brightWhite: '#ffffff' },
  });
  if (FitAddonCtor) { fit = new FitAddonCtor(); term.loadAddon(fit); }
  term.open(mount);
  setTimeout(() => { try { fit?.fit(); } catch {} term.focus(); }, 80);
  const setStatus = (text) => { if (statusEl) statusEl.textContent = text; };
  const cleanup = () => {
    closed = true;
    if (statusTimer) clearTimeout(statusTimer);
    try { socket?.close(); } catch {}
    socket = null;
    try { term?.dispose(); } catch {}
    term = null;
  };
  sshCleanup = cleanup;
  document.querySelectorAll('.ssh-modal [data-modal-close], .modal-root .modal-backdrop').forEach((el) => el.addEventListener('click', cleanup));
  const fail = (message, retry = true) => {
    if (closed) return;
    setStatus(message);
    if (overlay) { overlay.hidden = false; overlay.querySelector('strong').textContent = '连接失败'; overlay.querySelector('span').textContent = message; }
    if (retry && attempts < 3) {
      if (retrying) return;
      retrying = true;
      statusTimer = setTimeout(() => { retrying = false; start(); }, 900);
    } else {
      setStatus('SSH 连接失败，已停止重试');
      if (overlay) { overlay.hidden = false; overlay.querySelector('strong').textContent = '已停止重试'; overlay.querySelector('span').textContent = '请检查服务器状态或稍后重试'; }
    }
  };
  const start = async () => {
    if (closed) return;
    attempts += 1;
    if (attempts > 3) { fail('SSH 连接失败，已停止重试', false); return; }
    setStatus(attempts === 1 ? '正在建立 SSH 连接…' : `正在重试 SSH 连接（${attempts}/3）…`);
    try {
      const response = await fetch(`${apiOrigin}/api/session?key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      const session = await response.json();
      if (!response.ok || !session.ticket) throw new Error(session.error || '无法创建 SSH 会话');
      if (closed) return;
      socket = new WebSocket(`${wsOrigin}/api/ssh?ticket=${encodeURIComponent(session.ticket)}&session=${encodeURIComponent(session.sessionId)}&key=${encodeURIComponent(key)}`);
      socket.binaryType = 'arraybuffer';
      socket.addEventListener('open', () => {
        try { fit?.fit(); } catch {}
        socket.send(JSON.stringify({ type: 'connect', host: ip.address, port: 22, username: service.login_username || 'root', password: service.login_password || '', authMethod: 'password', cols: term.cols, rows: term.rows, term: 'xterm-256color', encoding: 'utf-8' }));
        setStatus('SSH 握手…');
      });
      socket.addEventListener('message', (event) => {
        if (typeof event.data !== 'string') { term.write(new Uint8Array(event.data)); return; }
        let message;
        try { message = JSON.parse(event.data); } catch { return; }
        if (message.type === 'host_key') {
          socket.send(JSON.stringify({ type: 'host_key_decision', accept: true, fingerprint: message.fingerprint }));
          setStatus('已确认主机密钥，正在认证…');
        } else if (message.type === 'ready' || message.event === 'shell_ready') {
          ready = true; attempts = 0;
          if (overlay) overlay.hidden = true;
          setStatus('SSH 已连接');
          try { fit?.fit(); socket.send(JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows })); } catch {}
          term.focus();
        } else if (message.type === 'error') {
          fail(message.message || 'SSH 连接失败', message.retryable !== false);
        } else if (message.type === 'status' && message.message) {
          setStatus(message.message);
        }
      });
      socket.addEventListener('close', () => {
        if (closed) return;
        if (ready) { ready = false; fail('SSH 连接已断开', true); }
        else fail('SSH 连接失败', true);
      });
      socket.addEventListener('error', () => {});
    } catch (error) {
      fail(error.message || 'SSH 连接失败', true);
    }
  };
  term.onData((data) => { if (socket?.readyState === WebSocket.OPEN && ready) socket.send(JSON.stringify({ type: 'input', data })); });
  term.onResize(({ cols, rows }) => { if (socket?.readyState === WebSocket.OPEN && ready) socket.send(JSON.stringify({ type: 'resize', cols, rows })); });
  start();
}

function openReinstall(service) {
  openModal({
    title: '重装系统',
    subtitle: `${service.name} · 会清空系统盘`,
    body: `<form id="reinstall-form"><div class="field"><label>目标系统</label><select name="os">${['Debian 11','Debian 12','Debian 13','Ubuntu 20.04 LTS','Ubuntu 22.04 LTS','Ubuntu 24.04 LTS','AlmaLinux 8','AlmaLinux 9','Rocky Linux 8','Rocky Linux 9','CentOS 7','CentOS Stream 9','Windows Server 2019','Windows Server 2022'].map((os) => `<option value="${os}" ${service.os_name === os ? 'selected' : ''}>${os}</option>`).join('')}</select><span class="help">重装会清空系统盘，请先备份数据。任务由服务器 agent 执行。</span></div></form>`,
    footer: `<button class="btn btn-outline" data-modal-close>取消</button><button class="btn btn-primary" type="submit" form="reinstall-form">确认重装</button>`,
    onMount: (root) => {
      root.querySelector('#reinstall-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        try {
          await api(`/api/services/${service.id}/tasks`, { method: 'POST', body: { type: 'reinstall', os: formValue(event.currentTarget, 'os') } });
          closeModal();
          toast('重装任务已排队', 'success');
          await renderServiceDetail();
        } catch (error) {
          toast(error.message, 'error');
        }
      });
    },
  });
}

async function renderAccount() {
  await loadBootstrap();
  if (!state.user) return navigate(`/login?next=${encodeURIComponent('/account')}`, { replace: true });
  const data = await api('/api/account');
  const tab = new URLSearchParams(window.location.search).get('tab') || 'services';
  const stats = data.stats;
  const services = data.services || [];
  const orders = data.orders || [];
  const invoices = data.invoices || [];

  const servicesHTML = services.length
    ? services.map((service) => `
      <article class="service-card" data-service-open="${service.id}">
        <div class="service-card-head">
          <div><h3>${esc(service.name)}</h3><p>${esc(service.service_no)} · ${esc(ipSummary(service.ip_address))}</p></div>
          <span class="status-pill ${service.status === 'active' ? 'success' : 'warning'}">${statusText(service.status)}</span>
        </div>
        <div class="service-specs">${accountSpecs(service.specs)}</div>
        ${(service.status === 'active' && (service.allow_reboot || service.allow_command)) ? `<div class="service-actions">
          <div class="service-control-buttons">
            ${service.allow_reboot ? `<button class="btn btn-outline btn-sm" data-service-reboot="${service.id}">${icon('refresh', 13)} 重启</button>` : ''}
            ${service.allow_command ? `<button class="btn btn-outline btn-sm" data-service-command="${service.id}">${icon('play', 13)} 执行命令</button>` : ''}
            <button class="btn btn-ghost btn-sm" data-service-tasks="${service.id}">任务记录</button>
          </div>
          <span class="agent-state ${service.last_seen_at ? 'online' : ''}"><i></i>${service.last_seen_at ? 'agent 在线' : 'agent 未连接'}</span>
        </div>` : ''}
        ${service.tasks?.length ? `<div class="task-mini-list">${service.tasks.slice(0, 2).map((task) => `<div class="task-mini"><span class="task-badge ${task.status}">${taskStatusText(task.status)}</span><span>${esc(taskTypeLabel(task.type))}</span><small>${formatDate(task.created_at)}</small></div>`).join('')}</div>` : ''}
        <div class="service-card-foot">
          <span>${service.expires_at ? `到期 ${formatDate(service.expires_at, { time: false })}` : '长期有效'} · ${esc(service.cycle_label)} 计费</span>
          <div>
            <label class="switch">自动续费<input type="checkbox" data-auto-renew="${service.id}" ${service.auto_renew ? 'checked' : ''}><span class="track"></span></label>
            <a href="mailto:${esc(state.site.support_email)}?subject=${encodeURIComponent(`续费咨询 ${service.service_no}`)}">续费咨询</a>
          </div>
        </div>
      </article>`).join('')
    : `<div class="empty-state">${icon('server', 32)}<h3>还没有正在运行的服务</h3><p>购买机器后，服务会显示在这里。</p><a href="/machines" class="btn btn-primary">浏览机器</a></div>`;

  const ordersHTML = orders.length
    ? `<div class="table-card"><div class="table-wrap"><table class="data-table">
        <thead><tr><th>订单</th><th>产品</th><th>周期</th><th>金额</th><th>状态</th><th>时间</th><th></th></tr></thead>
        <tbody>${orders.map((order) => `<tr>
          <td class="mono">${esc(order.order_no)}</td>
          <td><strong>${esc(order.product_name)}</strong><small>${order.quantity} 台</small></td>
          <td>${esc(order.cycle_label)}</td>
          <td class="mono">${money(order.total_cents)}</td>
          <td><span class="status-pill ${statusClass(order.status)}">${statusText(order.status)}</span></td>
          <td class="mono">${formatDate(order.created_at, { dateOnly: true })}</td>
          <td class="table-actions">${order.status === 'pending_payment' ? `<a href="/checkout?order=${encodeURIComponent(order.order_no)}">去支付</a>` : `<button data-order-detail="${esc(order.order_no)}">详情</button>`}</td>
        </tr>`).join('')}</tbody>
      </table></div></article>`
    : `<div class="empty-state">${icon('receipt', 32)}<h3>还没有订单</h3><p>下单后可以在这里查看支付与交付状态。</p></div>`;

  const invoicesHTML = invoices.length
    ? `<div class="table-card"><div class="table-wrap"><table class="data-table">
        <thead><tr><th>发票号</th><th>订单</th><th>金额</th><th>状态</th><th>开具时间</th><th></th></tr></thead>
        <tbody>${invoices.map((invoice) => `<tr>
          <td class="mono">${esc(invoice.invoice_no)}</td>
          <td class="mono">${esc(invoice.order_no || '')}</td>
          <td class="mono">${money(invoice.amount_cents)}</td>
          <td><span class="status-pill ${invoice.status === 'paid' ? 'success' : invoice.status === 'refunded' ? 'danger' : 'warning'}">${statusText(invoice.status)}</span></td>
          <td class="mono">${formatDate(invoice.issued_at, { dateOnly: true })}</td>
          <td class="table-actions"><button data-invoice-download="${invoice.id}">下载</button></td>
        </tr>`).join('')}</tbody>
      </table></div></div>`
    : `<div class="empty-state">${icon('file', 32)}<h3>还没有账单</h3><p>支付订单后会自动生成发票记录。</p></div>`;

  const profileHTML = `
    <div class="profile-grid">
      <form class="order-card profile-card" id="profile-form">
        <div class="card-heading"><h2>基本资料</h2><span>资料</span></div>
        <div class="field"><label>姓名</label><input name="name" value="${esc(data.user.name)}" required></div>
        <div class="field"><label>手机号</label><input name="phone" value="${esc(data.user.phone || '')}"></div>
        <div class="field"><label>公司 / 团队</label><input name="company" value="${esc(data.user.company || '')}"></div>
        <div class="field"><label>邮箱</label><input value="${esc(data.user.email)}" disabled><span class="help">邮箱用于登录，暂不支持自助修改。</span></div>
        <button class="btn btn-primary" type="submit">保存资料</button>
      </form>
      <form class="order-card profile-card" id="password-form">
        <div class="card-heading"><h2>修改密码</h2><span>安全</span></div>
        <div class="field"><label>当前密码</label><input type="password" name="current_password" autocomplete="current-password" required></div>
        <div class="field"><label>新密码</label><input type="password" name="new_password" autocomplete="new-password" minlength="8" required></div>
        <button class="btn btn-outline" type="submit">更新密码</button>
        <p class="help">修改后其他设备上的登录会失效。</p>
        <button class="btn btn-ghost logout-link" type="button" id="logout-button">${icon('logout', 15)} 退出登录</button>
      </form>
    </div>`;

  const body = tab === 'orders' ? ordersHTML : tab === 'invoices' ? invoicesHTML : tab === 'profile' ? profileHTML : servicesHTML;
  const titles = { services: '我的服务', orders: '订单记录', invoices: '账单与发票', profile: '账户资料' };
  const content = `
    <div class="container account-page">
      <div class="account-head">
        <div><span class="section-kicker">用户中心</span><h1>你好，${esc(state.user.name)}</h1><p>${esc(state.user.company || state.site.site_name)} · ${esc(state.user.email)}</p></div>
        <a href="/machines" class="btn btn-primary">购买机器 ${icon('arrowRight', 14)}</a>
      </div>

      <div class="account-stat-grid">
        <div class="account-stat"><span>运行中服务</span><strong>${stats.active_services}</strong><small>台</small></div>
        <div class="account-stat"><span>30 天内到期</span><strong>${stats.expiring_services}</strong><small>台</small></div>
        <div class="account-stat"><span>累计消费</span><strong>${money(stats.total_spent)}</strong></div>
        <div class="account-stat"><span>待支付订单</span><strong>${stats.pending_orders}</strong><small>笔</small></div>
      </div>

      <div class="account-layout">
        <aside class="account-sidebar">
          <div class="account-side-head"><span class="avatar large">${esc(initials(state.user.name))}</span><div><strong>${esc(state.user.name)}</strong><small>${esc(state.user.email)}</small></div></div>
          <nav class="account-nav">${accountNav(tab)}</nav>
        </aside>
        <section class="account-content">
          <div class="account-content-head"><h2>${titles[tab] || '我的服务'}</h2><span>${tab === 'services' ? `${services.length} 个服务` : tab === 'orders' ? `${orders.length} 个订单` : tab === 'invoices' ? `${invoices.length} 张发票` : '账户设置'}</span></div>
          ${body}
        </section>
      </div>
    </div>
  `;
  renderShell(content);

  document.querySelectorAll('[data-auto-renew]').forEach((input) => {
    input.addEventListener('change', async () => {
      try {
        await api(`/api/services/${input.dataset.autoRenew}/auto-renew`, { method: 'PUT', body: { auto_renew: input.checked } });
        toast(input.checked ? '已开启自动续费' : '已关闭自动续费', 'success');
      } catch (error) {
        input.checked = !input.checked;
        toast(error.message, 'error');
      }
    });
  });

  document.querySelectorAll('[data-service-open]').forEach((card) => {
    card.addEventListener('click', (event) => {
      if (event.target.closest('button, a, input, label, select')) return;
      navigate(`/services/${card.dataset.serviceOpen}`);
    });
  });
  document.querySelectorAll('[data-service-reboot]').forEach((button) => {
    button.addEventListener('click', () => {
      const service = services.find((item) => String(item.id) === button.dataset.serviceReboot);
      confirmTask(
        '重启服务',
        `将向 ${service?.name || '该服务'} 的 agent 下发重启任务。请确认业务允许重启。`,
        async () => {
          await api(`/api/services/${button.dataset.serviceReboot}/tasks`, { method: 'POST', body: { type: 'reboot' } });
          toast('重启任务已排队', 'success');
          await renderAccount();
        },
      );
    });
  });

  document.querySelectorAll('[data-service-command]').forEach((button) => {
    button.addEventListener('click', () => {
      const service = services.find((item) => String(item.id) === button.dataset.serviceCommand);
      openTaskCommand(service);
    });
  });

  document.querySelectorAll('[data-service-tasks]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        const dataTasks = await api(`/api/services/${button.dataset.serviceTasks}/tasks`);
        openTaskHistory(dataTasks);
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });

  document.querySelectorAll('[data-order-detail]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        const detail = await api(`/api/orders/${encodeURIComponent(button.dataset.orderDetail)}`);
        const order = detail.order;
        openModal({
          title: `订单 ${order.order_no}`,
          subtitle: `${order.product_name} · ${order.cycle_label}`,
          body: `<div class="detail-list">
            <div class="detail-row"><span>状态</span><strong><span class="status-pill ${statusClass(order.status)}">${statusText(order.status)}</span></strong></div>
            <div class="detail-row"><span>数量</span><strong>${order.quantity} 台</strong></div>
            <div class="detail-row"><span>机器小计</span><strong>${money(order.subtotal_cents)}</strong></div>
            <div class="detail-row"><span>配置加价</span><strong>${money(order.addon_cents)}</strong></div>
            <div class="detail-row"><span>活动优惠</span><strong>− ${money(order.campaign_discount)}</strong></div>
            <div class="detail-row"><span>优惠码</span><strong>${order.coupon_code ? `${esc(order.coupon_code)} · −${money(order.coupon_discount)}` : '—'}</strong></div>
            <div class="detail-row total"><span>订单总额</span><strong>${money(order.total_cents)}</strong></div>
            <div class="detail-row"><span>支付方式</span><strong>${esc(order.payment_method || '—')}</strong></div>
            <div class="detail-row"><span>创建时间</span><strong>${formatDate(order.created_at)}</strong></div>
            ${order.service_no ? `<div class="detail-row"><span>服务编号</span><strong>${esc(order.service_no)}</strong></div>` : ''}
          </div>`,
          footer: `<button class="btn btn-outline" data-modal-close>关闭</button>`,
        });
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });

  document.querySelectorAll('[data-invoice-download]').forEach((button) => {
    button.addEventListener('click', () => {
      const invoice = invoices.find((item) => String(item.id) === button.dataset.invoiceDownload);
      if (invoice) downloadInvoice(invoice, data.user);
    });
  });

  document.getElementById('profile-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const result = await api('/api/account/profile', { method: 'PUT', body: Object.fromEntries(new FormData(event.currentTarget)) });
      state.user = result.user;
      toast('资料已更新', 'success');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById('password-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await api('/api/account/password', { method: 'PUT', body: Object.fromEntries(new FormData(form)) });
      form.reset();
      toast('密码已更新', 'success');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById('logout-button')?.addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    state.user = null;
    toast('已退出登录', 'success');
    navigate('/', { replace: true });
  });
}

function downloadInvoice(invoice, user) {
  const lines = [
    '衡枢IDC · 账单 / 发票',
    '--------------------------------',
    `发票号：${invoice.invoice_no}`,
    `订单号：${invoice.order_no || '—'}`,
    `购买方：${user.company || user.name}`,
    `邮箱：${user.email}`,
    `金额：${money(invoice.amount_cents)}`,
    `状态：${statusText(invoice.status)}`,
    `开具时间：${formatDate(invoice.issued_at)}`,
    `支付时间：${invoice.paid_at ? formatDate(invoice.paid_at) : '—'}`,
    '--------------------------------',
    '本文件由衡枢财务系统生成。',
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${invoice.invoice_no}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}

/* ============================================================
   服务状态 / 条款
   ============================================================ */
async function renderStatus() {
  await loadBootstrap();
  const home = state.home;
  const products = await api('/api/catalog').then((data) => data.products).catch(() => []);
  const nodes = [...new Set(products.map((p) => p.location).filter(Boolean))];
  const content = `
    <div class="container">
      <section class="page-hero compact">
        <span class="section-kicker">网络状态</span>
        <h1>服务与库存状态</h1>
        <p>节点库存根据后台机器表实时计算。状态正常时可直接下单。</p>
      </section>
      <div class="status-grid">
        <div class="status-card"><span>可售资源</span><strong>${home.stats.available_stock}</strong><small>台</small></div>
        <div class="status-card"><span>在线节点</span><strong>${home.stats.locations}</strong><small>个</small></div>
        <div class="status-card"><span>在售机型</span><strong>${home.stats.product_count}</strong><small>款</small></div>
        <div class="status-card"><span>平均交付</span><strong>${home.stats.delivery_minutes}</strong><small>分钟</small></div>
      </div>
      <div class="table-card" style="margin-bottom:60px">
        <div class="card-heading" style="padding:20px 22px 0"><h2>节点可售情况</h2><span>实时库存</span></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>节点</th><th>在售机型</th><th>可售库存</th><th>状态</th><th></th></tr></thead>
          <tbody>${nodes.map((node) => {
            const nodeProducts = products.filter((p) => p.location === node);
            const stock = nodeProducts.reduce((sum, p) => sum + p.stock, 0);
            return `<tr><td><strong>${esc(node)}</strong><small>${esc(nodeProducts[0]?.specs.region || '')}</small></td><td>${nodeProducts.length} 款</td><td class="mono">${stock} 台</td><td><span class="status-pill ${stock > 0 ? 'success' : 'warning'}">${stock > 0 ? '可售' : '补货中'}</span></td><td><a href="/machines" class="table-link">查看</a></td></tr>`;
          }).join('')}</tbody>
        </table></div>
      </div>
    </div>
  `;
  renderShell(content);
}

async function renderPolicy() {
  await loadBootstrap();
  const content = `
    <div class="container">
      <section class="page-hero compact">
        <span class="section-kicker">服务条款</span>
        <h1>规则与说明</h1>
        <p>最后更新：2026 年 11 月。演示文本，正式上线前请替换为法务审核版本。</p>
      </section>
      <div class="policy-card">
        <h2>一、服务范围</h2>
        <p>衡枢IDC 提供云服务器、虚拟主机与实体服务器的销售、交付与账单服务。具体配置、IP、周期与售价以下单页面及订单记录为准。</p>
        <h2>二、支付与交付</h2>
        <p>订单创建后需在页面提示的时限内完成支付。支付完成后系统创建服务并分配 IP。库存不足或上游资源异常时，客服会联系退款或改配。</p>
        <h2>三、退款与续费</h2>
        <p>演示环境不产生真实扣款。正式业务应在此补充退款窗口、争议处理、自动续费与到期停机规则。</p>
        <h2 id="privacy">四、隐私与数据</h2>
        <p>系统保存账户邮箱、订单、服务与操作日志，用于交付、账单与安全审计。密码经 PBKDF2 哈希后存储，会话使用 HttpOnly Cookie。</p>
        <h2>五、禁止用途</h2>
        <p>禁止将资源用于违法、侵权、攻击、垃圾邮件、欺诈或其他违反机房与上游政策的行为。违规资源将被暂停或终止。</p>
        <div class="inline-note">${icon('warning', 15)} 本页面为产品原型条款，不构成正式法律文件。上线前请由法务确认主体、管辖、退款与 SLA 条款。</div>
      </div>
    </div>
  `;
  renderShell(content);
}

/* ============================================================
   弹窗 / 路由
   ============================================================ */
function openModal({ title, subtitle = '', body, footer = '', className = '' }) {
  modalRegion.innerHTML = `
    <div class="modal-root">
      <div class="modal-backdrop" data-modal-close></div>
      <div class="modal-card ${className}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="modal-head"><div><h2>${esc(title)}</h2>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div><button class="modal-close" data-modal-close aria-label="关闭">${icon('close', 17)}</button></div>
        <div class="modal-body">${body}</div>
        ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
      </div>
    </div>
  `;
  modalRegion.querySelectorAll('[data-modal-close]').forEach((element) => element.addEventListener('click', closeModal));
  const handler = (event) => {
    if (event.key === 'Escape') closeModal();
  };
  document.addEventListener('keydown', handler);
  modalRegion._escHandler = handler;
}

function closeModal() {
  if (modalRegion._escHandler) document.removeEventListener('keydown', modalRegion._escHandler);
  modalRegion.innerHTML = '';
}

async function renderNotFound() {
  await loadBootstrap().catch(() => {});
  renderShell(errorPage({ status: 404, message: '没有找到对应的页面。' }));
}

async function route() {
  const path = window.location.pathname;
  if (path === '/admin' || path.startsWith('/admin/')) {
    document.body.className = 'admin-body';
    const { renderAdminRoute } = await import('./admin.js');
    await renderAdminRoute(app, path);
    return;
  }
  closeModal();
  applyTheme();
  try {
    if (!state.authLoaded) await loadBootstrap();
    if (path === '/') return renderOfficialHome();
    if (path === '/contact') return navigate('/', { replace: true });
    if (path === '/shop') return renderHome();
    if (path === '/machines') return renderCatalog();
    if (path.startsWith('/product/')) return renderProduct(decodeURIComponent(path.slice('/product/'.length)));
    if (path === '/checkout') return renderCheckout();
    if (path === '/login') return renderLogin();
    if (path === '/register') return renderRegister();
    if (path.match(/^\/services\/\d+$/)) return renderServiceDetail();
    if (path === '/domains') return renderDomains();
    if (path === '/account') return renderAccount();
    if (path === '/status') return renderStatus();
    if (path === '/policy') return renderPolicy();
    return renderNotFound();
  } catch (error) {
    console.error(error);
    if (!state.site) {
      app.innerHTML = errorPage(error);
      return;
    }
    renderShell(errorPage(error));
  }
}

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href]');
  if (!link) return;
  const href = link.getAttribute('href');
  if (!href || link.target === '_blank' || link.hasAttribute('download')) return;
  if (href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('http')) return;
  if (href.startsWith('/')) {
    event.preventDefault();
    if (href === window.location.pathname + window.location.search) window.scrollTo({ top: 0, behavior: 'smooth' });
    else navigate(href);
  }
});

window.addEventListener('popstate', route);
window.addEventListener('load', route);
route();
