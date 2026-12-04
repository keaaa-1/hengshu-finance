import {
  ApiError,
  api,
  applyTheme,
  debounce,
  esc,
  formatDate,
  icon,
  initials,
  kindText,
  loadBootstrap,
  money,
  navigate,
  state,
  statusText,
  toast,
} from './core.js';

const modalRegion = document.getElementById('modal-region');

const PAGE_META = {
  '/admin': ['概览', '运营总览', '收入、订单与资源状态'],
  '/admin/products': ['机器库', '机器与库存', '配置 IP、规格、可修改项、周期售价与分组'],
  '/admin/groups': ['商品分组', '分组管理', '两级分组结构，前台按分组筛选机器'],
  '/admin/orders': ['订单', '订单管理', '跟踪支付、交付与退款状态'],
  '/admin/invoices': ['账单发票', '账单与发票', '订单支付后自动生成的财务记录'],
  '/admin/customers': ['客户', '客户账户', '账户状态、消费、服务与登录信息'],
  '/admin/coupons': ['优惠码', '优惠码', '固定金额或折扣码，限制使用范围与次数'],
  '/admin/campaigns': ['活动政策', '活动政策', '自动匹配的促销活动，可与优惠码叠加'],
  '/admin/templates': ['模板', '模板中心', '站点主题、通知模板与机器预设'],
  '/admin/notifications': ['通知设置', '通知设置', '邮件平台 API、短信平台与发送记录'],
  '/admin/suppliers': ['上下游', '上下游配置', '支持魔方财务与自定义 HTTP 接口'],
  '/admin/settings': ['系统设置', '系统设置', '站点身份、交易与支付配置'],
  '/admin/logs': ['审计日志', '审计日志', '后台操作与接口调用记录'],
  '/admin/payments': ['支付接口', '支付接口', '易支付、官方接口与 MPay 配置'],
  '/admin/support': ['客服支持', '客服支持', '人工客服、AI 接口、邮箱与电话'],
  '/admin/domains': ['二级域名', '二级域名', '后缀、价格、库存与注册记录'],
  '/admin/tasks': ['异步任务', '异步任务', '服务重启、命令执行与 agent 回报'],
};

const NAV = [
  {
    label: '工作台',
    items: [{ path: '/admin', label: '概览', icon: 'dashboard' }],
  },
  {
    label: '资源',
    items: [
      { path: '/admin/products', label: '机器与库存', icon: 'server' },
      { path: '/admin/groups', label: '商品分组', icon: 'layers' },
      { path: '/admin/domains', label: '二级域名', icon: 'globe' },
      { path: '/admin/templates', label: '模板中心', icon: 'layout' },
    ],
  },
  {
    label: '交易',
    items: [
      { path: '/admin/orders', label: '订单管理', icon: 'receipt' },
      { path: '/admin/invoices', label: '账单发票', icon: 'file' },
      { path: '/admin/customers', label: '客户账户', icon: 'users' },
      { path: '/admin/coupons', label: '优惠码', icon: 'ticket' },
      { path: '/admin/campaigns', label: '活动政策', icon: 'megaphone' },
      { path: '/admin/payments', label: '支付接口', icon: 'key' },
    ],
  },
  {
    label: '系统',
    items: [
      { path: '/admin/notifications', label: '通知设置', icon: 'bell' },
      { path: '/admin/suppliers', label: '上下游配置', icon: 'plug' },
      { path: '/admin/support', label: '客服支持', icon: 'sms' },
      { path: '/admin/tasks', label: '异步任务', icon: 'activity' },
      { path: '/admin/settings', label: '系统设置', icon: 'settings' },
      { path: '/admin/logs', label: '审计日志', icon: 'clock' },
    ],
  },
];

function pageMeta(path) {
  return PAGE_META[path] || ['后台', '衡枢运营后台', 'IDC 财务与交付系统'];
}

function adminBreadcrumb(path) {
  const meta = pageMeta(path);
  return `<span>HENGSHU / ADMIN</span><span>/</span><strong>${esc(meta[0])}</strong>`;
}

function bindAdminShell() {
  const shell = document.querySelector('.admin-shell');
  document.querySelector('[data-action="admin-nav-toggle"]')?.addEventListener('click', () => shell?.classList.toggle('nav-open'));
  document.querySelector('.admin-sidebar-backdrop')?.addEventListener('click', () => shell?.classList.remove('nav-open'));
  document.querySelector('[data-action="admin-logout"]')?.addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    state.user = null;
    toast('已退出后台', 'success');
    navigate('/admin/login');
  });
}

function adminShell(path, content) {
  const meta = pageMeta(path);
  document.body.className = 'admin-body';
  document.documentElement.dataset.template = 'mono';
  const navHTML = NAV.map((group) => `
    <div class="admin-side-group">
      <div class="admin-side-label">${esc(group.label)}</div>
      ${group.items.map((item) => `<a class="admin-nav-link ${path === item.path ? 'active' : ''}" href="${item.path}">${icon(item.icon, 15)}<span>${esc(item.label)}</span></a>`).join('')}
    </div>
  `).join('');
  app.innerHTML = `
    <div class="admin-shell">
      <div class="admin-sidebar-backdrop"></div>
      <aside class="admin-sidebar">
        <a class="admin-brand" href="/admin">
          <span class="brand-mark">${logoMark(26)}</span>
          <span class="brand-text"><span class="brand-name">衡枢财务</span><span class="brand-sub">IDC OPERATIONS</span></span>
        </a>
        ${navHTML}
        <div class="admin-side-foot">
          HENGSHU FINANCE / v1.0<br>
          CLOUDFLARE WORKERS + D1<br>
          RUNNING · ${new Date().toLocaleDateString('zh-CN')}
        </div>
      </aside>
      <div class="admin-main">
        <header class="admin-topbar">
          <div class="admin-topbar-left">
            <button class="mobile-admin-toggle" data-action="admin-nav-toggle" aria-label="打开后台导航">${icon('menu', 16)}</button>
            <div class="admin-breadcrumb">${adminBreadcrumb(path)}</div>
          </div>
          <div class="admin-topbar-right">
            <a class="icon-btn" href="/" target="_blank" title="查看前台">${icon('external', 15)}</a>
            <a class="icon-btn" href="/admin/orders" title="订单">${icon('receipt', 15)}</a>
            <div class="admin-user"><span class="avatar">${esc(initials(state.user?.name || 'H'))}</span><span>${esc(state.user?.name || '')}</span></div>
            <button class="icon-btn" data-action="admin-logout" title="退出登录">${icon('logout', 15)}</button>
          </div>
        </header>
        <div class="admin-content" id="admin-content">
          <div class="admin-page-head">
            <div><div class="eyebrow">${esc(meta[1])}</div><h1>${esc(meta[0])}</h1><p>${esc(meta[2])}</p></div>
          </div>
          ${content || `<div class="boot-screen" style="min-height:300px"><div class="boot-inner"><div class="boot-line" style="margin-top:0"></div>加载数据</div></div>`}
        </div>
      </div>
    </div>
  `;
  bindAdminShell();
}

export async function renderAdminRoute(root, path) {
  document.body.className = 'admin-body';
  document.documentElement.dataset.template = 'mono';
  await loadBootstrap().catch(() => {});
  document.title = '衡枢财务 · 运营后台';
  if (path === '/admin/login') {
    if (state.user?.role === 'admin') return navigate('/admin', { replace: true });
    return renderAdminLogin();
  }
  if (!state.user || state.user.role !== 'admin') {
    return renderAdminLogin(path, !state.user ? '' : '当前账户没有后台权限，请使用管理员账户登录。');
  }

  adminShell(path, '');
  try {
    if (path === '/admin') await dashboardPage();
    else if (path === '/admin/products') await productsPage();
    else if (path === '/admin/groups') await groupsPage();
    else if (path === '/admin/orders') await ordersPage();
    else if (path === '/admin/invoices') await invoicesPage();
    else if (path === '/admin/customers') await customersPage();
    else if (path === '/admin/coupons') await couponsPage();
    else if (path === '/admin/campaigns') await campaignsPage();
    else if (path === '/admin/templates') await templatesPage();
    else if (path === '/admin/notifications') await notificationsPage();
    else if (path === '/admin/suppliers') await suppliersPage();
    else if (path === '/admin/settings') await settingsPage();
    else if (path === '/admin/payments') await paymentsPage();
    else if (path === '/admin/support') await supportAdminPage();
    else if (path === '/admin/domains') await domainsAdminPage();
    else if (path === '/admin/tasks') await tasksAdminPage();
    else if (path === '/admin/logs') await logsPage();
    else {
      document.getElementById('admin-content').innerHTML = `<div class="empty">${icon('warning', 26)}<h3>页面不存在</h3><p>返回概览继续操作。</p><a href="/admin" class="btn btn-primary btn-sm" style="margin-top:12px">返回概览</a></div>`;
    }
  } catch (error) {
    console.error(error);
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      state.user = null;
      renderAdminLogin(path, error.message);
      return;
    }
    document.getElementById('admin-content').innerHTML = `
      <div class="admin-page-head"><div><div class="eyebrow">REQUEST FAILED</div><h1>加载失败</h1><p>${esc(error.message || '接口请求失败')}</p></div><div class="admin-page-actions"><a href="${path}" class="btn btn-outline">重新加载</a></div></div>`;
  }
}

function renderAdminLogin(next = '/admin', message = '') {
  document.body.className = 'admin-body';
  document.documentElement.dataset.template = 'mono';
  document.title = '登录 · 衡枢财务运营后台';
  document.title = '登录 · 衡枢财务运营后台';
  app.innerHTML = `
    <div class="admin-login-shell">
      <div class="admin-login-form-side">
        <form class="admin-login-form" id="admin-login-form">
          <div class="admin-login-brand">
            <span class="logo-mark">${logoMark(32)}</span>
            <div><strong>衡枢财务</strong><span>IDC 运营后台</span></div>
          </div>
          <div class="eyebrow">运营后台</div>
          <h2>登录管理账户</h2>
          <p class="sub">机器、订单、账单与上下游配置都在这里。客户账户无法访问。</p>
          ${message ? `<div class="form-error" style="margin-bottom:12px">${esc(message)}</div>` : ''}
          <div id="admin-login-error"></div>
          <div class="field"><label>邮箱</label><input name="email" type="email" autocomplete="username" placeholder="admin@hengshu.cn" required></div>
          <div class="field"><label>密码</label><input name="password" type="password" autocomplete="current-password" placeholder="密码" required></div>
          <button class="btn btn-primary" type="submit">进入后台 ${icon('arrowRight', 14)}</button>
          <div class="demo">生产环境请使用部署时设置的管理员密码。<br>本地演示密码见 README。</div>
          <div class="auth-switch" style="text-align:left;margin-top:18px"><a href="/">← 返回前台</a></div>
        </form>
      </div>
    </div>
  `;
  document.getElementById('admin-login-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    const errorBox = document.getElementById('admin-login-error');
    errorBox.innerHTML = '';
    button.disabled = true;
    button.textContent = '验证中…';
    try {
      const data = await api('/api/auth/login', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
      if (data.user.role !== 'admin') {
        await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
        throw new Error('该账户没有后台权限');
      }
      state.user = data.user;
      toast('已进入运营后台', 'success');
      navigate(next && next.startsWith('/admin') ? next : '/admin', { replace: true });
    } catch (error) {
      errorBox.innerHTML = `<div class="form-error">${esc(error.message)}</div>`;
      button.disabled = false;
      button.innerHTML = `进入后台 ${icon('arrowRight', 14)}`;
    }
  });
}

function logoMark(size = 24) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 28 28" fill="none" aria-hidden="true"><rect x="2" y="2" width="24" height="24" stroke="currentColor" stroke-width="1.5"/><path d="M8 8v12M20 8v12M8 14h12" stroke="currentColor" stroke-width="1.7"/><path d="M5 5h4M19 23h4" stroke="currentColor" stroke-width="1.7"/></svg>`;
}

function setContent(html) {
  const el = document.getElementById('admin-content');
  if (el) el.innerHTML = html;
}

function pageHead(title, subtitle, actions = '', eyebrow = '') {
  return `
    <div class="admin-page-head">
      <div>${eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : ''}<h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div>
      <div class="admin-page-actions">${actions}</div>
    </div>
  `;
}

function statusPill(status) {
  const cls = ['active', 'paid', 'sent'].includes(status) ? 'success' : ['pending_payment', 'pending', 'provisioning', 'queued', 'draft'].includes(status) ? 'warning' : ['failed', 'expired', 'cancelled', 'refunded', 'suspended', 'disabled', 'sold_out', 'ended'].includes(status) ? 'danger' : '';
  return `<span class="status-pill ${cls}">${esc(statusText(status))}</span>`;
}

