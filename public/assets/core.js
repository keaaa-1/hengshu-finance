const ICONS = {
  arrowRight: '<path d="M4 12h16M14 6l6 6-6 6"/>',
  arrowUpRight: '<path d="M7 17 17 7M8 7h9v9"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  cloud: '<path d="M7 18h9a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 6.2 9.5 4.25 4.25 0 0 0 7 18Z"/>',
  server: '<rect x="3.5" y="4" width="17" height="6" rx="1"/><rect x="3.5" y="14" width="17" height="6" rx="1"/><path d="M7 7h.01M7 17h.01M11 7h6M11 17h6"/>',
  hosting: '<path d="M4 9.5 12 4l8 5.5V20H4V9.5Z"/><path d="M8 20v-6h8v6M9 9h6"/>',
  location: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.7 2.7L16.5 9"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4.2 7.6 7.8 4.5 7.8-4.5M12 12.1V21"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
  cart: '<path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.6L21 7H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 21c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2.1.8 3.5 2.9 3.5 5.2"/>',
  ticket: '<path d="M3 8.5V6h18v2.5a3.5 3.5 0 0 0 0 7V18H3v-2.5a3.5 3.5 0 0 0 0-7Z"/><path d="M13 6v12" stroke-dasharray="2 3"/>',
  megaphone: '<path d="m4 10 13-5v14L4 14v-4Z"/><path d="M7 14v4a2 2 0 0 0 2 2h1v-4M20 8a4 4 0 0 1 0 8"/>',
  layout: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9h18M9 9v11"/>',
  bell: '<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/>',
  plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0V8ZM12 17v4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a8 8 0 0 0-2-1.2L14.1 3H9.9l-.4 2.6a8 8 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a8 8 0 0 0 2 1.2l.4 2.6h4.2l.4-2.6a8 8 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L20 8l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  logout: '<path d="M10 4H4v16h6M14 8l4 4-4 4M8 12h10"/>',
  dashboard: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  database: '<ellipse cx="12" cy="5.5" rx="7" ry="3"/><path d="M5 5.5v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6M5 11.5v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="m3 7 9 6 9-6"/>',
  sms: '<path d="M21 12a8 8 0 0 1-8 8H7l-4 2 1.2-4.2A8 8 0 1 1 21 12Z"/><path d="M8 10h8M8 14h5"/>',
  external: '<path d="M14 4h6v6M20 4 10 14"/><path d="M19 14v5H5V5h5"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.1 9A7 7 0 0 1 18.6 7.6L20 12M4 12l1.4 4.4A7 7 0 0 0 17.9 15"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4V8Z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 8V4H4v12h4"/>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  warning: '<path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v5M12 17.5v.1"/>',
  shield: '<path d="M12 3 5 6v5c0 5 3.5 8.5 7 10 3.5-1.5 7-5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
  activity: '<path d="M3 12h4l2.5-6 5 12L17 12h4"/>',
  trend: '<path d="m3 17 6-6 4 4 8-9"/><path d="M15 6h6v6"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 4h4v4"/>',
  filter: '<path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  life: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="m5.6 5.6 3.8 3.8M14.6 14.6l3.8 3.8M18.4 5.6l-3.8 3.8M9.4 14.6l-3.8 3.8"/>',
  file: '<path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.4 4 5.6 4 9s-1.5 6.6-4 9c-2.5-2.4-4-5.6-4-9s1.5-6.6 4-9Z"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="1"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
};

export function icon(name, size = 18, className = '') {
  const paths = ICONS[name] || ICONS.box;
  return `<svg class="icon ${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function money(cents, { decimals = false, symbol = '¥' } = {}) {
  const amount = Number(cents || 0) / 100;
  const digits = decimals || amount % 1 !== 0 ? 2 : 0;
  return `${symbol}${amount.toLocaleString('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function parseServerDate(value) {
  if (!value) return null;
  const text = String(value);
  if (text.includes('T')) return new Date(text);
  return new Date(`${text.replace(' ', 'T')}Z`);
}

export function formatDate(value, { dateOnly = false, time = true, withYear = true } = {}) {
  if (!value) return '—';
  const date = parseServerDate(value);
  if (!date || Number.isNaN(date.getTime())) return '—';
  const options = {
    timeZone: 'Asia/Shanghai',
    ...(withYear ? { year: 'numeric' } : {}),
    month: '2-digit',
    day: '2-digit',
    ...(dateOnly ? {} : time ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
  };
  return new Intl.DateTimeFormat('zh-CN', options).format(date).replaceAll('/', '-');
}

export function relativeDate(value) {
  if (!value) return '';
  const date = parseServerDate(value);
  if (!date) return '';
  const diff = date.getTime() - Date.now();
  const abs = Math.abs(diff);
  const day = 86400000;
  if (abs < 3600000) return diff > 0 ? `${Math.max(1, Math.ceil(abs / 60000))} 分钟后` : `${Math.max(1, Math.floor(abs / 60000))} 分钟前`;
  if (abs < day) return diff > 0 ? `${Math.ceil(abs / 3600000)} 小时后` : `${Math.floor(abs / 3600000)} 小时前`;
  return diff > 0 ? `${Math.ceil(abs / day)} 天后` : `${Math.floor(abs / day)} 天前`;
}

export function unitText(unit, qty = 1) {
  const label = { day: '天', month: '个月', year: '年' }[unit] || unit;
  return `${qty} ${label}`;
}

export function statusText(status) {
  return (
    {
      pending_payment: '待支付',
      paid: '已支付',
      provisioning: '交付中',
      active: '正常',
      cancelled: '已取消',
      refunded: '已退款',
      pending: '待交付',
      suspended: '已暂停',
      expired: '已到期',
      sent: '已发送',
      failed: '失败',
      skipped: '未发送',
      queued: '排队中',
      draft: '草稿',
      sold_out: '售罄',
      disabled: '停用',
      ended: '已结束',
    }[status] || status || '—'
  );
}

export function statusClass(status) {
  if (['active', 'paid', 'sent'].includes(status)) return 'is-success';
  if (['pending_payment', 'pending', 'provisioning', 'queued', 'draft'].includes(status)) return 'is-warning';
  if (['failed', 'expired', 'cancelled', 'refunded', 'suspended', 'disabled', 'sold_out', 'ended'].includes(status)) return 'is-danger';
  return '';
}

export function kindText(kind) {
  return { cloud: '云服务器', vhost: '虚拟主机', dedicated: '实体服务器' }[kind] || '资源';
}

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function api(path, options = {}) {
  const { method = 'GET', body, headers = {}, signal } = options;
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    const message = data?.error || `请求失败（HTTP ${response.status}）`;
    if (response.status === 401) state.user = null;
    throw new ApiError(message, response.status, data);
  }
  return data;
}

export const state = {
  user: null,
  site: null,
  home: null,
  template: { code: 'mono', config: {} },
  groups: [],
  authLoaded: false,
  catalog: null,
};

export async function loadBootstrap({ force = false } = {}) {
  if (state.home && !force) return state.home;
  const [home, me] = await Promise.all([
    api('/api/home'),
    api('/api/auth/me').catch(() => ({ user: null })),
  ]);
  state.home = home;
  state.site = home.site;
  state.template = home.template;
  state.groups = home.groups;
  state.user = me.user;
  state.authLoaded = true;
  applyTheme();
  return home;
}

export function applyTheme() {
  const config = state.template?.config || {};
  const layout = ['mono', 'compact', 'night'].includes(config.layout) ? config.layout : 'mono';
  document.documentElement.dataset.template = layout;
  if (config.accent && /^#[0-9a-f]{3,8}$/i.test(config.accent)) {
    document.documentElement.style.setProperty('--accent', config.accent);
  } else {
    document.documentElement.style.removeProperty('--accent');
  }
  if (state.site?.site_name) {
    document.title = state.site.seo_title || `${state.site.site_name} · ${state.site.site_tagline || 'IDC'}`;
  }
}

let toastTimer = null;
export function toast(message, kind = 'default') {
  const region = document.getElementById('toast-region');
  if (!region) return;
  region.innerHTML = `<div class="toast toast-${kind}">${icon(kind === 'error' ? 'warning' : kind === 'success' ? 'checkCircle' : 'activity', 16)}<span>${esc(message)}</span></div>`;
  requestAnimationFrame(() => region.firstElementChild?.classList.add('is-visible'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    const el = region.firstElementChild;
    if (el) {
      el.classList.remove('is-visible');
      setTimeout(() => (region.innerHTML = ''), 250);
    }
  }, 3200);
}

export function navigate(path, { replace = false } = {}) {
  if (replace) window.history.replaceState({}, '', path);
  else window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function debounce(fn, wait = 250) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export function formToObject(form) {
  const data = new FormData(form);
  const object = {};
  for (const [key, value] of data.entries()) {
    if (key.endsWith('[]')) {
      const clean = key.slice(0, -2);
      if (!object[clean]) object[clean] = [];
      object[clean].push(value);
    } else if (key in object) {
      object[key] = Array.isArray(object[key]) ? [...object[key], value] : [object[key], value];
    } else {
      object[key] = value;
    }
  }
  return object;
}

export function queryParams() {
  return new URLSearchParams(window.location.search);
}

export function orderStatusText(status) {
  return statusText(status);
}

export function serviceStateText(status) {
  return statusText(status);
}

export function initials(name) {
  const text = String(name || 'H').trim();
  if (/[\u4e00-\u9fa5]/.test(text)) return text.slice(0, 1);
  return text.slice(0, 2).toUpperCase();
}

export function logoMark(size = 24) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <rect x="2" y="2" width="24" height="24" stroke="currentColor" stroke-width="1.5"/>
    <path d="M8 8v12M20 8v12M8 14h12" stroke="currentColor" stroke-width="1.7"/>
    <path d="M5 5h4M19 23h4" stroke="currentColor" stroke-width="1.7"/>
  </svg>`;
}