function empty(message, sub = '') {
  return `<div class="empty">${icon('database', 26)}<h3>${esc(message)}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;
}

function displayCycle(product) {
  const cycles = product.cycles || [];
  return cycles.find((c) => c.unit === 'month' && c.qty === 1) || cycles.find((c) => c.unit === 'month') || cycles[0] || { unit: 'month', qty: 1 };
}

function option(value, label, selected) {
  return `<option value="${esc(value)}" ${String(selected ?? '') === String(value) ? 'selected' : ''}>${esc(label)}</option>`;
}

function groupOptions(groups, selected, { onlyRoot = false } = {}) {
  return groups
    .filter((g) => !onlyRoot || g.depth === 0)
    .map((g) => option(g.id, `${'— '.repeat(g.depth)}${g.name}`, selected))
    .join('');
}

function supplierOptions(suppliers, selected) {
  return `<option value="">不绑定上游</option>${suppliers.map((s) => option(s.id, `${s.name} / ${s.type === 'mofang' ? '魔方财务' : '自定义'}`, selected)).join('')}`;
}

function openDrawer({ title, subtitle = '', body, footer = '', onMount, width = 580 }) {
  modalRegion.innerHTML = `
    <div class="drawer-root">
      <div class="drawer-backdrop" data-drawer-close></div>
      <aside class="drawer" style="width:${width}px" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="drawer-head">
          <div><h2>${esc(title)}</h2>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div>
          <button class="drawer-close" data-drawer-close aria-label="关闭">${icon('close', 15)}</button>
        </div>
        <div class="drawer-body">${body}</div>
        ${footer ? `<div class="drawer-foot">${footer}</div>` : ''}
      </aside>
    </div>
  `;
  modalRegion.querySelectorAll('[data-drawer-close]').forEach((el) => el.addEventListener('click', closeDrawer));
  const escHandler = (event) => {
    if (event.key === 'Escape') closeDrawer();
  };
  document.addEventListener('keydown', escHandler);
  modalRegion._escHandler = escHandler;
  onMount?.(modalRegion);
}

function closeDrawer() {
  if (modalRegion._escHandler) document.removeEventListener('keydown', modalRegion._escHandler);
  modalRegion.innerHTML = '';
}

function confirmAction({ title, message, label = '确认', danger = true, onConfirm }) {
  modalRegion.innerHTML = `
    <div class="modal-root">
      <div class="modal-backdrop" data-confirm-close></div>
      <div class="modal-card" style="max-width:390px" role="dialog" aria-modal="true">
        <div class="modal-head"><div><h2>${esc(title)}</h2><p>此操作会立即写入数据库与审计日志。</p></div><button class="modal-close" data-confirm-close>${icon('close', 15)}</button></div>
        <div class="modal-body"><div style="font-size:11.5px;color:#555;line-height:1.8">${esc(message)}</div></div>
        <div class="modal-foot"><button class="btn btn-outline" data-confirm-close>取消</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="confirm-action-button">${esc(label)}</button></div>
      </div>
    </div>
  `;
  modalRegion.querySelectorAll('[data-confirm-close]').forEach((el) => el.addEventListener('click', () => (modalRegion.innerHTML = '')));
  document.getElementById('confirm-action-button')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = '处理中…';
    try {
      await onConfirm();
      modalRegion.innerHTML = '';
    } catch (error) {
      toast(error.message, 'error');
      button.disabled = false;
      button.textContent = label;
    }
  });
}

function formValue(form, name) {
  return form.elements.namedItem(name)?.value ?? '';
}

function checked(form, name) {
  return !!form.elements.namedItem(name)?.checked;
}

function dateInput(value) {
  if (!value) return '';
  const text = String(value);
  const date = text.includes('T') ? new Date(text) : new Date(`${text.replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  const local = new Date(date.getTime() + 8 * 3600000);
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}T${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}`;
}

function toIsoDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/* ============================================================
   Dashboard
   ============================================================ */
async function dashboardPage() {
  const data = await api('/api/admin/stats');
  const c = data.counts;
  const r = data.revenue;
  const max = Math.max(1, ...data.daily.map((d) => d.total_cents));
  const chart = data.daily.map((day) => {
    const pct = Math.max(2, Math.round((day.total_cents / max) * 100));
    return `<div class="chart-col" title="${esc(day.date)} · ${money(day.total_cents)}">
      <div class="chart-value">${day.total_cents ? money(day.total_cents) : ''}</div>
      <div class="chart-bar" style="height:${pct}%"></div>
      <div class="chart-label">${esc(day.date.slice(5))}</div>
    </div>`;
  }).join('');
  const recent = data.recent_orders.map((order) => `
    <tr data-order-quick="${order.id}" style="cursor:pointer">
      <td class="num">${esc(order.order_no)}<span class="sub">${esc(order.customer_name)}</span></td>
      <td class="strong">${esc(order.product_name)}</td>
      <td class="num">${money(order.total_cents)}</td>
      <td>${statusPill(order.status)}</td>
      <td class="num">${formatDate(order.created_at, { dateOnly: true })}</td>
    </tr>
  `).join('');
  const lowStock = data.low_stock.length
    ? data.low_stock.map((p) => `<div class="detail-kv"><span>${esc(p.name)}</span><strong>${p.stock} 台</strong></div>`).join('')
    : `<div class="empty" style="padding:18px">${icon('checkCircle', 20)}<h3>库存充足</h3></div>`;
  const expiring = data.expiring_services.length
    ? data.expiring_services.map((s) => `<div class="detail-kv"><span>${esc(s.name)}<small style="display:block;color:#999;font-size:8px">${esc(s.customer_name)}</small></span><strong>${formatDate(s.expires_at, { dateOnly: true })}</strong></div>`).join('')
    : `<div class="detail-kv"><span>30 天内无到期服务</span><strong>—</strong></div>`;
  const top = data.top_products.length
    ? data.top_products.map((p, i) => `<div class="detail-kv"><span>${String(i + 1).padStart(2, '0')} / ${esc(p.product_name)}</span><strong>${money(p.revenue)}</strong></div>`).join('')
    : `<div class="detail-kv"><span>暂无成交</span><strong>—</strong></div>`;

  setContent(`
    ${pageHead('运营总览', `${formatDate(new Date().toISOString())} · 所有金额为人民币，已支付订单计入收入`, `<a href="/admin/products?new=1" class="btn btn-primary">${icon('plus', 13)} 新增机器</a><a href="/admin/orders" class="btn btn-outline">查看订单</a>`, 'OPERATIONS / OVERVIEW')}
    <div class="metrics">
      <div class="metric"><div class="metric-label"><span>本月收入</span>${icon('trend', 15)}</div><div class="metric-value">${money(r.month_cents)}</div><div class="metric-foot">累计 ${money(r.total_cents)} · 近 7 天 ${money(r.week_cents)}</div></div>
      <div class="metric"><div class="metric-label"><span>待支付订单</span>${icon('receipt', 15)}</div><div class="metric-value">${c.pending_orders}<small>笔</small></div><div class="metric-foot">全部订单 ${c.orders} 笔</div></div>
      <div class="metric"><div class="metric-label"><span>运行中服务</span>${icon('server', 15)}</div><div class="metric-value">${c.active_services}<small>台</small></div><div class="metric-foot">30 天内到期 ${c.expiring_services} 台</div></div>
      <div class="metric"><div class="metric-label"><span>可售库存</span>${icon('box', 15)}</div><div class="metric-value">${c.stock}<small>台</small></div><div class="metric-foot">${c.products} 个在售机型</div></div>
    </div>
    <div class="admin-grid">
      <section class="panel">
        <div class="panel-head"><h2>近 7 天收入</h2><span>REVENUE / CNY</span></div>
        <div class="panel-body"><div class="chart">${chart}</div></div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>快捷操作</h2><span>QUICK ACTIONS</span></div>
        <div class="quick-actions">
          <a class="quick-action" href="/admin/products?new=1">${icon('server', 18)}<span><strong>新增机器</strong><span>IP、配置、周期与售价</span></span></a>
          <a class="quick-action" href="/admin/groups">${icon('layers', 18)}<span><strong>添加分组</strong><span>两级商品分组</span></span></a>
          <a class="quick-action" href="/admin/coupons">${icon('ticket', 18)}<span><strong>创建优惠码</strong><span>折扣、门槛与范围</span></span></a>
          <a class="quick-action" href="/admin/campaigns">${icon('megaphone', 18)}<span><strong>配置活动</strong><span>自动匹配最优活动</span></span></a>
          <a class="quick-action" href="/admin/notifications">${icon('mail', 18)}<span><strong>通知设置</strong><span>邮件、短信与模板</span></span></a>
          <a class="quick-action" href="/admin/suppliers">${icon('plug', 18)}<span><strong>上下游</strong><span>魔方财务 / HTTP</span></span></a>
        </div>
      </section>
    </div>
    <div class="admin-grid">
      <section class="panel">
        <div class="panel-head"><h2>最近订单</h2><a href="/admin/orders" class="link-arrow" style="font-size:9px">全部</a></div>
        <div class="data-table-wrap"><table class="data-table"><thead><tr><th>订单</th><th>产品</th><th>金额</th><th>状态</th><th>日期</th></tr></thead><tbody>${recent || `<tr><td colspan="6">${empty('还没有订单')}</td></tr>`}</tbody></table></div>
      </section>
      <div style="display:grid;gap:18px">
        <section class="panel">
          <div class="panel-head"><h2>低库存机型</h2><a href="/admin/products" class="link-arrow" style="font-size:9px">管理</a></div>
          <div class="panel-body" style="padding-top:7px;padding-bottom:7px">${lowStock}</div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>即将到期</h2><span>30 DAYS</span></div>
          <div class="panel-body" style="padding-top:7px;padding-bottom:7px">${expiring}</div>
        </section>
      </div>
    </div>
    <div class="admin-grid admin-grid-equal">
      <section class="panel">
        <div class="panel-head"><h2>机型收入排行</h2><span>TOP PRODUCTS</span></div>
        <div class="panel-body" style="padding-top:7px;padding-bottom:7px">${top}</div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>运营提醒</h2><span>ATTENTION</span></div>
        <div class="panel-body">
          <div class="notice-box">${icon('warning', 14)}<div>${c.failed_notifications ? `${c.failed_notifications} 条通知发送失败，请检查邮件 API Key 与短信网关配置。` : '邮件与短信通道配置正常，未发现发送失败记录。'}</div></div>
          <div class="notice-box info">${icon('activity', 14)}<div>${c.suppliers} 个供应商处于启用状态；上游商品同步情况可在上下游页面查看。</div></div>
          <div class="detail-kv"><span>当前套餐</span><strong>Cloudflare Workers + D1</strong></div>
          <div class="detail-kv"><span>区域</span><strong>Global Edge</strong></div>
        </div>
      </section>
    </div>
  `);

  document.querySelectorAll('[data-order-quick]').forEach((button) => button.addEventListener('click', () => openOrderDrawer(button.dataset.orderQuick)));
}

/* ============================================================
   Products / machines
   ============================================================ */
function productConfigRows(config = []) {
  if (!config.length) return '';
  return config.map((item) => configRowHTML(item)).join('');
}

function configRowHTML(item = {}) {
  return `<div class="repeater-row config-repeater-row" data-key="${esc(item.key || '')}">
    <div class="config-main">
      <input class="cfg-label" placeholder="配置名称，如：带宽升级" value="${esc(item.label || '')}">
      <input class="cfg-desc" placeholder="说明" value="${esc(item.description || '')}">
      <input class="cfg-price" type="number" min="0" step="0.01" placeholder="每档加价 / 元" value="${item.price_cents ? (item.price_cents / 100).toFixed(2) : ''}">
      <button type="button" class="repeater-remove" data-remove-row>${icon('close', 12)}</button>
    </div>
    <div class="config-range-fields">
      <select class="cfg-type">${option('checkbox', '勾选加购', item.type)}${option('range', '拖动条', item.type)}</select>
      <input class="cfg-min" type="number" min="0" placeholder="最小" value="${item.min ?? ''}">
      <input class="cfg-max" type="number" min="1" placeholder="最大" value="${item.max ?? ''}">
      <input class="cfg-step" type="number" min="1" placeholder="步长" value="${item.step ?? ''}">
      <input class="cfg-unit" placeholder="单位，如 Mbps" value="${esc(item.unit || '')}">
    </div>
  </div>`;
}

function cycleRowHTML(cycle = { unit: 'month', qty: 1, price_cents: 0 }) {
  return `<div class="repeater-row cycle-row">
    <select class="cycle-unit">${option('day', '按天', cycle.unit)}${option('month', '按月', cycle.unit)}${option('year', '按年', cycle.unit)}</select>
    <input class="cycle-qty" type="number" min="1" step="1" value="${cycle.qty || 1}">
    <input class="cycle-price" type="number" min="0" step="0.01" placeholder="售价 / 元" value="${cycle.price_cents ? (cycle.price_cents / 100).toFixed(2) : ''}">
    <button type="button" class="repeater-remove" data-remove-row>${icon('close', 12)}</button>
  </div>`;
}

async function productsPage() {
  const [productsData, meta] = await Promise.all([api('/api/admin/products'), api('/api/admin/meta')]);
  const settings = await api('/api/admin/settings');
  const threshold = Number(settings.settings.low_stock_threshold || 5);
  const products = productsData.products;
  const params = new URLSearchParams(window.location.search);

  const rows = products.map((p) => `
    <tr>
      <td><span class="strong">${esc(p.name)}</span><span class="sub">${esc(p.slug)}</span></td>
      <td><span class="tag">${esc(p.kind_label)}</span></td>
      <td>${esc(p.group?.name || '未分组')}</td>
      <td class="num">${p.ip_available}/${p.ip_total || 0} 可用<span class="sub">${esc(p.ip_addresses?.[0] ? p.ip_addresses[0].replace(/\.\d+$/, '.*') : '未配置')}</span></td>
      <td>${esc(p.specs.cpu || '—')} / ${esc(p.specs.memory || '—')}</td>
      <td class="num">${money(p.price_cents)}<span class="sub">${esc(displayCycle(p).qty)}${esc(displayCycle(p).unit === 'day' ? '天' : displayCycle(p).unit === 'year' ? '年' : '月')}</span></td>
      <td><span class="status-pill ${p.stock <= 0 ? 'danger' : p.low_stock ? 'warning' : 'success'}">${p.stock} 台</span></td>
      <td>${statusPill(p.status)}</td>
      <td>${p.allow_config ? '<span class="tag">可改配</span>' : '<span class="tag">固定</span>'}</td>
      <td><div class="actions"><button data-edit-product="${p.id}">编辑</button><button class="danger" data-delete-product="${p.id}">删除</button></div></td>
    </tr>
  `).join('');

  setContent(`
    ${pageHead('机器与库存', '机器同时是前台可售商品。IP、规格、可修改配置项与按天/月/年售价都在这里维护。', `<button class="btn btn-primary" data-new-product>${icon('plus', 13)} 新增机器</button><a href="/admin/groups" class="btn btn-outline">分组管理</a>`, 'INVENTORY / MACHINES')}
    <div class="admin-filters">
      <div class="admin-filter-group">
        <button class="admin-filter-btn active" data-product-filter="all">全部 ${products.length}</button>
        ${['cloud', 'vhost', 'dedicated'].map((kind) => `<button class="admin-filter-btn" data-product-filter="${kind}">${kindText(kind)} ${products.filter((p) => p.kind === kind).length}</button>`).join('')}
      </div>
      <div class="admin-search">${icon('search', 13)}<input id="product-search" placeholder="搜索名称 / IP / 分组"></div>
    </div>
    <div class="panel">
      <div class="data-table-wrap"><table class="data-table" id="product-table"><thead><tr><th>机型</th><th>类型</th><th>分组</th><th>IP 池</th><th>配置</th><th>起售价</th><th>库存</th><th>状态</th><th>配置修改</th><th>操作</th></tr></thead><tbody>${rows || `<tr><td colspan="10">${empty('还没有机器', '点击右上角新增第一台机器。')}</td></tr>`}</tbody></table></div>
      <div class="panel-foot"><span>共 ${products.length} 台机器 · 库存低于 ${threshold} 台会标记</span><span>ALL MACHINES</span></div>
    </div>
  `);

  const openProduct = (id = null, templateId = null) => {
    const product = id ? products.find((p) => String(p.id) === String(id)) : null;
    const template = templateId ? meta.templates.find((t) => String(t.id) === String(templateId) && t.type === 'machine') : null;
    const preset = template?.config || {};
    const specs = product?.specs || preset.specs || {};
    const config = product?.config || preset.config || [];
    const cycles = product?.cycles || preset.cycles || [{ unit: 'month', qty: 1, price_cents: 0 }];
    const body = `
      <form id="product-form">
        ${!product && meta.templates.filter((t) => t.type === 'machine').length ? `<div class="notice-box info">${icon('layout', 14)}<div><strong>从机器模板载入</strong><div style="margin-top:6px;display:flex;gap:6px"><select id="preset-template" style="flex:1;min-height:30px;border:1px solid #d8d8d0;background:#fff;font-size:10px;padding:4px 7px"><option value="">选择一个预设</option>${meta.templates.filter((t) => t.type === 'machine').map((t) => option(t.id, t.name, template?.id)).join('')}</select><button type="button" class="btn btn-outline btn-sm" id="apply-preset">载入</button></div></div></div>` : ''}
        <div class="form-section">
          <div class="form-section-title">基础资料 / BASIC</div>
          <div class="form-grid">
            <div class="field full"><label>机器名称 <span class="req">*</span></label><input name="name" value="${esc(product?.name || '')}" placeholder="如：香港 CN2 轻量云" required></div>
            <div class="field"><label>URL 标识</label><input name="slug" value="${esc(product?.slug || '')}" placeholder="留空自动生成"></div>
            <div class="field"><label>交付类型</label><select name="kind">${option('cloud', '云服务器', product?.kind || preset.kind || 'cloud')}${option('vhost', '虚拟主机', product?.kind)}${option('dedicated', '实体服务器', product?.kind)}</select></div>
            <div class="field"><label>商品分组</label><select name="group_id"><option value="">未分组</option>${groupOptions(meta.group_flat, product?.group_id)}</select></div>
            <div class="field"><label>上游供应商</label><select name="supplier_id">${supplierOptions(meta.suppliers, product?.supplier_id)}</select></div>
            <div class="field full"><label>一句话描述</label><input name="summary" value="${esc(product?.summary || '')}" placeholder="用于目录卡片，一句话说明适用场景"></div>
            <div class="field full"><label>详细介绍</label><textarea name="description" placeholder="交付内容、网络、适用业务等">${esc(product?.description || '')}</textarea></div>
          </div>
        </div>
        <div class="form-section">
          <div class="form-section-title">网络与规格 / SPECS</div>
          <div class="form-grid">
            <div class="field full"><label>IP 地址池（每行一个）</label><textarea name="ip_addresses" placeholder="203.0.113.21&#10;203.0.113.22&#10;203.0.113.23">${esc((product?.ip_addresses || (product?.ip_address ? [product.ip_address] : [])).join('\n'))}</textarea><span class="help">按购买数量分配 IP；客户购买后可在服务详情点击切换。已分配的 IP 不会被删除。</span></div>
            <div class="field"><label>节点位置</label><input name="location" value="${esc(product?.location || '')}" placeholder="香港 · 荃湾"></div>
            <div class="field"><label>服务器登录用户名</label><input name="login_username" value="${esc(product?.login_username || 'root')}" placeholder="root"></div>
            <div class="field full"><label>服务器登录密码（每行一个，自动分配给服务）</label><textarea name="login_password" style="font-family:var(--mono);min-height:80px" placeholder="Pass@123&#10;Pass@456&#10;Pass@789">${esc(product?.login_password || '')}</textarea><span class="help">每个密码只能添加一次；购买后按顺序分配不同密码。</span></div>
            <div class="field"><label>默认系统</label><input name="os_name" value="${esc(product?.os_name || 'Debian 12')}" placeholder="Debian 12"></div>
            <div class="field"><label>CPU</label><input name="spec_cpu" value="${esc(specs.cpu || '')}" placeholder="2 vCPU"></div>
            <div class="field"><label>内存</label><input name="spec_memory" value="${esc(specs.memory || '')}" placeholder="4 GB"></div>
            <div class="field"><label>硬盘</label><input name="spec_disk" value="${esc(specs.disk || '')}" placeholder="80 GB NVMe"></div>
            <div class="field"><label>带宽</label><input name="spec_bandwidth" value="${esc(specs.bandwidth || '')}" placeholder="30 Mbps"></div>
            <div class="field"><label>流量</label><input name="spec_traffic" value="${esc(specs.traffic || '')}" placeholder="1 TB / 月"></div>
            <div class="field"><label>IP 数量</label><input name="spec_ipv4" value="${esc(specs.ipv4 || '')}" placeholder="1 个"></div>
            <div class="field"><label>虚拟化 / 类型</label><input name="spec_virtualization" value="${esc(specs.virtualization || '')}" placeholder="KVM / 物理机"></div>
            <div class="field"><label>读写速度 / IO</label><input name="spec_io" value="${esc(specs.io || '')}" placeholder="标准 / 1.5 GB/s"></div>
            <div class="field"><label>控制面板</label><input name="spec_control_panel" value="${esc(specs.control_panel || '')}" placeholder="cPanel（虚拟主机）"></div>
            <div class="field"><label>RAID / 其他</label><input name="spec_raid" value="${esc(specs.raid || '')}" placeholder="硬件 RAID"></div>
          </div>
        </div>
        <div class="form-section">
          <div class="form-section-title">可修改配置 / CONFIGURABLE</div>
          <label class="inline-check" style="margin-bottom:10px"><input type="checkbox" name="allow_config" ${product?.allow_config ?? preset.allow_config ? 'checked' : ''}> 允许购买时修改配置并加价</label>
          <label class="inline-check" style="margin-bottom:8px"><input type="checkbox" name="allow_reboot" ${product?.allow_reboot ?? preset.allow_reboot ? 'checked' : ''}> 允许客户重启 / 关机 / 重装</label>
          <label class="inline-check" style="margin-bottom:10px"><input type="checkbox" name="allow_command" ${product?.allow_command ?? preset.allow_command ? 'checked' : ''}> 允许客户执行命令（异步任务）</label>
          <div class="repeater" id="config-repeater">${productConfigRows(config)}</div>
          <button type="button" class="repeater-add" id="add-config-row">+ 添加可修改项（如带宽 / 读写速度）</button>
        </div>
        <div class="form-section">
          <div class="form-section-title">周期与售价 / BILLING</div>
          <div class="notice-box info">${icon('clock', 14)}<div>每个周期独立定价，可分别配置按天、月、年。周期售价均为人民币，系统自动取最低价作为目录起售价。</div></div>
          <div class="repeater" id="cycle-repeater">${cycles.map(cycleRowHTML).join('')}</div>
          <button type="button" class="repeater-add" id="add-cycle-row">+ 添加计费周期</button>
        </div>
        <div class="form-section">
          <div class="form-section-title">销售设置 / SALES</div>
          <div class="form-grid">
            <div class="field"><label>库存数量</label><input type="number" min="0" name="stock" value="${product?.stock ?? preset.stock ?? 0}"></div>
            <div class="field"><label>上架状态</label><select name="status">${option('active', '在售', product?.status || 'active')}${option('draft', '草稿', product?.status)}${option('sold_out', '售罄', product?.status)}</select></div>
            <div class="field"><label>排序权重</label><input type="number" name="sort" value="${product?.sort ?? 0}"></div>
            <label class="inline-check" style="margin-top:6px"><input type="checkbox" name="featured" ${product?.featured ? 'checked' : ''}> 首页推荐</label>
          </div>
        </div>
      </form>
    `;
    openDrawer({
      title: product ? '编辑机器' : '新增机器',
      subtitle: product ? `${product.name} · ID ${product.id}` : '配置 IP、规格、周期售价与分组',
      body,
      footer: `<span class="left">${product ? '修改后立即同步前台' : '保存后默认上架，可改为草稿'}</span><button class="btn btn-outline" data-drawer-close>取消</button><button class="btn btn-primary" type="submit" form="product-form">${product ? '保存修改' : '创建机器'}</button>`,
      onMount: (root) => {
        const form = root.querySelector('#product-form');
        const configRepeater = root.querySelector('#config-repeater');
        const cycleRepeater = root.querySelector('#cycle-repeater');
        root.querySelector('#add-config-row')?.addEventListener('click', () => configRepeater.insertAdjacentHTML('beforeend', configRowHTML()));
        root.querySelector('#add-cycle-row')?.addEventListener('click', () => cycleRepeater.insertAdjacentHTML('beforeend', cycleRowHTML()));
        root.querySelectorAll('[data-remove-row]').forEach((button) => {
          button.addEventListener('click', () => button.closest('.repeater-row')?.remove());
        });
        root.querySelector('#apply-preset')?.addEventListener('click', () => {
          const selected = meta.templates.find((t) => String(t.id) === root.querySelector('#preset-template')?.value && t.type === 'machine');
          if (!selected) return toast('请选择机器模板', 'error');
          const cfg = selected.config || {};
          if (cfg.kind) form.elements.namedItem('kind').value = cfg.kind;
          const map = { cpu: 'spec_cpu', memory: 'spec_memory', disk: 'spec_disk', bandwidth: 'spec_bandwidth', traffic: 'spec_traffic', ipv4: 'spec_ipv4', virtualization: 'spec_virtualization', io: 'spec_io', control_panel: 'spec_control_panel', raid: 'spec_raid' };
          for (const [key, name] of Object.entries(map)) {
            if (cfg.specs?.[key]) form.elements.namedItem(name).value = cfg.specs[key];
          }
          form.elements.namedItem('allow_config').checked = !!cfg.allow_config;
          form.elements.namedItem('stock').value = cfg.stock ?? 0;
          configRepeater.innerHTML = productConfigRows(cfg.config || []);
          cycleRepeater.innerHTML = (cfg.cycles || [{ unit: 'month', qty: 1, price_cents: 0 }]).map(cycleRowHTML).join('');
          root.querySelectorAll('[data-remove-row]').forEach((button) => button.addEventListener('click', () => button.closest('.repeater-row')?.remove()));
          toast(`已载入模板「${selected.name}」`, 'success');
        });
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          const button = root.querySelector('button[form="product-form"]');
          button.disabled = true;
          button.textContent = '保存中…';
          const specs = {};
          const specMap = { cpu: 'spec_cpu', memory: 'spec_memory', disk: 'spec_disk', bandwidth: 'spec_bandwidth', traffic: 'spec_traffic', ipv4: 'spec_ipv4', virtualization: 'spec_virtualization', io: 'spec_io', control_panel: 'spec_control_panel', raid: 'spec_raid' };
          for (const [key, name] of Object.entries(specMap)) {
            const value = formValue(form, name).trim();
            if (value) specs[key] = value;
          }
          const config = [...configRepeater.querySelectorAll('.config-repeater-row')].map((row) => ({
            key: row.dataset.key || '',
            label: row.querySelector('.cfg-label').value.trim(),
            description: row.querySelector('.cfg-desc').value.trim(),
            price_cents: Math.round(Number(row.querySelector('.cfg-price').value || 0) * 100),
            type: row.querySelector('.cfg-type')?.value || 'checkbox',
            min: Number(row.querySelector('.cfg-min')?.value || 0),
            max: Number(row.querySelector('.cfg-max')?.value || 0),
            step: Number(row.querySelector('.cfg-step')?.value || 1),
            unit: row.querySelector('.cfg-unit')?.value.trim() || '',
          })).filter((item) => item.label);
          const cycles = [...cycleRepeater.querySelectorAll('.cycle-row')].map((row) => ({
            unit: row.querySelector('.cycle-unit').value,
            qty: Number(row.querySelector('.cycle-qty').value || 1),
            price_cents: Math.round(Number(row.querySelector('.cycle-price').value || 0) * 100),
          })).filter((cycle) => cycle.price_cents > 0);
          if (!cycles.length) {
            button.disabled = false;
            button.textContent = product ? '保存修改' : '创建机器';
            return toast('至少填写一个有效周期与售价', 'error');
          }
          const payload = {
            name: formValue(form, 'name'),
            slug: formValue(form, 'slug'),
            kind: formValue(form, 'kind'),
            group_id: formValue(form, 'group_id') || null,
            supplier_id: formValue(form, 'supplier_id') || null,
            summary: formValue(form, 'summary'),
            description: formValue(form, 'description'),
            ip_addresses: formValue(form, 'ip_addresses').split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
            location: formValue(form, 'location'),
            login_username: formValue(form, 'login_username'),
            login_password: formValue(form, 'login_password'),
            os_name: formValue(form, 'os_name'),
            specs,
            allow_config: checked(form, 'allow_config'),
            allow_reboot: checked(form, 'allow_reboot'),
            allow_command: checked(form, 'allow_command'),
            config,
            cycles,
            stock: Number(formValue(form, 'stock') || 0),
            status: formValue(form, 'status'),
            featured: checked(form, 'featured'),
            sort: Number(formValue(form, 'sort') || 0),
          };
          try {
            if (product) await api(`/api/admin/products/${product.id}`, { method: 'PUT', body: payload });
            else await api('/api/admin/products', { method: 'POST', body: payload });
            toast(product ? '机器已更新' : '机器已创建', 'success');
            closeDrawer();
            if (window.location.search) window.history.replaceState({}, '', '/admin/products');
            await productsPage();
          } catch (error) {
            toast(error.message, 'error');
            button.disabled = false;
            button.textContent = product ? '保存修改' : '创建机器';
          }
        });
      },
    });
  };

  document.querySelector('[data-new-product]')?.addEventListener('click', () => openProduct());
  document.querySelectorAll('[data-edit-product]').forEach((button) => button.addEventListener('click', () => openProduct(button.dataset.editProduct)));
  document.querySelectorAll('[data-delete-product]').forEach((button) => {
    button.addEventListener('click', () => {
      const product = products.find((p) => String(p.id) === button.dataset.deleteProduct);
      confirmAction({
        title: '删除机器',
        message: `确认删除「${product?.name}」？已产生的订单会保留商品名称，但机器将从前台下架。`,
        label: '删除',
        onConfirm: async () => {
          await api(`/api/admin/products/${product.id}`, { method: 'DELETE' });
          toast('机器已删除', 'success');
          await productsPage();
        },
      });
    });
  });
  document.querySelectorAll('[data-product-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      const kind = button.dataset.productFilter;
      document.querySelectorAll('[data-product-filter]').forEach((b) => b.classList.toggle('active', b === button));
      document.querySelectorAll('#product-table tbody tr').forEach((row) => {
        const text = row.textContent;
        const kindLabel = kind === 'cloud' ? '云服务器' : kind === 'vhost' ? '虚拟主机' : kind === 'dedicated' ? '实体服务器' : '';
        row.style.display = kind === 'all' || text.includes(kindLabel) ? '' : 'none';
      });
    });
  });
  const searchInput = document.getElementById('product-search');
  searchInput?.addEventListener('input', debounce(() => {
    const q = searchInput.value.trim().toLowerCase();
    document.querySelectorAll('#product-table tbody tr').forEach((row) => {
      row.style.display = !q || row.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  }, 120));

  if (params.get('new') === '1') setTimeout(() => openProduct(), 60);
  else if (params.get('template')) setTimeout(() => openProduct(null, params.get('template')), 60);
}

/* ============================================================
   Groups
   ============================================================ */
async function groupsPage() {
  const data = await api('/api/admin/groups');
  const groups = data.groups;
  const flat = data.flat;
  const rows = [];
  const walk = (items, depth = 0) => {
    for (const group of items) {
      rows.push(`
        <tr>
          <td><span style="padding-left:${depth * 20}px;display:inline-flex;align-items:center;gap:8px">${depth ? '<span style="color:#b0b0a8">└</span>' : icon('layers', 13)}<span class="${depth ? '' : 'strong'}">${esc(group.name)}</span></span><span class="sub" style="padding-left:${depth * 20 + 21}px">${esc(group.slug)}</span></td>
          <td>${depth === 0 ? '<span class="tag">一级分组</span>' : '<span class="tag">二级分组</span>'}</td>
          <td class="num">${group.product_count}</td>
          <td class="num">${group.stock}</td>
          <td>${group.visible ? statusPill('active') : statusPill('disabled')}</td>
          <td class="num">${formatDate(group.created_at, { dateOnly: true })}</td>
          <td><div class="actions">${depth === 0 ? `<button data-add-child="${group.id}">加子级</button>` : ''}<button data-edit-group="${group.id}">编辑</button><button class="danger" data-delete-group="${group.id}">删除</button></div></td>
        </tr>
      `);
      if (group.children?.length) walk(group.children, depth + 1);
    }
  };
  walk(groups);
  setContent(`
    ${pageHead('商品分组', '最多两级：例如「云服务器」→「香港云服务器」。前台目录按分组树筛选。', `<button class="btn btn-primary" data-new-group>${icon('plus', 13)} 新增一级分组</button>`, 'CATALOG / GROUPS')}
    <div class="panel">
      <div class="data-table-wrap"><table class="data-table"><thead><tr><th>分组</th><th>层级</th><th>机型</th><th>库存</th><th>前台可见</th><th>创建</th><th>操作</th></tr></thead><tbody>${rows.join('') || `<tr><td colspan="7">${empty('还没有分组')}</td></tr>`}</tbody></table></div>
      <div class="panel-foot"><span>${flat.length} 个分组 · 最多两级</span><span>GROUP TREE</span></div>
    </div>
  `);

  const openGroup = (group = null, parentId = null) => {
    const current = group || {};
    const parentValue = current.parent_id || parentId || '';
    openDrawer({
      title: group ? '编辑分组' : parentId ? '新增二级分组' : '新增一级分组',
      subtitle: group ? current.name : '一级分组展示在产品线，二级分组用于细分地区或用途',
      body: `<form id="group-form">
        <div class="field" style="margin-bottom:12px"><label>分组名称 <span class="req">*</span></label><input name="name" value="${esc(current.name || '')}" placeholder="如：香港云服务器" required></div>
        <div class="form-grid">
          <div class="field"><label>URL 标识</label><input name="slug" value="${esc(current.slug || '')}" placeholder="留空自动生成"></div>
          <div class="field"><label>父级分组</label><select name="parent_id"><option value="">无（一级分组）</option>${groupOptions(flat, parentValue, { onlyRoot: true }).replace(new RegExp(`<option value="${group?.id}"[^>]*>[^<]*</option>`), '')}</select></div>
          <div class="field"><label>图标</label><select name="icon">${option('cloud', '云 / 线条', current.icon || 'cloud')}${option('server', '服务器', current.icon)}${option('hosting', '主机', current.icon)}${option('location', '位置', current.icon)}${option('globe', '全球', current.icon)}</select></div>
          <div class="field"><label>排序</label><input type="number" name="sort" value="${current.sort ?? 0}"></div>
          <div class="field full"><label>描述</label><textarea name="description" placeholder="显示在前台分组页">${esc(current.description || '')}</textarea></div>
          <label class="inline-check full"><input type="checkbox" name="visible" ${current.visible !== 0 ? 'checked' : ''}> 前台可见</label>
        </div>
      </form>`,
      footer: `<span class="left">${group ? '修改后立即生效' : '最多支持两级'}</span><button class="btn btn-outline" data-drawer-close>取消</button><button class="btn btn-primary" type="submit" form="group-form">${group ? '保存' : '创建分组'}</button>`,
      onMount: (root) => {
        root.querySelector('#group-form').addEventListener('submit', async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const payload = {
            name: formValue(form, 'name'),
            slug: formValue(form, 'slug'),
            parent_id: formValue(form, 'parent_id') || null,
            icon: formValue(form, 'icon'),
            sort: Number(formValue(form, 'sort') || 0),
            description: formValue(form, 'description'),
            visible: checked(form, 'visible'),
          };
          try {
            if (group) await api(`/api/admin/groups/${group.id}`, { method: 'PUT', body: payload });
            else await api('/api/admin/groups', { method: 'POST', body: payload });
            toast(group ? '分组已更新' : '分组已创建', 'success');
            closeDrawer();
            await groupsPage();
          } catch (error) {
            toast(error.message, 'error');
          }
        });
      },
    });
  };

  document.querySelector('[data-new-group]')?.addEventListener('click', () => openGroup());
  document.querySelectorAll('[data-add-child]').forEach((button) => button.addEventListener('click', () => openGroup(null, button.dataset.addChild)));
  document.querySelectorAll('[data-edit-group]').forEach((button) => button.addEventListener('click', () => openGroup(flat.find((g) => String(g.id) === button.dataset.editGroup))));
  document.querySelectorAll('[data-delete-group]').forEach((button) => {
    button.addEventListener('click', () => {
      const group = flat.find((g) => String(g.id) === button.dataset.deleteGroup);
      confirmAction({
        title: '删除分组',
        message: `确认删除「${group?.name}」？分组下必须没有机器与子分组。`,
        label: '删除',
        onConfirm: async () => {
          await api(`/api/admin/groups/${group.id}`, { method: 'DELETE' });
          toast('分组已删除', 'success');
          await groupsPage();
        },
      });
    });
  });
}

/* ============================================================
   Orders
   ============================================================ */
async function ordersPage() {
  const params = new URLSearchParams(window.location.search);
  const status = params.get('status') || '';
  const q = params.get('q') || '';
  const data = await api(`/api/admin/orders?status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}`);
  const counts = data.counts || {};
  const orders = data.orders || [];
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const rows = orders.map((order) => `
    <tr>
      <td class="num">${esc(order.order_no)}<span class="sub">${formatDate(order.created_at)}</span></td>
      <td class="strong">${esc(order.customer_name)}<span class="sub">${esc(order.customer_email)}</span></td>
      <td>${esc(order.product_name)}<span class="sub">${esc(order.cycle_label)} · ${order.quantity} 台</span></td>
      <td class="num">${money(order.total_cents)}</td>
      <td>${statusPill(order.status)}</td>
      <td>${esc(order.payment_method || '—')}</td>
      <td>${order.service_no ? `<span class="num">${esc(order.service_no)}</span>` : '<span class="muted">—</span>'}</td>
      <td><div class="actions"><button data-order-detail="${order.id}">详情</button></div></td>
    </tr>
  `).join('');
  const filters = [
    ['', '全部', total],
    ['pending_payment', '待支付', counts.pending_payment || 0],
    ['active', '正常', counts.active || 0],
    ['provisioning', '交付中', counts.provisioning || 0],
    ['cancelled', '已取消', counts.cancelled || 0],
    ['refunded', '已退款', counts.refunded || 0],
  ];
  setContent(`
    ${pageHead('订单管理', '订单由前台创建，支付后自动创建服务、发票并扣减库存。', `<a href="/admin/orders" class="btn btn-outline">${icon('refresh', 13)} 刷新</a>`, 'TRANSACTIONS / ORDERS')}
    <div class="admin-filters">
      <div class="admin-filter-group">${filters.map(([key, label, count]) => `<a class="admin-filter-btn ${status === key ? 'active' : ''}" href="/admin/orders${key ? `?status=${key}` : ''}">${label} ${count}</a>`).join('')}</div>
      <form class="admin-search" id="order-search">${icon('search', 13)}<input name="q" value="${esc(q)}" placeholder="订单号 / 邮箱 / 产品"></form>
    </div>
    <div class="panel">
      <div class="data-table-wrap"><table class="data-table"><thead><tr><th>订单</th><th>客户</th><th>产品</th><th>金额</th><th>订单状态</th><th>支付</th><th>服务</th><th>操作</th></tr></thead><tbody>${rows || `<tr><td colspan="8">${empty('没有匹配的订单')}</td></tr>`}</tbody></table></div>
      <div class="panel-foot"><span>共 ${orders.length} 条${status ? ` / ${statusText(status)}` : ''}</span><span>ORDERS</span></div>
    </div>
  `);
  document.querySelectorAll('[data-order-detail]').forEach((button) => button.addEventListener('click', () => openOrderDrawer(button.dataset.orderDetail)));
  document.getElementById('order-search')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('q');
    navigate(`/admin/orders?${new URLSearchParams({ ...(status ? { status } : {}), ...(value ? { q: value } : {}) })}`);
  });
}

async function openOrderDrawer(id) {
  const data = await api(`/api/admin/orders/${id}`);
  const order = data.order;
  const config = order.config || [];
  const actions = [];
  if (order.status === 'pending_payment') actions.push(`<button class="btn btn-outline btn-sm" data-order-status="cancelled">取消订单</button>`, `<button class="btn btn-primary btn-sm" data-order-status="active">标记已支付</button>`);
  if (['paid', 'provisioning'].includes(order.status)) actions.push(`<button class="btn btn-outline btn-sm" data-order-status="active">标记交付完成</button>`);
  if (['active', 'paid', 'provisioning'].includes(order.status)) actions.push(`<button class="btn btn-danger btn-sm" data-order-status="refunded">退款</button>`);
  if (order.status === 'active' && data.product) actions.push(`<button class="btn btn-outline btn-sm" data-order-provision>推送上游</button>`);
  openDrawer({
    title: `订单 ${order.order_no}`,
    subtitle: `${order.product_name} · ${order.cycle_label} · ${order.quantity} 台`,
    width: 700,
    body: `
      <div class="order-detail-grid">
        <div>
          <div class="detail-panel">
            <div class="detail-panel-head">订单信息 / ORDER</div>
            <div class="detail-panel-body">
              <div class="detail-kv"><span>状态</span><strong>${statusPill(order.status)}</strong></div>
              <div class="detail-kv"><span>客户</span><strong>${esc(order.customer_name)}<br><small style="color:#888">${esc(order.customer_email)}</small></strong></div>
              <div class="detail-kv"><span>产品</span><strong>${esc(order.product_name)}</strong></div>
              <div class="detail-kv"><span>周期 / 数量</span><strong>${esc(order.cycle_label)} × ${order.quantity}</strong></div>
              <div class="detail-kv"><span>IP</span><strong class="num">${esc(order.ip_address || '—')}</strong></div>
              <div class="detail-kv"><span>支付方式</span><strong>${esc(order.payment_method || '—')}</strong></div>
              <div class="detail-kv"><span>创建时间</span><strong>${formatDate(order.created_at)}</strong></div>
              <div class="detail-kv"><span>支付时间</span><strong>${formatDate(order.paid_at) || '—'}</strong></div>
            </div>
          </div>
          <div class="detail-panel" style="margin-top:12px">
            <div class="detail-panel-head">配置明细 / CONFIG</div>
            <div class="detail-panel-body">
              ${Object.entries(order.specs || {}).filter(([, v]) => v).map(([key, value]) => `<div class="detail-kv"><span>${esc(key)}</span><strong>${esc(value)}</strong></div>`).join('') || '<div class="detail-kv"><span>标准配置</span><strong>—</strong></div>'}
              ${config.map((item) => `<div class="detail-kv"><span>${esc(item.label)}</span><strong>+${money(item.price_cents)}</strong></div>`).join('')}
            </div>
          </div>
        </div>
        <div>
          <div class="detail-panel">
            <div class="detail-panel-head">金额 / BILLING</div>
            <div class="detail-panel-body">
              <div class="detail-kv"><span>机器小计</span><strong>${money(order.subtotal_cents)}</strong></div>
              <div class="detail-kv"><span>配置加价</span><strong>${money(order.addon_cents)}</strong></div>
              <div class="detail-kv"><span>活动优惠</span><strong>−${money(order.campaign_discount)}</strong></div>
              <div class="detail-kv"><span>优惠码 ${esc(order.coupon_code || '')}</span><strong>−${money(order.coupon_discount)}</strong></div>
              <div class="detail-kv total"><span>订单总额</span><strong>${money(order.total_cents)}</strong></div>
              <div class="detail-kv"><span>发票</span><strong>${esc(order.invoice_no || '—')}</strong></div>
            </div>
          </div>
          <div class="detail-panel" style="margin-top:12px">
            <div class="detail-panel-head">交付时间线 / TIMELINE</div>
            <div class="detail-panel-body">
              <div class="timeline">
                <div class="timeline-row done"><span class="timeline-dot"></span><div><strong>订单创建</strong><span>${formatDate(order.created_at)}</span></div></div>
                <div class="timeline-row ${order.paid_at ? 'done' : ''}"><span class="timeline-dot"></span><div><strong>支付确认</strong><span>${order.paid_at ? formatDate(order.paid_at) : '等待支付'}</span></div></div>
                <div class="timeline-row ${order.service_no ? 'done' : ''}"><span class="timeline-dot"></span><div><strong>服务创建</strong><span>${esc(order.service_no || '等待交付')}</span></div></div>
                <div class="timeline-row ${order.status === 'active' ? 'done' : ''}"><span class="timeline-dot"></span><div><strong>交付完成</strong><span>${order.status === 'active' ? '资源运行中' : statusText(order.status)}</span></div></div>
              </div>
            </div>
          </div>
          ${order.note ? `<div class="notice-box info" style="margin-top:12px">${icon('file', 14)}<div>${esc(order.note)}</div></div>` : ''}
        </div>
      </div>
    `,
    footer: `<span class="left">${esc(order.order_no)}</span>${actions.join('')}<button class="btn btn-outline" data-drawer-close>关闭</button>`,
    onMount: (root) => {
      root.querySelectorAll('[data-order-status]').forEach((button) => {
        button.addEventListener('click', () => {
          const nextStatus = button.dataset.orderStatus;
          confirmAction({
            title: `变更订单状态`,
            message: `确认将订单 ${order.order_no} 变更为「${statusText(nextStatus)}」？`,
            label: '确认变更',
            danger: ['refunded', 'cancelled'].includes(nextStatus),
            onConfirm: async () => {
              await api(`/api/admin/orders/${order.id}/status`, { method: 'POST', body: { status: nextStatus } });
              toast('订单状态已更新', 'success');
              closeDrawer();
              await ordersPage();
            },
          });
        });
      });
      root.querySelector('[data-order-provision]')?.addEventListener('click', async () => {
        try {
          const result = await api(`/api/admin/orders/${order.id}/provision`, { method: 'POST' });
          toast(result.result?.message || '已推送上游', 'success');
          closeDrawer();
          await ordersPage();
        } catch (error) {
          toast(error.message, 'error');
        }
      });
    },
  });
}

/* ============================================================
   Invoices
   ============================================================ */
async function invoicesPage() {
  const data = await api('/api/admin/invoices');
  const invoices = data.invoices || [];
  setContent(`
    ${pageHead('账单与发票', '支付订单后自动开具。金额来自订单总额，状态与订单支付状态同步。', `<a href="/admin/orders" class="btn btn-outline">查看订单</a>`, 'FINANCE / INVOICES')}
    <div class="metrics">
      <div class="metric"><div class="metric-label">发票总数</div><div class="metric-value">${invoices.length}<small>张</small></div><div class="metric-foot">ALL INVOICES</div></div>
      <div class="metric"><div class="metric-label">已支付金额</div><div class="metric-value">${money(invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + i.amount_cents, 0))}</div><div class="metric-foot">PAID</div></div>
      <div class="metric"><div class="metric-label">待支付</div><div class="metric-value">${invoices.filter((i) => i.status === 'unpaid').length}<small>张</small></div><div class="metric-foot">UNPAID</div></div>
      <div class="metric"><div class="metric-label">已退款</div><div class="metric-value">${money(invoices.filter((i) => i.status === 'refunded').reduce((s, i) => s + i.amount_cents, 0))}</div><div class="metric-foot">REFUNDED</div></div>
    </div>
    <div class="panel">
      <div class="data-table-wrap"><table class="data-table"><thead><tr><th>发票号</th><th>订单</th><th>客户</th><th>金额</th><th>状态</th><th>开具时间</th><th>支付时间</th></tr></thead><tbody>${invoices.map((invoice) => `<tr><td class="num">${esc(invoice.invoice_no)}</td><td class="num">${esc(invoice.order_no)}</td><td class="strong">${esc(invoice.customer_name)}<span class="sub">${esc(invoice.customer_email)}</span></td><td class="num">${money(invoice.amount_cents)}</td><td>${statusPill(invoice.status)}</td><td class="num">${formatDate(invoice.issued_at)}</td><td class="num">${formatDate(invoice.paid_at)}</td></tr>`).join('') || `<tr><td colspan="7">${empty('还没有发票')}</td></tr>`}</tbody></table></div>
      <div class="panel-foot"><span>${invoices.length} 张发票</span><span>INVOICE LEDGER</span></div>
    </div>
  `);
}

/* ============================================================
   Customers
   ============================================================ */
async function customersPage() {
  const params = new URLSearchParams(window.location.search);
  const q = params.get('q') || '';
  const data = await api(`/api/admin/users?q=${encodeURIComponent(q)}`);
  const users = data.users || [];
  setContent(`
    ${pageHead('客户账户', '查看客户消费、服务与登录状态。停用后客户无法登录和下单。', `<form class="admin-search" id="customer-search">${icon('search', 13)}<input name="q" value="${esc(q)}" placeholder="姓名 / 邮箱 / 公司"></form>`, 'CRM / CUSTOMERS')}
    <div class="panel">
      <div class="data-table-wrap"><table class="data-table"><thead><tr><th>客户</th><th>公司</th><th>手机</th><th>订单</th><th>累计消费</th><th>服务</th><th>状态</th><th>最近登录</th><th>操作</th></tr></thead><tbody>${users.map((user) => `
        <tr>
          <td><span class="strong">${esc(user.name)}</span><span class="sub">${esc(user.email)}</span></td>
          <td>${esc(user.company || '—')}</td>
          <td class="num">${esc(user.phone || '—')}</td>
          <td class="num">${user.order_count}</td>
          <td class="num">${money(user.spent_cents)}</td>
          <td class="num">${user.service_count}</td>
          <td>${statusPill(user.status)}</td>
          <td class="num">${user.last_login_at ? formatDate(user.last_login_at) : '从未登录'}</td>
          <td><div class="actions">${user.role === 'admin' ? '<span class="tag">管理员</span>' : `<button data-toggle-user="${user.id}" data-current-status="${user.status}">${user.status === 'active' ? '停用' : '启用'}</button>`}</div></td>
        </tr>`).join('') || `<tr><td colspan="9">${empty('没有客户')}</td></tr>`}</tbody></table></div>
      <div class="panel-foot"><span>${users.length} 个账户 · 含管理员</span><span>ACCOUNTS</span></div>
    </div>
  `);
  document.getElementById('customer-search')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('q');
    navigate(`/admin/customers${value ? `?q=${encodeURIComponent(value)}` : ''}`);
  });
  document.querySelectorAll('[data-toggle-user]').forEach((button) => {
    button.addEventListener('click', () => {
      const user = users.find((u) => String(u.id) === button.dataset.toggleUser);
      const next = button.dataset.currentStatus === 'active' ? 'disabled' : 'active';
      confirmAction({
        title: `${next === 'disabled' ? '停用' : '启用'}账户`,
        message: `确认将「${user?.name}」的账户状态设为「${next === 'disabled' ? '停用' : '启用'}」？`,
        label: next === 'disabled' ? '停用' : '启用',
        danger: next === 'disabled',
        onConfirm: async () => {
          await api(`/api/admin/users/${user.id}`, { method: 'PUT', body: { status: next } });
          toast('账户状态已更新', 'success');
          await customersPage();
        },
      });
    });
  });
}

/* ============================================================
   Coupons
   ============================================================ */
async function couponsPage() {
  const data = await api('/api/admin/coupons');
  const coupons = data.coupons || [];
  setContent(`
    ${pageHead('优惠码', '固定金额或百分比折扣，可限制分组、商品、最低消费、次数与有效期。', `<button class="btn btn-primary" data-new-coupon>${icon('plus', 13)} 新增优惠码</button>`, 'MARKETING / COUPONS')}
    <div class="panel">
      <div class="data-table-wrap"><table class="data-table"><thead><tr><th>优惠码</th><th>名称</th><th>优惠</th><th>最低消费</th><th>已用 / 上限</th><th>范围</th><th>有效期</th><th>状态</th><th>操作</th></tr></thead><tbody>${coupons.map((coupon) => `
        <tr>
          <td class="num strong">${esc(coupon.code)}</td>
          <td>${esc(coupon.name)}</td>
          <td class="num">${coupon.type === 'percent' ? `${coupon.value}%` : money(coupon.value)}</td>
          <td class="num">${coupon.min_total ? money(coupon.min_total) : '—'}</td>
          <td class="num">${coupon.used_count} / ${coupon.max_uses || '∞'}</td>
          <td>${coupon.scope_type === 'all' ? '全部' : coupon.scope_type === 'group' ? `分组 #${coupon.scope_id}` : `商品 #${coupon.scope_id}`}</td>
          <td class="num">${coupon.starts_at ? formatDate(coupon.starts_at, { dateOnly: true }) : '—'} → ${coupon.expires_at ? formatDate(coupon.expires_at, { dateOnly: true }) : '长期'}</td>
          <td>${statusPill(coupon.status)}</td>
          <td><div class="actions"><button data-edit-coupon="${coupon.id}">编辑</button><button class="danger" data-delete-coupon="${coupon.id}">删除</button></div></td>
        </tr>`).join('') || `<tr><td colspan="9">${empty('还没有优惠码')}</td></tr>`}</tbody></table></div>
      <div class="panel-foot"><span>${coupons.filter((c) => c.status === 'active').length} 个启用中</span><span>PROMO CODES</span></div>
    </div>
  `);

  const openCoupon = (coupon = null) => {
    const c = coupon || {};
    openDrawer({
      title: coupon ? '编辑优惠码' : '新增优惠码',
      subtitle: '优惠码不区分大小写，结算时由服务端重新校验',
      body: `<form id="coupon-form">
        <div class="form-grid">
          <div class="field"><label>优惠码 <span class="req">*</span></label><input name="code" value="${esc(c.code || '')}" placeholder="HENGSHU10" required style="text-transform:uppercase"></div>
          <div class="field"><label>名称</label><input name="name" value="${esc(c.name || '')}" placeholder="如：新客首单九折"></div>
          <div class="field"><label>优惠类型</label><select name="type">${option('percent', '百分比折扣', c.type || 'percent')}${option('fixed', '固定金额减免', c.type)}</select></div>
          <div class="field"><label>优惠值</label><input name="value" type="number" min="0" step="0.01" value="${c.type === 'fixed' ? (c.value / 100).toFixed(2) : c.value || ''}" placeholder="百分比填 10，固定金额填元"><span class="help">百分比：10 表示减免 10%；固定金额：输入人民币金额。</span></div>
          <div class="field"><label>最低消费 / 元</label><input name="min_total" type="number" min="0" step="0.01" value="${c.min_total ? (c.min_total / 100).toFixed(2) : '0'}"></div>
          <div class="field"><label>最大使用次数</label><input name="max_uses" type="number" min="0" value="${c.max_uses ?? 100}"><span class="help">0 表示不限次数。</span></div>
          <div class="field"><label>每用户可用次数</label><input name="per_user" type="number" min="0" value="${c.per_user ?? 1}"></div>
          <div class="field"><label>状态</label><select name="status">${option('active', '启用', c.status || 'active')}${option('disabled', '停用', c.status)}${option('expired', '已过期', c.status)}</select></div>
          <div class="field"><label>适用范围</label><select name="scope_type" id="coupon-scope">${option('all', '全部机器', c.scope_type || 'all')}${option('group', '指定分组', c.scope_type)}${option('product', '指定商品', c.scope_type)}</select></div>
          <div class="field"><label>范围 ID</label><input name="scope_id" value="${c.scope_id || ''}" placeholder="分组 / 商品 ID"><span class="help">可在机器或分组列表中查看 ID。</span></div>
          <div class="field"><label>开始时间</label><input type="datetime-local" name="starts_at" value="${dateInput(c.starts_at)}"></div>
          <div class="field"><label>结束时间</label><input type="datetime-local" name="expires_at" value="${dateInput(c.expires_at)}"></div>
        </div>
      </form>`,
      footer: `<span class="left">优惠码将在前台与活动叠加计算</span><button class="btn btn-outline" data-drawer-close>取消</button><button class="btn btn-primary" type="submit" form="coupon-form">${coupon ? '保存' : '创建'}</button>`,
      onMount: (root) => {
        root.querySelector('#coupon-form').addEventListener('submit', async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const type = formValue(form, 'type');
          const value = type === 'percent' ? Number(formValue(form, 'value') || 0) : Math.round(Number(formValue(form, 'value') || 0) * 100);
          const payload = {
            code: formValue(form, 'code'),
            name: formValue(form, 'name'),
            type,
            value,
            min_total: Math.round(Number(formValue(form, 'min_total') || 0) * 100),
            max_uses: Number(formValue(form, 'max_uses') || 0),
            per_user: Number(formValue(form, 'per_user') || 0),
            scope_type: formValue(form, 'scope_type'),
            scope_id: formValue(form, 'scope_id') || null,
            starts_at: toIsoDate(formValue(form, 'starts_at')),
            expires_at: toIsoDate(formValue(form, 'expires_at')),
            status: formValue(form, 'status'),
          };
          try {
            if (coupon) await api(`/api/admin/coupons/${coupon.id}`, { method: 'PUT', body: payload });
            else await api('/api/admin/coupons', { method: 'POST', body: payload });
            toast(coupon ? '优惠码已更新' : '优惠码已创建', 'success');
            closeDrawer();
            await couponsPage();
          } catch (error) {
            toast(error.message, 'error');
          }
        });
      },
    });
  };
  document.querySelector('[data-new-coupon]')?.addEventListener('click', () => openCoupon());
  document.querySelectorAll('[data-edit-coupon]').forEach((button) => button.addEventListener('click', () => openCoupon(coupons.find((c) => String(c.id) === button.dataset.editCoupon))));
  document.querySelectorAll('[data-delete-coupon]').forEach((button) => button.addEventListener('click', () => {
    const coupon = coupons.find((c) => String(c.id) === button.dataset.deleteCoupon);
    confirmAction({
      title: '删除优惠码',
      message: `确认删除优惠码「${coupon?.code}」？`,
      label: '删除',
      onConfirm: async () => {
        await api(`/api/admin/coupons/${coupon.id}`, { method: 'DELETE' });
        toast('优惠码已删除', 'success');
        await couponsPage();
      },
    });
  }));
}

/* ============================================================
   Campaigns
   ============================================================ */
async function campaignsPage() {
  const data = await api('/api/admin/campaigns');
  const campaigns = data.campaigns || [];
  setContent(`
    ${pageHead('活动政策', '系统自动匹配满足门槛的最优活动。默认不与其它活动叠加，优惠码在活动价之后再计算。', `<button class="btn btn-primary" data-new-campaign>${icon('plus', 13)} 新增活动</button>`, 'MARKETING / CAMPAIGNS')}
    <div class="panel">
      <div class="data-table-wrap"><table class="data-table"><thead><tr><th>活动</th><th>优惠</th><th>最低消费</th><th>开始</th><th>结束</th><th>叠加</th><th>状态</th><th>操作</th></tr></thead><tbody>${campaigns.map((campaign) => `
        <tr>
          <td><span class="strong">${esc(campaign.name)}</span><span class="sub">${esc(campaign.banner || campaign.description || '')}</span></td>
          <td class="num">${campaign.type === 'percent' ? `${campaign.value}%` : money(campaign.value)}</td>
          <td class="num">${campaign.min_total ? money(campaign.min_total) : '—'}</td>
          <td class="num">${formatDate(campaign.starts_at, { dateOnly: true })}</td>
          <td class="num">${formatDate(campaign.ends_at, { dateOnly: true })}</td>
          <td>${campaign.stackable ? '可叠加' : '不可叠加'}</td>
          <td>${statusPill(campaign.status)}</td>
          <td><div class="actions"><button data-edit-campaign="${campaign.id}">编辑</button><button class="danger" data-delete-campaign="${campaign.id}">删除</button></div></td>
        </tr>`).join('') || `<tr><td colspan="8">${empty('还没有活动')}</td></tr>`}</tbody></table></div>
      <div class="panel-foot"><span>${campaigns.filter((c) => c.status === 'active').length} 个进行中</span><span>CAMPAIGNS</span></div>
    </div>
  `);
  const openCampaign = (campaign = null) => {
    const c = campaign || {};
    openDrawer({
      title: campaign ? '编辑活动' : '新增活动',
      subtitle: '活动无需优惠码，系统按订单金额自动应用最优政策',
      body: `<form id="campaign-form">
        <div class="form-grid">
          <div class="field full"><label>活动名称 <span class="req">*</span></label><input name="name" value="${esc(c.name || '')}" placeholder="如：年末资源补货 · 云服务器 9 折" required></div>
          <div class="field full"><label>前台横幅文案</label><input name="banner" value="${esc(c.banner || '')}" placeholder="显示在首页活动条"></div>
          <div class="field full"><label>说明</label><textarea name="description" placeholder="活动规则说明">${esc(c.description || '')}</textarea></div>
          <div class="field"><label>优惠类型</label><select name="type">${option('percent', '百分比折扣', c.type || 'percent')}${option('fixed', '固定金额减免', c.type)}</select></div>
          <div class="field"><label>优惠值</label><input name="value" type="number" min="0" step="0.01" value="${c.type === 'fixed' ? (c.value / 100).toFixed(2) : c.value || ''}" placeholder="百分比 10 / 金额元"></div>
          <div class="field"><label>最低消费 / 元</label><input name="min_total" type="number" min="0" step="0.01" value="${c.min_total ? (c.min_total / 100).toFixed(2) : '0'}"></div>
          <div class="field"><label>状态</label><select name="status">${option('active', '进行中', c.status || 'active')}${option('disabled', '停用', c.status)}${option('ended', '已结束', c.status)}</select></div>
          <div class="field"><label>开始时间</label><input type="datetime-local" name="starts_at" value="${dateInput(c.starts_at)}"></div>
          <div class="field"><label>结束时间</label><input type="datetime-local" name="ends_at" value="${dateInput(c.ends_at)}"></div>
          <label class="inline-check full"><input type="checkbox" name="stackable" ${c.stackable ? 'checked' : ''}> 允许与其它活动叠加（当前实现仍取最优活动）</label>
        </div>
      </form>`,
      footer: `<span class="left">活动自动应用，无需客户输入代码</span><button class="btn btn-outline" data-drawer-close>取消</button><button class="btn btn-primary" type="submit" form="campaign-form">${campaign ? '保存' : '创建'}</button>`,
      onMount: (root) => {
        root.querySelector('#campaign-form').addEventListener('submit', async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const type = formValue(form, 'type');
          const payload = {
            name: formValue(form, 'name'),
            banner: formValue(form, 'banner'),
            description: formValue(form, 'description'),
            type,
            value: type === 'percent' ? Number(formValue(form, 'value') || 0) : Math.round(Number(formValue(form, 'value') || 0) * 100),
            min_total: Math.round(Number(formValue(form, 'min_total') || 0) * 100),
            starts_at: toIsoDate(formValue(form, 'starts_at')),
            ends_at: toIsoDate(formValue(form, 'ends_at')),
            stackable: checked(form, 'stackable'),
            status: formValue(form, 'status'),
          };
          try {
            if (campaign) await api(`/api/admin/campaigns/${campaign.id}`, { method: 'PUT', body: payload });
            else await api('/api/admin/campaigns', { method: 'POST', body: payload });
            toast(campaign ? '活动已更新' : '活动已创建', 'success');
            closeDrawer();
            await campaignsPage();
          } catch (error) {
            toast(error.message, 'error');
          }
        });
      },
    });
  };
  document.querySelector('[data-new-campaign]')?.addEventListener('click', () => openCampaign());
  document.querySelectorAll('[data-edit-campaign]').forEach((button) => button.addEventListener('click', () => openCampaign(campaigns.find((c) => String(c.id) === button.dataset.editCampaign))));
  document.querySelectorAll('[data-delete-campaign]').forEach((button) => button.addEventListener('click', () => {
    const campaign = campaigns.find((c) => String(c.id) === button.dataset.deleteCampaign);
    confirmAction({
      title: '删除活动',
      message: `确认删除活动「${campaign?.name}」？`,
      label: '删除',
      onConfirm: async () => {
        await api(`/api/admin/campaigns/${campaign.id}`, { method: 'DELETE' });
        toast('活动已删除', 'success');
        await campaignsPage();
      },
    });
  }));
}

/* ============================================================
   Templates
   ============================================================ */
async function templatesPage() {
  const params = new URLSearchParams(window.location.search);
  const tab = params.get('type') || 'site';
  const data = await api('/api/admin/templates');
  const templates = (data.templates || []).filter((t) => t.type === tab);
  const tabs = [['site', '站点模板'], ['email', '邮件模板'], ['sms', '短信模板'], ['machine', '机器预设']];
  let list = '';
  if (tab === 'site') {
    list = templates.map((template) => {
      const cfg = template.config || {};
      const active = cfg.layout === 'night' ? '夜间' : template.is_default ? '启用中' : '未启用';
      return `<div class="template-row">
        <div class="template-row-main"><div class="template-swatch" style="${cfg.layout === 'night' ? 'background:#111;color:#eee' : ''}">${esc((cfg.layout || 'mono').toUpperCase())}</div><div><h3>${esc(template.name)} ${template.is_default ? '<span class="tag tag-solid">当前</span>' : ''}</h3><p>${esc(cfg.hero_title || template.content || '')}</p><span class="tag" style="margin-top:5px">${esc(template.code)}</span></div></div>
        <div class="template-row-actions"><button class="btn btn-outline btn-sm" data-preview-template="${template.id}">预览</button><button class="btn btn-outline btn-sm" data-edit-template="${template.id}">编辑</button>${template.is_default ? '' : `<button class="btn btn-primary btn-sm" data-activate-template="${template.id}">启用</button>`}<button class="btn btn-ghost btn-sm" data-delete-template="${template.id}">删除</button></div>
      </div>`;
    }).join('');
    if (!list) list = empty('还没有站点模板');
  } else if (tab === 'machine') {
    list = templates.map((template) => `<div class="template-row">
      <div class="template-row-main"><div class="template-swatch">${icon('server', 15)}</div><div><h3>${esc(template.name)}</h3><p>${esc(template.config?.specs?.cpu || '')} · ${esc(template.config?.specs?.memory || '')} · ${esc(template.config?.specs?.disk || '')} · 库存 ${template.config?.stock ?? 0}</p><span class="tag" style="margin-top:5px">${esc(template.code)}</span></div></div>
      <div class="template-row-actions"><a class="btn btn-outline btn-sm" href="/admin/products?template=${template.id}">使用此预设</a><button class="btn btn-outline btn-sm" data-edit-template="${template.id}">编辑</button><button class="btn btn-ghost btn-sm" data-delete-template="${template.id}">删除</button></div>
    </div>`).join('');
    if (!list) list = empty('还没有机器预设');
  } else {
    list = `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>模板</th><th>代码</th><th>主题</th><th>状态</th><th>更新时间</th><th>操作</th></tr></thead><tbody>${templates.map((template) => `<tr>
      <td><span class="strong">${esc(template.name)}</span><span class="sub">${esc(template.content || '').slice(0, 70)}</span></td>
      <td class="num">${esc(template.code)}</td>
      <td>${esc(template.subject || '—')}</td>
      <td>${statusPill(template.status)}</td>
      <td class="num">${formatDate(template.updated_at)}</td>
      <td><div class="actions"><button data-edit-template="${template.id}">编辑</button><button class="danger" data-delete-template="${template.id}">删除</button></div></td>
    </tr>`).join('') || `<tr><td colspan="6">${empty('还没有模板')}</td></tr>`}</tbody></table></div>`;
  }
  setContent(`
    ${pageHead('模板中心', '站点主题决定前台视觉与首屏文案；邮件/短信模板用于订单与到期通知；机器预设用于快速新增机器。', `<button class="btn btn-primary" data-new-template="${tab}">${icon('plus', 13)} 新增模板</button>`, 'CONTENT / TEMPLATES')}
    <div class="admin-tabs">${tabs.map(([key, label]) => `<a class="admin-tab ${tab === key ? 'active' : ''}" href="/admin/templates?type=${key}">${label}</a>`).join('')}</div>
    <div class="panel">
      ${tab === 'email' || tab === 'sms' ? list : `<div class="template-list">${list}</div>`}
      <div class="panel-foot"><span>${templates.length} 个${tabs.find(([key]) => key === tab)?.[1] || '模板'}</span><span>模板变量：{{name}} {{order_no}} {{product_name}} {{total}} {{cycle}} {{expires_at}}</span></div>
    </div>
  `);

  const editTemplate = (template = null, type = tab) => {
    const t = template || { type, code: '', name: '', subject: '', content: '', config: {} };
    const config = t.config || {};
    let body = '';
    if (type === 'site') {
      body = `<form id="template-form">
        <div class="form-grid">
          <div class="field"><label>模板名称</label><input name="name" value="${esc(t.name || '')}" required></div>
          <div class="field"><label>模板标识</label><input name="code" value="${esc(t.code || '')}" placeholder="mono"></div>
          <div class="field"><label>布局</label><select name="layout">${option('mono', '纸面 · 细线留白', config.layout || 'mono')}${option('compact', '目录 · 紧凑', config.layout)}${option('night', '夜间 · 深色', config.layout)}</select></div>
          <div class="field"><label>强调色</label><input name="accent" value="${esc(config.accent || '#1e40af')}" placeholder="#1e40af"></div>
          <div class="field full"><label>首屏眉标</label><input name="hero_eyebrow" value="${esc(config.hero_eyebrow || '')}" placeholder="HENGSHU CLOUD / IDC COMMERCE"></div>
          <div class="field full"><label>首屏标题</label><input name="hero_title" value="${esc(config.hero_title || '')}" placeholder="卖服务器，先把账算清楚。"></div>
          <div class="field full"><label>首屏说明</label><textarea name="hero_desc">${esc(config.hero_desc || '')}</textarea></div>
          <div class="field full"><label>底部注脚</label><input name="hero_note" value="${esc(config.hero_note || '')}"></div>
          <div class="field full"><label>模板说明</label><textarea name="content">${esc(t.content || '')}</textarea></div>
        </div>
      </form>`;
    } else if (type === 'machine') {
      body = `<form id="template-form">
        <div class="form-grid">
          <div class="field"><label>预设名称</label><input name="name" value="${esc(t.name || '')}" required></div>
          <div class="field"><label>预设标识</label><input name="code" value="${esc(t.code || '')}" placeholder="cloud-starter"></div>
          <div class="field full"><label>预设配置 JSON</label><textarea name="config_json" style="min-height:300px;font-family:var(--mono);font-size:10px">${esc(JSON.stringify(config, null, 2))}</textarea><span class="help">结构：kind / specs / allow_config / config / cycles / stock。保存后在新增机器页面可载入。</span></div>
        </div>
      </form>`;
    } else {
      body = `<form id="template-form">
        <div class="form-grid">
          <div class="field"><label>模板名称</label><input name="name" value="${esc(t.name || '')}" required></div>
          <div class="field"><label>模板标识</label><input name="code" value="${esc(t.code || '')}" placeholder="order_paid"></div>
          ${type === 'email' ? `<div class="field full"><label>邮件主题</label><input name="subject" value="${esc(t.subject || '')}" placeholder="衡枢IDC · 订单 {{order_no}} 已支付"></div>` : ''}
          <div class="field full"><label>${type === 'email' ? 'HTML 内容' : '短信内容'}</label><textarea name="content" style="min-height:220px;font-family:var(--mono);font-size:10px">${esc(t.content || '')}</textarea><span class="help">可用变量：{{name}} {{order_no}} {{product_name}} {{total}} {{cycle}} {{expires_at}}</span></div>
          <div class="field"><label>状态</label><select name="status">${option('active', '启用', t.status || 'active')}${option('disabled', '停用', t.status)}</select></div>
        </div>
      </form>`;
    }
    openDrawer({
      title: template ? '编辑模板' : '新增模板',
      subtitle: type === 'site' ? '站点模板启用后立即影响前台' : type === 'machine' ? '机器预设用于快速填充新增机器表单' : '通知模板保存后在发送时渲染变量',
      width: 640,
      body,
      footer: `<span class="left">${type === 'site' ? '启用后前台立即更新' : ''}</span><button class="btn btn-outline" data-drawer-close>取消</button><button class="btn btn-primary" type="submit" form="template-form">${template ? '保存' : '创建'}</button>`,
      onMount: (root) => {
        root.querySelector('#template-form').addEventListener('submit', async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          let payload;
          if (type === 'site') {
            payload = {
              type: 'site',
              name: formValue(form, 'name'),
              code: formValue(form, 'code'),
              content: formValue(form, 'content'),
              config: {
                layout: formValue(form, 'layout'),
                accent: formValue(form, 'accent'),
                hero_eyebrow: formValue(form, 'hero_eyebrow'),
                hero_title: formValue(form, 'hero_title'),
                hero_desc: formValue(form, 'hero_desc'),
                hero_note: formValue(form, 'hero_note'),
                show_ops: true,
                density: formValue(form, 'layout') === 'compact' ? 'compact' : 'comfortable',
              },
              status: 'active',
            };
          } else if (type === 'machine') {
            let config;
            try {
              config = JSON.parse(formValue(form, 'config_json'));
            } catch {
              return toast('机器预设 JSON 格式不正确', 'error');
            }
            payload = { type: 'machine', name: formValue(form, 'name'), code: formValue(form, 'code'), config, status: 'active' };
          } else {
            payload = {
              type,
              name: formValue(form, 'name'),
              code: formValue(form, 'code'),
              subject: type === 'email' ? formValue(form, 'subject') : '',
              content: formValue(form, 'content'),
              status: formValue(form, 'status'),
            };
          }
          try {
            if (template) await api(`/api/admin/templates/${template.id}`, { method: 'PUT', body: payload });
            else await api('/api/admin/templates', { method: 'POST', body: payload });
            toast(template ? '模板已更新' : '模板已创建', 'success');
            closeDrawer();
            await templatesPage();
          } catch (error) {
            toast(error.message, 'error');
          }
        });
      },
    });
  };

  document.querySelector('[data-new-template]')?.addEventListener('click', () => editTemplate(null, tab));
  document.querySelectorAll('[data-edit-template]').forEach((button) => button.addEventListener('click', () => editTemplate(templates.find((t) => String(t.id) === button.dataset.editTemplate), tab)));
  document.querySelectorAll('[data-delete-template]').forEach((button) => button.addEventListener('click', () => {
    const template = templates.find((t) => String(t.id) === button.dataset.deleteTemplate);
    confirmAction({
      title: '删除模板',
      message: `确认删除模板「${template?.name}」？正在使用的模板不能删除。`,
      label: '删除',
      onConfirm: async () => {
        await api(`/api/admin/templates/${template.id}`, { method: 'DELETE' });
        toast('模板已删除', 'success');
        await templatesPage();
      },
    });
  }));
  document.querySelectorAll('[data-activate-template]').forEach((button) => button.addEventListener('click', async () => {
    try {
      await api(`/api/admin/templates/${button.dataset.activateTemplate}/activate`, { method: 'POST' });
      toast('站点模板已启用，前台已更新', 'success');
      await loadBootstrap({ force: true });
      await templatesPage();
    } catch (error) {
      toast(error.message, 'error');
    }
  }));
  document.querySelectorAll('[data-preview-template]').forEach((button) => button.addEventListener('click', () => {
    const template = templates.find((t) => String(t.id) === button.dataset.previewTemplate);
    const cfg = template.config || {};
    openDrawer({
      title: `模板预览 · ${template.name}`,
      subtitle: '仅预览首屏文案与色彩，实际前台包含机器列表与页脚',
      width: 680,
      body: `<div class="template-preview" style="${cfg.layout === 'night' ? 'background:#111;color:#e9e9e4;border-color:#333' : ''}">
        <div class="eyebrow" style="color:${esc(cfg.accent || '#1e40af')}">${esc(cfg.hero_eyebrow || '')}</div>
        <h4>${esc(cfg.hero_title || '')}</h4>
        <p style="color:${cfg.layout === 'night' ? '#9b9b94' : '#6e6e68'}">${esc(cfg.hero_desc || '')}</p>
        <div style="display:flex;gap:8px;margin-top:12px"><span class="btn btn-primary btn-sm">选择机器</span><span class="btn btn-outline btn-sm">查看状态</span></div>
        <div style="margin-top:16px;border-top:1px solid ${cfg.layout === 'night' ? '#333' : '#e2e2dc'};padding-top:10px;font-family:var(--mono);font-size:8px;color:#888">${esc(cfg.hero_note || '')}</div>
      </div>`,
      footer: `<button class="btn btn-outline" data-drawer-close>关闭</button>${template.is_default ? '' : `<button class="btn btn-primary" data-activate-in-preview="${template.id}">启用此模板</button>`}`,
      onMount: (root) => {
        root.querySelector('[data-activate-in-preview]')?.addEventListener('click', async () => {
          try {
            await api(`/api/admin/templates/${template.id}/activate`, { method: 'POST' });
            await loadBootstrap({ force: true });
            closeDrawer();
            toast('站点模板已启用', 'success');
            await templatesPage();
          } catch (error) {
            toast(error.message, 'error');
          }
        });
      },
    });
  }));
}

/* ============================================================
   Notifications
   ============================================================ */
async function notificationsPage() {
  const data = await api('/api/admin/notifications');
  const config = data.config;
  const logs = data.notifications || [];
  const providerOptions = [
    ['resend', 'Resend API'],
    ['sendgrid', 'SendGrid API'],
    ['mailgun', 'Mailgun API'],
  ];
  const logRows = logs.map((log) => `<tr>
    <td>${statusPill(log.status)}</td>
    <td><span class="tag">${log.channel === 'email' ? '邮件' : '短信'}</span></td>
    <td class="num">${esc(log.recipient)}</td>
    <td>${esc(log.subject || log.template_code || '—')}<span class="sub">${esc(log.error || log.provider || '')}</span></td>
    <td class="num">${formatDate(log.created_at)}</td>
    <td class="num">${esc(log.related_order || '—')}</td>
  </tr>`).join('');
  setContent(`
    ${pageHead('通知设置', '订单支付、到期提醒与注册欢迎均通过这里的邮件 / 短信通道发送。', `<a href="/admin/templates?type=email" class="btn btn-outline">编辑通知模板</a>`, 'SYSTEM / NOTIFICATIONS')}
    <div class="notice-box info">${icon('mail', 14)}<div>邮件通过 Resend / SendGrid / Mailgun 的 HTTP API 发送；短信通过通用 HTTP 接口发送。密钥只保存在 D1，后台不回显。</div></div>
    <form id="notify-settings-form">
      <div class="settings-grid">
        <section class="settings-card">
          <div class="panel-head"><h2>邮件通道</h2><span>EMAIL</span><label class="switch">启用<input type="checkbox" name="email_enabled" ${config.email_enabled ? 'checked' : ''}><span class="track"></span></label></div>
          <div class="panel-body">
            <div class="field-grid">
              <div class="field"><label>服务商</label><select name="email_provider">${providerOptions.map(([key, label]) => option(key, label, config.email_provider)).join('')}</select></div>
              <div class="field"><label>发件人名称</label><input name="email_from_name" value="${esc(config.email_from_name)}" placeholder="衡枢IDC"></div>
              <div class="field full"><label>发件邮箱</label><input name="email_from" value="${esc(config.email_from)}" placeholder="no-reply@hengshu.cn"></div>
              <div class="field full"><label>API Key ${config.email_api_key_set ? '（已保存）' : ''}</label><input name="email_api_key" type="password" placeholder="${config.email_api_key_set ? '已保存，留空不修改' : '粘贴平台 API Key'}"><span class="help">Resend / SendGrid / Mailgun 的 API Key。</span></div>
              <div class="field full"><label>Mailgun 域名</label><input name="email_api_domain" value="${esc(config.email_api_domain)}" placeholder="mg.example.com"></div>
            </div>
          </div>
        </section>
        <section class="settings-card">
          <div class="panel-head"><h2>短信通道</h2><span>SMS</span><label class="switch">启用<input type="checkbox" name="sms_enabled" ${config.sms_enabled ? 'checked' : ''}><span class="track"></span></label></div>
          <div class="panel-body">
            <div class="field-grid">
              <div class="field full"><label>平台类型</label><select name="sms_provider">${option('http', '通用 HTTP 接口', config.sms_provider)}</select></div>
              <div class="field full"><label>接口地址</label><input name="sms_api_url" value="${esc(config.sms_api_url)}" placeholder="https://sms.example.com/api/send"></div>
              <div class="field"><label>API Key ${config.sms_api_key_set ? '（已保存）' : ''}</label><input name="sms_api_key" type="password" placeholder="${config.sms_api_key_set ? '已保存，留空不修改' : 'Bearer Token'}"></div>
              <div class="field"><label>短信签名</label><input name="sms_sign" value="${esc(config.sms_sign)}" placeholder="衡枢IDC"></div>
            </div>
            <div class="notice-box" style="margin:12px 0 0">${icon('activity', 13)}<div>接口以 POST JSON 调用，字段：phone / mobile / content / sign。请求头 Authorization: Bearer API Key。</div></div>
          </div>
        </section>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin:16px 0 24px"><button class="btn btn-primary" type="submit">保存通知设置</button></div>
    </form>
    <div class="admin-grid admin-grid-equal">
      <section class="panel">
        <div class="panel-head"><h2>发送测试邮件</h2><span>TEST EMAIL</span></div>
        <div class="panel-body">
          <form id="test-email-form" class="form-grid">
            <div class="field full"><label>收件邮箱</label><input name="recipient" type="email" placeholder="you@example.com" required></div>
            <button class="btn btn-outline" type="submit" style="justify-self:start">发送测试邮件</button>
          </form>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>发送测试短信</h2><span>TEST SMS</span></div>
        <div class="panel-body">
          <form id="test-sms-form" class="form-grid">
            <div class="field full"><label>手机号</label><input name="recipient" placeholder="13800000000" required></div>
            <button class="btn btn-outline" type="submit" style="justify-self:start">发送测试短信</button>
          </form>
        </div>
      </section>
    </div>
    <section class="panel" style="margin-top:18px">
      <div class="panel-head"><h2>发送记录</h2><span>LAST 100</span></div>
      <div class="data-table-wrap"><table class="data-table"><thead><tr><th>状态</th><th>通道</th><th>收件人</th><th>主题 / 错误</th><th>时间</th><th>订单</th></tr></thead><tbody>${logRows || `<tr><td colspan="6">${empty('还没有发送记录')}</td></tr>`}</tbody></table></div>
    </section>
  `);
  document.getElementById('notify-settings-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = '保存中…';
    const payload = {
      email_enabled: checked(form, 'email_enabled'),
      email_provider: formValue(form, 'email_provider'),
      email_from_name: formValue(form, 'email_from_name'),
      email_from: formValue(form, 'email_from'),
      email_api_key: formValue(form, 'email_api_key'),
      email_api_domain: formValue(form, 'email_api_domain'),
      sms_enabled: checked(form, 'sms_enabled'),
      sms_provider: formValue(form, 'sms_provider'),
      sms_api_url: formValue(form, 'sms_api_url'),
      sms_api_key: formValue(form, 'sms_api_key'),
      sms_sign: formValue(form, 'sms_sign'),
    };
    try {
      await api('/api/admin/settings', { method: 'PUT', body: payload });
      toast('通知设置已保存', 'success');
      await notificationsPage();
    } catch (error) {
      toast(error.message, 'error');
      button.disabled = false;
      button.textContent = '保存通知设置';
    }
  });
  document.getElementById('test-email-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('button');
    button.disabled = true;
    try {
      await api('/api/admin/notifications/test', { method: 'POST', body: { channel: 'email', recipient: new FormData(event.currentTarget).get('recipient') } });
      toast('测试邮件已发送', 'success');
      await notificationsPage();
    } catch (error) {
      toast(error.message, 'error');
      button.disabled = false;
    }
  });
  document.getElementById('test-sms-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('button');
    button.disabled = true;
    try {
      await api('/api/admin/notifications/test', { method: 'POST', body: { channel: 'sms', recipient: new FormData(event.currentTarget).get('recipient') } });
      toast('测试短信已发送', 'success');
      await notificationsPage();
    } catch (error) {
      toast(error.message, 'error');
      button.disabled = false;
    }
  });
}

/* ============================================================
   Suppliers
   ============================================================ */
async function suppliersPage() {
  const data = await api('/api/admin/suppliers');
  const suppliers = data.suppliers || [];
  const direction = new URLSearchParams(window.location.search).get('direction') || 'upstream';
  const filtered = suppliers.filter((s) => s.direction === direction);
  const cards = filtered.map((supplier) => `
    <div class="connector-card">
      <div class="connector-head">
        <div><h3>${esc(supplier.name)} ${supplier.type === 'mofang' ? '<span class="tag tag-accent">魔方财务</span>' : '<span class="tag">自定义</span>'}</h3><p>${esc(supplier.base_url || '未配置接口地址')} · ${esc(supplier.username || '未配置账号')}</p></div>
        ${statusPill(supplier.status)}
      </div>
      <div class="connector-meta">
        <div>类型<strong>${supplier.type === 'mofang' ? 'Mofang Finance' : 'Custom HTTP'}</strong></div>
        <div>自动交付<strong>${supplier.auto_provision ? '已开启' : '手动'}</strong></div>
        <div>加价<strong>${supplier.markup_percent}%</strong></div>
        <div>关联机器<strong>${supplier.linked_products}</strong></div>
        <div>已同步商品<strong>${supplier.product_count}</strong></div>
        <div>余额<strong>${money(supplier.balance_cents)}</strong></div>
        <div>最近测试<strong>${supplier.last_test_at ? formatDate(supplier.last_test_at) : '从未'}</strong></div>
      </div>
      <div class="connector-actions">
        <span class="tag">${supplier.direction === 'upstream' ? '上游供应商' : '下游代理'}</span>
        <button class="btn btn-outline btn-sm" data-test-supplier="${supplier.id}">${icon('activity', 12)} 测试连接</button>
        <button class="btn btn-outline btn-sm" data-sync-supplier="${supplier.id}">${icon('refresh', 12)} 同步商品</button>
        <button class="btn btn-outline btn-sm" data-edit-supplier="${supplier.id}">编辑</button>
        <button class="btn btn-ghost btn-sm" data-delete-supplier="${supplier.id}">删除</button>
      </div>
    </div>
  `).join('');
  setContent(`
    ${pageHead('上下游配置', '上游用于采购与自动交付，下游用于代理结算。支持魔方财务接口与自定义 HTTP 接口。', `<button class="btn btn-primary" data-new-supplier="${direction}">${icon('plus', 13)} 新增供应商</button>`, 'INTEGRATIONS / SUPPLY CHAIN')}
    <div class="admin-tabs"><a class="admin-tab ${direction === 'upstream' ? 'active' : ''}" href="/admin/suppliers?direction=upstream">上游供应商 ${suppliers.filter((s) => s.direction === 'upstream').length}</a><a class="admin-tab ${direction === 'downstream' ? 'active' : ''}" href="/admin/suppliers?direction=downstream">下游代理 ${suppliers.filter((s) => s.direction === 'downstream').length}</a></div>
    <div class="notice-box info">${icon('plug', 14)}<div>魔方财务对接：填写上游地址、用户名与 API 密钥，商品接口路径默认 <code>/api/v1/products</code>，订单推送默认 <code>/api/v1/orders</code>。若上游版本不同，可在编辑 → 高级配置中修改路径。同步与推送会真实发起网络请求。</div></div>
    <div>${cards || empty('没有供应商配置', '点击右上角添加上游或下游。')}</div>
  `);

  const openSupplier = (supplier = null, newDirection = direction) => {
    const s = supplier || { direction: newDirection, type: 'mofang', status: 'active', auto_provision: 0 };
    openDrawer({
      title: supplier ? '编辑供应商' : '新增供应商',
      subtitle: '支持魔方财务系统与自定义 HTTP 接口',
      width: 620,
      body: `<form id="supplier-form">
        <div class="form-grid">
          <div class="field full"><label>名称 <span class="req">*</span></label><input name="name" value="${esc(s.name || '')}" placeholder="如：魔方财务 · 香港资源池" required></div>
          <div class="field"><label>方向</label><select name="direction">${option('upstream', '上游供应商', s.direction)}${option('downstream', '下游代理', s.direction)}</select></div>
          <div class="field"><label>接口类型</label><select name="type">${option('mofang', '魔方财务系统', s.type)}${option('custom', '自定义 HTTP', s.type)}</select></div>
          <div class="field full"><label>接口地址</label><input name="base_url" value="${esc(s.base_url || '')}" placeholder="https://upstream.example.com"></div>
          <div class="field"><label>用户名 / 账号</label><input name="username" value="${esc(s.username || '')}" placeholder="上游注册邮箱"></div>
          <div class="field"><label>API 密钥 ${s.api_key_set ? '（已保存）' : ''}</label><input name="api_key" type="password" placeholder="${s.api_key_set ? '已保存，留空不修改' : 'API Key'}"></div>
          <div class="field"><label>API Secret</label><input name="api_secret" type="password" placeholder="${s.api_secret_set ? '已保存，留空不修改' : '可选'}"></div>
          <div class="field"><label>账户余额 / 元</label><input name="balance" type="number" min="0" step="0.01" value="${(s.balance_cents || 0) / 100}"></div>
          <div class="field"><label>加价比例 / %</label><input name="markup_percent" type="number" min="0" step="0.1" value="${s.markup_percent ?? 0}"></div>
          <div class="field"><label>状态</label><select name="status">${option('active', '启用', s.status)}${option('disabled', '停用', s.status)}</select></div>
          <label class="inline-check"><input type="checkbox" name="auto_provision" ${s.auto_provision ? 'checked' : ''}> 付款后自动推送上游</label>
          <div class="field full"><label>高级配置 JSON</label><textarea name="config_json" style="font-family:var(--mono);font-size:10px;min-height:110px">${esc(JSON.stringify(s.config || {}, null, 2))}</textarea><span class="help">可用字段：product_path / order_path / test_path / timeout。留空使用默认路径。</span></div>
        </div>
      </form>`,
      footer: `<span class="left">密钥仅用于服务端请求，不返回给前台</span><button class="btn btn-outline" data-drawer-close>取消</button><button class="btn btn-primary" type="submit" form="supplier-form">${supplier ? '保存' : '创建'}</button>`,
      onMount: (root) => {
        root.querySelector('#supplier-form').addEventListener('submit', async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          let config;
          try {
            config = formValue(form, 'config_json').trim() ? JSON.parse(formValue(form, 'config_json')) : {};
          } catch {
            return toast('高级配置 JSON 格式不正确', 'error');
          }
          const payload = {
            name: formValue(form, 'name'),
            direction: formValue(form, 'direction'),
            type: formValue(form, 'type'),
            base_url: formValue(form, 'base_url'),
            username: formValue(form, 'username'),
            api_key: formValue(form, 'api_key'),
            api_secret: formValue(form, 'api_secret'),
            auto_provision: checked(form, 'auto_provision'),
            markup_percent: Number(formValue(form, 'markup_percent') || 0),
            status: formValue(form, 'status'),
            balance_cents: Math.round(Number(formValue(form, 'balance') || 0) * 100),
            config,
          };
          try {
            if (supplier) await api(`/api/admin/suppliers/${supplier.id}`, { method: 'PUT', body: payload });
            else await api('/api/admin/suppliers', { method: 'POST', body: payload });
            toast(supplier ? '供应商已更新' : '供应商已创建', 'success');
            closeDrawer();
            await suppliersPage();
          } catch (error) {
            toast(error.message, 'error');
          }
        });
      },
    });
  };

  document.querySelector('[data-new-supplier]')?.addEventListener('click', () => openSupplier());
  document.querySelectorAll('[data-edit-supplier]').forEach((button) => button.addEventListener('click', () => openSupplier(suppliers.find((s) => String(s.id) === button.dataset.editSupplier))));
  document.querySelectorAll('[data-test-supplier]').forEach((button) => button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = '测试中…';
    try {
      const result = await api(`/api/admin/suppliers/${button.dataset.testSupplier}/test`, { method: 'POST' });
      toast(result.result.message, result.result.reachable ? 'success' : 'error');
      await suppliersPage();
    } catch (error) {
      toast(error.message, 'error');
      button.disabled = false;
      button.textContent = '测试连接';
    }
  }));
  document.querySelectorAll('[data-sync-supplier]').forEach((button) => button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = '同步中…';
    try {
      const result = await api(`/api/admin/suppliers/${button.dataset.syncSupplier}/sync`, { method: 'POST' });
      toast(result.result.message, 'success');
      await suppliersPage();
    } catch (error) {
      toast(error.message, 'error');
      button.disabled = false;
      button.textContent = '同步商品';
    }
  }));
  document.querySelectorAll('[data-delete-supplier]').forEach((button) => button.addEventListener('click', () => {
    const supplier = suppliers.find((s) => String(s.id) === button.dataset.deleteSupplier);
    confirmAction({
      title: '删除供应商',
      message: `确认删除「${supplier?.name}」？仍有机器绑定该供应商时不能删除。`,
      label: '删除',
      onConfirm: async () => {
        await api(`/api/admin/suppliers/${supplier.id}`, { method: 'DELETE' });
        toast('供应商已删除', 'success');
        await suppliersPage();
      },
    });
  }));
}

/* ============================================================
   Payment channels
   ============================================================ */
const PAYMENT_TYPE_LABEL = { demo: '演示支付', yipay: '易支付', official: '官方接口', mpay: 'MPay' };

async function paymentsPage() {
  const data = await api('/api/admin/payments');
  const channels = data.channels || [];
  const rows = channels.map((channel) => `
    <tr>
      <td><span class="strong">${esc(channel.name)}</span><div class="mono" style="color:var(--muted);font-size:10px">${esc(channel.code)}</div></td>
      <td><span class="tag ${channel.type === 'demo' ? '' : 'tag-accent'}">${PAYMENT_TYPE_LABEL[channel.type] || channel.type}</span></td>
      <td class="mono" style="max-width:260px;white-space:normal">${esc(channel.config?.gateway_url || '—')}</td>
      <td>${channel.enabled ? '<span class="status-pill success">启用</span>' : '<span class="status-pill">停用</span>'}</td>
      <td class="num">${channel.sort || 0}</td>
      <td><div class="actions"><button data-test-payment="${channel.id}">检测配置</button><button data-edit-payment="${channel.id}">编辑</button><button data-delete-payment="${channel.id}">删除</button></div></td>
    </tr>
  `).join('');
  setContent(`
    ${pageHead('支付接口', '在后台配置易支付、官方接口与 MPay，不需要改代码。启用后会出现在前台结算页。', `<button class="btn btn-primary" data-new-payment>${icon('plus', 13)} 添加支付接口</button>`, 'PAYMENTS / GATEWAYS')}
    <div class="notice-box info">${icon('key', 14)}<div>易支付常用字段：接口地址、商户 PID、商户密钥、支付类型（支付宝/微信）。官方接口：网关地址、AppID、商户私钥、平台公钥，按 JSON 网关转发。MPay：网关地址、商户号、API Key、签名方式。演示支付只用于本地体验，不会产生真实扣款。</div></div>
    <div class="panel">
      <div class="data-table-wrap"><table class="data-table"><thead><tr><th>接口</th><th>类型</th><th>网关</th><th>状态</th><th>排序</th><th>操作</th></tr></thead><tbody>
        ${rows || `<tr><td colspan="6">${empty('还没有支付接口', '点击右上角添加易支付、官方接口或 MPay。')}</td></tr>`}
      </tbody></table></div>
      <div class="panel-foot"><span>${channels.length} 个支付接口</span><span>PAYMENT CHANNELS</span></div>
    </div>
    <div class="notice-box">${icon('warning', 14)}<div>支付回调地址由系统自动生成：<code>/api/payments/notify/接口标识</code>。在易支付 / MPay 后台把异步通知地址填成这个地址；官方接口的 notify_url 也会自动带上。</div></div>
  `);

  const openPayment = (channel = null) => {
    const c = channel || { type: 'yipay', name: '', code: '', enabled: false, sort: 0, config: {} };
    const config = c.config || {};
    openDrawer({
      title: channel ? '编辑支付接口' : '添加支付接口',
      subtitle: '配置保存在 D1，前台结算页会自动读取启用项',
      width: 680,
      body: `<form id="payment-form">
        <div class="form-grid">
          <div class="field"><label>名称 <span class="req">*</span></label><input name="name" value="${esc(c.name || '')}" placeholder="如：易支付 · 支付宝" required></div>
          <div class="field"><label>接口标识</label><input name="code" value="${esc(c.code || '')}" placeholder="留空自动生成，如 yipay"></div>
          <div class="field"><label>接口类型</label><select name="type">${option('yipay', '易支付', c.type)}${option('official', '官方接口', c.type)}${option('mpay', 'MPay', c.type)}${option('demo', '演示支付', c.type)}</select></div>
          <div class="field"><label>状态</label><label class="inline-check" style="margin-top:8px"><input type="checkbox" name="enabled" ${c.enabled ? 'checked' : ''}> 启用</label></div>
          <div class="field"><label>排序</label><input name="sort" type="number" value="${c.sort || 0}"></div>
          <div class="field full"><label>网关 / 接口地址</label><input name="gateway_url" value="${esc(config.gateway_url || '')}" placeholder="https://pay.example.com/submit.php"></div>
          <div class="field"><label>商户号 / PID</label><input name="merchant_id" value="${esc(config.merchant_id || '')}" placeholder="易支付 PID / MPay 商户号"></div>
          <div class="field"><label>App ID</label><input name="app_id" value="${esc(config.app_id || '')}" placeholder="官方接口 AppID"></div>
          <div class="field"><label>API Key / 商户密钥</label><input name="api_key" type="password" value="${esc(config.api_key || '')}" placeholder="易支付 / MPay 密钥"></div>
          <div class="field"><label>支付类型</label><select name="pay_type">${option('alipay', '支付宝', config.pay_type)}${option('wxpay', '微信支付', config.pay_type)}</select></div>
          <div class="field"><label>签名方式</label><select name="sign_type">${option('MD5', 'MD5', config.sign_type)}${option('SHA256', 'HMAC-SHA256', config.sign_type)}</select></div>
          <div class="field"><label>站点名称</label><input name="sitename" value="${esc(config.sitename || '衡枢IDC')}" placeholder="易支付 sitename"></div>
          <div class="field"><label>请求方式</label><select name="method">${option('POST', 'POST JSON', config.method)}${option('GET', 'GET 跳转', config.method)}</select></div>
          <div class="field full"><label>官方接口商户私钥（PKCS#8 PEM）</label><textarea name="private_key" style="font-family:var(--mono);font-size:10px;min-height:90px" placeholder="-----BEGIN PRIVATE KEY-----">${esc(config.private_key || '')}</textarea></div>
          <div class="field full"><label>官方接口平台公钥（SPKI PEM）</label><textarea name="public_key" style="font-family:var(--mono);font-size:10px;min-height:90px" placeholder="-----BEGIN PUBLIC KEY-----">${esc(config.public_key || '')}</textarea></div>
        </div>
      </form>`,
      footer: `<span class="left">密钥仅后台可见，前台只返回接口名称</span><button class="btn btn-outline" data-drawer-close>取消</button><button class="btn btn-primary" type="submit" form="payment-form">${channel ? '保存' : '创建'}</button>`,
      onMount: (root) => {
        root.querySelector('#payment-form').addEventListener('submit', async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const payload = {
            name: formValue(form, 'name'),
            code: formValue(form, 'code'),
            type: formValue(form, 'type'),
            enabled: checked(form, 'enabled'),
            sort: Number(formValue(form, 'sort') || 0),
            config: {
              gateway_url: formValue(form, 'gateway_url'),
              merchant_id: formValue(form, 'merchant_id'),
              app_id: formValue(form, 'app_id'),
              api_key: formValue(form, 'api_key'),
              pay_type: formValue(form, 'pay_type'),
              sign_type: formValue(form, 'sign_type'),
              sitename: formValue(form, 'sitename'),
              method: formValue(form, 'method'),
              private_key: formValue(form, 'private_key'),
              public_key: formValue(form, 'public_key'),
            },
          };
          try {
            if (channel) await api(`/api/admin/payments/${channel.id}`, { method: 'PUT', body: payload });
            else await api('/api/admin/payments', { method: 'POST', body: payload });
            toast(channel ? '支付接口已更新' : '支付接口已创建', 'success');
            closeDrawer();
            await paymentsPage();
          } catch (error) {
            toast(error.message, 'error');
          }
        });
      },
    });
  };

  document.querySelector('[data-new-payment]')?.addEventListener('click', () => openPayment());
  document.querySelectorAll('[data-edit-payment]').forEach((button) => button.addEventListener('click', () => openPayment(channels.find((c) => String(c.id) === button.dataset.editPayment))));
  document.querySelectorAll('[data-test-payment]').forEach((button) => button.addEventListener('click', async () => {
    try {
      const result = await api(`/api/admin/payments/${button.dataset.testPayment}/test`, { method: 'POST' });
      toast(`配置可用：${PAYMENT_TYPE_LABEL[result.type] || result.type}`, 'success');
    } catch (error) {
      toast(error.message, 'error');
    }
  }));
  document.querySelectorAll('[data-delete-payment]').forEach((button) => button.addEventListener('click', () => {
    const channel = channels.find((c) => String(c.id) === button.dataset.deletePayment);
    confirmAction({
      title: '删除支付接口',
      message: `确认删除「${channel?.name}」？已创建订单不受影响。`,
      label: '删除',
      onConfirm: async () => {
        await api(`/api/admin/payments/${channel.id}`, { method: 'DELETE' });
        toast('支付接口已删除', 'success');
        await paymentsPage();
      },
    });
  }));
}

/* ============================================================
   Domains
   ============================================================ */
async function domainsAdminPage() {
  const data = await api('/api/admin/domains');
  const zones = data.zones || [];
  const rows = zones.map((z) => `
    <tr>
      <td><span class="strong">${esc(z.zone)}</span><div class="mono" style="color:var(--muted);font-size:10px">${esc(z.name)}</div></td>
      <td class="num">${money(z.price_cents)}<span class="sub">/ ${z.years} 年</span></td>
      <td class="num">${z.stock}</td>
      <td>${z.cf_zone_id && z.cf_api_token && z.dns_content ? '<span class="status-pill success">CF 已配置</span>' : '<span class="status-pill warning">未配置 CF API</span>'}</td>
      <td>${statusPill(z.status)}</td>
      <td><div class="actions"><button data-edit-domain="${z.id}">编辑</button><button data-delete-domain="${z.id}">删除</button></div></td>
    </tr>`).join('');
  setContent(`
    ${pageHead('二级域名', '配置可售卖的后缀、价格和库存。前台客户输入前缀后即可注册。', `<button class="btn btn-primary" data-new-domain>${icon('plus', 13)} 新增后缀</button>`, 'DOMAINS / SUBDOMAIN')}
    <div class="notice-box info">${icon('globe', 14)}<div>当前按年售卖；客户提交前缀后通过 Cloudflare API 自动创建 DNS 解析，并生成订单和发票。已注册 ${data.registrations || 0} 个二级域名。</div></div>
    <div class="panel"><div class="data-table-wrap"><table class="data-table"><thead><tr><th>后缀</th><th>价格</th><th>库存</th><th>CF API</th><th>状态</th><th>操作</th></tr></thead><tbody>
      ${rows || `<tr><td colspan="6">${empty('还没有可售后缀', '点击右上角添加一个二级域名后缀。')}</td></tr>`}
    </tbody></table></div><div class="panel-foot"><span>${zones.length} 个后缀</span><span>SUBDOMAIN</span></div></div>
  `);
  const openZone = (zone = null) => {
    const z = zone || { zone: '', name: '', price_cents: 4900, years: 1, stock: 100, status: 'active', description: '', sort: 0 };
    openDrawer({
      title: zone ? '编辑域名后缀' : '新增域名后缀',
      subtitle: '客户注册时拼接到前缀后面',
      onMount: undefined,
      body: `<form id="domain-zone-form"><div class="form-grid">
        <div class="field full"><label>后缀 <span class="req">*</span></label><input name="zone" value="${esc(z.zone)}" placeholder="ccwu.cc" required></div>
        <div class="field"><label>展示名称</label><input name="name" value="${esc(z.name)}" placeholder="ccwu.cc 二级域名"></div>
        <div class="field"><label>价格 / 元</label><input name="price" type="number" min="0" step="0.01" value="${(z.price_cents / 100).toFixed(2)}"></div>
        <div class="field"><label>年限</label><input name="years" type="number" min="1" value="${z.years}"></div>
        <div class="field"><label>库存</label><input name="stock" type="number" min="0" value="${z.stock}"></div>
        <div class="field"><label>状态</label><select name="status">${option('active', '启用', z.status)}${option('disabled', '停用', z.status)}</select></div>
        <div class="field"><label>排序</label><input name="sort" type="number" value="${z.sort}"></div>
        <div class="form-section-title full">CLOUDFLARE DNS / 自动解析</div>
        <div class="field"><label>Zone ID</label><input name="cf_zone_id" value="${esc(z.cf_zone_id || '')}" placeholder="Cloudflare Zone ID"></div>
        <div class="field"><label>API Token</label><input name="cf_api_token" type="password" value="${esc(z.cf_api_token || '')}" placeholder="Zone.DNS Edit 权限"></div>
        <div class="field"><label>记录类型</label><select name="dns_type">${option('A', 'A', z.dns_type)}${option('AAAA', 'AAAA', z.dns_type)}${option('CNAME', 'CNAME', z.dns_type)}</select></div>
        <div class="field"><label>解析目标</label><input name="dns_content" value="${esc(z.dns_content || '')}" placeholder="服务器 IP 或 CNAME 目标"></div>
        <label class="inline-check full"><input type="checkbox" name="dns_proxied" ${z.dns_proxied ? 'checked' : ''}> 开启 Cloudflare 代理</label>
        <div class="field full"><label>说明</label><textarea name="description">${esc(z.description || '')}</textarea></div>
      </div></form>`,
      footer: '<button class="btn btn-outline" data-drawer-close>取消</button><button class="btn btn-primary" type="submit" form="domain-zone-form">保存</button>',
      onMount: (root) => {
        root.querySelector('#domain-zone-form').addEventListener('submit', async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const payload = { zone: formValue(form, 'zone'), name: formValue(form, 'name'), price_cents: Math.round(Number(formValue(form, 'price') || 0) * 100), years: Number(formValue(form, 'years') || 1), stock: Number(formValue(form, 'stock') || 0), status: formValue(form, 'status'), description: formValue(form, 'description'), sort: Number(formValue(form, 'sort') || 0), cf_zone_id: formValue(form, 'cf_zone_id'), cf_api_token: formValue(form, 'cf_api_token'), dns_type: formValue(form, 'dns_type'), dns_content: formValue(form, 'dns_content'), dns_proxied: checked(form, 'dns_proxied') };
          try {
            if (zone) await api(`/api/admin/domains/${zone.id}`, { method: 'PUT', body: payload });
            else await api('/api/admin/domains', { method: 'POST', body: payload });
            toast('域名后缀已保存', 'success'); closeDrawer(); await domainsAdminPage();
          } catch (error) { toast(error.message, 'error'); }
        });
      },
    });
  };
  document.querySelector('[data-new-domain]')?.addEventListener('click', () => openZone());
  document.querySelectorAll('[data-edit-domain]').forEach((button) => button.addEventListener('click', () => openZone(zones.find((z) => String(z.id) === button.dataset.editDomain))));
  document.querySelectorAll('[data-delete-domain]').forEach((button) => button.addEventListener('click', () => {
    const zone = zones.find((z) => String(z.id) === button.dataset.deleteDomain);
    confirmAction({ title: '删除后缀', message: `确认删除「${zone?.zone}」？`, label: '删除', onConfirm: async () => { await api(`/api/admin/domains/${zone.id}`, { method: 'DELETE' }); toast('已删除', 'success'); await domainsAdminPage(); } });
  }));
}

/* ============================================================
   Customer support
   ============================================================ */
async function supportAdminPage() {
  const [settingsData, conversationsData] = await Promise.all([
    api('/api/admin/support/settings'),
    api('/api/admin/support/conversations'),
  ]);
  const st = settingsData.settings || {};
  const conversations = conversationsData.conversations || [];
  const rows = conversations.map((c) => `
    <tr>
      <td><span class="strong">${esc(c.name || c.email || c.visitor_id || '访客')}</span><div class="mono" style="color:var(--muted);font-size:10px">${esc(c.email || c.visitor_id || '')}</div></td>
      <td style="max-width:340px;white-space:normal">${esc(c.last_message || '—')}</td>
      <td>${c.visitor_count || 0}</td>
      <td>${c.status === 'open' ? '<span class="status-pill success">进行中</span>' : '<span class="status-pill">已关闭</span>'}</td>
      <td class="num">${formatDate(c.last_message_at)}</td>
      <td><div class="actions"><button data-support-open="${c.id}">进入会话</button><button data-support-close="${c.id}">关闭</button></div></td>
    </tr>
  `).join('');
  setContent(`
    ${pageHead('客服支持', '前台客服窗口使用这里配置的欢迎语、人工回复、AI 接口、邮箱与电话。', `<button class="btn btn-outline" data-support-refresh>${icon('refresh', 13)} 刷新会话</button>`, 'SUPPORT / CHAT')}
    <div class="settings-grid">
      <section class="settings-card">
        <div class="panel-head"><h2>客服开关</h2><span>WIDGET</span></div>
        <form id="support-settings-form" class="form-grid">
          <label class="inline-check full"><input type="checkbox" name="enabled" ${st.enabled ? 'checked' : ''}> 启用前台客服窗口</label>
          <div class="field"><label>回复方式</label><select name="mode">${option('manual', '人工回复', st.mode)}${option('ai', 'AI 自动回复', st.mode)}</select></div>
          <div class="field"><label>客服邮箱</label><input name="email" value="${esc(st.email || '')}" placeholder="support@example.com"></div>
          <div class="field"><label>客服电话</label><input name="phone" value="${esc(st.phone || '')}" placeholder="400-000-0000"></div>
          <div class="field full"><label>欢迎语</label><input name="welcome" value="${esc(st.welcome || '你好，有什么可以帮你？')}"></div>
          <div class="form-section-title full">AI 接口 / OPENAI COMPATIBLE</div>
          <div class="field full"><label>API Base URL</label><input name="ai_base_url" value="${esc(st.ai_base_url || '')}" placeholder="https://api.openai.com/v1"></div>
          <div class="field"><label>API Key</label><input name="ai_api_key" type="password" value="${esc(st.ai_api_key || '')}" placeholder="sk-..."></div>
          <div class="field"><label>模型</label><input name="ai_model" value="${esc(st.ai_model || 'gpt-4o-mini')}" placeholder="gpt-4o-mini"></div>
          <div class="field full"><label>系统提示词</label><textarea name="ai_system" style="min-height:90px">${esc(st.ai_system || '')}</textarea></div>
          <div class="field full"><button class="btn btn-primary" type="submit">保存客服配置</button></div>
        </form>
      </section>
      <section class="settings-card full">
        <div class="panel-head"><h2>会话记录</h2><span>${conversations.length} 个会话</span></div>
        <div class="data-table-wrap"><table class="data-table"><thead><tr><th>访客</th><th>最后一条</th><th>消息</th><th>状态</th><th>时间</th><th>操作</th></tr></thead><tbody>
          ${rows || `<tr><td colspan="6">${empty('还没有客服会话', '前台客服窗口收到消息后会显示在这里。')}</td></tr>`}
        </tbody></table></div>
      </section>
    </div>
  `);
  document.querySelector('#support-settings-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = {
      enabled: checked(form, 'enabled'),
      mode: formValue(form, 'mode'),
      email: formValue(form, 'email'),
      phone: formValue(form, 'phone'),
      welcome: formValue(form, 'welcome'),
      ai_base_url: formValue(form, 'ai_base_url'),
      ai_api_key: formValue(form, 'ai_api_key'),
      ai_model: formValue(form, 'ai_model'),
      ai_system: formValue(form, 'ai_system'),
    };
    try {
      await api('/api/admin/support/settings', { method: 'PUT', body: payload });
      toast('客服配置已保存', 'success');
      await supportAdminPage();
    } catch (error) {
      toast(error.message, 'error');
    }
  });
  document.querySelector('[data-support-refresh]')?.addEventListener('click', () => supportAdminPage());
  document.querySelectorAll('[data-support-open]').forEach((button) => button.addEventListener('click', () => openSupportConversation(Number(button.dataset.supportOpen))));
  document.querySelectorAll('[data-support-close]').forEach((button) => button.addEventListener('click', async () => {
    try {
      await api(`/api/admin/support/conversations/${button.dataset.supportClose}/status`, { method: 'PUT', body: { status: 'closed' } });
      toast('会话已关闭', 'success');
      await supportAdminPage();
    } catch (error) {
      toast(error.message, 'error');
    }
  }));
}

async function openSupportConversation(id) {
  const data = await api(`/api/admin/support/conversations/${id}`);
  const conversation = data.conversation;
  const messages = data.messages || [];
  const bubble = (m) => `<div class="support-bubble ${m.sender === 'admin' ? 'admin' : m.sender === 'ai' ? 'ai' : m.sender === 'system' ? 'system' : 'visitor'}"><div>${esc(m.content)}</div><span>${esc(m.sender === 'admin' ? '客服' : m.sender === 'ai' ? 'AI' : m.sender === 'system' ? '系统' : conversation.name || '访客')} · ${formatDate(m.created_at)}</span></div>`;
  openDrawer({
    title: `客服会话 #${conversation.id}`,
    subtitle: conversation.email || conversation.visitor_id || '',
    width: 640,
    body: `<div class="support-thread">${messages.map(bubble).join('') || '<div class="empty-inline">没有消息</div>'}</div>
      <form id="support-reply-form" class="support-reply"><textarea name="content" placeholder="输入人工回复…" required></textarea><button class="btn btn-primary" type="submit">发送</button></form>`,
    footer: '<span class="left">回复会立即出现在前台客服窗口</span><button class="btn btn-outline" data-drawer-close>关闭</button>',
    onMount: (root) => {
      const thread = root.querySelector('.support-thread');
      thread.scrollTop = thread.scrollHeight;
      root.querySelector('#support-reply-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        try {
          await api(`/api/admin/support/conversations/${conversation.id}/messages`, { method: 'POST', body: { content: formValue(form, 'content') } });
          await openSupportConversation(conversation.id);
        } catch (error) {
          toast(error.message, 'error');
        }
      });
    },
  });
}

/* ============================================================
   Settings
   ============================================================ */
async function settingsPage() {
  const [data, meta] = await Promise.all([api('/api/admin/settings'), api('/api/admin/meta')]);
  const s = data.settings;
  const methods = (() => {
    try { return JSON.parse(s.payment_methods || '[]'); } catch { return []; }
  })();
  const methodDefs = [
    { key: 'alipay', name: '支付宝', desc: '跳转支付宝或当面付' },
    { key: 'wechat', name: '微信支付', desc: 'Native / H5 支付' },
    { key: 'bank', name: '对公转账', desc: '人工确认后交付' },
    { key: 'balance', name: '账户余额', desc: '从客户余额扣款' },
  ];
  const methodHTML = methodDefs.map((def) => {
    const existing = methods.find((m) => m.key === def.key) || { enabled: def.key !== 'balance' };
    return `<label class="inline-check" style="justify-content:space-between;padding:7px 0;border-bottom:1px solid #efefe9"><span><strong style="font-weight:500">${def.name}</strong><span style="display:block;color:#95958d;font-size:9px">${def.desc}</span></span><input type="checkbox" name="pay_${def.key}" ${existing.enabled ? 'checked' : ''}></label>`;
  }).join('');
  setContent(`
    ${pageHead('系统设置', '站点身份、公告、交易规则与支付方式。保存后前台立即读取最新配置。', `<a href="/" class="btn btn-outline" target="_blank">${icon('external', 13)} 查看前台</a>`, 'SYSTEM / SETTINGS')}
    <form id="settings-form">
      <div class="settings-grid">
        <section class="settings-card">
          <div class="panel-head"><h2>站点身份</h2><span>IDENTITY</span></div>
          <div class="panel-body">
            <div class="field-grid">
              <div class="field"><label>站点名称</label><input name="site_name" value="${esc(s.site_name)}"></div>
              <div class="field"><label>简称</label><input name="site_short_name" value="${esc(s.site_short_name)}"></div>
              <div class="field full"><label>副标题</label><input name="site_tagline" value="${esc(s.site_tagline)}"></div>
              <div class="field full"><label>站点描述</label><textarea name="site_description">${esc(s.site_description)}</textarea></div>
              <div class="field full"><label>公司主体</label><input name="company_name" value="${esc(s.company_name)}"></div>
              <div class="field"><label>SEO 标题</label><input name="seo_title" value="${esc(s.seo_title)}"></div>
              <div class="field"><label>SEO 关键词</label><input name="seo_keywords" value="${esc(s.seo_keywords)}"></div>
            </div>
          </div>
        </section>
        <section class="settings-card">
          <div class="panel-head"><h2>联系与公告</h2><span>CONTACT</span></div>
          <div class="panel-body">
            <div class="field-grid">
              <div class="field"><label>客服电话</label><input name="support_phone" value="${esc(s.support_phone)}"></div>
              <div class="field"><label>客服邮箱</label><input name="support_email" value="${esc(s.support_email)}"></div>
              <div class="field"><label>服务时间</label><input name="support_hours" value="${esc(s.support_hours)}"></div>
              <div class="field"><label>备案号</label><input name="icp" value="${esc(s.icp)}"></div>
              <div class="field full"><label>公告文案</label><input name="announcement" value="${esc(s.announcement)}"></div>
              <div class="field"><label>公告标签</label><input name="notice_tag" value="${esc(s.notice_tag)}"></div>
              <label class="inline-check"><input type="checkbox" name="notice_enabled" ${s.notice_enabled === '1' ? 'checked' : ''}> 显示公告条</label>
              <div class="field full"><label>页脚声明</label><input name="footer_statement" value="${esc(s.footer_statement)}"></div>
            </div>
          </div>
        </section>
        <section class="settings-card">
          <div class="panel-head"><h2>交易规则</h2><span>COMMERCE</span></div>
          <div class="panel-body">
            <div class="field-grid">
              <div class="field"><label>订单支付时限 / 分钟</label><input name="order_expire_minutes" type="number" min="5" value="${esc(s.order_expire_minutes)}"></div>
              <div class="field"><label>低库存阈值 / 台</label><input name="low_stock_threshold" type="number" min="0" value="${esc(s.low_stock_threshold)}"></div>
              <div class="field"><label>币种</label><select name="currency">${option('CNY', '人民币 CNY', s.currency)}</select></div>
              <div class="field"><label>当前站点模板</label><select disabled><option>${esc(s.active_template || 'mono')}</option></select></div>
              <label class="inline-check"><input type="checkbox" name="registration_enabled" ${s.registration_enabled === '1' ? 'checked' : ''}> 开放客户注册</label>
              <label class="inline-check"><input type="checkbox" name="maintenance" ${s.maintenance === '1' ? 'checked' : ''}> 维护模式标记</label>
            </div>
            <div class="notice-box info" style="margin-top:12px">${icon('layout', 13)}<div>切换站点模板请前往 <a href="/admin/templates?type=site" style="text-decoration:underline">模板中心</a>。</div></div>
          </div>
        </section>
        <section class="settings-card">
          <div class="panel-head"><h2>支付方式</h2><span>PAYMENT</span></div>
          <div class="panel-body">
            ${methodHTML}
            <div class="notice-box" style="margin:12px 0 0">${icon('warning', 13)}<div>当前结算为演示模式，不会调用真实支付网关。接入支付回调时请在此扩展异步验签。</div></div>
          </div>
        </section>
      </div>
      <div style="display:flex;justify-content:flex-end;align-items:center;gap:12px;margin-top:18px"><span style="font-size:9px;color:#95958d">所有修改都会记录到审计日志</span><button class="btn btn-primary" type="submit">保存设置</button></div>
    </form>
  `);
  document.getElementById('settings-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = '保存中…';
    const methodsPayload = methodDefs.map((def) => ({ key: def.key, name: def.name, enabled: checked(form, `pay_${def.key}`) }));
    const payload = {
      site_name: formValue(form, 'site_name'),
      site_short_name: formValue(form, 'site_short_name'),
      site_tagline: formValue(form, 'site_tagline'),
      site_description: formValue(form, 'site_description'),
      company_name: formValue(form, 'company_name'),
      seo_title: formValue(form, 'seo_title'),
      seo_keywords: formValue(form, 'seo_keywords'),
      support_phone: formValue(form, 'support_phone'),
      support_email: formValue(form, 'support_email'),
      support_hours: formValue(form, 'support_hours'),
      icp: formValue(form, 'icp'),
      announcement: formValue(form, 'announcement'),
      notice_tag: formValue(form, 'notice_tag'),
      notice_enabled: checked(form, 'notice_enabled'),
      footer_statement: formValue(form, 'footer_statement'),
      order_expire_minutes: Number(formValue(form, 'order_expire_minutes') || 30),
      low_stock_threshold: Number(formValue(form, 'low_stock_threshold') || 5),
      currency: formValue(form, 'currency'),
      registration_enabled: checked(form, 'registration_enabled'),
      maintenance: checked(form, 'maintenance'),
      payment_methods: methodsPayload,
    };
    try {
      await api('/api/admin/settings', { method: 'PUT', body: payload });
      await loadBootstrap({ force: true });
      toast('系统设置已保存', 'success');
      await settingsPage();
    } catch (error) {
      toast(error.message, 'error');
      button.disabled = false;
      button.textContent = '保存设置';
    }
  });
}

/* ============================================================
   Logs
   ============================================================ */
async function logsPage() {
  const data = await api('/api/admin/logs?limit=200');
  const logs = data.logs || [];
  setContent(`
    ${pageHead('审计日志', '记录后台登录、机器修改、订单状态、模板与上下游操作，便于追溯。', `<a href="/admin/logs" class="btn btn-outline">${icon('refresh', 13)} 刷新</a>`, 'SYSTEM / AUDIT LOG')}
    <div class="admin-filters"><div class="admin-filter-group"><span class="tag">最近 200 条</span><span class="tag">${logs.length} 条</span></div><div class="admin-search">${icon('search', 13)}<input id="log-search" placeholder="搜索操作 / 操作者 / 目标"></div></div>
    <div class="panel">
      <div class="data-table-wrap"><table class="data-table" id="log-table"><thead><tr><th>时间</th><th>操作者</th><th>动作</th><th>对象</th><th>详情</th><th>IP</th></tr></thead><tbody>${logs.map((log) => `<tr>
        <td class="num">${formatDate(log.created_at)}</td>
        <td>${esc(log.actor || '系统')}</td>
        <td><span class="tag">${esc(log.action)}</span></td>
        <td class="num">${esc(log.target_type || '—')} ${log.target_id ? `#${esc(log.target_id)}` : ''}</td>
        <td style="white-space:normal;max-width:420px">${esc(log.detail || '—')}</td>
        <td class="num">${esc(log.ip || '—')}</td>
      </tr>`).join('') || `<tr><td colspan="6">${empty('还没有审计记录')}</td></tr>`}</tbody></table></div>
      <div class="panel-foot"><span>IMMUTABLE LOG</span><span>HENGSHU / AUDIT</span></div>
    </div>
  `);
  const input = document.getElementById('log-search');
  input?.addEventListener('input', debounce(() => {
    const q = input.value.trim().toLowerCase();
    document.querySelectorAll('#log-table tbody tr').forEach((row) => {
      row.style.display = !q || row.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  }, 120));
}


/* ============================================================
   Async tasks
   ============================================================ */
async function tasksAdminPage() {
  const [data, serviceData] = await Promise.all([api('/api/admin/tasks'), api('/api/admin/services')]);
  const tasks = data.tasks || [];
  const services = serviceData.services || [];
  const statusLabel = { queued: '排队中', running: '执行中', success: '已完成', failed: '失败', cancelled: '已取消' };
  const statusClass = (status) => status === 'success' ? 'success' : ['queued', 'running'].includes(status) ? 'warning' : 'danger';
  setContent(`
    ${pageHead('异步任务', '客户重启、关机、重装与命令任务由服务器 agent 拉取执行；Cloudflare Cron 每 5 分钟清理超时任务并标记到期服务。', `<a href="/admin/tasks" class="btn btn-outline">${icon('refresh', 13)} 刷新</a><a href="/admin/products" class="btn btn-outline">机器控制设置</a>`, 'SYSTEM / ASYNC TASKS')}
    <div class="notice-box info">${icon('activity', 14)}<div>任务不是从 Worker 直接 SSH 执行。每台服务有独立 agent_token，服务器上的轻量 agent 通过 <code>/api/agent/tasks</code> 拉取任务，再回调结果。机器编辑中可分别开启重启与命令能力。</div></div>
    <section class="panel" style="margin-bottom:18px">
      <div class="panel-head"><h2>Agent 接入</h2><span>SERVICES / TOKENS</span></div>
      <div class="data-table-wrap"><table class="data-table"><thead><tr><th>状态</th><th>服务</th><th>客户</th><th>agent_token</th><th>最近心跳</th><th>接入命令</th></tr></thead><tbody>
        ${services.map((service) => {
          const install = `curl -fsSL ${location.origin}/agent.sh | sudo sh -s -- --token=${service.agent_token || ''} --url=${location.origin}`;
          return `<tr>
            <td><span class="status-pill ${service.online ? 'success' : ''}">${service.online ? '在线' : '未连接'}</span></td>
            <td><span class="strong">${esc(service.name)}</span><span class="sub">${esc(service.service_no)}</span></td>
            <td><span class="strong">${esc(service.customer_name)}</span><span class="sub">${esc(service.customer_email)}</span></td>
            <td><code style="font-size:8.5px">${esc(service.agent_token || '未生成')}</code><button class="table-link" data-copy-token="${esc(service.agent_token || '')}" style="margin-left:6px">复制</button></td>
            <td class="num">${formatDate(service.last_seen_at)}</td>
            <td><button class="table-link" data-copy-install="${esc(install)}">复制接入命令</button></td>
          </tr>`;
        }).join('') || `<tr><td colspan="6">${empty('还没有已交付服务')}</td></tr>`}
      </tbody></table></div>
      <div class="panel-foot"><span>agent 脚本位于 <code>/agent.sh</code>，需要 curl 与 jq；以服务账号运行即可，重启操作需要 sudo 权限。</span><span>AGENT ACCESS</span></div>
    </section>
    <div class="panel">
      <div class="data-table-wrap"><table class="data-table"><thead><tr><th>状态</th><th>服务</th><th>客户</th><th>类型 / 命令</th><th>执行结果</th><th>创建时间</th><th>完成时间</th></tr></thead><tbody>
        ${tasks.map((task) => `<tr>
          <td><span class="status-pill ${statusClass(task.status)}">${statusLabel[task.status] || task.status}</span></td>
          <td><span class="strong">${esc(task.service_name)}</span><span class="sub">${esc(task.service_no)}</span></td>
          <td><span class="strong">${esc(task.customer_name)}</span><span class="sub">${esc(task.customer_email)}</span></td>
          <td style="white-space:normal;max-width:280px"><span class="tag">${task.type === 'reboot' ? '重启' : task.type === 'shutdown' ? '关机' : task.type === 'reinstall' ? '重装' : '命令'}</span><span class="sub">${esc(task.command || '—')}</span></td>
          <td style="white-space:normal;max-width:320px">${task.error ? `<span class="status-pill danger">${esc(task.error).slice(0, 80)}</span>` : task.output ? `<code style="font-size:9px;white-space:pre-wrap">${esc(task.output).slice(0, 180)}</code>` : '<span class="muted">等待 agent 回报</span>'}</td>
          <td class="num">${formatDate(task.created_at)}</td>
          <td class="num">${formatDate(task.finished_at)}</td>
        </tr>`).join('') || `<tr><td colspan="7">${empty('还没有异步任务', '客户在服务详情发起重启、关机、重装或命令后会出现在这里。')}</td></tr>`}
      </tbody></table></div>
      <div class="panel-foot"><span>${tasks.length} 条任务</span><span>ASYNC / AGENT QUEUE</span></div>
    </div>
  `);
  document.querySelectorAll('[data-copy-token]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copyToken);
        toast('agent_token 已复制', 'success');
      } catch {
        toast('复制失败，请手动选择', 'error');
      }
    });
  });
  document.querySelectorAll('[data-copy-install]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copyInstall);
        toast('接入命令已复制', 'success');
      } catch {
        toast('复制失败，请手动选择', 'error');
      }
    });
  });
}
