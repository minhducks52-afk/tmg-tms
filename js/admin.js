/* TMG TMS - giao diện quản trị (v2: giao diện hiện đại) */
(function () {
  'use strict';
  const M = window.TMG_MODULES;
  const CLOUD = Store.cloud.on;
  // Chạy trên máy chủ: tài khoản đăng nhập do Supabase quản lý -> thay mục "Người dùng", thêm trang "Máy chủ dữ liệu",
  // và không hiển thị mật khẩu/PIN dạng chữ trong dữ liệu
  const MENU = window.TMG_MENU.map(g => !g.items ? g : Object.assign({}, g, {
    items: g.items.map(it => CLOUD && it === 'admin' ? { id: 'accounts', title: 'Tài khoản đăng nhập', page: 'accounts' } : it)
      .concat(g.title === 'Thiết lập' ? [{ id: 'cloud', title: CLOUD ? 'Máy chủ dữ liệu' : 'Máy chủ dữ liệu (chưa bật)', page: 'cloud' }] : [])
  }));
  if (CLOUD) { M.driver.fields = M.driver.fields.filter(f => f.k !== 'pin'); M.admin.fields = M.admin.fields.filter(f => f.k !== 'password'); }
  const ROLE_LABEL = { admin: 'Quản trị viên (xác nhận duyệt chi)', accountant: 'Kế toán (duyệt chi cấp 1)', dispatcher: 'Điều vận', driver: 'Tài xế' };
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = U.esc;

  /* ---------- Icons ---------- */
  const P = {
    home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
    doc: 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8',
    truck: 'M1 5h14v11H1zM15 9h4l4 4v3h-8zM5.5 19a2 2 0 1 0 0-.1M18.5 19a2 2 0 1 0 0-.1',
    money: 'M2 6h20v12H2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 9v.01M18 15v.01',
    chart: 'M3 3v18h18M7 15l4-4 3 3 6-7',
    user: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM3 22a9 9 0 0 1 18 0',
    car: 'M5 11l2-5h10l2 5M3 11h18v6H3zM7 17v2M17 17v2M7 14h.01M17 14h.01',
    id: 'M2 5h20v14H2zM8 13a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM4.5 17a3.5 3.5 0 0 1 7 0M14 9h5M14 13h5',
    cash: 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5',
    list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
    users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM1 21a8 8 0 0 1 16 0M17 3a4 4 0 0 1 0 8M23 21a8 8 0 0 0-5-7.4',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    plus: 'M12 5v14M5 12h14', edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', copy: 'M8 8h12v12H8zM16 8V4H4v12h4',
    trash: 'M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15', check: 'M5 12l5 5L20 7', x: 'M6 6l12 12M18 6L6 18',
    menu: 'M3 6h18M3 12h18M3 18h18', bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
    dl: 'M12 3v12M7 10l5 5 5-5M4 21h16', refresh: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5', phone: 'M7 2h10v20H7zM11 18h2',
    print: 'M6 9V2h12v7M6 18H4v-7h16v7h-2M8 14h8v8H8z', dollar: 'M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5', chev: 'M9 6l6 6-6 6', sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
    moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z', panel: 'M3 4h18v16H3zM9 4v16', filter: 'M3 5h18l-7 8v6l-4 2v-8z',
    cols: 'M3 4h18v16H3zM9 4v16M15 4v16', logout: 'M9 21H4V3h5M16 17l5-5-5-5M21 12H9', alert: 'M12 2L1 21h22zM12 9v5M12 17.5v.01',
    fuel: 'M4 21V4a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v17M3 21h12M6 8h6M14 9h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3',
    clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2', receipt: 'M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2zM9 7h6M9 11h6M9 15h4',
    pin: 'M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    undo: 'M3 7v6h6M3 13a9 9 0 1 0 3-7.7L3 8', inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5h13L22 12v7H2v-7z', ext: 'M14 3h7v7M21 3l-9 9M19 14v7H3V5h7'
  };
  const ic = (n, extra = '') => `<svg class="i" ${extra} viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P.list}"/></svg>`;

  /* ---------- Helpers ---------- */
  function toast(msg) { const box = $('#toast'); const d = document.createElement('div'); d.innerHTML = ic('check') + esc(msg); box.appendChild(d); setTimeout(() => d.remove(), 2600); }
  const session = () => Store.session();
  // Phải có vai trò được cấp quyền duyệt
  const myRole = () => { const s = session(); const u = s && Store.get('admin', s.id); return u && Store.get('role', u.role_id); };
  // Cấp 1 (kế toán): duyệt đề nghị chi, không giới hạn số tiền
  const canApprove = () => { const s = session(); if (!s) return false; if (CLOUD) return ['admin', 'accountant'].includes(s.role); const r = myRole(); return !!r && (r.approve_cost === 'Có' || isFinal()); };
  // Cấp 2 (quản trị viên): xác nhận duyệt cuối. Dữ liệu cũ chưa có cột này -> dựa vào tên vai trò "Quản trị…"
  // Lương: chỉ Kế toán / Quản trị viên (giám đốc) được nhập, người khác chỉ xem
  // Nhập cước, doanh thu, lương chuyến: Kế toán, Quản trị viên hoặc người được cấp quyền (máy chủ cũng chặn)
  const canPrice = () => { if (canApprove()) return true; const s = session(); if (!s) return false; return CLOUD ? s.role === 'dispatcher' && !!s.can_price : (myRole() || {}).price_input === 'Có'; };
  const canWage = canPrice;
  // Xem doanh thu, lợi nhuận, lương: Kế toán, Quản trị viên hoặc người được cấp quyền. Người khác không thấy các mục / cột dưới đây
  const canFin = canPrice;
  const FIN_ONLY = new Set(['revenue', 'invoice', 'customer_payment', 'receipt_voucher', 'op_cost', 'salary', 'advance_salary', 'salary_extra', 'contract_salary', 'payroll', 'time_sheet', 'price_quote', 'contract',
    'receivable', 'cust_ledger', 'custLedger', 'cust_orders', 'custOrders', 'import_month', 'importMonth', 'quick_orders', 'quickOrders', 'audit', 'rpt_vehicle', 'rptVehicle', 'rpt_month', 'rptMonth', 'rpt_cat', 'rptCat', 'rpt_trip', 'rptTrip', 'rpt_debt', 'rptDebt']);
  const FIN_FIELDS = { order: ['hire_cost', 'freight', 'freight_state', 'anchor_fee', 'storage_fee', 'extra_fee', 'vat', 'revenue', 'trip_wage', 'base_wage', 'trip_cost', 'trip_profit'], driver: ['base_salary', 'salary_from', 'salary_to'] };
  const blocked = key => FIN_ONLY.has(key) && !canFin();
  const fieldsOf = mod => canFin() || !FIN_FIELDS[mod.key] ? mod.fields : mod.fields.filter(f => !FIN_FIELDS[mod.key].includes(f.k));
  const menu = () => canFin() ? MENU : MENU.map(g => !g.items ? g : Object.assign({}, g, { title: g.title === 'Doanh thu & Chi phí' ? 'Chi phí' : g.title, items: g.items.filter(it => !FIN_ONLY.has(typeof it === 'string' ? it : it.id)) })).filter(g => !g.items || g.items.length);
  const PRICE_FIELDS = ['hire_cost', 'freight', 'anchor_fee', 'storage_fee', 'extra_fee', 'vat', 'revenue'];
  const needPrice = (el, title) => { if (canPrice()) return false; el.innerHTML = head(title) + '<div class="card"><div class="card-b muted">Trang này có nhập giá cước: chỉ Kế toán, Quản trị viên hoặc người được cấp quyền mới dùng được. Muốn tạo đơn không cần giá cước, dùng "Tạo đơn nhanh" ở Đơn hàng &amp; chuyến xe.</div></div>'; return true; };
  const isRO = mod => mod.readonlyModule || (mod.key === 'revenue' && !canPrice()) || (['salary', 'advance_salary', 'salary_extra'].includes(mod.key) && !canApprove());
  function isFinal() { const s = session(); if (!s) return false; if (CLOUD) return s.role === 'admin'; const r = myRole(); return !!r && (r.final_approve ? r.final_approve === 'Có' : /quản trị/i.test(r.name || '')); }
  const APPROVED = ['Đã duyệt', 'Đã chi'];
  const BADGE = {
    ok: ['Hoàn thành', 'Đã xác nhận', 'Đã duyệt', 'Đã chi', 'Đã thanh toán', 'Đã phê duyệt', 'Có', 'Đã thu tiền', 'Đã xử lý', 'Xe trống', 'Hoạt động', 'Đã tạo đơn', 'Đã lấy', 'Đã xong'],
    warn: ['Chờ duyệt', 'Chờ xác nhận', 'Chờ tài xế xác nhận', 'Chờ nhận hàng', 'Chưa phê duyệt', 'Thanh toán chưa đủ', 'Đang xử lý', 'Chưa thanh toán', 'Gửi tài xế', 'Mới', 'Chưa xử lý', 'Chưa bắt đầu', 'Khởi tạo', 'Tạo mới', 'Mới gửi'],
    bad: ['Hủy', 'Từ chối', 'Đã hủy', 'Xe hỏng', 'Xe công an giữ', 'Không'],
    info: ['Đang vận chuyển', 'Đang chạy', 'Xe đang vận chuyển', 'Sẵn sàng', 'Đã cấp số hóa đơn', 'Đã tiếp nhận', 'Kế toán đã duyệt', 'Đã quyết toán', 'Thanh toán một phần', 'Đã nhận', 'Đã hạ'],
    neutral: ['Chưa quyết toán']
  };
  const chip = (v, kind) => { if (!v) return ''; const k = kind || Object.keys(BADGE).find(k => BADGE[k].includes(v)); return `<span class="chip ${k || ''}">${esc(v)}</span>`; };
  const refLabel = (fd, id) => { if (!id) return ''; const r = Store.get(fd.ref, id); if (r && fd.ref === 'order' && !r[fd.show || 'name']) return Store.orderName(r); return r ? (r[fd.show || 'name'] ?? r.name ?? r.plate ?? r.code ?? '') : ''; };
  function rawValue(fd, r) {
    if (fd.virtual) return fd.virtual(r);
    const v = r[fd.k];
    if (fd.type === 'ref') return refLabel(fd, v);
    if (fd.type === 'refs') return (v || []).map(x => refLabel(fd, x)).join(', ');
    return v ?? '';
  }
  function cell(fd, r) {
    const v = rawValue(fd, r);
    switch (fd.type) {
      case 'money': return v === '' ? '' : U.money(v);
      case 'num': return v === '' ? '' : Number(v).toLocaleString('vi-VN');
      case 'date': case 'datetime': return U.date(v);
      case 'image': return Store.img(v, 'class="thumb" data-zoom alt=""');
      case 'password': return '••••';
      case 'select': return fd.badge ? chip(v) : esc(v);
      default: return esc(v);
    }
  }
  const defVal = fd => { const d = fd.def; if (d === 'today') return U.today(); if (d === 'now') return U.now(); return typeof d === 'function' ? d() : (d ?? (fd.type === 'refs' ? [] : '')); };
  const applyCalc = (mod, rec) => { mod.fields.forEach(fd => { if (fd.calc) rec[fd.k] = fd.calc(rec); }); return rec; };
  const titleOf = (r) => r.code || r.plate || r.order_no || r.name || r.username || r.serial || '';
  const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const isNum = fd => fd.type === 'money' || fd.type === 'num';
  const pct = (a, b) => b ? (a / b * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%' : '—';
  const short = v => Math.abs(v) >= 1e9 ? (v / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tỷ' : Math.abs(v) >= 1e6 ? (v / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 0 }) + ' tr' : U.money(v);
  const monthEnd = U.monthEnd;
  // Tuỳ chọn giao diện (không phải dữ liệu nghiệp vụ)
  const PK = 'tmg_ui' + (Store.NS ? '_' + Store.NS : '') + ':';
  const prefs = { get(k, d) { try { const v = localStorage.getItem(PK + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { localStorage.setItem(PK + k, JSON.stringify(v)); } };
  function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
  const applyTheme = t => { document.documentElement.dataset.theme = t; };
  applyTheme(prefs.get('theme', window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

  /* ---------- Routing ---------- */
  const state = {};
  let current = { kind: '', key: '' };
  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '') || 'p/dashboard';
    const [path, q] = h.split('?'); const [kind, key, arg] = path.split('/');
    return { kind, key, arg, q: new URLSearchParams(q || '') };
  }
  function route() {
    if (!session()) return renderLogin();
    if (!$('.app') || shellFin !== canFin()) renderShell(); // quyền xem doanh thu đổi thì vẽ lại menu
    const { kind, key, arg, q } = parseHash();
    closeOverlay(); $('.app').classList.remove('mnav');
    const el = $('.content .page'); $('.content').scrollTop = 0;
    current = { kind, key };
    if (blocked(key)) { el.innerHTML = head('Không có quyền xem') + '<div class="card" id="noFin"><div class="card-b muted">Mục này có doanh thu, lợi nhuận hoặc lương nên chỉ Kế toán, Quản trị viên và người được cấp quyền mới xem được. Cần xem thì nhờ Quản trị viên cấp quyền ở Quản trị → Tài khoản đăng nhập.</div></div>'; markNav(key); return refreshBell(); }
    if (kind === 'm' && M[key]) renderList(M[key], el, q);
    else if (kind === 'p' && PAGES[key]) PAGES[key](el, arg);
    else { location.hash = '#/p/dashboard'; return; }
    markNav(key); refreshBell();
    const h1 = $('.page-head h1', el); document.title = (h1 ? h1.textContent + ' · ' : '') + 'TMG Logistics';
  }
  window.addEventListener('hashchange', () => Store.ready().then(route));
  const menuEntry = key => { for (const g of MENU) { if (g.id === key) return { g, title: g.title }; for (const it of g.items || []) { const id = typeof it === 'string' ? it : it.id; if (id === key) return { g, title: typeof it === 'string' ? M[it].title : it.title }; } } return null; };
  function markNav(key) {
    if (key === 'route') key = 'order'; // chuyến xe xem chung với đơn hàng
    $$('.side [data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === key));
    $$('.nav-group').forEach(g => { const has = !!$(`[data-nav="${key}"]`, g); g.classList.toggle('has-active', has); if (has) g.classList.add('open'); });
    const e = menuEntry(key);
    $('.crumbs').innerHTML = e ? (e.g.items ? `<span>${esc(e.g.title)}</span>${ic('chev', 'style="width:14px;height:14px"')}` : '') + `<b>${esc(e.title)}</b>` : '';
  }

  /* ---------- Login ---------- */
  const loginShell = (inner) => {
    const set = Store.settings();
    $('#app').innerHTML = `
    <div class="login">
      <div class="login-hero">
        <div class="brand-mark"><span class="logo" style="background:#fff;color:var(--brand)">${ic('truck')}</span><span>TMG Logistics</span></div>
        <div><h2>Quản lý vận tải<br>theo từng đầu xe</h2>${set.company && set.company !== 'TMG Logistics' ? `<p>${esc(set.company)}</p>` : ''}
          <ul><li><span>${ic('truck')}</span>Đơn hàng, chuyến xe, điều vận</li><li><span>${ic('receipt')}</span>Doanh thu, đề nghị &amp; duyệt chi phí</li><li><span>${ic('chart')}</span>Lãi lỗ theo đầu xe, theo tháng</li><li><span>${ic('phone')}</span>App tài xế trên điện thoại</li></ul></div>
        <a href="driver.html">${ic('phone')} Mở App tài xế →</a>
      </div>
      <div class="login-form">${inner}</div>
    </div>`;
  };
  // Đăng nhập khi chạy trên máy chủ Supabase
  async function renderCloudLogin() {
    const C = Store.cloud;
    const fail = (title, msg) => loginShell(`<div style="max-width:420px"><h1>${title}</h1><p class="muted">${msg}</p><p><a href="?local=1">Dùng tạm chế độ chạy trên máy →</a></p><button class="btn" onclick="location.reload()">${ic('refresh')} Thử lại</button></div>`);
    if (!C.client) return fail('Không kết nối được máy chủ', esc(C.error));
    loginShell('<div class="muted">Đang kết nối máy chủ…</div>');
    let st;
    try { st = await C.status(); }
    catch (e) { return /tmg_status|function|schema cache|404/i.test(e.message) ? fail('Máy chủ chưa được cài đặt', 'Mở Supabase → SQL Editor, chạy file <code>supabase/setup.sql</code> rồi thử lại.') : fail('Không kết nối được máy chủ', esc(e.message)); }
    if (!st.has_admin) {
      loginShell(`<form id="bf"><h1>Tạo tài khoản quản trị</h1><p class="muted" style="margin:0 0 20px">Máy chủ mới chưa có quản trị viên. Tài khoản tạo ở đây có toàn quyền và dùng để cấp tài khoản cho nhân viên, tài xế.</p>
        <div class="field"><label>Họ tên</label><input name="n" required></div><div class="field"><label>Email</label><input name="e" type="email" autocomplete="username" required></div>
        <div class="field"><label>Mật khẩu (tối thiểu 8 ký tự)</label><input name="p" type="password" minlength="8" autocomplete="new-password" required></div><div class="field"><label>Nhập lại mật khẩu</label><input name="p2" type="password" autocomplete="new-password" required></div>
        <div class="err" id="lerr"></div><button class="btn primary block">Tạo và đăng nhập</button></form>`);
      $('#bf').onsubmit = async e => {
        e.preventDefault(); const f = new FormData(e.target); const err = $('#lerr');
        if (f.get('p') !== f.get('p2')) return (err.textContent = 'Hai mật khẩu không khớp');
        const b = e.target.querySelector('button'); b.disabled = true;
        try { await C.bootstrapAdmin(f.get('e'), f.get('p'), f.get('n')); await C.signIn(f.get('e'), f.get('p')); route(); }
        catch (x) { err.textContent = x.message; b.disabled = false; }
      };
      return;
    }
    loginShell(`<form id="lf"><h1>Đăng nhập</h1><p class="muted" style="margin:0 0 24px">Trang quản trị dành cho văn phòng</p>
      <div class="field"><label for="lu">Email</label><input id="lu" name="u" type="email" autocomplete="username" required autofocus></div>
      <div class="field"><label for="lp">Mật khẩu</label><input id="lp" name="p" type="password" autocomplete="current-password" required></div>
      <div class="err" id="lerr"></div><button class="btn primary block">Đăng nhập</button>
      <div class="hint">Dữ liệu dùng chung trên máy chủ. Quên mật khẩu: nhờ quản trị viên đặt lại trong mục Tài khoản đăng nhập.</div></form>`);
    $('#lf').onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target); const b = e.target.querySelector('button'); b.disabled = true;
      try {
        await C.signIn(f.get('u'), f.get('p')); loadAcc();
        if (session().role === 'driver') { C.signOut(); throw new Error('Đây là tài khoản tài xế — hãy dùng App tài xế (driver.html)'); }
        route();
      } catch (x) { $('#lerr').textContent = x.message; b.disabled = false; }
    };
  }
  function renderLogin() {
    if (CLOUD) return renderCloudLogin();
    const set = Store.settings();
    $('#app').innerHTML = `
    <div class="login">
      <div class="login-hero">
        <div class="brand-mark"><span class="logo" style="background:#fff;color:var(--brand)">${ic('truck')}</span><span>TMG Logistics</span></div>
        <div><h2>Quản lý vận tải<br>theo từng đầu xe</h2>${set.company && set.company !== 'TMG Logistics' ? `<p>${esc(set.company)}</p>` : ''}
          <ul><li><span>${ic('truck')}</span>Đơn hàng, chuyến xe, điều vận</li><li><span>${ic('receipt')}</span>Doanh thu, đề nghị &amp; duyệt chi phí</li><li><span>${ic('chart')}</span>Lãi lỗ theo đầu xe, theo tháng</li><li><span>${ic('phone')}</span>App tài xế trên điện thoại</li></ul></div>
        <a href="driver.html">${ic('phone')} Mở App tài xế →</a>
      </div>
      <div class="login-form"><form id="lf">
        <h1>Đăng nhập</h1><p class="muted" style="margin:0 0 24px">Trang quản trị dành cho văn phòng</p>
        <div class="field"><label for="lu">Tên đăng nhập</label><input id="lu" name="u" autocomplete="username" required autofocus></div>
        <div class="field"><label for="lp">Mật khẩu</label><input id="lp" name="p" type="password" autocomplete="current-password" required></div>
        <label style="display:flex;gap:8px;align-items:center;margin-bottom:6px;color:var(--ink-2)"><input type="checkbox" name="r" checked> Ghi nhớ đăng nhập</label>
        <div class="err" id="lerr"></div>
        <button class="btn primary block">Đăng nhập</button>
        <div class="hint">Lần đầu dùng: <b>admin</b> / <b>admin123</b> — đổi mật khẩu trong Quản trị → Người dùng. Dữ liệu lưu trên trình duyệt của máy này.</div>
      </form></div>
    </div>`;
    $('#lf').onsubmit = e => {
      e.preventDefault(); const fd = new FormData(e.target);
      const u = Store.all('admin').find(a => a.username === fd.get('u').trim() && a.password === fd.get('p') && a.active !== 'Không');
      if (!u) { $('#lerr').textContent = 'Sai tên đăng nhập hoặc mật khẩu'; return; }
      Store.setSession({ id: u.id, name: u.name, username: u.username }, !!fd.get('r'));
      route();
    };
  }

  /* ---------- Shell ---------- */
  let shellFin = null;
  function renderShell() {
    shellFin = canFin();
    const s = session();
    const navItem = (id, title, icon, href) => `<a class="nav-item" data-nav="${id}" href="${href}" title="${esc(title)}">${icon ? ic(icon) : ''}<span class="t">${esc(title)}</span><span class="nav-badge" data-badge="${id}" style="display:none"></span></a>`;
    const nav = menu().map((g, i) => g.page ? navItem(g.id, g.title, g.icon, '#/p/' + g.id)
      : `<div class="nav-group" data-g="${i}"><button type="button" title="${esc(g.title)}">${ic(g.icon)}<span class="t">${esc(g.title)}</span>${ic('chev', 'class="i caret" style="width:14px;height:14px"')}</button>
         <div class="nav-sub">${g.items.map(it => typeof it === 'string' ? navItem(it, M[it].title, '', '#/m/' + it) : navItem(it.id, it.title, '', '#/p/' + it.id)).join('')}</div></div>`).join('');
    $('#app').innerHTML = `
    <div class="app ${prefs.get('rail', false) ? 'rail' : ''}">
      <aside class="side">
        <div class="side-head"><a class="brand-mark" href="#/p/dashboard" style="color:var(--ink);text-decoration:none"><span class="logo">${ic('truck')}</span><span class="t">TMG Logistics</span></a></div>
        <nav>${nav}</nav>
        <div class="side-foot"><a class="nav-item" href="driver.html" target="_blank" title="App tài xế">${ic('phone')}<span class="t">App tài xế</span>${ic('ext', 'class="i t" style="width:14px;margin-left:auto"')}</a>
          <button class="nav-item" id="railBtn" title="Thu gọn / mở rộng menu">${ic('panel')}<span class="t">Thu gọn menu</span></button></div>
      </aside>
      <div class="main">
        <header class="topbar">
          <button class="btn ghost icon menu-btn" id="mt" aria-label="Menu">${ic('menu')}</button>
          <div class="crumbs"></div>
          <button class="top-search" id="ts">${ic('search')}<span class="t">Tìm xe, tài xế, đơn, mã phiếu…</span><span class="kbd">Ctrl K</span></button>
          ${CLOUD ? '<a class="sync" id="sync" href="#/p/cloud" title="Trạng thái đồng bộ máy chủ"></a>' : ''}
          <button class="btn ghost icon" id="theme" title="Chế độ sáng/tối">${ic(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon')}</button>
          <button class="btn ghost icon bell" id="bell" title="Thông báo">${ic('bell')}<span class="dot" id="bn" style="display:none"></span></button>
          <button class="avatar" id="av" title="${esc(s.name)}">${esc((s.name || 'A').trim()[0])}</button>
        </header>
        <div class="content"><div class="page"></div></div>
      </div>
    </div>`;
    $$('.nav-group > button').forEach(b => b.onclick = () => {
      const app = $('.app');
      if (app.classList.contains('rail')) { app.classList.remove('rail'); prefs.set('rail', false); }
      b.parentElement.classList.toggle('open');
    });
    $('#railBtn').onclick = () => { const a = $('.app'); a.classList.toggle('rail'); prefs.set('rail', a.classList.contains('rail')); };
    $('#mt').onclick = e => { e.stopPropagation(); $('.app').classList.toggle('mnav'); };
    $('.content').addEventListener('click', () => $('.app').classList.remove('mnav'));
    $('#theme').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; applyTheme(t); prefs.set('theme', t); $('#theme').innerHTML = ic(t === 'dark' ? 'sun' : 'moon'); if (current.kind === 'p') route(); };
    $('#ts').onclick = openPalette;
    $('#av').onclick = e => popover(e.currentTarget, `<div class="item" style="display:block"><b>${esc(s.name)}</b><br><small class="muted">${esc(s.username)}</small></div><div class="sep"></div>
      <a href="#/m/admin">${ic('users')} Người dùng</a><a href="#/p/settings">${ic('gear')} Thiết lập công ty</a><a href="#/p/backup">${ic('dl')} Sao lưu / Khôi phục</a><a href="#/p/trash">${ic('trash')} Thùng rác</a><div class="sep"></div><a id="lo">${ic('logout')} Đăng xuất</a>`,
      pop => { $('#lo', pop).onclick = () => {
        const bye = async wipe => { await Store.logout(wipe); location.hash = ''; location.reload(); }; if (!CLOUD) return bye(false);
        const pend = Store.cloud.state().pending;
        overlay(`<div class="modal sm"><div class="m-h"><h3>Đăng xuất</h3><button class="btn ghost icon" data-close>${ic('x')}</button></div><div class="m-b"><div style="margin-bottom:12px">Dữ liệu công ty lưu tạm trên máy này sẽ được xoá. Máy chủ vẫn giữ đủ, đăng nhập lại là có.</div>${pend ? `<div class="hint" style="margin-bottom:12px">Còn ${pend} thay đổi chưa gửi. Phần mềm sẽ gửi nốt; nếu mất mạng thì cất lại và gửi khi bạn đăng nhập lại trên máy này.</div>` : ''}<label class="chk"><input type="checkbox" id="lob"> Máy dùng chung: xoá cả các bản sao lưu trên máy này</label></div><div class="m-f"><button class="btn" data-close>Huỷ</button><button class="btn primary" id="loOk">${ic('logout')} Đăng xuất</button></div></div>`, layer => { $('#loOk', layer).onclick = e => { e.target.disabled = true; e.target.textContent = 'Đang đăng xuất…'; bye($('#lob', layer).checked); }; });
      }; });
    if (CLOUD) { Store.cloud.onStatus(syncChip); syncChip(Store.cloud.state()); }
    $('#bell').onclick = e => { const n = notifications(); popover(e.currentTarget, n.length ? n.map(x => `<a href="${x.href}">${ic(x.icon)} <span>${x.text}</span></a>`).join('') : '<div class="item muted">Không có thông báo mới</div>'); };
  }
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && session()) { e.preventDefault(); openPalette(); }
  });
  function syncChip(st) {
    const el = $('#sync'); if (!el) return;
    const [k, t] = !st.online ? ['bad', `Mất mạng${st.pending ? ' · ' + st.pending + ' chờ gửi' : ''}`] : st.error ? ['bad', 'Lỗi đồng bộ'] : st.pending || st.syncing ? ['warn', st.pending ? `Đang gửi ${st.pending}` : 'Đang đồng bộ'] : ['ok', 'Đã đồng bộ'];
    el.innerHTML = chip(t, k); el.title = st.error || 'Trạng thái đồng bộ máy chủ';
  }
  Store.cloud.onError = msg => toast(msg);
  function popover(anchor, html, after) {
    $$('.popover').forEach(p => p.remove());
    const p = document.createElement('div'); p.className = 'popover'; p.innerHTML = html; document.body.appendChild(p);
    const r = anchor.getBoundingClientRect();
    p.style.top = (r.bottom + 6) + 'px';
    p.style.left = Math.max(8, Math.min(r.right - p.offsetWidth, innerWidth - p.offsetWidth - 8)) + 'px';
    const off = ev => { if (!p.contains(ev.target) && !anchor.contains(ev.target)) { p.remove(); document.removeEventListener('mousedown', off); } };
    setTimeout(() => document.addEventListener('mousedown', off));
    p.addEventListener('click', ev => { if (ev.target.closest('a')) p.remove(); });
    after && after(p); return p;
  }
  // Quản trị viên và điều vận được cấp tài khoản App cho tài xế
  const canAcc = () => CLOUD && ['admin', 'dispatcher'].includes((session() || {}).role);
  let accIds = null; const noAcc = () => canAcc() && accIds ? Store.all('driver').filter(d => d.active !== 'Không' && d.external !== 'Có' && !accIds.has(d.id)) : [];
  const loadAcc = async () => { if (!canAcc()) return; try { accIds = new Set((await Store.cloud.users.list()).map(u => u.driver_id).filter(Boolean)); refreshBell(); } catch (e) { /* máy chủ bản cũ hoặc mất mạng: bỏ qua lời nhắc */ } };
  function notifications() {
    const n = [];
    const pc = Store.all('cost_request').filter(r => r.status === 'Chờ duyệt').length;
    const pf = isFinal() ? Store.all('cost_request').filter(r => r.status === 'Kế toán đã duyệt').length : 0;
    const pr = Store.all('revenue').filter(r => r.status === 'Chờ xác nhận').length;
    const ex = expiries().filter(x => x.days <= 30).length;
    const late = Store.all('order').filter(o => o.status === 'Chờ tài xế xác nhận' && o.pickup_date && String(o.pickup_date).slice(0, 10) < U.today()).length;
    if (late) n.push({ icon: 'clock', text: `<b>${late}</b> đơn quá ngày mà tài xế chưa nhận`, href: '#/m/order' });
    if (noAcc().length) n.push({ icon: 'users', text: `<b>${noAcc().length}</b> tài xế chưa có tài khoản App`, href: '#/p/accounts' });
    const dl = CLOUD && (session() || {}).role === 'accountant' ? 0 : Store.depotStays().filter(s => s.left != null && s.left <= 0 && !s.pick).length;
    if (dl) n.push({ icon: 'truck', text: `<b>${dl}</b> cont tới hạn lấy ở depot`, href: '#/p/depot' });
    const inc = Store.all('incident').filter(r => r.status === 'Chưa xử lý').length;
    if (pf) n.push({ icon: 'check', text: `<b>${pf}</b> đề nghị kế toán đã duyệt, chờ bạn xác nhận`, href: '#/m/cost_request?s=Kế toán đã duyệt' });
    if (canPrice()) ['Chờ nhập cước', 'Chờ ghi doanh thu'].forEach(x => { const k = Store.all('order').filter(o => o.status === 'Hoàn thành' && Store.freightState(o) === x).length; if (k) n.push({ icon: 'dollar', text: `<b>${k}</b> đơn đã chạy xong, ${x.toLowerCase()}`, href: '#/m/order?f=freight_state:' + x }); });
    const pd = Store.all('cost_request').filter(r => r.del_status === Store.DEL_WAIT);
    if (pd.length) n.push({ icon: 'trash', text: `<b>${pd.length}</b> yêu cầu xoá đề nghị chi phí của tài xế`, href: pd.length === 1 ? '#/m/cost_request?id=' + pd[0].id : '#/m/cost_request?f=del_status:' + Store.DEL_WAIT });
    if (canPrice()) { const a = Store.audit().filter(g => g.level === 'bad').reduce((s, g) => s + g.items.length, 0); if (a) n.push({ icon: 'alert', text: `<b>${a}</b> chỗ có thể thất thoát, cần kiểm tra`, href: '#/p/audit' }); }
    if (pc) n.push({ icon: 'receipt', text: `<b>${pc}</b> đề nghị chi phí chờ kế toán duyệt`, href: '#/m/cost_request?s=Chờ duyệt' });
    if (pr && canFin()) n.push({ icon: 'dollar', text: `<b>${pr}</b> doanh thu chờ xác nhận`, href: '#/m/revenue?s=Chờ xác nhận' });
    if (ex) n.push({ icon: 'clock', text: `<b>${ex}</b> giấy tờ sắp/đã hết hạn`, href: '#/p/rpt_expiry' });
    if (inc) n.push({ icon: 'alert', text: `<b>${inc}</b> sự cố chưa xử lý`, href: '#/m/incident?s=Chưa xử lý' });
    return n;
  }
  function refreshBell() {
    const b = $('#bn'); if (!b) return;
    const c = notifications().length; b.textContent = c || ''; b.style.display = c ? '' : 'none';
    const badge = (id, n) => { const e = $(`[data-badge="${id}"]`); if (e) { e.textContent = n; e.style.display = n ? '' : 'none'; } };
    badge('cost_request', Store.all('cost_request').filter(r => r.del_status === Store.DEL_WAIT || r.status === 'Chờ duyệt' || (isFinal() && r.status === 'Kế toán đã duyệt')).length);
    badge('revenue', Store.all('revenue').filter(r => r.status === 'Chờ xác nhận').length);
    badge('incident', Store.all('incident').filter(r => r.status === 'Chưa xử lý').length);
  }

  /* ---------- Overlay (modal / drawer / palette) ---------- */
  function overlay(html, onOpen, opts = {}) {
    const root = $('#modal-root');
    if (!opts.stack) root.innerHTML = '';
    const layer = document.createElement('div'); layer.className = 'overlay'; layer.innerHTML = html; root.appendChild(layer);
    const close = () => { layer.remove(); document.removeEventListener('keydown', onKey); opts.onClose && opts.onClose(); };
    const onKey = e => { if (e.key === 'Escape' && root.lastElementChild === layer && !e.defaultPrevented) close(); };
    document.addEventListener('keydown', onKey);
    $$('[data-close]', layer).forEach(b => b.onclick = close);
    layer.addEventListener('mousedown', e => { if (e.target === layer) close(); });
    onOpen && onOpen(layer, close); return close;
  }
  function closeOverlay() { $('#modal-root').innerHTML = ''; $$('.popover').forEach(p => p.remove()); }
  function showImage(src) { overlay(`<div class="modal"><div class="m-h"><h3>Chứng từ</h3><button class="btn ghost icon" data-close>${ic('x')}</button></div><div class="m-b" style="text-align:center"><img src="${src}" style="max-width:100%;border-radius:8px"></div></div>`, null, { stack: true }); }
  document.addEventListener('click', e => { const img = e.target.closest('img[data-zoom]'); if (img && img.src) { e.stopPropagation(); showImage(img.src); } }, true);

  /* ---------- Command palette (Ctrl+K) ---------- */
  function openPalette() {
    const entries = [];
    menu().forEach(g => { if (g.page) entries.push({ grp: 'Trang', title: g.title, icon: g.icon, href: '#/p/' + g.id }); (g.items || []).forEach(it => { const id = typeof it === 'string' ? it : it.id; entries.push({ grp: 'Trang', title: typeof it === 'string' ? M[it].title : it.title, sub: g.title, icon: g.icon, href: (typeof it === 'string' ? '#/m/' : '#/p/') + id }); }); });
    entries.push({ grp: 'Thao tác', title: 'Thêm đơn hàng mới', icon: 'plus', act: () => openForm(M.order, null) }, { grp: 'Thao tác', title: 'Thêm đề nghị chi phí', icon: 'plus', act: () => openForm(M.cost_request, null) }, { grp: 'Thao tác', title: 'Nhập doanh thu', icon: 'plus', act: () => openForm(M.revenue, null), fin: 1 }, { grp: 'Thao tác', title: 'Đổi chế độ sáng / tối', icon: 'moon', act: () => $('#theme').click() });
    const recs = [['vehicle', r => r.plate, r => Store.label('driver', r.driver_id)], ['driver', r => r.name, r => r.phone], ['customer', r => r.name, r => r.code], ['order', r => Store.orderName(r), r => Store.label('customer', r.customer_id)], ['route', r => r.code, r => Store.label('vehicle', r.vehicle_id)], ['cost_request', r => r.code, r => U.money(r.amount) + ' đ'], ['revenue', r => r.code, r => U.money(r.amount) + ' đ'], ['repair_ticket', r => r.code, r => r.name]].filter(x => !blocked(x[0]));
    if (!canFin()) entries.splice(0, entries.length, ...entries.filter(e => !e.fin));
    overlay(`<div class="palette"><div class="q">${ic('search')}<input placeholder="Tìm trang, biển số, tài xế, khách hàng, mã đơn, mã phiếu…" autofocus><span class="kbd">Esc</span></div><div class="res"></div></div>`, (layer, close) => {
      const inp = $('input', layer), res = $('.res', layer); let items = [], on = 0;
      const draw = () => {
        const q = norm(inp.value.trim());
        items = entries.filter(e => !q || norm(e.title + ' ' + (e.sub || '')).includes(q)).slice(0, q ? 8 : 14);
        if (q.length >= 2) recs.forEach(([c, t, sub]) => {
          Store.all(c).filter(r => norm(t(r) + ' ' + sub(r)).includes(q)).slice(0, 5).forEach(r => items.push({ grp: M[c].title, title: t(r) || r.id, sub: sub(r), icon: 'doc', href: `#/m/${c}?id=${r.id}` }));
        });
        on = Math.min(on, Math.max(0, items.length - 1)); let g = '';
        res.innerHTML = items.map((e, i) => (e.grp !== g ? `<div class="grp">${esc(g = e.grp)}</div>` : '') + `<div class="it ${i === on ? 'on' : ''}" data-i="${i}">${ic(e.icon)}<span>${esc(e.title)}</span><small>${esc(e.sub || '')}</small></div>`).join('') || '<div class="empty">Không tìm thấy</div>';
        $$('.it', res).forEach(d => d.onclick = () => go(items[+d.dataset.i]));
      };
      const go = e => { if (!e) return; close(); if (e.act) e.act(); else if (location.hash === e.href) route(); else location.hash = e.href; };
      inp.oninput = () => { on = 0; draw(); };
      inp.onkeydown = e => {
        if (e.key === 'ArrowDown') { on = Math.min(items.length - 1, on + 1); draw(); e.preventDefault(); }
        else if (e.key === 'ArrowUp') { on = Math.max(0, on - 1); draw(); e.preventDefault(); }
        else if (e.key === 'Enter') go(items[on]);
      };
      draw(); inp.focus();
    });
  }

  /* ---------- List (CRUD) ---------- */
  function listState(key) { return (state[key] = state[key] || { f: {}, q: '', status: '', from: '', to: '', sort: null, dir: 1, page: 1, size: 50, sel: new Set(), showF: false }); }
  const statusField = mod => mod.fields.find(f => f.type === 'select' && f.badge && ['status', 'approve', 'approved', 'pay_status', 'state'].includes(f.k));
  const dateField = mod => mod.fields.find(f => (f.type === 'date' || f.type === 'datetime') && !f.readonly);
  function visibleCols(mod) { const saved = prefs.get('cols_' + mod.key, null); const all = fieldsOf(mod).filter(f => f.type !== 'password'); return (saved ? all.filter(f => saved.includes(f.k)) : all.filter(f => f.list !== false)).filter(f => !hideWage(mod, f)); }
  function hideWage(mod, f) { return mod.key === 'order' && ['trip_wage', 'base_wage', 'trip_profit'].includes(f.k) && !canWage(); }
  function compute(mod, st) {
    const cols = visibleCols(mod), sf = statusField(mod), df = dateField(mod);
    let rows = Store.all(mod.key).slice();
    if (st.q) { const q = norm(st.q); const fs = fieldsOf(mod).filter(f => f.type !== 'image' && f.type !== 'password'); rows = rows.filter(r => fs.some(f => norm(rawValue(f, r)).includes(q))); }
    if (df && (st.from || st.to)) rows = rows.filter(r => { const d = String(r[df.k] || '').slice(0, 10); return (!st.from || d >= st.from) && (!st.to || d <= st.to); });
    Object.entries(st.f).forEach(([k, q]) => {
      if (!q) return; const fd = fieldsOf(mod).find(c => c.k === k); if (!fd) return;
      const ql = norm(q);
      rows = rows.filter(r => {
        const v = rawValue(fd, r);
        if (fd.type === 'select') return v === q;
        if (isNum(fd)) { const m = q.match(/^(>=|<=|>|<|=)?\s*([\d.,]+)$/); if (!m) return true; const n = U.num(m[2]); const x = U.num(v); return ({ '>': x > n, '<': x < n, '>=': x >= n, '<=': x <= n }[m[1]] ?? x === n); }
        if (fd.type === 'date' || fd.type === 'datetime') return String(v).startsWith(q) || U.date(v).includes(q);
        return norm(v).includes(ql);
      });
    });
    const counts = {}; if (sf) rows.forEach(r => { counts[r[sf.k]] = (counts[r[sf.k]] || 0) + 1; });
    if (sf && st.status) rows = rows.filter(r => r[sf.k] === st.status);
    if (st.sort) { const fd = mod.fields.find(c => c.k === st.sort) || { k: st.sort }; rows.sort((a, b) => { const x = fd.type ? rawValue(fd, a) : a[st.sort], y = fd.type ? rawValue(fd, b) : b[st.sort]; return (isNum(fd) ? U.num(x) - U.num(y) : String(x ?? '').localeCompare(String(y ?? ''), 'vi')) * st.dir; }); }
    return { rows, cols, counts, sf, df };
  }
  function renderList(mod, el, q) {
    const st = listState(mod.key); const ro = isRO(mod);
    if (q && q.get('s') != null) { st.status = q.get('s'); st.page = 1; }
    if (q && q.get('f')) { const [k, ...v] = q.get('f').split(':'); st.f = { [k]: v.join(':') }; st.showF = true; st.page = 1; st.status = ''; st.q = ''; }
    const sf = statusField(mod), df = dateField(mod);
    const acts = mod.rowActions || [];
    el.innerHTML = `
      <div class="page-head"><div><h1>${esc(mod.title)}</h1>${mod.note ? `<div class="desc">${esc(mod.note)}</div>` : ''}</div><div class="grow"></div>
        <div class="acts">${(mod.headerActions || []).filter(a => a !== 'calcSalary' || !ro).map(a => HEADER_ACTIONS[a].btn).join('')}
          <button class="btn" id="csv">${ic('dl')} Xuất Excel</button><button class="btn icon" id="prt" title="In">${ic('print')}</button>
          ${ro ? '' : `<button class="btn primary" id="add">${ic('plus')} Thêm mới</button>`}</div></div>
      <div class="card list-card">
        ${sf ? `<div class="tabs" id="tabs"></div>` : ''}
        <div class="toolbar">
          <div class="search">${ic('search')}<input class="input" id="q" placeholder="Tìm trong ${esc(mod.title.toLowerCase())}…" value="${esc(st.q)}"></div>
          ${df ? `<span class="daterange">${ic('clock')}<input type="date" class="input sm" id="d1" value="${st.from}" title="${esc(df.label)} từ"> – <input type="date" class="input sm" id="d2" value="${st.to}" title="đến"></span>` : ''}
          <div class="grow"></div>
          <button class="btn sm" id="tf">${ic('filter')} Lọc theo cột</button>
          <button class="btn sm" id="cc">${ic('cols')} Cột</button>
          <button class="btn sm ghost" id="clr" title="Xoá mọi bộ lọc">${ic('refresh')}</button>
        </div>
        <div id="bulk"></div>
        <div class="tbl-wrap"><table class="grid" id="g"><thead></thead><tbody></tbody><tfoot></tfoot></table></div>
        <div class="mcards" id="mc"></div>
        <div class="foot"><span id="cnt"></span><div class="grow"></div>Hiển thị
          <select class="input sm" id="ps" style="width:auto">${[20, 50, 100, 500].map(n => `<option ${n === st.size ? 'selected' : ''}>${n}</option>`).join('')}</select>
          <button class="btn sm icon" id="pp">‹</button><span id="pg"></span><button class="btn sm icon" id="pn">›</button></div>
      </div>`;
    const drawHead = () => {
      const cols = visibleCols(mod);
      $('#g thead').innerHTML = `<tr><th class="cb nosort"><input type="checkbox" id="sa" aria-label="Chọn tất cả"></th>
        ${cols.map(c => `<th data-s="${c.k}" class="${isNum(c) ? 'num' : ''}">${esc(c.label)}<span class="sort">${st.sort === c.k ? (st.dir > 0 ? '▲' : '▼') : ''}</span></th>`).join('')}
        <th data-s="created_at">Ngày tạo<span class="sort">${st.sort === 'created_at' ? (st.dir > 0 ? '▲' : '▼') : ''}</span></th><th class="actc nosort"></th></tr>
        ${st.showF ? `<tr class="filters"><th></th>${cols.map(c => `<th>${filterInput(c, st.f[c.k])}</th>`).join('')}<th></th><th class="actc"></th></tr>` : ''}`;
      $$('#g thead th[data-s]').forEach(th => th.onclick = () => { const k = th.dataset.s; if (st.sort === k) st.dir *= -1; else { st.sort = k; st.dir = 1; } drawHead(); drawBody(); });
      $$('#g [data-f]').forEach(inp => {
        const ev = inp.tagName === 'SELECT' ? 'change' : 'input';
        inp.addEventListener(ev, () => { st.f[inp.dataset.f] = inp.value; st.page = 1; clearTimeout(inp._t); inp._t = setTimeout(drawBody, ev === 'input' ? 200 : 0); });
      });
      $('#sa').onchange = e => { const { rows } = compute(mod, st); pageRows(rows).forEach(r => e.target.checked ? st.sel.add(r.id) : st.sel.delete(r.id)); drawBody(); };
      $('#tf').classList.toggle('primary', st.showF);
    };
    const pageRows = rows => rows.slice((st.page - 1) * st.size, st.page * st.size);
    const drawBody = () => {
      const { rows, cols, counts } = compute(mod, st);
      const pages = Math.max(1, Math.ceil(rows.length / st.size)); if (st.page > pages) st.page = pages;
      const view = pageRows(rows);
      if (sf) { const total = Object.values(counts).reduce((a, b) => a + b, 0); $('#tabs').innerHTML = `<button data-st="" class="${!st.status ? 'on' : ''}">Tất cả <span class="n">${total}</span></button>` + sf.options.map(o => `<button data-st="${esc(o)}" class="${st.status === o ? 'on' : ''}">${esc(o)} <span class="n">${counts[o] || 0}</span></button>`).join(''); $$('#tabs button').forEach(b => b.onclick = () => { st.status = b.dataset.st; st.page = 1; drawBody(); }); }
      const sums = cols.filter(c => c.sum);
      $('#g tbody').innerHTML = view.length ? view.map(r => `<tr data-id="${r.id}" class="${st.sel.has(r.id) ? 'sel' : ''}"><td class="cb"><input type="checkbox" class="cs" ${st.sel.has(r.id) ? 'checked' : ''} aria-label="Chọn"></td>
          ${cols.map((c, i) => `<td class="${isNum(c) ? 'num' : ''} ${i === 0 ? 'code' : ''}" title="${esc(String(rawValue(c, r)).slice(0, 200))}">${cell(c, r)}</td>`).join('')}
          <td class="muted">${U.date(r.created_at)}</td>
          <td class="actc"><span class="row-acts">${acts.map(a => ROW_ACTIONS[a].show(r) ? `<button data-a="${a}" class="ok" title="${esc(ROW_ACTIONS[a].label(r))}">${ic(ROW_ACTIONS[a].icon(r))}</button>` : '').join('')}${ro ? '' : `<button data-a="edit" title="Sửa">${ic('edit')}</button><button data-a="dup" title="Sao chép">${ic('copy')}</button><button data-a="del" class="del" title="Xoá">${ic('trash')}</button>`}</span></td></tr>`).join('')
        : `<tr><td colspan="${cols.length + 3}"><div class="empty">${ic('inbox')}Không có dữ liệu phù hợp</div></td></tr>`;
      $('#g tfoot').innerHTML = sums.length && rows.length ? `<tr><td></td>${cols.map((c, i) => `<td class="num">${c.sum ? U.money(rows.reduce((s, r) => s + U.num(rawValue(c, r)), 0)) : i === 0 ? '<span style="float:left">Tổng</span>' : ''}</td>`).join('')}<td></td><td class="actc"></td></tr>` : '';
      $('#mc').innerHTML = view.map(r => `<div class="mcard" data-id="${r.id}"><div class="t"><span>${esc(rawValue(cols[0], r))}</span>${sf ? chip(r[sf.k]) : ''}</div><div class="m">${cols.slice(1, 6).filter(c => c !== sf && c.type !== 'image').map(c => `<span>${esc(c.label)}</span><span>${cell(c, r) || '—'}</span>`).join('')}</div></div>`).join('') || '<div class="empty">Không có dữ liệu phù hợp</div>';
      $('#cnt').innerHTML = `<b>${rows.length.toLocaleString('vi-VN')}</b> bản ghi`;
      $('#pg').textContent = `${st.page} / ${pages}`;
      $('#pp').disabled = st.page <= 1; $('#pn').disabled = st.page >= pages;
      const sa = $('#sa'); if (sa) sa.checked = view.length > 0 && view.every(r => st.sel.has(r.id));
      drawBulk();
      $$('#g .cs').forEach(cb => { cb.onclick = e => e.stopPropagation(); cb.onchange = () => { const id = cb.closest('tr').dataset.id; cb.checked ? st.sel.add(id) : st.sel.delete(id); drawBody(); }; });
      $$('#g tbody tr[data-id], #mc .mcard').forEach(tr => tr.onclick = e => { if (e.target.closest('button, input, a, img[data-zoom]')) return; openDetail(mod, tr.dataset.id, drawBody); });
      $$('#g tbody [data-a]').forEach(b => b.onclick = e => {
        e.stopPropagation();
        const id = b.closest('tr').dataset.id; const r = Store.get(mod.key, id); const act = b.dataset.a;
        if (act === 'edit') openForm(mod, r, drawBody);
        else if (act === 'dup') duplicate(mod, r, drawBody);
        else if (act === 'del') { const lk = lockDelete(mod.key, Store.get(mod.key, id)); if (lk) alert(lk); else if (confirm('Chuyển bản ghi này vào thùng rác? (Có thể khôi phục trong Quản trị → Thùng rác)')) { const old = Store.get(mod.key, id); Store.remove(mod.key, id); afterRemove(mod.key, old); st.sel.delete(id); toast('Đã chuyển vào thùng rác'); drawBody(); refreshBell(); } }
        else ROW_ACTIONS[act].run(r, drawBody);
      });
    };
    const drawBulk = () => {
      const box = $('#bulk'); if (!st.sel.size) { box.innerHTML = ''; return; }
      const sel = [...st.sel].map(id => Store.get(mod.key, id)).filter(r => r && !r._deleted);
      const bulks = acts.filter(a => ROW_ACTIONS[a].bulk).map(a => { const b = ROW_ACTIONS[a].bulk; const n = sel.filter(b.ok).length; return n ? `<button class="btn sm ok" data-b="${a}">${ic('check')} ${esc(b.label)} (${n})</button>` : ''; }).join('');
      box.innerHTML = `<div class="bulkbar">Đã chọn ${st.sel.size}<span style="flex:1"></span>${bulks}${ro ? '' : `<button class="btn sm danger" id="bdel">${ic('trash')} Xoá</button>`}<button class="btn sm ghost" id="bx">Bỏ chọn</button></div>`;
      $$('[data-b]', box).forEach(b => b.onclick = () => { const def = ROW_ACTIONS[b.dataset.b].bulk; const list = sel.filter(def.ok); if (def.run(list) !== false) { st.sel.clear(); drawBody(); refreshBell(); } });
      if ($('#bdel', box)) $('#bdel', box).onclick = () => { if (confirm(`Chuyển ${st.sel.size} bản ghi đã chọn vào thùng rác?`)) { const no = []; st.sel.forEach(id => { const old = Store.get(mod.key, id), lk = lockDelete(mod.key, old); if (lk) return no.push(lk); Store.remove(mod.key, id); afterRemove(mod.key, old); }); st.sel.clear(); if (no.length) alert(no.slice(0, 5).join('\n\n')); else toast('Đã chuyển vào thùng rác'); drawBody(); refreshBell(); } };
      $('#bx', box).onclick = () => { st.sel.clear(); drawBody(); };
    };
    $('#q').oninput = e => { st.q = e.target.value; st.page = 1; clearTimeout(e.target._t); e.target._t = setTimeout(drawBody, 200); };
    if (df) { $('#d1').onchange = e => { st.from = e.target.value; st.page = 1; drawBody(); }; $('#d2').onchange = e => { st.to = e.target.value; st.page = 1; drawBody(); }; }
    $('#tf').onclick = () => { st.showF = !st.showF; if (!st.showF) st.f = {}; drawHead(); drawBody(); };
    $('#cc').onclick = e => {
      const vis = visibleCols(mod).map(c => c.k);
      popover(e.currentTarget, `<div class="item muted" style="font-size:12px">Chọn cột hiển thị</div>${fieldsOf(mod).filter(f => f.type !== 'password').map(f => `<label><input type="checkbox" value="${f.k}" ${vis.includes(f.k) ? 'checked' : ''}> ${esc(f.label)}</label>`).join('')}<div class="sep"></div><a id="cdef">${ic('undo')} Về mặc định</a>`, pop => {
        pop.style.maxHeight = '60vh'; pop.style.overflowY = 'auto';
        $$('input', pop).forEach(cb => cb.onchange = () => { const ks = $$('input:checked', pop).map(i => i.value); if (!ks.length) { cb.checked = true; return; } prefs.set('cols_' + mod.key, ks); drawHead(); drawBody(); });
        $('#cdef', pop).onclick = () => { localStorage.removeItem(PK + 'cols_' + mod.key); drawHead(); drawBody(); };
      });
    };
    $('#clr').onclick = () => { Object.assign(st, { f: {}, q: '', status: '', from: '', to: '', page: 1 }); st.sel.clear(); renderList(mod, el); };
    $('#ps').onchange = e => { st.size = +e.target.value; st.page = 1; drawBody(); };
    $('#pp').onclick = () => { st.page--; drawBody(); }; $('#pn').onclick = () => { st.page++; drawBody(); };
    if ($('#add')) $('#add').onclick = () => openForm(mod, null, drawBody);
    $('#csv').onclick = () => exportCSV(mod, compute(mod, st));
    $('#prt').onclick = () => window.print();
    (mod.headerActions || []).forEach(a => { const b = $('#ha_' + a); if (b) b.onclick = () => HEADER_ACTIONS[a].run(drawBody); });
    drawHead(); drawBody();
    if (q && q.get('id') && Store.get(mod.key, q.get('id'))) openDetail(mod, q.get('id'), drawBody);
  }
  function filterInput(c, v) {
    v = v || '';
    if (c.type === 'select') return `<select data-f="${c.k}"><option value="">Tất cả</option>${c.options.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    if (c.type === 'image') return '';
    const ph = isNum(c) ? '>=, <, =' : c.type === 'date' ? 'yyyy-mm' : 'Chứa…';
    return `<input data-f="${c.k}" value="${esc(v)}" placeholder="${ph}">`;
  }
  function exportCSV(mod, { rows, cols }) {
    const head = cols.filter(c => c.type !== 'image').concat([{ k: 'created_by', label: 'Người tạo' }, { k: 'created_at', label: 'Ngày tạo' }]);
    const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
    const lines = [head.map(c => q(c.label)).join(',')].concat(rows.map(r => head.map(c => q(c.type ? rawValue(c, r) : r[c.k])).join(',')));
    download(mod.key + '_' + U.today() + '.csv', '﻿' + lines.join('\r\n'), 'text/csv');
  }
  function duplicate(mod, r, after) { const c = Object.assign({}, r); delete c.id; delete c._deleted; delete c._deleted_by; mod.fields.forEach(f => { if (f.type === 'code') c[f.k] = ''; }); openForm(mod, c, after, true); }

  /* ---------- Detail drawer ---------- */
  function related(modKey, id) {
    const out = [];
    Object.values(M).filter(m => !blocked(m.key)).forEach(m => m.fields.forEach(f => {
      if (f.ref !== modKey || (f.type !== 'ref' && f.type !== 'refs')) return;
      const n = Store.all(m.key).filter(r => f.type === 'ref' ? r[f.k] === id : (r[f.k] || []).includes(id)).length;
      if (n) out.push({ m, f, n });
    }));
    return out;
  }
  // Nội bộ: mọi chi phí của chuyến tách rõ từng khoản + lời lỗ
  function costBox(o) {
    const b = Store.orderBook(o), m = x => U.money(x), st = 'style="text-align:right;white-space:nowrap"';
    const line = (name, sub, amt, extra = '') => `<tr><td style="white-space:normal;max-width:none">${name}${sub ? `<br><small class="muted">${sub}</small>` : ''}</td><td>${extra}</td><td ${st}>${m(amt)}</td></tr>`;
    const item = x => line(`<a href="#/m/cost_request?id=${x.r.id}">${esc(x.name)}</a>`, [U.date(x.r.date), esc(x.r.code), x.r.inv_no ? 'HĐ ' + esc(x.r.inv_no) : '', x.shared ? 'chia đều các đơn chung chuyến' : ''].filter(Boolean).join(' · '), x.amount, (x.r.image ? Store.img(x.r.image, 'data-zoom alt="Chứng từ" style="width:32px;height:32px;object-fit:cover;border-radius:6px"') + ' ' : '') + chip(x.r.status));
    const own = b.rows.filter(x => !x.chiho), ch = b.rows.filter(x => x.chiho), head = t => `<tr><td colspan="3" style="background:var(--surface-2)"><b>${t}</b></td></tr>`, sum = (l, v, c = '') => `<tr><td colspan="2"><b>${l}</b></td><td ${st}><b class="${c}">${m(v)}</b></td></tr>`;
    return `<div class="sec-t">Chi phí chuyến và lời lỗ (nội bộ)</div><table class="grid" id="costBox" style="width:100%"><tbody>
      ${head('Chi phí xe')}${own.map(item).join('')}${b.fuel ? line('Tiền dầu', esc(b.fuelSrc), b.fuel) : `<tr><td colspan="3" class="muted">Chưa tính dầu cho chuyến</td></tr>`}${b.hire && canFin() ? line('Thuê xe ngoài', esc(Store.label('contractor', (Store.get('vehicle', o.vehicle_id) || {}).contractor_id) || ''), b.hire) : ''}${canWage() && b.wage ? line('Lương chuyến tài xế', esc(Store.label('driver', o.driver_id)), b.wage) : ''}${canWage() && b.base ? line('Lương cơ bản của ngày', (n => n > 1 ? `Ngày này xe chạy ${n} chuyến, chia đều` : 'Lương tháng ÷ 26')(Store.dayTrips(o)), b.base) : ''}
      ${canWage() ? sum('Tổng chi phí', b.total) + (b.rev ? sum(`Cước (${Store.revBasis() === 'Trước VAT' ? 'trước VAT' : 'gồm VAT'})`, b.rev) + sum(b.profit >= 0 ? 'Lời' : 'Lỗ', b.profit, b.profit >= 0 ? 'pos' : 'neg') : '<tr><td colspan="3" class="muted">Chưa nhập cước nên chưa tính được lời lỗ</td></tr>') : ''}
      ${ch.length ? head('Chi hộ khách (khách trả lại, không tính lời lỗ)') + ch.map(item).join('') : ''}</tbody></table>
      ${b.wait ? `<div class="hint" style="margin-top:6px">Còn ${m(b.wait)} đ chờ duyệt, chưa tính vào tổng.</div>` : ''}<div class="hint" style="margin-top:6px">Chưa gồm chi phí cố định của xe (khấu hao, bảo hiểm…); xem ở Lãi lỗ theo đầu xe.</div>`;
  }
  // Gửi khách: chỉ cước, phát sinh, chi hộ
  function custBox(o) {
    const d = TMG_BK.custDoc(o), r = (l, v) => `<div>${l}</div><div>${U.money(v)} đ</div>`;
    return `<div class="sec-t">Gửi khách</div><div class="dl">${r('Cước vận chuyển', d.main)}${r('Chi phí phát sinh', d.extra)}${r('VAT ' + esc(d.vatRate), d.vat)}${r('Chi hộ', d.chihoTotal)}<div><b>Khách phải trả</b></div><div><b>${U.money(d.total)} đ</b></div></div><button class="btn sm" style="margin-top:10px" data-cust>${ic('doc')} Xem phiếu gửi khách</button>`;
  }
  const custStatus = o => { const it = Store.receivables().items.filter(x => x.order === o.id), left = it.reduce((s, x) => s + x.remain, 0); return !U.num(o.freight) ? 'Chưa nhập cước' : !it.length ? 'Chưa ghi công nợ' : left <= 0 ? 'Đã thanh toán' : it.some(x => x.paid) ? 'Thanh toán một phần' : 'Chưa thanh toán'; };
  // In / lưu PDF: khổ ngang, cùng khuôn với file Excel
  function printBK(inv, title) { const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; document.body.appendChild(f); f.contentDocument.write(`<title>${esc(title)}</title><style>@page{size:A4 landscape;margin:8mm}body{margin:0}</style>${TMG_BK.html(inv)}`); f.contentDocument.close(); setTimeout(() => { f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }, 300); }
  // Thiếu thông tin in trên bảng kê thì nhắc kèm đường dẫn sửa
  function bkMissing(inv) {
    const s = Store.settings(), c = Store.get('customer', inv.customer_id) || {}, co = [['logo', 'logo'], ['address', 'địa chỉ'], ['email', 'email'], ['phone', 'điện thoại'], ['bank', 'tài khoản nhận cước'], ['chiho_bank', 'tài khoản nhận chi hộ']].filter(([k]) => !s[k]).map(x => x[1]), cu = [['address', 'địa chỉ'], ['tax_code', 'MST']].filter(([k]) => !c[k]).map(x => x[1]);
    return (co.length ? `<div class="hint">Công ty còn thiếu: ${co.join(', ')}. <a href="#/p/settings" data-close>Điền ở Thiết lập công ty</a></div>` : '') + (cu.length || !c.inv_name ? `<div class="hint">Khách ${esc(c.name || '')} còn thiếu: ${[!c.inv_name && 'tên công ty trên bảng kê', ...cu].filter(Boolean).join(', ')}. <a href="#/m/customer?id=${esc(c.id || '')}" data-close>Điền ở hồ sơ khách</a></div>` : '');
  }
  const custText = o => { const d = TMG_BK.custDoc(o); return [`${Store.orderName(o)} - ${U.date(o.drop_date || o.pickup_date)}`].concat(d.freight.map(x => `${x.name}: ${U.money(x.amount)} đ`), d.base ? [`VAT ${d.vatRate}: ${U.money(d.vat)} đ`] : [], d.chiho.map(x => `Chi hộ ${x.name}${x.inv ? ' (HĐ ' + x.inv + ')' : ''}: ${U.money(x.amount)} đ`), [`TỔNG CỘNG: ${U.money(d.total)} đ`]).join('\n'); };
  const custInv = list => ({ customer_id: list[0].customer_id, vat: list[0].vat || '8%', order_ids: list.map(o => o.id), code: list.length === 1 ? list[0].order_no || list[0].code : 'GK' });
  const chWait = o => Store.orderBook(o).rows.filter(x => x.chiho && !x.ok).reduce((s, x) => s + x.amount, 0);
  function custPaper(o) {
    const w = chWait(o), inv = custInv([o]), d = TMG_BK.custDoc(o);
    overlay(`<div class="modal xl"><div class="m-h"><h3>Phiếu gửi khách</h3><button class="btn ghost icon" data-close>${ic('x')}</button></div><div class="m-b">${U.num(o.freight) ? '' : '<div class="err" style="margin-bottom:10px">Đơn chưa nhập cước. Nhập cước trước khi gửi khách.</div>'}${w ? `<div class="err" style="margin-bottom:10px">Còn ${U.money(w)} đ chi hộ tài xế báo chưa duyệt, chưa có trong phiếu này. Duyệt xong rồi hãy gửi.</div>` : ''}<div class="mini-kpis" style="margin-bottom:12px"><div><small>Tiền cước (gồm VAT)</small><b>${U.money(d.freightTotal)}</b></div><div><small>Chi hộ</small><b>${U.money(d.chihoTotal)}</b></div><div><small>Khách phải trả</small><b>${U.money(d.total)}</b></div></div><div class="cp" style="overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff">${TMG_BK.html(inv)}</div>${bkMissing(inv)}</div>
      <div class="m-f"><button class="btn" id="cpT">${ic('copy')} Sao chép nội dung</button><button class="btn" id="cpX">${ic('dl')} Tải Excel</button><button class="btn primary" id="cpP">${ic('print')} In / lưu PDF</button></div></div>`, layer => {
      $('#cpT', layer).onclick = async () => { try { await navigator.clipboard.writeText(custText(o)); toast('Đã sao chép, dán vào Zalo / email'); } catch (e) { prompt('Sao chép nội dung:', custText(o)); } };
      $('#cpX', layer).onclick = () => downloadBK(inv);
      $('#cpP', layer).onclick = () => printBK(inv, Store.orderName(o));
    });
  }
  // Mỗi đơn của khách = 1 dòng { F: cước, C: chi hộ }; công nợ lấy đúng số ở Công nợ & thanh toán
  function custRows(cust) {
    const it = new Map(), loose = []; Store.receivables().items.filter(x => x.customer === cust).forEach(x => { const o = x.order && Store.get('order', x.order); if (o && !o._deleted && o.customer_id === cust) (it.get(o.id) || it.set(o.id, []).get(o.id)).push(x); else loose.push(x); });
    const cash = new Set(Store.all('revenue').filter(r => r.order_id && r.collect && r.collect !== 'Công nợ' && r.status === 'Đã xác nhận').map(r => r.order_id));
    const part = (l, due, cashPaid) => { const D = l.length ? l.reduce((s, x) => s + x.due, 0) : due, P = l.length ? l.reduce((s, x) => s + x.paid, 0) : cashPaid ? due : 0; return { items: l, due: D, paid: P, remain: D - P, state: !D ? '' : P >= D ? 'Đã thu' : P > 0 ? 'Thu một phần' : l.length ? 'Chưa thu' : 'Chưa ghi công nợ' }; };
    const rows = Store.all('order').filter(o => o.customer_id === cust && o.status !== 'Hủy').map(o => {
      const d = TMG_BK.custDoc(o), l = it.get(o.id) || [], rv = l.filter(x => x.t === 'revenue'), ch = l.filter(x => x.t === 'chi_ho');
      return { key: o.id, o, d, date: String(o.drop_date || o.pickup_date || ''), name: Store.orderName(o), booking: o.booking || '', plate: Store.label('vehicle', o.vehicle_id, 'plate'), fr: d.freight.concat(d.vat ? [{ name: 'VAT ' + d.vatRate, amount: d.vat }] : []), ch: d.chiho, F: part(rv, d.freightTotal, cash.has(o.id)), C: part(ch, d.chihoTotal), invoice: o.invoice_ref || (rv[0] || {}).inv || '', invDate: o.invoice_date || '' };
    });
    loose.forEach(x => rows.push({ key: x.t + ':' + x.id, date: x.date, name: (x.t === 'chi_ho' ? 'Chi hộ ' + (x.rec.cont_no || x.rec.code) : 'Doanh thu ' + (x.rec.code || '')) + ' (chưa gắn đơn)', booking: '', plate: Store.label('vehicle', x.rec.vehicle_id, 'plate'), fr: x.t === 'revenue' ? [{ name: x.rec.type || 'Doanh thu', amount: x.due }] : [], ch: x.t === 'chi_ho' ? [{ name: x.rec.kind || 'Chi hộ', inv: x.rec.lift_inv || x.rec.drop_inv, amount: x.due }] : [], F: part(x.t === 'revenue' ? [x] : [], 0), C: part(x.t === 'chi_ho' ? [x] : [], 0), invoice: x.inv, invDate: '' }));
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }
  // Thu tiền riêng cước (F) hoặc chi hộ (C), trừ đúng các đơn đã chọn
  function collectDialog(rows, t, after) {
    const items = rows.flatMap(r => r[t].items).filter(x => x.remain > 0), left = items.reduce((s, x) => s + x.remain, 0), what = t === 'F' ? 'tiền cước' : 'chi hộ'; if (!items.length) return alert(`Các đơn đã chọn không còn ${what} phải thu (hoặc đơn chưa hoàn thành nên chưa ghi công nợ).`);
    overlay(`<form class="modal sm" id="cd" novalidate><div class="m-h"><div style="flex:1"><div class="sub">${esc(rows.length === 1 ? rows[0].name : rows.length + ' đơn')}</div><h3>Thu ${what}</h3></div><button type="button" class="btn ghost icon" data-close>${ic('x')}</button></div><div class="m-b">
      <div class="field" style="margin-bottom:10px"><label>Số tiền khách trả (còn nợ ${U.money(left)} đ)</label><input name="a" inputmode="numeric" value="${U.money(left)}"></div><div class="field" style="margin-bottom:10px"><label>Ngày</label><input type="date" name="d" value="${U.today()}"></div>
      <div class="field" style="margin-bottom:10px"><label>Hình thức</label><select name="m"><option>Chuyển khoản</option><option>Tiền mặt</option><option>Bù trừ</option></select></div><div class="field"><label>Ghi chú</label><input name="n"></div><div class="err" id="cdE"></div></div>
      <div class="m-f"><button type="button" class="btn" data-close>Huỷ</button><button class="btn primary">${ic('check')} Đã thu</button></div></form>`, (layer, close) => {
      const f = $('#cd', layer).elements; f.a.oninput = () => { f.a.value = f.a.value === '' ? '' : U.money(U.num(f.a.value)); };
      $('#cd', layer).onsubmit = e => {
        e.preventDefault(); let amt = U.num(f.a.value); const err = x => { $('#cdE', layer).textContent = x; }; if (amt <= 0) return err('Nhập số tiền'); if (amt > left) return err(`Lớn hơn số còn nợ. Khách trả dư thì ghi ở Công nợ & thanh toán.`);
        const total = amt, alloc = []; items.forEach(x => { const a = Math.min(amt, x.remain); if (a > 0) { alloc.push({ t: x.t, id: x.id, a }); amt -= a; } });
        Store.insert('customer_payment', { code: Store.nextCode('customer_payment', 'TT'), date: f.d.value || U.today(), customer_id: items[0].customer, amount: total, method: f.m.value, note: f.n.value || `Thu ${what}: ${rows.map(r => r.name).join(', ').slice(0, 200)}`, alloc, auto: 'Không' }); syncInvoices(items[0].customer); close(); toast(`Đã thu ${what} ${U.money(total)} đ`); after();
      };
    });
  }
  function invoiceDialog(rows, after) {
    if (!rows.length) return alert('Các đơn đã chọn chưa có tiền cước.'); const one = rows.length === 1 ? rows[0] : {};
    overlay(`<form class="modal sm" id="hd" novalidate><div class="m-h"><div style="flex:1"><div class="sub">${esc(one.name || rows.length + ' đơn')}</div><h3>Hoá đơn đã xuất</h3></div><button type="button" class="btn ghost icon" data-close>${ic('x')}</button></div><div class="m-b"><div class="field" style="margin-bottom:10px"><label>Số hoá đơn</label><input name="n" value="${esc(one.invoice || '')}"><div class="hint">Xoá trống để chuyển về "Chưa xuất".</div></div><div class="field"><label>Ngày xuất</label><input type="date" name="d" value="${esc(one.invDate || U.today())}"></div></div><div class="m-f"><button type="button" class="btn" data-close>Huỷ</button><button class="btn primary">${ic('check')} Lưu</button></div></form>`, (layer, close) => {
      $('#hd', layer).onsubmit = e => {
        e.preventDefault(); const f = e.target.elements, no = f.n.value.trim(), set = (c, r) => { if (r && (r.invoice_ref || '') !== no) Store.update(c, r.id, { invoice_ref: no }); };
        rows.forEach(r => { const old = r.invoice; if (r.o) Store.update('order', r.o.id, { invoice_ref: no, invoice_date: no ? f.d.value : '' }); r.F.items.forEach(x => set('revenue', x.rec)); r.C.items.forEach(x => { if (!x.inv || x.inv === old) set('chi_ho', x.rec); }); });
        close(); toast(no ? 'Đã ghi hoá đơn ' + no : 'Đã bỏ số hoá đơn'); after();
      };
    });
  }
  // Lời lỗ từng ngày của 1 xe: lương cơ bản trừ 1 lần mỗi ngày công, lương chuyến và dầu theo từng chuyến
  function dayTable(f, vid, st) {
    const D = new Map(), get = d => D.get(d) || D.set(d, { d, n: 0, rev: 0, fuel: 0, base: 0, trip: 0, oth: 0 }).get(d);
    f.rows.forEach(r => { const x = get(String(r.date).slice(0, 10)), a = r.amount; if (r.kind === 'rev') { x.rev += a; } else if (r.kind === 'cost') { if (r.cat === 'Lương cơ bản') x.base += a; else if (r.src === 'Lương tài xế' && r.cat === 'Lương chuyến') x.trip += a; else if (r.src === 'Nhiên liệu') x.fuel += a; else x.oth += a; } });
    Store.all('order').forEach(o => { const d = String(o.drop_date || o.pickup_date || '').slice(0, 10); if (o.vehicle_id === vid && o.status === 'Hoàn thành' && d >= st.from && d <= st.to) get(d).n++; });
    const l = [...D.values()].filter(x => x.n || x.rev || x.fuel || x.base || x.trip || x.oth).sort((a, b) => b.d.localeCompare(a.d)), c = x => `<td class="num">${x ? U.money(x) : '—'}</td>`, T = k => l.reduce((s, x) => s + x[k], 0), P = x => x.rev - x.fuel - x.base - x.trip - x.oth, dow = d => ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(d + 'T12:00:00').getDay()];
    return `<div class="card"><div class="card-h"><h3>Lời lỗ theo từng ngày</h3></div><div class="card-b" style="max-height:480px;overflow:auto"><table class="grid" id="dayT"><thead><tr><th class="nosort">Ngày</th>${['Chuyến', 'Doanh thu', 'Tiền dầu', 'Lương cơ bản', 'Lương chuyến', 'Chi phí khác', 'Lời / lỗ'].map(h => `<th class="num nosort">${h}</th>`).join('')}</tr></thead><tbody>${l.map(x => `<tr><td><b>${dow(x.d)}</b> ${U.date(x.d)}</td>${c(x.n)}${c(x.rev)}${c(x.fuel)}${c(x.base)}${c(x.trip)}${c(x.oth)}<td class="num"><b class="${P(x) >= 0 ? 'pos' : 'neg'}">${U.money(P(x))}</b></td></tr>`).join('')}</tbody><tfoot><tr><td>Tổng</td>${['n', 'rev', 'fuel', 'base', 'trip', 'oth'].map(k => `<td class="num">${U.money(T(k))}</td>`).join('')}<td class="num">${U.money(l.reduce((s, x) => s + P(x), 0))}</td></tr></tfoot></table></div></div>`;
  }
  // Hộp gửi yêu cầu. x: { order, location, stay } (stay: cont đang gửi ở depot, cần lấy ra)
  function askDriver(x, done) {
    const stay = x.stay, ords = Store.all('order').filter(o => o.vehicle_id && !['Hủy', 'Khởi tạo'].includes(o.status)).sort((a, b) => String(b.pickup_date).localeCompare(String(a.pickup_date))).slice(0, 80), locs = Store.all('location').slice().sort((a, b) => (a.type !== 'Depot') - (b.type !== 'Depot') || String(a.name).localeCompare(String(b.name), 'vi')), D = n => { const d = new Date(U.today() + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    const o0 = x.order || (stay && stay.order.id ? stay.order : null), kind0 = stay ? Store.TASK_PICK : Store.TASK_DROP;
    if (!o0 && !ords.length) return alert('Chưa có đơn hàng nào đã gán xe.'); if (!locs.length) return alert('Chưa có depot nào. Vào Vận hành → Depot / địa điểm để thêm trước.');
    overlay(`<form class="modal" id="ak" novalidate><div class="m-h"><div style="flex:1"><div class="sub">Hiện ngay trên App tài xế</div><h3>Gửi yêu cầu cho tài xế</h3></div><button type="button" class="btn ghost icon" data-close>${ic('x')}</button></div><div class="m-b">
      <div class="field"><label>Yêu cầu</label><div class="seg" id="akK" style="flex-wrap:wrap">${Store.TASK_KINDS.map(k => `<button type="button" data-k="${k}" class="${k === kind0 ? 'on' : ''}">${k}</button>`).join('')}</div></div>
      <div class="form-grid"><div class="field"><label>Đơn hàng</label><select name="o">${(o0 && !ords.some(o => o.id === o0.id) ? [o0] : []).concat(ords).map(o => `<option value="${o.id}" ${o0 && o0.id === o.id ? 'selected' : ''}>${esc(Store.orderName(o))} · ${esc(Store.label('vehicle', o.vehicle_id, 'plate'))}</option>`).join('')}</select></div>
        <div class="field"><label>Xe thực hiện</label><select name="v">${Store.all('vehicle').filter(v => v.subcontract !== 'Có').map(v => `<option value="${v.id}">${esc(v.plate)}${v.driver_id ? ' · ' + esc(Store.label('driver', v.driver_id)) : ''}</option>`).join('')}</select></div>
        <div class="field" data-loc><label>Depot / địa điểm</label><select name="l">${locs.map(l => `<option value="${l.id}" ${(x.location || (stay && stay.loc.id)) === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select><div class="hint" data-li style="margin-top:6px"></div></div>
        <div class="field"><label>Ngày làm</label><input type="date" name="d" value="${U.today()}"></div>
        <div class="field" data-day><label>Gửi mấy ngày</label><input type="number" name="n" min="1" max="60" value="2"></div><div class="field" data-day><label>Ngày lấy lại</label><input type="date" name="u" value="${D(2)}"></div></div>
      <div class="field"><label>Dặn thêm (không bắt buộc)</label><textarea name="c" rows="2" placeholder="VD: Đóng hàng xong gọi văn phòng trước khi hạ"></textarea></div><div class="hint" id="akS"></div><div class="err" id="akE"></div></div>
      <div class="m-f"><button type="button" class="btn" data-close>Huỷ</button><button class="btn primary">${ic('check')} Gửi tài xế</button></div></form>`, (layer, close) => {
      const f = $('#ak', layer).elements; let kind = kind0; const oOf = () => Store.get('order', f.o.value) || {}, lOf = () => Store.get('location', f.l.value) || {}, add = (d, n) => { const t = new Date(d + 'T12:00:00'); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); };
      const text = () => { const l = lOf().name, u = U.date(f.u.value); return kind === Store.TASK_DROP ? `Xong hàng thì hạ tạm cont ở ${l}, gửi ${f.n.value || 1} ngày, ngày ${u} lấy lại.` : kind === Store.TASK_PICK ? `Lấy cont đang gửi ở ${l} ra, ngày ${U.date(f.d.value)}.` : kind === 'Yêu cầu khác' ? 'Tài xế sẽ thấy nội dung bạn ghi ở ô Dặn thêm.' : `Đi đóng / rút hàng ở ${l}, ngày ${U.date(f.d.value)}.`; };
      const draw = () => { $$('[data-k]', layer).forEach(b => b.classList.toggle('on', b.dataset.k === kind)); $$('[data-day]', layer).forEach(e => { e.style.display = kind === Store.TASK_DROP ? '' : 'none'; }); $('[data-loc]', layer).style.display = kind === 'Yêu cầu khác' ? 'none' : ''; const l = lOf(), n = Number(f.n.value) || 0; $('[data-li]', layer).innerHTML = [l.empty_terms && 'Gửi cont rỗng: ' + esc(l.empty_terms), U.num(l.price_day) && `Giá ${U.money(l.price_day)} đ/ngày${kind === Store.TASK_DROP && n ? `, ${n} ngày khoảng <b>${U.money(n * U.num(l.price_day))} đ</b>` : ''}`].filter(Boolean).join('<br>'); $('#akS', layer).textContent = 'Tài xế sẽ thấy: ' + text(); };
      const car = () => { if (oOf().vehicle_id) f.v.value = oOf().vehicle_id; }; car(); $$('[data-k]', layer).forEach(b => b.onclick = () => { kind = b.dataset.k; draw(); });
      f.o.onchange = () => { car(); draw(); }; f.l.onchange = draw; f.d.onchange = () => { f.u.value = add(f.d.value || U.today(), Number(f.n.value) || 1); draw(); }; f.n.oninput = () => { f.u.value = add(f.d.value || U.today(), Number(f.n.value) || 1); draw(); }; f.u.onchange = () => { f.n.value = Math.max(1, Math.round((new Date(f.u.value) - new Date(f.d.value)) / 864e5)); draw(); }; draw();
      $('#ak', layer).onsubmit = e => {
        e.preventDefault(); const more = f.c.value.trim(), other = kind === 'Yêu cầu khác', err = m => { $('#akE', layer).textContent = m; }; if (!f.v.value) return err('Chọn xe thực hiện'); if (other && !more) return err('Ghi nội dung cần tài xế làm'); if (kind === Store.TASK_DROP && f.u.value < f.d.value) return err('Ngày lấy lại phải sau ngày hạ');
        const v = Store.get('vehicle', f.v.value) || {}, rt = Store.tripOf(f.o.value) || {};
        Store.insert('driver_task', { code: Store.nextCode('driver_task', 'YC'), status: 'Mới gửi', kind, order_id: f.o.value, route_id: rt.id || '', cont_no: oOf().order_no || '', vehicle_id: v.id, driver_id: v.driver_id || '', location_id: other ? '' : f.l.value, date: f.d.value, days: kind === Store.TASK_DROP ? Number(f.n.value) || 1 : '', due_date: kind === Store.TASK_DROP ? f.u.value : '', drop_id: kind === Store.TASK_PICK && stay ? stay.t.id : '', content: [other ? '' : text(), more].filter(Boolean).join(' ') });
        close(); toast('Đã gửi cho ' + (Store.label('driver', v.driver_id) || v.plate)); done && done(); refreshBell();
      };
    });
  }
  function openDetail(mod, id, after) {
    const r = Store.get(mod.key, id); if (!r) return;
    const sf = statusField(mod); const ro = isRO(mod);
    const fields = fieldsOf(mod).filter(f => f.type !== 'password' && f.type !== 'code');
    const vals = fields.filter(f => !hideWage(mod, f) && !(mod.key === 'order' && ['trip_cost', 'chiho_total', 'trip_profit'].includes(f.k))).map(f => { const v = rawValue(f, r); if (v === '' || v == null || (Array.isArray(v) && !v.length)) return ''; return `<div>${esc(f.label)}</div><div>${f.type === 'image' ? Store.img(r[f.k], 'data-zoom alt=""') : f.type === 'ref' && r[f.k] ? `<a href="#/m/${f.ref}?id=${r[f.k]}">${esc(v)}</a>` : cell(f, r)}</div>`; }).join('');
    let extra = '';
    if (mod.key === 'vehicle') {
      const ym = U.today().slice(0, 7); const fin = canFin() ? Store.finance({ from: ym + '-01', to: monthEnd(ym), vehicle: id }) : null;
      if (fin) extra = `<div class="sec-t">Tháng ${ym.slice(5)}/${ym.slice(0, 4)}</div><div class="mini-kpis"><div><small>Doanh thu</small><b>${short(fin.revenue)}</b></div><div><small>Chi phí</small><b>${short(fin.cost)}</b></div><div><small>Lợi nhuận</small><b class="${fin.profit >= 0 ? 'pos' : 'neg'}">${short(fin.profit)}</b></div></div><a class="rel" style="margin-top:8px" href="#/p/rpt_vehicle/${id}"><span>${ic('chart')} Xem lãi lỗ chi tiết</span>${ic('chev')}</a>`;
    }
    if (mod.key === 'order') {
      const t = Store.tripOf(id), row = (l, v) => v ? `<div>${l}</div><div>${v}</div>` : '';
      // Ảnh tài xế gửi cho đơn này: phiếu EIR, biên bản giao hàng
      const docs = Store.all('document').filter(d => d.order_id === r.id && d.image);
      const tk = Store.all('driver_task').filter(t => t.order_id === r.id).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      extra = (tk.length ? `<div class="sec-t">Yêu cầu đã gửi tài xế</div><div id="ordTasks">${tk.map(t => `<a class="rel" href="#/m/driver_task?id=${t.id}"><span>${esc(t.content || t.kind)}<br><small class="muted">${U.date(t.created_at)} · ${esc(Store.label('vehicle', t.vehicle_id, 'plate'))}</small></span>${chip(t.status)}</a>`).join('')}</div>` : '') + (docs.length ? `<div class="sec-t">Ảnh chứng từ (${docs.length})</div><div id="ordDocs" style="display:flex;flex-wrap:wrap;gap:10px">${docs.map(d => `<div style="width:120px">${Store.img(d.image, 'data-zoom alt="" style="width:120px;height:90px;object-fit:cover;border-radius:8px;border:1px solid var(--line)"')}<small class="muted" style="display:block;overflow-wrap:anywhere">${esc(d.name)}<br>${U.date(d.date)}</small></div>`).join('')}</div>` : '') + costBox(r) + (canFin() ? custBox(r) : '') + `<div class="sec-t">Chuyến xe</div>` + (t ? `<div class="dl">${row('Mã chuyến', esc(t.code) + ' ' + chip(t.status))}${row('Tài xế', esc(Store.label('driver', t.driver_id)))}${row('Km đầu → cuối', t.km_start || t.km_end ? `${t.km_start || '—'} → ${t.km_end || '—'}` : '')}${row('Km chạy', t.km_actual)}${row('Tạm ứng chuyến', U.num(t.advance) ? U.money(t.advance) + ' đ' : '')}${row('Phê duyệt', esc(t.approve))}${row('Quyết toán', esc(t.settle || 'Chưa quyết toán'))}${(t.order_ids || []).length > 1 ? row('Lưu ý', `Chuyến này chở chung ${t.order_ids.length} đơn`) : ''}</div>${ro ? '' : `<button class="btn sm" style="margin-top:10px" data-trip="edit">${ic('edit')} Sửa km / tạm ứng / chuyến</button>`}`
        : `<div class="muted" style="font-size:13px">${r.vehicle_id ? 'Chưa có chuyến. Tài xế tiếp nhận trên App thì tự có; không dùng App thì bấm nút dưới.' : 'Chưa có chuyến vì đơn chưa gán xe.'}</div>${!ro && r.vehicle_id && r.status !== 'Hủy' ? `<button class="btn sm" style="margin-top:10px" data-trip="make">${ic('plus')} Tạo chuyến</button>` : ''}`);
    }
    const rel = related(mod.key, id).filter(x => !(mod.key === 'order' && x.m.key === 'route'));
    const label = encodeURIComponent(titleOf(r) || refLabel({ ref: mod.key }, id));
    const relHTML = rel.length ? `<div class="sec-t">Liên quan</div>` + rel.map(x => `<a class="rel" href="#/m/${x.m.key}?f=${x.f.k}:${label}"><span>${esc(x.m.title)} <span class="muted">· ${esc(x.f.label)}</span></span><b>${x.n}</b></a>`).join('') : '';
    const custom = (mod.rowActions || []).filter(a => ROW_ACTIONS[a].show(r)).map(a => `<button class="btn ok" data-a="${a}">${ic(ROW_ACTIONS[a].icon(r))} ${esc(ROW_ACTIONS[a].label(r))}</button>`).join('');
    overlay(`<div class="drawer"><div class="m-h"><div style="flex:1;min-width:0"><div class="sub">${esc(mod.title)}</div><h3>${esc(titleOf(r) || 'Chi tiết')} ${sf ? chip(r[sf.k]) : ''}</h3></div><button class="btn ghost icon" data-close aria-label="Đóng">${ic('x')}</button></div>
      <div class="m-b"><div class="dl">${vals}</div>${extra}${relHTML}
        <div class="sec-t">Lịch sử</div><div class="muted" style="font-size:13px">Tạo bởi ${esc(r.created_by || '—')} lúc ${U.date(r.created_at) || '—'}${r.updated_at ? `<br>Sửa lần cuối bởi ${esc(r.updated_by)} lúc ${U.date(r.updated_at)}` : ''}</div></div>
      <div class="m-f">${custom}<span class="grow"></span>${ro ? '' : `<button class="btn danger" data-x="del">${ic('trash')} Xoá</button><button class="btn" data-x="dup">${ic('copy')} Sao chép</button><button class="btn primary" data-x="edit">${ic('edit')} Sửa</button>`}</div></div>`, (layer, close) => {
      $$('[data-cust]', layer).forEach(b => b.onclick = () => custPaper(Store.get('order', id)));
      $$('[data-trip]', layer).forEach(b => b.onclick = () => { const t = b.dataset.trip === 'make' ? TMG_BK.makeTrip(Store.get('order', id)) : Store.tripOf(id); close(); if (t) openForm(M.route, t, after); });
      $$('[data-a]', layer).forEach(b => b.onclick = () => { close(); ROW_ACTIONS[b.dataset.a].run(Store.get(mod.key, id), after); });
      $$('[data-x]', layer).forEach(b => b.onclick = () => {
        const x = b.dataset.x; const rec = Store.get(mod.key, id);
        if (x === 'edit') { close(); openForm(mod, rec, after); }
        else if (x === 'dup') { close(); duplicate(mod, rec, after); }
        else if (lockDelete(mod.key, rec)) alert(lockDelete(mod.key, rec));
        else if (confirm('Chuyển bản ghi này vào thùng rác?')) { Store.remove(mod.key, id); if (AFTER_SAVE[mod.key]) AFTER_SAVE[mod.key](null, rec); close(); toast('Đã chuyển vào thùng rác'); after && after(); refreshBell(); }
      });
      $$('a[href^="#"]', layer).forEach(a => a.addEventListener('click', () => close()));
    });
  }

  /* ---------- Form ---------- */
  const SECTIONS = [['Thông tin chung', f => !isNum(f) && !['textarea', 'image', 'refs'].includes(f.type)], ['Số tiền & số liệu', isNum], ['Chi tiết & chứng từ', f => ['textarea', 'image', 'refs'].includes(f.type)]];
  function fieldHTML(fd, v) {
    const req = fd.required ? ' <span class="req">*</span>' : '';
    const name = `name="${fd.k}"`; const ro = fd.readonly || (fd.lock && !isFinal()); const r = ro ? 'readonly' : '';
    let inp;
    switch (fd.type) {
      case 'textarea': inp = `<textarea ${name} rows="2" ${r}>${esc(v)}</textarea>`; break;
      case 'select': inp = ro ? `<input value="${esc(v)}" readonly><input type="hidden" ${name} value="${esc(v)}">` : `<select ${name}><option value=""></option>${fd.options.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`; break;
      case 'ref': inp = ro ? `<input value="${esc(refLabel(fd, v))}" readonly><input type="hidden" ${name} value="${esc(v)}">` : `<div class="combo" data-combo="${fd.k}"><input type="hidden" ${name} value="${esc(v || '')}"><input class="combo-in" value="${esc(refLabel(fd, v))}" placeholder="Gõ để tìm…" autocomplete="off" role="combobox" aria-label="${esc(fd.label)}"><div class="combo-list" role="listbox"></div></div>`; break;
      case 'refs': { const set = new Set(v || []); const opts = Store.all(fd.ref); inp = `<div class="multi" data-refs="${fd.k}">${opts.length > 8 ? '<input class="input multi-search" placeholder="Tìm…">' : ''}${opts.slice(0, 2000).map(o => `<label><input type="checkbox" value="${o.id}" ${set.has(o.id) ? 'checked' : ''}> <span>${esc(refLabel(fd, o.id))}</span></label>`).join('') || '<i class="muted">Chưa có dữ liệu</i>'}</div>`; break; }
      case 'money': inp = `<input ${name} inputmode="numeric" data-money value="${v === '' || v == null ? '' : U.money(v)}" ${r}>`; break;
      case 'num': inp = `<input ${name} type="number" step="any" value="${esc(v)}" ${r}>`; break;
      case 'date': inp = `<input ${name} type="date" value="${esc(String(v || '').slice(0, 10))}" ${r}>`; break;
      case 'datetime': inp = `<input ${name} type="datetime-local" value="${esc(v)}" ${r}>`; break;
      case 'password': inp = `<input ${name} type="password" value="${esc(v)}" autocomplete="new-password">`; break;
      case 'image': inp = `<div class="img-field"><input type="file" accept="image/*" data-img="${fd.k}"><input type="hidden" ${name} value="${esc(v)}">${v ? Store.img(v, `data-prev="${fd.k}" alt=""`) : `<img style="display:none" data-prev="${fd.k}" alt="">`}${v ? `<a data-clr="${fd.k}">Xoá ảnh</a>` : ''}</div>`; break;
      case 'code': inp = `<input ${name} value="${esc(v)}" placeholder="Tự động" ${r}>`; break;
      default: inp = `<input ${name} value="${esc(v)}" ${r}>`;
    }
    return `<div class="field ${['textarea', 'refs', 'image'].includes(fd.type) ? 'wide' : ''}"><label>${esc(fd.label)}${req}</label>${inp}${fd.hint ? `<div class="hint">${esc(fd.hint)}</div>` : ''}</div>`;
  }
  // Ô chọn có tìm kiếm (thay <select> cho danh sách dài)
  function initCombos(root, mod) {
    $$('.combo', root).forEach(c => {
      const fd = mod.fields.find(f => f.k === c.dataset.combo);
      const hid = $('input[type=hidden]', c), inp = $('.combo-in', c), list = $('.combo-list', c);
      const opts = Store.all(fd.ref).map(o => ({ id: o.id, label: String(refLabel(fd, o.id)) })).sort((a, b) => a.label.localeCompare(b.label, 'vi'));
      let shown = [], on = 0;
      const draw = (q) => {
        const n = norm(q); shown = (n ? opts.filter(o => norm(o.label).includes(n)) : opts).slice(0, 80);
        on = Math.min(on, Math.max(0, shown.length - 1));
        list.innerHTML = (fd.required ? '' : `<div data-v="" class="${!hid.value ? 'on' : ''} muted">— Không chọn —</div>`) + (shown.map((o, i) => `<div data-v="${o.id}" class="${i === on ? 'on' : ''}">${esc(o.label)}</div>`).join('') || '<div class="none">Không tìm thấy</div>');
      };
      const set = id => { hid.value = id; const o = opts.find(x => x.id === id); inp.value = o ? o.label : ''; c.classList.remove('open'); hid.dispatchEvent(new Event('change', { bubbles: true })); };
      c.setValue = set;
      inp.onfocus = () => { c.classList.add('open'); on = 0; draw(''); inp.select(); };
      inp.oninput = () => { c.classList.add('open'); on = 0; draw(inp.value); };
      inp.onkeydown = e => {
        if (e.key === 'ArrowDown') { on = Math.min(shown.length - 1, on + 1); draw(inp.value === (opts.find(o => o.id === hid.value) || {}).label ? '' : inp.value); e.preventDefault(); }
        else if (e.key === 'ArrowUp') { on = Math.max(0, on - 1); draw(inp.value === (opts.find(o => o.id === hid.value) || {}).label ? '' : inp.value); e.preventDefault(); }
        else if (e.key === 'Enter') { if (c.classList.contains('open') && shown[on]) { set(shown[on].id); e.preventDefault(); } }
        else if (e.key === 'Escape' && c.classList.contains('open')) { c.classList.remove('open'); e.preventDefault(); }
      };
      list.onmousedown = e => { const d = e.target.closest('[data-v]'); if (d) { e.preventDefault(); set(d.dataset.v); } };
      inp.onblur = () => { setTimeout(() => { c.classList.remove('open'); if (!inp.value.trim()) { if (hid.value) set(''); } else { const o = opts.find(x => x.id === hid.value); inp.value = o ? o.label : ''; } }, 120); };
    });
  }
  const setField = (form, k, v) => { const c = $(`.combo[data-combo="${k}"]`, form); if (c && c.setValue) c.setValue(v); else if (form.elements[k]) form.elements[k].value = v; };
  function readForm(mod, form, base) {
    const rec = Object.assign({}, base);
    mod.fields.forEach(fd => {
      if (fd.virtual) return;
      if (fd.type === 'refs') { rec[fd.k] = $$(`[data-refs="${fd.k}"] label input:checked`, form).map(i => i.value); return; }
      const el = form.elements[fd.k]; if (!el) return;
      let v = el.value;
      if (fd.type === 'money') v = el.value === '' ? '' : U.num(el.value);
      else if (fd.type === 'num') v = el.value === '' ? '' : Number(el.value);
      rec[fd.k] = v;
    });
    return applyCalc(mod, rec);
  }
  function openForm(mod, rec, after, isDup) {
    const editing = rec && rec.id && !isDup;
    const data = rec ? Object.assign({}, rec) : {};
    if (!rec) mod.fields.forEach(fd => { data[fd.k] = defVal(fd); });
    // Bản sao không mang theo trạng thái duyệt / quyết toán / thông tin do hệ thống ghi
    else if (!editing) mod.fields.forEach(fd => { if (fd.lock) data[fd.k] = defVal(fd); else if (fd.readonly && !fd.calc && !fd.virtual) data[fd.k] = ''; });
    applyCalc(mod, data);
    const fs = fieldsOf(mod).filter(fd => !fd.virtual && !hideWage(mod, fd) && !(mod.key === 'order' && PRICE_FIELDS.includes(fd.k) && !canPrice()));
    // Module tự khai báo nhóm (VD: đơn hàng); trường không thuộc nhóm nào dồn vào nhóm "Khác"
    const secs = (mod.sections ? (() => { const used = new Set(mod.sections.flatMap(s => s[1])); return mod.sections.map(([t, ks]) => [t, ks.map(k => fs.find(f => f.k === k)).filter(Boolean)]).concat([['Khác', fs.filter(f => !used.has(f.k))]]); })()
      : SECTIONS.map(([t, test]) => [t, fs.filter(test)])).filter(([, l]) => l.length);
    overlay(`<form class="modal" id="mf" novalidate>
      <div class="m-h"><div style="flex:1"><div class="sub">${esc(mod.title)}</div><h3>${editing ? 'Sửa ' + esc(titleOf(rec) || '') : 'Thêm mới'}</h3></div><button type="button" class="btn ghost icon" data-close aria-label="Đóng">${ic('x')}</button></div>
      <div class="m-b">${secs.map(([t, l]) => `<div class="form-sec">${secs.length > 1 ? `<h4>${t}</h4>` : ''}<div class="form-grid">${l.map(fd => fieldHTML(fd, data[fd.k] ?? '')).join('')}</div></div>`).join('')}<div class="err" id="ferr"></div></div>
      <div class="m-f"><button type="button" class="btn" data-close>Huỷ</button>${editing ? '' : '<button type="submit" class="btn" data-more>Lưu &amp; thêm mới</button>'}<button type="submit" class="btn primary">${ic('check')} Lưu</button></div></form>`,
      (layer, close) => {
        const form = $('#mf', layer);
        initCombos(form, mod);
        const recalc = () => { const r = readForm(mod, form, data); mod.fields.forEach(fd => { if (fd.calc && form.elements[fd.k]) form.elements[fd.k].value = fd.type === 'money' ? U.money(r[fd.k]) : r[fd.k]; }); };
        form.addEventListener('input', e => { if (e.target.dataset.money !== undefined) { const n = U.num(e.target.value); e.target.value = e.target.value === '' ? '' : U.money(n); } if (!e.target.classList.contains('multi-search') && !e.target.classList.contains('combo-in')) recalc(); });
        form.addEventListener('change', recalc);
        $$('.multi-search', form).forEach(s => s.oninput = () => { const q = norm(s.value); $$('label', s.parentElement).forEach(l => { l.style.display = norm(l.textContent).includes(q) ? '' : 'none'; }); });
        $$('[data-img]', form).forEach(inp => inp.onchange = async () => {
          const file = inp.files[0]; if (!file) return; const url = await U.resizeImage(file);
          const ref = await Store.Files.put(url);
          form.elements[inp.dataset.img].value = ref; const pv = $(`[data-prev="${inp.dataset.img}"]`, form); pv.src = url; pv.style.display = '';
        });
        $$('[data-clr]', form).forEach(a => a.onclick = () => { form.elements[a.dataset.clr].value = ''; $(`[data-prev="${a.dataset.clr}"]`, form).style.display = 'none'; });
        let more = false; $$('button[type=submit]', form).forEach(b => b.onclick = () => { more = b.hasAttribute('data-more'); });
        // Tự điền tài xế chính khi chọn xe
        if (form.elements.vehicle_id && form.elements.driver_id) {
          // Đổi xe thì đổi luôn tài xế, trừ khi người dùng đã tự chọn tài xế khác với tài xế chính của xe cũ
          let was = form.elements.vehicle_id.value;
          form.elements.vehicle_id.addEventListener('change', () => { const v = Store.get('vehicle', form.elements.vehicle_id.value), o = Store.get('vehicle', was), cur = form.elements.driver_id.value; if (v && v.id !== was && v.driver_id && (!cur || (o && o.driver_id === cur))) setField(form, 'driver_id', v.driver_id); was = form.elements.vehicle_id.value; });
        }
        form.onsubmit = e => {
          e.preventDefault();
          const r = readForm(mod, form, data);
          const miss = mod.fields.filter(fd => fd.required && !(fd.optional && fd.optional(r)) && (r[fd.k] === '' || r[fd.k] == null || (Array.isArray(r[fd.k]) && !r[fd.k].length)));
          if (mod.key === 'cost_request' && Store.isSalaryAdvance(r)) {
            if (!r.driver_id) { $('#ferr', layer).textContent = 'Ứng lương phải chọn tài xế'; return; }
            r.salary_month = r.salary_month || U.month(r.date);
            if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(r.salary_month)) { $('#ferr', layer).textContent = 'Tháng ứng lương phải có dạng YYYY-MM, VD: 2026-12'; return; }
          }
          if (miss.length) { $('#ferr', layer).textContent = 'Vui lòng nhập: ' + miss.map(m => m.label).join(', '); return; }
          const cf = mod.fields.find(fd => fd.type === 'code');
          if (cf && !r[cf.k]) r[cf.k] = Store.nextCode(mod.key, cf.prefix);
          if (BEFORE_SAVE[mod.key]) { const w = BEFORE_SAVE[mod.key](r, editing ? rec.id : null); if (w && !confirm(w)) return; }
          let saved;
          if (editing) { saved = Store.update(mod.key, rec.id, r); toast('Đã lưu'); }
          else { delete r.id; saved = Store.insert(mod.key, r); toast('Đã thêm ' + (titleOf(r) || '')); }
          if (AFTER_SAVE[mod.key]) AFTER_SAVE[mod.key](saved, editing ? rec : null);
          close(); after && after(); refreshBell();
          if (more) openForm(mod, null, after);
        };
        const first = $('input:not([type=hidden]):not([readonly]), select, textarea', form); first && setTimeout(() => first.focus(), 30);
      });
  }

  /* ---------- Row / bulk / header actions ---------- */
  // Duyệt 2 cấp: Kế toán duyệt (không giới hạn số tiền) -> Quản trị viên xác nhận -> "Đã duyệt".
  // Quản trị viên duyệt một đề nghị "Chờ duyệt" thì đi thẳng tới "Đã duyệt".
  const approveRec = (r, ok) => { const n = approveStep(r, ok); TMG_BK.syncRequest(n); return n; };
  const needCust = r => { const o = Store.isChiHo(r) && TMG_BK.orderFor(r); return Store.isChiHo(r) && !(o && o.customer_id) && !r.customer_id; };
  const approveStep = (r, ok) => {
    const s = session(); const t = U.now();
    if (ok !== true) return Store.update('cost_request', r.id, { status: 'Từ chối', approver: s.name, approved_at: t, reject_reason: ok });
    if (r.status === 'Chờ duyệt' && !isFinal()) return Store.update('cost_request', r.id, { status: 'Kế toán đã duyệt', acc_approver: s.name, acc_approved_at: t, reject_reason: '' });
    const fin = { approver: s.name, approved_at: t, acc_approver: r.acc_approver || s.name, acc_approved_at: r.acc_approved_at || t, reject_reason: '' };
    // Chi phí trừ vào phiếu tạm ứng: tiền đã đưa tài xế từ trước -> duyệt xong là "Đã chi", không chi lần nữa
    if (r.advance_id && Store.get('payment_voucher', r.advance_id)) return Store.update('cost_request', r.id, Object.assign(fin, { status: 'Đã chi', paid_at: U.today(), voucher_id: r.advance_id }));
    return Store.update('cost_request', r.id, Object.assign(fin, { status: 'Đã duyệt' }));
  };
  // Hộp duyệt: chọn tính vào Chi hộ khách hay Chi phí xe, và khách hàng
  function chargeBox(r) {
    const sal = Store.isSalaryAdvance(r), o0 = TMG_BK.orderFor(r), opt = (v, l, on) => `<option value="${esc(v)}" ${on ? 'selected' : ''}>${esc(l)}</option>`;
    const since = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
    const os = Store.all('order').filter(o => o.status !== 'Hủy' && o.vehicle_id === r.vehicle_id && (o.drop_date || o.pickup_date || U.today()) >= since && o.id !== (o0 || {}).id).sort((a, b) => String(b.pickup_date).localeCompare(String(a.pickup_date))).slice(0, 60);
    if (o0) os.unshift(o0);
    const cur = r.item ? 'item:' + r.item : r.category_id ? 'cat:' + r.category_id : '';
    const fd = (l, x, id = '') => `<div class="field" style="margin-top:10px" ${id}><label>${l}</label>${x}</div>`;
    return {
      html: `<div class="sec-t" style="margin-top:14px">Kiểm tra / sửa trước khi duyệt</div>` + (sal ? '' : fd('Khoản chi', `<select id="rvI">${cur ? '' : opt('', 'Chi phí khác', true)}${Store.COST_ITEMS.map(([n]) => opt('item:' + n, n, cur === 'item:' + n)).join('')}${Store.all('cost_category').map(c => opt('cat:' + c.id, c.name, cur === 'cat:' + c.id)).join('')}</select>`)) + fd('Số tiền (đ)', `<input id="rvA" inputmode="numeric" value="${U.money(r.amount)}">`) +
        (sal ? '' : fd('Đơn hàng', `<select id="rvO">${opt('', '— Chưa có đơn —', !o0)}${os.map(o => opt(o.id, Store.orderName(o) + ' · ' + Store.label('customer', o.customer_id) + ' · ' + U.date(o.pickup_date), o === o0)).join('')}</select>`) + fd('Số hoá đơn', `<input id="rvN" value="${esc(r.inv_no || '')}">`, 'data-inv') +
          fd('Tính vào', `<select id="rvC">${['Chi phí xe', Store.CHI_HO].map(x => opt(x, x, x === (r.charge || 'Chi phí xe'))).join('')}</select>`) + `<div id="rvB">${fd('Khách hàng trả lại', `<select id="rvK">${opt('', '', false)}${Store.all('customer').map(c => opt(c.id, c.name, c.id === ((o0 && o0.customer_id) || r.customer_id))).join('')}</select>`)}</div><div class="hint" id="rvH" style="margin-top:8px"></div>`) + '<div class="err" id="rvE"></div>',
      init(layer) {
        $('#rvA', layer).oninput = e => { e.target.value = e.target.value === '' ? '' : U.money(U.num(e.target.value)); if (!sal) hint(); };
        if (sal) return;
        const I = $('#rvI', layer), C = $('#rvC', layer), O = $('#rvO', layer), K = $('#rvK', layer);
        const hint = () => {
          const o = Store.get('order', O.value), ch = C.value === Store.CHI_HO, n = I.value.slice(5), fee = n === 'Phí nâng' ? 'Phí nâng' : n === 'Phí hạ' ? 'Phí hạ' : '';
          $('#rvB', layer).style.display = ch ? '' : 'none'; $('[data-inv]', layer).style.display = fee ? '' : 'none';
          if (o && o.customer_id) K.value = o.customer_id; K.disabled = !!(o && o.customer_id);
          const t = o && TMG_BK.chihoOfOrder(o);
          $('#rvH', layer).textContent = !ch ? 'Tính vào chi phí của xe.' : !o ? 'Chưa có đơn hàng: chọn khách. Nhập đơn sau thì hệ thống tự gắn theo số container.' : `Duyệt xong tự ${fee ? `điền vào ô ${fee} của đơn` : 'cộng vào chi hộ của đơn'} ${Store.orderName(o)}, không phải nhập lại. Đơn đang có: nâng ${U.money(t.lift)}, hạ ${U.money(t.drop)}, khác ${U.money(t.dep)} đ.`;
        };
        I.onchange = () => { const it = Store.COST_ITEMS.find(([n]) => 'item:' + n === I.value); C.value = it ? it[1] : 'Chi phí xe'; hint(); }; C.onchange = O.onchange = hint; hint();
      },
      read(layer) {
        const err = t => { $('#rvE', layer).textContent = t; return false; }, p = {}, diff = [];
        const amt = U.num($('#rvA', layer).value); if (amt <= 0) return err('Nhập số tiền');
        if (amt !== U.num(r.amount)) { p.amount = amt; diff.push(U.money(r.amount) + ' đ → ' + U.money(amt) + ' đ'); }
        if (!sal) {
          const iv = $('#rvI', layer).value, oid = $('#rvO', layer).value, k = $('#rvK', layer).value, no = $('#rvN', layer).value.trim();
          p.charge = $('#rvC', layer).value;
          if (p.charge === Store.CHI_HO && !k) return err('Chi hộ phải chọn khách hàng');
          if (iv !== cur) { const was = Store.costName(r) || 'Chi phí khác'; Object.assign(p, { item: iv.startsWith('item:') ? iv.slice(5) : '', category_id: iv.startsWith('cat:') ? iv.slice(4) : '' }); const now = Store.costName(p) || 'Chi phí khác'; diff.unshift(was + ' → ' + now); if (String(r.description || '').startsWith(was)) p.description = now + r.description.slice(was.length); }
          const o = Store.get('order', oid); p.order_id = oid; if (o) p.cont_no = o.order_no || ''; if (o && o.id !== (o0 || {}).id) { diff.push('đơn ' + Store.orderName(o)); const t = Store.tripOf(o.id); if (t) p.route_id = t.id; } else if (!o && o0) { p.cont_no = ''; diff.push('bỏ khỏi đơn ' + Store.orderName(o0)); }
          if (p.charge === Store.CHI_HO) p.customer_id = k;
          if (no !== (r.inv_no || '')) { p.inv_no = no; diff.push('số HĐ ' + (no || 'trống')); }
        }
        if (diff.length) p.adjust_note = 'Văn phòng sửa: ' + diff.join('; ');
        return p;
      }
    };
  }
  const canStep = r => r.del_status !== Store.DEL_WAIT && (r.status === 'Chờ duyệt' && canApprove()) || (r.status === 'Kế toán đã duyệt' && isFinal());
  // Đánh dấu "Đã chi" + tự tạo phiếu chi
  function markPaid(r, method) {
    const pc = Store.insert('payment_voucher', { code: Store.nextCode('payment_voucher', 'PC'), driver_id: r.driver_id || '', vehicle_id: r.vehicle_id || '', date: U.today(), amount: U.num(r.amount), method: method || 'Tiền mặt', kind: Store.isSalaryAdvance(r) ? 'Ứng lương' : 'Thanh toán chi phí', cost_request_id: r.id, note: 'Chi đề nghị ' + (r.code || '') + (r.description ? ' - ' + r.description : '') });
    Store.update('cost_request', r.id, { status: 'Đã chi', paid_at: U.today(), voucher_id: pc.id });
    // Ứng lương: tháng đó đã có bảng lương mà tài xế chưa xác nhận -> trừ luôn; chưa có thì trừ khi tính lương
    if (Store.isSalaryAdvance(r)) { const s = Store.all('salary').find(x => x.driver_id === r.driver_id && x.month === Store.advanceMonth(r) && ['Tạo mới', 'Gửi tài xế'].includes(x.status)); if (s) Store.linkSalaryAdvances(s.id); }
    return pc;
  }
  // Quyết toán chuyến: tạm ứng chuyến - chi phí tài xế đã ứng (đã duyệt, chưa chi) - dầu tài xế tự trả
  function settlement(rt) {
    const own = c => c.route_id === rt.id && c.pay_method !== 'Công ty chi trực tiếp' && !c.advance_id && !Store.isSalaryAdvance(c);
    const reqs = Store.all('cost_request').filter(c => own(c) && c.status === 'Đã duyệt');
    const pending = Store.all('cost_request').filter(c => own(c) && ['Chờ duyệt', 'Kế toán đã duyệt'].includes(c.status));
    const fuels = Store.all('route_fuel').filter(f => f.route_id === rt.id && f.pay_type === 'Tự thanh toán' && f.pay_status !== 'Đã thanh toán');
    const spent = reqs.reduce((a, c) => a + U.num(c.amount), 0) + fuels.reduce((a, f) => a + U.num(f.total), 0);
    const advance = U.num(rt.advance);
    return { reqs, pending, fuels, advance, spent, balance: advance - spent }; // balance > 0: tài xế hoàn lại; < 0: công ty trả thêm
  }
  // Số dư tạm ứng sau khi đã tính cả khoản đang duyệt; âm vẫn duyệt được
  const advNote = id => { const t = Store.advanceWallet(id).total; return t < 0 ? `<b class="neg">số dư âm ${U.money(-t)} đ</b>: tài xế đang chi hộ công ty, vẫn duyệt được, lần ứng sau tự trừ` : `số dư còn ${U.money(t)} đ`; };
  // Bảng số dư tạm ứng của từng tài xế
  function advBoard(draw) {
    const rows = Store.all('driver').map(d => ({ d, w: Store.advanceWallet(d.id) })).filter(x => x.w.list.length || x.d.active !== 'Không');
    overlay(`<div class="modal" id="advB"><div class="m-h"><h3>Số dư tạm ứng tài xế</h3><button class="btn ghost icon" data-close>${ic('x')}</button></div><div class="m-b" style="overflow:auto"><table class="grid" style="width:100%"><thead><tr><th class="nosort">Tài xế</th><th class="num nosort">Đã ứng (chưa quyết toán)</th><th class="num nosort">Đã chi</th><th class="num nosort">Trong đó chờ duyệt</th><th class="num nosort">Số dư</th><th class="nosort"></th></tr></thead><tbody>
      ${rows.map(({ d, w }) => `<tr><td class="code">${esc(d.name)}</td><td class="num">${U.money(w.list.reduce((s, x) => s + U.num(x.pv.amount), 0))}</td><td class="num">${U.money(w.list.reduce((s, x) => s + x.used, 0))}</td><td class="num">${U.money(w.pending)}</td><td class="num"><b class="${w.total < 0 ? 'neg' : 'pos'}">${U.money(w.total)}</b>${w.total < 0 ? '<br><small class="neg">tài xế chi hộ công ty</small>' : ''}</td><td><button class="btn sm" data-more="${d.id}">Ứng thêm</button></td></tr>`).join('')}</tbody></table>
      <div class="hint" style="margin-top:10px">Số âm: tài xế đã bỏ tiền túi chi hộ công ty. Lập phiếu ứng mới thì số âm tự trừ vào phiếu đó.</div></div></div>`, (layer, close) => {
      $$('[data-more]', layer).forEach(b => b.onclick = () => { const d = Store.get('driver', b.dataset.more); close(); openForm(M.payment_voucher, { driver_id: d.id, vehicle_id: d.vehicle_id || '', date: U.today(), method: 'Tiền mặt', kind: 'Tạm ứng cho tài xế' }, draw); });
    });
  }
  const ROW_ACTIONS = {
    // Tài xế xin xoá đề nghị đã duyệt: văn phòng đồng ý thì vào Thùng rác, không thì giữ nguyên
    approveDelete: {
      show: r => r.del_status === Store.DEL_WAIT, icon: () => 'trash', label: () => 'Duyệt yêu cầu xoá',
      run(r, draw) {
        if (!canApprove()) return alert('Vai trò của bạn không có quyền duyệt xoá.');
        const pc = Store.all('payment_voucher').find(p => p.cost_request_id === r.id), sal = r.salary_id && Store.get('salary', r.salary_id), ch = Store.all('chi_ho').find(c => c.cost_request_id === r.id);
        const stop = sal && !sal._deleted && !['Tạo mới', 'Gửi tài xế', 'Đã hủy'].includes(sal.status) ? `Khoản này đã trừ vào bảng lương ${sal.code || ''} mà tài xế đã xác nhận nên không xoá được.` : ch && Store.paidOf('chi_ho', ch.id) ? 'Khách đã thanh toán khoản chi hộ này nên không xoá được.' : '';
        reviewModal('Duyệt yêu cầu xoá của tài xế', [['Mã', esc(r.code)], ['Tài xế', esc(Store.label('driver', r.driver_id))], ['Khoản chi', esc(Store.costName(r))], ['Số tiền', `<b>${U.money(r.amount)} đ</b>`], ['Trạng thái', esc(r.status)], ['Nội dung', esc(r.description)], ['Lý do xin xoá', `<b>${esc(r.del_reason)}</b>`]].concat(ch ? [['Chi hộ', esc(ch.code) + ' — sẽ gỡ theo']] : []), r.image,
          (ok, p) => {
            if (ok === true) {
              Store.remove('cost_request', r.id, null, { action: 'Duyệt xoá', record: Store.costLog(r, r.del_reason) });
              AFTER_SAVE.cost_request(Store.get('cost_request', r.id));
              if (pc && p && p.pc) Store.remove('payment_voucher', pc.id);
              toast('Đã xoá ' + r.code);
            } else { Store.update('cost_request', r.id, { del_status: 'Không cho xoá', del_reply: ok }, null, { action: 'Không cho xoá', record: Store.costLog(r, ok) }); toast('Đã giữ lại ' + r.code); }
            draw && draw(); refreshBell();
          }, {
            html: (pc ? `<div class="hint" style="margin-top:14px">Đề nghị này đã chi tiền bằng phiếu ${esc(pc.code)}.</div><label style="display:flex;gap:8px;margin-top:8px"><input type="checkbox" id="rvP"> Xoá cả phiếu chi ${esc(pc.code)} (chỉ chọn khi đã thu lại tiền)</label>` : '') + `<div class="err" id="rvE">${esc(stop)}</div>`,
            read: layer => stop ? false : { pc: !!($('#rvP', layer) || {}).checked }
          });
      }
    },
    approveCost: {
      show: r => r.del_status !== Store.DEL_WAIT && ['Chờ duyệt', 'Kế toán đã duyệt', 'Đã duyệt'].includes(r.status),
      icon: r => r.status === 'Đã duyệt' ? 'dollar' : 'check',
      label: r => r.status === 'Chờ duyệt' ? 'Duyệt / từ chối' : r.status === 'Kế toán đã duyệt' ? 'Xác nhận duyệt (QTV)' : 'Đánh dấu đã chi',
      run(r, draw) {
        if (r.status === 'Đã duyệt') {
          if (!canApprove()) return alert('Vai trò của bạn không có quyền chi tiền.');
          if (confirm(`Xác nhận đã chi ${U.money(r.amount)} đ cho ${Store.label('driver', r.driver_id) || 'đề nghị này'}?\nHệ thống sẽ tự tạo phiếu chi.`)) { const pc = markPaid(r); toast('Đã chi, tạo phiếu ' + pc.code); draw && draw(); refreshBell(); }
          return;
        }
        if (r.status === 'Kế toán đã duyệt' && !isFinal()) return alert(`Đề nghị đã được kế toán ${r.acc_approver || ''} duyệt, đang chờ Quản trị viên xác nhận.`);
        if (!canApprove()) return alert('Vai trò của bạn không có quyền duyệt chi phí.');
        const lvl2 = r.status === 'Kế toán đã duyệt';
        reviewModal(lvl2 ? 'Xác nhận duyệt chi (Quản trị viên)' : (isFinal() ? 'Duyệt đề nghị chi phí (Quản trị viên)' : 'Duyệt đề nghị chi phí (Kế toán)'), [
          ['Mã', esc(r.code)], ['Xe', esc(Store.label('vehicle', r.vehicle_id))], ['Tài xế', esc(Store.label('driver', r.driver_id))], ['Khoản mục', esc(Store.costName(r))],
          ['Số tiền', `<b>${U.money(r.amount)} đ</b>`], ['Ngày', U.date(r.date)], ['Nội dung', esc(r.description)], ['Hình thức', esc(r.pay_method)]
        ].concat(r.cont_no ? [['Container', esc(r.cont_no)]] : [], r.inv_no ? [['Số hoá đơn', esc(r.inv_no)]] : []).concat(Store.isSalaryAdvance(r) ? [['Trừ vào lương tháng', esc(Store.advanceMonth(r))], ['Lương cơ bản', U.money((Store.get('driver', r.driver_id) || {}).base_salary) + ' đ'], ['Đã ứng, chưa trừ', U.money(Store.openSalaryAdvances(r.driver_id).reduce((s, x) => s + U.num(x.amount), 0)) + ' đ']] : []).concat(r.advance_id ? [['Trừ vào tạm ứng', (() => { const pv = Store.get('payment_voucher', r.advance_id); return pv ? `<b>${esc(pv.code)}</b> · ${esc(pv.purpose || '')} · ${advNote(r.driver_id)}<br><span class="muted">Duyệt xong chuyển thẳng "Đã chi" (tiền đã ứng trước)</span>` : '—'; })()]] : []).concat(lvl2 ? [['Kế toán duyệt', esc((r.acc_approver || '') + ' · ' + U.date(r.acc_approved_at))]] : [['Sau khi duyệt', isFinal() ? (Store.isSalaryAdvance(r) ? 'Đã duyệt, chờ chi tiền (trừ vào lương sau khi chi)' : 'Đã duyệt') : 'Chuyển Quản trị viên xác nhận']]), r.image,
        (ok, patch) => { approveRec(patch ? Store.update('cost_request', r.id, patch, null, patch.adjust_note ? { action: 'Sửa khi duyệt', record: r.code + ' · ' + patch.adjust_note } : null) : r, ok); const n = Store.get('cost_request', r.id); toast(ok === true ? (n.status === 'Đã duyệt' ? 'Đã duyệt ' : 'Kế toán đã duyệt, chờ QTV xác nhận: ') + r.code + (Store.isChiHo(n) ? n.order_id ? ' — đã cộng vào đơn ' + Store.orderName(Store.get('order', n.order_id)) : ' — đã vào Chi hộ' : '') : 'Đã từ chối ' + r.code); draw && draw(); refreshBell(); }, chargeBox(r));
      },
      bulk: {
        label: 'Duyệt', ok: r => canStep(r) && !needCust(r), // chi hộ chưa rõ khách phải mở từng phiếu để chọn
        run(list) {
          if (!canApprove()) { alert('Vai trò của bạn không có quyền duyệt chi phí.'); return false; }
          const sum = list.reduce((s, r) => s + U.num(r.amount), 0);
          if (!confirm(`${isFinal() ? 'Duyệt (Quản trị viên)' : 'Duyệt cấp kế toán'} ${list.length} đề nghị, tổng ${U.money(sum)} đ?`)) return false;
          list.forEach(r => approveRec(r, true)); toast(`Đã duyệt ${list.length} đề nghị`); refreshBell();
        }
      }
    },
    settleRoute: {
      show: r => r.status === 'Hoàn thành' && r.settle !== 'Đã quyết toán', icon: () => 'cash', label: () => 'Quyết toán chuyến',
      run(r, draw) {
        if (!canApprove()) return alert('Chỉ Kế toán / Quản trị viên được quyết toán chuyến.');
        const st = settlement(r); const drv = Store.label('driver', r.driver_id) || 'tài xế';
        const line = (t, v) => `<div>${t}</div><div>${v}</div>`;
        overlay(`<div class="modal sm"><div class="m-h"><h3>Quyết toán chuyến ${esc(r.code)}</h3><button class="btn ghost icon" data-close>${ic('x')}</button></div>
          <div class="m-b"><div class="dl">${line('Tài xế', esc(drv))}${line('Xe', esc(Store.label('vehicle', r.vehicle_id)))}${line('Tạm ứng chuyến', U.money(st.advance) + ' đ')}
          ${line('Chi phí tài xế đã ứng', `${U.money(st.reqs.reduce((a, c) => a + U.num(c.amount), 0))} đ <span class="muted">(${st.reqs.length} đề nghị đã duyệt, chưa chi)</span>`)}
          ${line('Dầu tài xế tự trả', `${U.money(st.fuels.reduce((a, f) => a + U.num(f.total), 0))} đ <span class="muted">(${st.fuels.length} lần)</span>`)}
          ${line('Kết quả', `<b>${st.balance >= 0 ? `Tài xế hoàn lại ${U.money(st.balance)} đ` : `Công ty trả thêm ${U.money(-st.balance)} đ`}</b>`)}</div>
          ${st.pending.length ? `<div class="err" style="margin-top:12px">${st.pending.length} đề nghị trên chuyến còn chờ duyệt — chưa được tính. Nên duyệt xong trước khi quyết toán.</div>` : ''}
          <div class="hint" style="margin-top:10px">Khi quyết toán: các đề nghị trên chuyển "Đã chi", dầu tự trả chuyển "Đã thanh toán"${st.balance < 0 ? ', tạo phiếu chi phần công ty trả thêm' : ''}.</div></div>
          <div class="m-f"><button class="btn" data-close>Huỷ</button><button class="btn ok" id="ok">${ic('check')} Quyết toán</button></div></div>`, (layer, close) => {
          $('#ok', layer).onclick = () => {
            let pc = null;
            if (st.balance < 0) pc = Store.insert('payment_voucher', { code: Store.nextCode('payment_voucher', 'PC'), driver_id: r.driver_id || '', vehicle_id: r.vehicle_id || '', date: U.today(), amount: -st.balance, method: 'Tiền mặt', kind: 'Thanh toán chi phí', route_id: r.id, note: 'Quyết toán chuyến ' + r.code });
            st.reqs.forEach(c => Store.update('cost_request', c.id, { status: 'Đã chi', paid_at: U.today(), voucher_id: pc ? pc.id : '', note: 'Quyết toán chuyến ' + r.code }));
            st.fuels.forEach(f => Store.update('route_fuel', f.id, { pay_status: 'Đã thanh toán' }));
            Store.update('route', r.id, { settle: 'Đã quyết toán', settle_amount: st.balance, settled_at: U.today() });
            close(); toast('Đã quyết toán chuyến ' + r.code + (pc ? ', tạo phiếu ' + pc.code : '')); draw && draw(); refreshBell();
          };
        });
      }
    },    settleAdvance: {
      show: r => r.kind === 'Tạm ứng cho tài xế' && r.adv_status !== 'Đã quyết toán', icon: () => 'cash', label: () => 'Quyết toán tạm ứng',
      run(r, draw) {
        if (!canApprove()) return alert('Chỉ Kế toán / Quản trị viên được quyết toán tạm ứng.');
        const u = Store.advanceUse(r); const line = (t, v) => `<div>${t}</div><div>${v}</div>`;
        overlay(`<div class="modal sm"><div class="m-h"><h3>Quyết toán tạm ứng ${esc(r.code)}</h3><button class="btn ghost icon" data-close>${ic('x')}</button></div>
          <div class="m-b"><div class="dl">${line('Tài xế', esc(Store.label('driver', r.driver_id)))}${line('Mục đích', esc(r.purpose || ''))}${line('Số tiền tạm ứng', U.money(r.amount) + ' đ')}
          ${line('Đã dùng', `${U.money(u.used)} đ <span class="muted">(${u.reqs.length} đề nghị, ${u.fuels.length} lần đổ dầu)</span>`)}
          ${u.moves.map(m => { const o = Store.get('payment_voucher', m.to === r.id ? m.from : m.to) || {}; return m.to === r.id ? line('Bù phần âm phiếu ' + esc(o.code), '−' + U.money(m.a) + ' đ') : line('Đã trừ vào phiếu ' + esc(o.code), U.money(m.a) + ' đ'); }).join('')}
          ${line('Kết quả', `<b>${u.remain >= 0 ? `Tài xế hoàn lại ${U.money(u.remain)} đ` : `Công ty trả thêm ${U.money(-u.remain)} đ`}</b>`)}</div>
          ${u.pending ? `<div class="err" style="margin-top:12px">Còn ${U.money(u.pending)} đ chi phí trừ tạm ứng đang chờ duyệt. Nên duyệt xong trước khi quyết toán.</div>` : ''}
          ${u.remain < 0 ? '<div class="hint" style="margin-top:10px">Quyết toán: tạo phiếu chi để trả ngay cho tài xế. Nếu muốn trừ vào lần ứng sau thì bấm Huỷ, không cần quyết toán phiếu này.</div>' : ''}</div>
          <div class="m-f"><button class="btn" data-close>Huỷ</button><button class="btn ok" id="ok">${ic('check')} Quyết toán</button></div></div>`, (layer, close) => {
          $('#ok', layer).onclick = () => {
            let pc = null;
            if (u.remain < 0) pc = Store.insert('payment_voucher', { code: Store.nextCode('payment_voucher', 'PC'), driver_id: r.driver_id || '', vehicle_id: r.vehicle_id || '', date: U.today(), amount: -u.remain, method: 'Tiền mặt', kind: 'Thanh toán chi phí', note: 'Quyết toán tạm ứng ' + r.code });
            // Phần bù giữa các phiếu được ghi cố định, để phiếu còn lại không đổi số dư khi phiếu này đã đóng
            u.moves.forEach(m => { const a = Store.get('payment_voucher', m.from), b = Store.get('payment_voucher', m.to); Store.update('payment_voucher', m.from, { carry_out: U.num(a.carry_out) + m.a }); Store.update('payment_voucher', m.to, { carry_in: U.num(b.carry_in) + m.a }); });
            Store.update('payment_voucher', r.id, { adv_status: 'Đã quyết toán', adv_settled_at: U.today(), adv_return: Math.max(0, u.remain) });
            close(); toast('Đã quyết toán ' + r.code + (pc ? ', tạo phiếu ' + pc.code : '')); draw && draw();
          };
        });
      }
    },
    confirmRevenue: {
      show: r => r.status === 'Chờ xác nhận', icon: () => 'check', label: () => 'Xác nhận doanh thu',
      run(r, draw) {
        reviewModal('Xác nhận doanh thu', [['Mã', esc(r.code)], ['Xe', esc(Store.label('vehicle', r.vehicle_id))], ['Tài xế', esc(Store.label('driver', r.driver_id))], ['Khách hàng', esc(Store.label('customer', r.customer_id))], ['Loại', esc(r.type)], ['Số tiền', `<b>${U.money(r.amount)} đ</b>`], ['Hình thức thu', esc(r.collect)], ['Ghi chú', esc(r.note)]], r.image,
          ok => { Store.update('revenue', r.id, { status: ok === true ? 'Đã xác nhận' : 'Từ chối', note: ok === true ? r.note : ((r.note ? r.note + ' | ' : '') + 'Từ chối: ' + ok) }); toast('Đã cập nhật ' + r.code); draw && draw(); refreshBell(); });
      },
      bulk: { label: 'Xác nhận', ok: r => r.status === 'Chờ xác nhận', run(list) { if (!confirm(`Xác nhận ${list.length} phiếu doanh thu?`)) return false; list.forEach(r => Store.update('revenue', r.id, { status: 'Đã xác nhận' })); toast(`Đã xác nhận ${list.length} phiếu`); } }
    },
    sendSalary: {
      show: r => r.status === 'Tạo mới' && canApprove(), icon: () => 'check', label: () => 'Gửi tài xế',
      run(r, draw) { Store.update('salary', r.id, { status: 'Gửi tài xế' }); toast('Đã gửi bảng lương ' + r.code + ' cho tài xế'); draw && draw(); },
      bulk: { label: 'Gửi tài xế', ok: r => r.status === 'Tạo mới' && canApprove(), run(list) { list.forEach(r => Store.update('salary', r.id, { status: 'Gửi tài xế' })); toast(`Đã gửi ${list.length} bảng lương cho tài xế`); } }
    },
    approveRoute: {
      show: r => r.approve !== 'Đã phê duyệt' && r.status === 'Hoàn thành', icon: () => 'check', label: () => 'Phê duyệt chuyến',
      run(r, draw) { Store.update('route', r.id, { approve: 'Đã phê duyệt' }); toast('Đã phê duyệt chuyến ' + r.code); draw && draw(); },
      bulk: { label: 'Phê duyệt', ok: r => r.approve !== 'Đã phê duyệt' && r.status === 'Hoàn thành', run(list) { list.forEach(r => Store.update('route', r.id, { approve: 'Đã phê duyệt' })); toast(`Đã phê duyệt ${list.length} chuyến`); } }
    },
    // Dầu ước tính cho chuyến: báo cáo lãi lỗ trừ theo số này; đối chiếu với dầu thực đổ ở Theo dõi dầu
    setFuel: {
      show: r => r.status !== 'Hủy' && !!r.vehicle_id, icon: () => 'fuel', label: r => U.num(r.fuel_l) ? 'Sửa dầu chuyến' : 'Tính dầu chuyến',
      run(r, draw) {
        const t = Store.tripOf(r.id), v = Store.get('vehicle', r.vehicle_id) || {}, norm = Store.fuelNorm(v, r.move_type === 'Rỗng'), km = U.num(t && t.km_actual), sug = Math.round(km * norm / 10) / 10, price0 = U.num(r.fuel_price) || Store.fuelPrice(r.vehicle_id, r.drop_date || r.pickup_date);
        overlay(`<form class="modal sm" id="fu" novalidate><div class="m-h"><div style="flex:1"><div class="sub">${esc(Store.orderName(r))} · ${esc(v.plate || '')}</div><h3>Dầu tính cho chuyến</h3></div><button type="button" class="btn ghost icon" data-close>${ic('x')}</button></div>
          <div class="m-b"><div class="field" style="margin-bottom:10px"><label>Số lít</label><input name="l" type="number" step="0.01" min="0" value="${U.num(r.fuel_l) || ''}"></div>
          <div class="field" style="margin-bottom:10px"><label>Giá dầu (đ/lít)</label><input name="p" inputmode="numeric" value="${price0 ? U.money(price0) : ''}"></div>
          <div class="field" style="margin-bottom:10px"><label>Tiền dầu (đ)</label><input name="m" inputmode="numeric" value="${U.num(r.fuel_cost) ? U.money(r.fuel_cost) : ''}"><div class="hint">Nhập số lít thì tự ra tiền, hoặc nhập tiền thì tự ra số lít.</div></div>
          ${sug ? `<button type="button" class="btn sm" id="fuS">Theo định mức: ${km} km × ${norm} lít/100km = ${sug} lít</button>` : `<div class="hint">${norm ? 'Chuyến chưa có km nên chưa gợi ý được theo định mức.' : 'Xe chưa có định mức dầu (sửa ở hồ sơ xe) nên chưa gợi ý được.'}</div>`}
          <div class="err" id="fuE"></div></div><div class="m-f"><button type="button" class="btn" data-close>Huỷ</button><button class="btn primary">${ic('check')} Lưu</button></div></form>`, (layer, close) => {
          const f = $('#fu', layer).elements, L = () => Number(f.l.value) || 0, P = () => U.num(f.p.value), toM = () => { f.m.value = L() && P() ? U.money(Math.round(L() * P())) : ''; };
          f.l.oninput = toM; f.p.oninput = () => { f.p.value = f.p.value === '' ? '' : U.money(P()); toM(); };
          f.m.oninput = () => { const m = U.num(f.m.value); f.m.value = f.m.value === '' ? '' : U.money(m); if (P()) f.l.value = m ? Math.round(m / P() * 100) / 100 : ''; };
          if ($('#fuS', layer)) $('#fuS', layer).onclick = () => { f.l.value = sug; toM(); };
          $('#fu', layer).onsubmit = e => {
            e.preventDefault(); if (!L() || !P()) { $('#fuE', layer).textContent = 'Nhập số lít và giá dầu'; return; }
            Store.update('order', r.id, { fuel_l: L(), fuel_price: P(), fuel_cost: U.num(f.m.value) || Math.round(L() * P()) }); close(); toast('Đã lưu dầu tính cho chuyến'); draw && draw();
          };
        });
      }
    },
    // Phê duyệt / quyết toán chuyến ngay từ dòng đơn hàng
    tripApprove: {
      show: r => { const t = Store.tripOf(r.id); return !!t && ROW_ACTIONS.approveRoute.show(t); }, icon: () => 'check', label: () => 'Phê duyệt chuyến',
      run(r, draw) { ROW_ACTIONS.approveRoute.run(Store.tripOf(r.id), draw); },
      bulk: { label: 'Phê duyệt chuyến', ok: r => ROW_ACTIONS.tripApprove.show(r), run(list) { return ROW_ACTIONS.approveRoute.bulk.run([...new Set(list.map(r => Store.tripOf(r.id)))]); } }
    },
    tripSettle: {
      show: r => { const t = Store.tripOf(r.id); return !!t && ROW_ACTIONS.settleRoute.show(t); }, icon: () => 'cash', label: () => 'Quyết toán chuyến',
      run(r, draw) { ROW_ACTIONS.settleRoute.run(Store.tripOf(r.id), draw); }
    },
    makeOrder: {
      show: r => r.status !== 'Hủy' && !(r.order_ids || []).length, icon: () => 'doc', label: () => 'Tạo đơn cho chuyến',
      run(r, draw) {
        openForm(M.order, { from_route: r.id, status: { 'Đang chạy': 'Đang vận chuyển', 'Hoàn thành': 'Hoàn thành' }[r.status] || 'Chờ nhận hàng', order_no: r.cont_no || '', vehicle_id: r.vehicle_id, driver_id: r.driver_id, move_type: r.move_type || (r.type === 'Chuyến rỗng' ? 'Rỗng' : ''), pickup_location: r.from_location, stuff_place: r.stuff_place || '', drop_location: r.to_location, pickup_date: r.pickup_date, drop_date: r.drop_date || '', vat: '8%' }, draw);
      }
    },
    // Chạy xong mới nhập cước: lưu là tự ghi doanh thu (đơn hoàn thành) và chi hộ
    setFreight: {
      show: r => canPrice() && ['Đang vận chuyển', 'Hoàn thành'].includes(r.status), icon: () => 'dollar', label: r => Store.freightState(r) === 'Đã ghi doanh thu' ? 'Kiểm tra / sửa cước' : 'Nhập cước',
      // Kế toán chốt đơn: khoản tài xế báo tự có sẵn (duyệt tại chỗ nếu còn chờ), nhập thêm cước, neo cont, phụ phí, lương chuyến
      run(r, draw, draft) {
        if (!r.vehicle_id) return alert('Đơn hàng chưa gán xe.');
        const F = [['freight', 'Cước vận chuyển (chưa VAT)'], ['anchor_fee', 'Neo container (chưa VAT)'], ['storage_fee', 'Lưu bãi (chưa VAT)'], ['extra_fee', 'Phụ phí khác (chưa VAT)']], D = Object.assign({}, r, draft || {}), b = Store.orderBook(r), ch = TMG_BK.chihoOfOrder(r);
        const val = k => U.num(D[k]) ? U.money(D[k]) : '', inp = (k, l) => `<div class="field" style="margin-bottom:10px"><label>${l}</label><input name="${k}" inputmode="numeric" data-money value="${val(k)}"></div>`;
        const it = x => `<tr><td style="white-space:normal;max-width:none">${esc(x.name)}<br><small class="muted">${[U.date(x.r.date), x.r.inv_no ? 'HĐ ' + esc(x.r.inv_no) : '', x.chiho ? 'chi hộ khách' : 'chi phí xe'].filter(Boolean).join(' · ')}</small></td><td>${x.r.image ? Store.img(x.r.image, 'data-zoom alt="Chứng từ" style="width:30px;height:30px;object-fit:cover;border-radius:6px"') : ''}</td><td style="text-align:right"><b>${U.money(x.amount)}</b></td><td style="text-align:right">${x.r.status === 'Chờ duyệt' && x.r.del_status !== Store.DEL_WAIT && canApprove() ? `<button type="button" class="btn sm ok" data-ap="${x.r.id}">Duyệt</button>` : chip(x.r.del_status === Store.DEL_WAIT ? x.r.del_status : x.r.status)}</td></tr>`;
        overlay(`<form class="modal" id="fr" novalidate><div class="m-h"><div style="flex:1"><div class="sub">${esc(Store.orderName(r))} · ${esc(Store.label('customer', r.customer_id))} · ${esc(Store.label('vehicle', r.vehicle_id, 'plate'))}</div><h3>Kiểm tra chi phí và nhập cước</h3></div><button type="button" class="btn ghost icon" data-close>${ic('x')}</button></div>
          <div class="m-b"><div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))"><div>
            <div class="sec-t" style="margin-top:0">1. Tài xế đã báo (tự vào đơn khi duyệt)</div><table class="grid" id="frL" style="width:100%"><tbody>${b.rows.map(it).join('') || '<tr><td class="muted">Tài xế chưa báo khoản chi nào cho đơn này</td></tr>'}</tbody></table>
            <div class="hint" style="margin-top:6px">${b.wait ? `Còn ${U.money(b.wait)} đ chờ duyệt, chưa tính vào đơn. ` : ''}Tiền dầu: ${b.fuel ? U.money(b.fuel) + ' đ (' + esc(b.fuelSrc) + ')' : 'chưa tính, bấm "Tính dầu chuyến" ở đơn hàng'}.</div>
          </div><div>
            <div class="sec-t" style="margin-top:0">2. Kế toán nhập thêm</div>${F.map(([k, l]) => inp(k, l)).join('')}
            <div class="field" style="margin-bottom:10px"><label>VAT</label><select name="vat">${['Không chịu thuế', '0%', '5%', '8%', '10%'].map(v => `<option ${v === (D.vat || '8%') ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
            ${Store.isHired(r) || U.num(r.hire_cost) ? inp('hire_cost', 'Tiền thuê xe ngoài (trả chủ xe)') : ''}${canWage() ? inp('trip_wage', 'Lương chuyến của tài xế ' + esc(Store.label('driver', r.driver_id))) : ''}</div></div>
          <div class="dl" style="margin-top:12px"><div>Cước gồm VAT</div><div><b id="frT"></b></div><div>Chi hộ khách trả lại</div><div>${U.money(ch.total)} đ</div><div><b>Khách phải trả</b></div><div><b id="frK"></b></div><div>Chi phí chuyến (nội bộ)</div><div id="frC"></div><div><b>Lời / lỗ</b></div><div><b id="frP"></b></div></div>
          <div class="hint" style="margin-top:8px">${r.status === 'Hoàn thành' ? 'Lưu xong tự ghi sang Doanh thu và công nợ khách.' : 'Đơn chưa hoàn thành: cước được lưu lại, doanh thu ghi khi đơn hoàn thành.'}</div><div class="err" id="frE"></div></div>
          <div class="m-f"><button type="button" class="btn" data-close>Huỷ</button><button class="btn primary">${ic('check')} Lưu</button></div></form>`, (layer, close) => {
          const form = $('#fr', layer), g = k => form.elements[k] ? U.num(form.elements[k].value) : 0, base = () => F.reduce((s, [k]) => s + g(k), 0);
          const read = () => { const p = { vat: form.elements.vat.value }; F.forEach(([k]) => { p[k] = g(k); }); if (canWage()) p.trip_wage = g('trip_wage') || ''; if (form.elements.hire_cost) p.hire_cost = g('hire_cost') || ''; return p; };
          const calc = () => { const x = base(), t = x + Math.round(x * TMG_vatRate(form.elements.vat.value)), cost = b.cost + b.fuel + b.base + g('hire_cost') + g('trip_wage'), p = (Store.revBasis() === 'Trước VAT' ? x : t) - cost, e = $('#frP', layer); $('#frT', layer).textContent = U.money(t) + ' đ'; $('#frK', layer).textContent = U.money(t + ch.total) + ' đ'; $('#frC', layer).textContent = U.money(cost) + ' đ'; e.textContent = x ? U.money(p) + ' đ' : 'Chưa nhập cước'; e.className = !x ? '' : p >= 0 ? 'pos' : 'neg'; };
          form.oninput = e => { if (e.target.dataset.money !== undefined) e.target.value = e.target.value === '' ? '' : U.money(U.num(e.target.value)); calc(); }; calc();
          // Duyệt tại chỗ rồi quay lại đây, giữ nguyên số đang nhập dở
          $$('[data-ap]', layer).forEach(x => x.onclick = () => { const p = read(); close(); ROW_ACTIONS.approveCost.run(Store.get('cost_request', x.dataset.ap), () => ROW_ACTIONS.setFreight.run(Store.get('order', r.id), draw, p)); });
          form.onsubmit = e => {
            e.preventDefault(); if (!base()) { $('#frE', layer).textContent = 'Nhập số tiền cước'; return; }
            const o = Store.update('order', r.id, applyCalc(M.order, Object.assign({}, Store.get('order', r.id), read()))); close(); toast('Đã lưu cước'); AFTER_SAVE.order(o, r); draw && draw(); refreshBell();
          };
          setTimeout(() => form.elements.freight.focus(), 30);
        });
      }
    },
    // Chuyển kế hoạch cho tài xế: hạ tạm depot mấy ngày, lấy cont ra, đi đóng hàng…
    askDriver: { show: r => !!r.vehicle_id && r.status !== 'Hủy', icon: () => 'phone', label: () => 'Gửi yêu cầu cho tài xế', run(r, draw) { askDriver({ order: r }, draw); } },
    giveDriver: {
      show: r => ['Khởi tạo', 'Sẵn sàng'].includes(r.status) && !!r.vehicle_id, icon: () => 'truck', label: () => 'Giao tài xế (hiện trên App)',
      run(r, draw) { const w = BEFORE_SAVE.order(Object.assign({}, r, { status: 'Chờ tài xế xác nhận' }), r.id); if (w && !confirm(w)) return; const d = noAcc().find(x => x.id === r.driver_id); if (d) alert(`${d.name} chưa có tài khoản App nên chưa nhận được đơn.\nVào Quản trị → Tài khoản đăng nhập để cấp.`); Store.update('order', r.id, { status: 'Chờ tài xế xác nhận' }); toast('Đã giao ' + Store.orderName(r) + ' — chờ tài xế tiếp nhận'); draw && draw(); }
    },
    toRevenue: {
      show: r => canFin() && r.status === 'Hoàn thành' && !Store.all('revenue').some(x => x.order_id === r.id), icon: () => 'dollar', label: () => 'Ghi nhận doanh thu',
      run(r, draw) {
        if (!r.vehicle_id) return alert('Đơn hàng chưa gán xe.');
        Store.insert('revenue', { code: Store.nextCode('revenue', 'DT'), date: r.drop_date || r.pickup_date || U.today(), type: 'Cước vận chuyển', vehicle_id: r.vehicle_id, driver_id: r.driver_id, customer_id: r.customer_id, order_id: r.id, amount: U.num(r.revenue), vat: r.vat || '8%', total: U.num(r.revenue) + Math.round(U.num(r.revenue) * TMG_vatRate(r.vat)), collect: 'Công nợ', status: 'Đã xác nhận', source: 'Web' });
        toast('Đã ghi nhận doanh thu đơn ' + r.order_no); draw && draw();
      }
    },
    vehiclePL: { show: () => true, icon: () => 'chart', label: () => 'Lãi lỗ xe này', run(r) { location.hash = '#/p/rpt_vehicle/' + r.id; } },
    bkExcel: { show: () => true, icon: () => 'dl', label: () => 'Tải bảng kê Excel gửi khách', run(r) { downloadBK(r); } },
    bkView: { show: () => true, icon: () => 'doc', label: () => 'Xem bảng kê', run(r) { viewBK(r); } }
  };
  /* ---------- Bảng kê gửi khách ---------- */
  function downloadBK(inv) {
    const { list } = TMG_BK.rows(inv); if (!list.length) return alert('Bảng kê không có đơn hàng nào.');
    const a = document.createElement('a'); a.href = URL.createObjectURL(TMG_BK.excel(inv)); a.download = TMG_BK.fileName(inv); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Đã tải ' + a.download);
  }
  function viewBK(inv) {
    const { list, t } = TMG_BK.rows(inv), cust = Store.get('customer', inv.customer_id) || {}, per = TMG_BK.periodText(inv, list);
    overlay(`<div class="modal xl"><div class="m-h"><div style="flex:1"><div class="sub">Bảng kê ${esc(inv.code || '')}</div><h3>${esc(cust.name || '')} · ${esc(per.toLowerCase())}</h3></div><button class="btn ghost icon" data-close>${ic('x')}</button></div>
      <div class="m-b"><div class="mini-kpis" style="margin-bottom:12px"><div><small>Số cont</small><b>${list.length}</b></div><div><small>Cước gồm VAT</small><b>${U.money(t.total)}</b></div><div><small>Chi hộ</small><b>${U.money(t.chiho)}</b></div><div><small>Khách phải trả</small><b>${U.money(t.total + t.chiho)}</b></div></div>
      ${list.some(x => !x.freight) ? `<div class="err">Có ${list.filter(x => !x.freight).length} cont chưa nhập cước.</div>` : ''}<div style="overflow:auto;max-height:60vh;border:1px solid var(--line);border-radius:10px;background:#fff">${TMG_BK.html(inv)}</div>${bkMissing(inv)}</div>
      <div class="m-f"><span class="grow"></span><button class="btn" id="bkpr">${ic('print')} In / lưu PDF</button><button class="btn primary" id="bkdl">${ic('dl')} Tải Excel gửi khách</button></div></div>`, layer => { $('#bkdl', layer).onclick = () => downloadBK(inv); $('#bkpr', layer).onclick = () => printBK(inv, TMG_BK.fileName(inv).replace(/\.xlsx$/, '')); });
  }
  function buildInvoiceDialog(draw, preset) {
    const fee = o => U.num(o.freight) + U.num(o.anchor_fee) + U.num(o.storage_fee) + U.num(o.extra_fee);
    const p = preset || {}, m = U.today().slice(0, 7), pm = U.addMonths(m, -1);
    const inUse = () => { const s = new Set(); Store.all('invoice').filter(i => i.status !== 'Đã hủy').forEach(i => (i.order_ids || []).forEach(id => s.add(id))); return s; };
    overlay(`<form class="modal sm" id="bf"><div class="m-h"><h3>Tạo bảng kê gửi khách</h3><button type="button" class="btn ghost icon" data-close>${ic('x')}</button></div>
      <div class="m-b"><div class="field"><label>Khách hàng</label><select name="c" required>${Store.all('customer').slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'vi')).map(c => `<option value="${c.id}" ${c.id === p.customer_id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Tháng</label><input type="month" name="m" value="${p.ym || pm}"><div class="hint">Chọn tháng để điền nhanh từ ngày – đến ngày.</div></div>
      <div class="form-grid"><div class="field"><label>Từ ngày</label><input type="date" name="f" value="${(p.ym || pm)}-01"></div><div class="field"><label>Đến ngày</label><input type="date" name="t" value="${monthEnd(p.ym || pm)}"></div></div>
      <div class="field"><label>Booking (không bắt buộc)</label><input name="b" placeholder="VD: SNPLOMP261025 — nhiều booking cách nhau bởi dấu phẩy"></div>
      <div class="field"><label>VAT</label><select name="v">${['8%', '10%', '5%', '0%', 'Không chịu thuế'].map(v => `<option>${v}</option>`).join('')}</select></div>
      <label class="chk"><input type="checkbox" name="n" checked> Bỏ qua đơn đã nằm trong bảng kê khác</label>
      <div class="hint" id="bfi"></div></div>
      <div class="m-f"><button type="button" class="btn" data-close>Huỷ</button><button class="btn primary">${ic('check')} Tạo bảng kê</button></div></form>`, (layer, close) => {
      const form = $('#bf', layer);
      const pick = () => {
        const fd = new FormData(form), bks = String(fd.get('b') || '').split(/[,;\s]+/).map(s => s.trim().toUpperCase()).filter(Boolean), used = fd.get('n') ? inUse() : new Set();
        return Store.all('order').filter(o => o.customer_id === fd.get('c') && o.status === 'Hoàn thành' && (o.drop_date || o.pickup_date || '') >= fd.get('f') && (o.drop_date || o.pickup_date || '') <= fd.get('t') && (!bks.length || bks.includes(String(o.booking || '').toUpperCase())) && !used.has(o.id));
      };
      const info = () => { const os = pick(); $('#bfi', layer).innerHTML = os.length ? `Sẽ lấy <b>${os.length}</b> đơn hàng "Hoàn thành", cước chưa VAT <b>${U.money(os.reduce((s, o) => s + fee(o), 0))} đ</b>.${os.some(o => !fee(o)) ? ` <b class="neg">${os.filter(o => !fee(o)).length} đơn chưa nhập cước</b>, khách sẽ không thấy tiền của các đơn này.` : ''}` : 'Không có đơn hàng "Hoàn thành" phù hợp.'; };
      form.elements.m.onchange = () => { const v = form.elements.m.value; if (v) { form.elements.f.value = v + '-01'; form.elements.t.value = monthEnd(v); } info(); };
      form.addEventListener('input', info); form.addEventListener('change', info); info();
      form.onsubmit = e => {
        e.preventDefault(); const fd = new FormData(form), os = pick();
        if (!os.length) return alert('Không có đơn hàng phù hợp');
        const zero = os.filter(o => !fee(o)); if (zero.length && !confirm(`${zero.length} đơn chưa nhập cước: ${zero.slice(0, 5).map(o => Store.orderName(o)).join(', ')}${zero.length > 5 ? '…' : ''}.\nVẫn tạo bảng kê?`)) return;
        const amount = os.reduce((s, o) => s + fee(o), 0);
        const r = applyCalc(M.invoice, { code: Store.nextCode('invoice', 'BK'), from: fd.get('f'), to: fd.get('t'), customer_id: fd.get('c'), booking: String(fd.get('b') || '').trim(), status: 'Khởi tạo', amount, vat: fd.get('v'), pay_status: 'Chưa thanh toán', order_ids: os.map(o => o.id) });
        const saved = Store.insert('invoice', r); close(); toast(`Đã tạo bảng kê ${r.code} gồm ${os.length} đơn`); draw && draw();
        viewBK(saved);
      };
    });
  }
  // Ô địa điểm gõ tự do: trùng tên thì dùng địa điểm có sẵn, chưa có thì tạo mới
  const placeId = name => {
    name = String(name || '').trim(); if (!name) return '';
    const x = Store.all('location').find(l => TMG_BK.nameKey(l.name) === TMG_BK.nameKey(name));
    return x ? x.id : Store.insert('location', { code: Store.nextCode('location', 'DD'), name, type: 'Khác' }).id;
  };
  const HEADER_ACTIONS = {
    // Chủ nhật có chạy: gợi ý cộng 1 ngày công
    sundayWork: {
      get btn() { const ym = U.today().slice(0, 7), n = canApprove() ? Store.sundayTrips(ym).length + Store.sundayTrips(U.addMonths(ym, -1)).length : 0; return n ? `<button class="btn" id="ha_sundayWork">${ic('alert')} Chủ nhật có chạy, chưa cộng công (${n})</button>` : ''; },
      run(draw) {
        const ym = U.today().slice(0, 7), list = Store.sundayTrips(U.addMonths(ym, -1)).concat(Store.sundayTrips(ym)), pay = x => Math.round(Store.dayWage(Store.get('driver', x.driver_id)));
        overlay(`<div class="modal sm"><div class="m-h"><h3>Chủ nhật có chạy chuyến</h3><button class="btn ghost icon" data-close>${ic('x')}</button></div><div class="m-b"><table class="grid" style="width:100%"><tbody>${list.map((x, i) => `<tr><td><label style="display:flex;gap:8px"><input type="checkbox" data-i="${i}" checked> <span><b>${esc(Store.label('driver', x.driver_id))}</b><br><small class="muted">${U.date(x.date)} · ${x.trips} chuyến</small></span></label></td><td class="num">+${U.money(pay(x))}</td></tr>`).join('')}</tbody></table><div class="hint" style="margin-top:8px">Mỗi dòng cộng 1 ngày công = lương cơ bản ÷ 26.</div></div><div class="m-f"><button class="btn" data-close>Huỷ</button><button class="btn primary" id="swOk">${ic('check')} Cộng ngày công</button></div></div>`, (layer, close) => {
          $('#swOk', layer).onclick = () => { const p = $$('[data-i]:checked', layer).map(c => list[+c.dataset.i]); p.forEach(x => { const r = Store.insert('salary_extra', { code: Store.nextCode('salary_extra', 'CL'), date: x.date, driver_id: x.driver_id, kind: Store.EXTRA_KINDS[0], days: 1, amount: pay(x), note: x.trips + ' chuyến' }); AFTER_SAVE.salary_extra(r); }); close(); toast(`Đã cộng ${p.length} ngày công`); reloadList(); };
          const reloadList = () => { const h = location.hash; location.hash = '#/p/dashboard'; setTimeout(() => { location.hash = h; }, 0); };
        });
      }
    },
    advBalance: { btn: `<button class="btn" id="ha_advBalance">${ic('cash')} Số dư tạm ứng tài xế</button>`, run(draw) { advBoard(draw); } },
    // Chuyến tài xế tự tạo mà chưa có đơn: chỉ hiện nút khi có
    looseTrips: {
      get btn() { const n = Store.all('route').filter(r => r.status !== 'Hủy' && !(r.order_ids || []).length).length; return n ? `<a class="btn" href="#/m/route?f=has_order:Chưa gắn đơn">${ic('alert')} Chuyến chưa có đơn (${n})</a>` : ''; },
      run() { }
    },
    // Khởi tạo nhanh 1 đơn và giao luôn cho tài xế trên App
    quickDriver: {
      btn: `<button class="btn primary" id="ha_quickDriver">${ic('truck')} Tạo đơn nhanh</button>`,
      run(draw) {
        const opt = (c, lb) => Store.all(c).map(x => `<option value="${x.id}">${esc(lb(x))}</option>`).join('');
        const fd = (l, inp, req, wide) => `<div class="field ${wide ? 'wide' : ''}"><label>${l}${req ? ' <span class="req">*</span>' : ''}</label>${inp}</div>`;
        overlay(`<form class="modal" id="qd" novalidate><div class="m-h"><h3>Tạo đơn nhanh</h3><button type="button" class="btn ghost icon" data-close>${ic('x')}</button></div>
          <div class="m-b"><div class="form-grid">
            ${fd('Tên đơn hàng', '<input name="name" placeholder="VD: Đóng hàng Hoà Phát - cont 40">', 1, 1)}
            ${fd('Khách hàng', `<select name="customer_id"><option value=""></option>${opt('customer', x => x.name)}</select>`, 1)}
            ${fd('Xe / tài xế', `<select name="vehicle_id"><option value=""></option>${opt('vehicle', x => x.plate + (x.driver_id ? ' · ' + Store.label('driver', x.driver_id) : ''))}</select>`, 1)}
            ${fd('Loại hàng', `<select name="move_type">${[['Xuất', 'Hàng xuất (đóng hàng)'], ['Nhập', 'Hàng nhập (rút hàng)'], ['Rỗng', 'Chuyển rỗng'], ['Nội địa', 'Nội địa']].map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`)}
            ${[['pick', 0], ['stuff_place', 1], ['drop', 2]].map(([k, i]) => `<div class="field" data-pt="${i}"><label></label><input name="${k}" list="qdl" autocomplete="off"></div>`).join('')}
            ${fd('Ngày', `<input type="date" name="pickup_date" value="${U.today()}">`)}
            ${fd('Số container', '<input name="order_no" placeholder="Chưa có thì để trống, tài xế nhập sau">')}
            ${fd('Loại cont', `<select name="cont_size"><option value=""></option>${["20'", "40'", "45'"].map(x => `<option>${x}</option>`).join('')}</select>`)}
            ${canWage() ? fd('Lương chuyến của tài xế (đ)', '<input name="trip_wage" inputmode="numeric" data-money placeholder="Có thể nhập sau"><div class="hint" id="qdw"></div>') : ''}
            ${fd('Dặn tài xế', '<textarea name="driver_note" rows="2" placeholder="VD: gọi anh Nam trước khi vào kho"></textarea>', 0, 1)}
          </div><label style="display:flex;gap:8px;margin-top:12px"><input type="checkbox" name="give" checked> Giao luôn cho tài xế trên App</label><div class="hint">Giá cước chưa cần nhập. Chạy xong bấm "Nhập cước" ở dòng đơn hàng.</div><datalist id="qdl">${Store.all('location').map(l => `<option value="${esc(l.name)}">`).join('')}</datalist><div class="err" id="qde"></div></div>
          <div class="m-f"><button type="button" class="btn" data-close>Huỷ</button><button class="btn primary">${ic('check')} Tạo đơn</button></div></form>`, (layer, close) => {
          const form = $('#qd', layer);
          const pts = () => Store.pointNames(form.elements.move_type.value).forEach((n, i) => { const d = $(`[data-pt="${i}"]`, form); $('label', d).textContent = `${i + 1}. ${n}`; d.style.display = n ? '' : 'none'; if (!n) $('input', d).value = ''; });
          form.elements.move_type.onchange = pts; pts();
          if (canWage()) {
            form.elements.trip_wage.oninput = e => { e.target.value = e.target.value === '' ? '' : U.money(U.num(e.target.value)); };
            form.elements.vehicle_id.onchange = () => { const v = Store.get('vehicle', form.elements.vehicle_id.value), d = v && Store.get('driver', v.driver_id); $('#qdw', layer).textContent = d ? `${d.name}: lương cơ bản ${U.money(d.base_salary)} đ/tháng (${U.money(Math.round(Store.dayWage(d)))} đ/ngày)` : ''; };
          }
          form.onsubmit = e => {
            e.preventDefault(); const g = k => String(form.elements[k].value || '').trim();
            const miss = [['name', 'Tên đơn hàng'], ['customer_id', 'Khách hàng'], ['vehicle_id', 'Xe / tài xế']].filter(([k]) => k !== 'vehicle_id' || form.elements.give.checked).filter(([k]) => !g(k)).map(x => x[1]);
            if (miss.length) { $('#qde', layer).textContent = 'Vui lòng nhập: ' + miss.join(', '); return; }
            const v = Store.get('vehicle', g('vehicle_id')) || {};
            const o = Store.insert('order', applyCalc(M.order, { code: Store.nextCode('order', 'DH'), quick: 1, status: form.elements.give.checked ? 'Chờ tài xế xác nhận' : 'Khởi tạo', name: g('name'), order_no: g('order_no').toUpperCase(), customer_id: g('customer_id'), vehicle_id: g('vehicle_id'), driver_id: v.driver_id || '',
              pickup_location: placeId(g('pick')), stuff_place: g('stuff_place'), drop_location: placeId(g('drop')), pickup_date: g('pickup_date') || U.today(), cont_size: g('cont_size'), move_type: g('move_type'), driver_note: g('driver_note'), trip_wage: canWage() ? U.num(g('trip_wage')) || '' : '', vat: '8%' }));
            AFTER_SAVE.order(o); close(); toast('Đã tạo ' + o.name + (o.status === 'Khởi tạo' ? '' : ' — chờ tài xế tiếp nhận')); draw && draw(); refreshBell();
          };
          setTimeout(() => form.elements.name.focus(), 30);
        });
      }
    },
    buildInvoice: {
      btn: `<button class="btn" id="ha_buildInvoice">${ic('doc')} Tạo bảng kê từ đơn hàng</button>`,
      run(draw) { buildInvoiceDialog(draw); }
    },
    quickOrders: {
      btn: `<a class="btn" href="#/p/quick_orders">${ic('list')} Nhập nhanh nhiều container</a>`,
      run() { }
    }
    ,
    calcSalary: {
      btn: `<button class="btn" id="ha_calcSalary">${ic('cash')} Tính lương tháng</button>`,
      run(draw) {
        overlay(`<form class="modal sm" id="sf"><div class="m-h"><h3>Tính lương tài xế</h3><button type="button" class="btn ghost icon" data-close>${ic('x')}</button></div>
          <div class="m-b"><div class="field"><label>Tháng</label><input type="month" name="m" value="${U.today().slice(0, 7)}" required></div>
          <div class="hint">Lương cơ bản (hồ sơ tài xế, 26 ngày công) + cộng lương / thưởng + lương chuyến (số ghi trên từng đơn hoàn thành trong tháng; đơn không ghi thì theo Định mức lương tài xế, hoặc Lương khoán theo tuyến) − tạm ứng lương tháng đó − ứng lương qua App đã chi, chưa trừ. Tài xế đã có bảng lương tháng này được bỏ qua.</div></div>
          <div class="m-f"><button type="button" class="btn" data-close>Huỷ</button><button class="btn primary">Tính lương</button></div></form>`, (layer, close) => {
          $('#sf', layer).onsubmit = e => {
            e.preventDefault(); const ym = new FormData(e.target).get('m'); if (!ym) return;
            const res = salaryFor(ym); close();
            toast(`Đã tạo ${res.created} bảng lương tháng ${ym.slice(5)}/${ym.slice(0, 4)}` + (res.skipped ? `, bỏ qua ${res.skipped} đã có` : ''));
            if (res.noNorm) setTimeout(() => alert(`${res.noNorm} chuyến chưa có định mức lương (Định mức → Định mức lương tài xế / Lương khoán) nên lương chuyến = 0.`), 50);
            draw();
          };
        });
      }
    }  };
  /* ---------- Nghiệp vụ tài chính (giai đoạn 3) ---------- */
  // Lương tháng: cơ bản + chuyến × định mức - tạm ứng lương
  function tripWage(rt) {
    const veh = Store.get('vehicle', rt.vehicle_id); const grp = veh && veh.group_id;
    const road = Store.all('road').find(x => x.from_location && x.from_location === rt.from_location && x.to_location === rt.to_location);
    if (!road) return null;
    const pick = list => list.find(x => x.road_id === road.id && x.vehicle_group === grp) || list.find(x => x.road_id === road.id && !x.vehicle_group);
    const p = pick(Store.all('payroll')) || pick(Store.all('contract_salary'));
    return p ? U.num(p.amount) : null;
  }
  function salaryFor(ym) {
    let created = 0, skipped = 0, noNorm = 0;
    const have = new Set(Store.all('salary').filter(x => x.month === ym && x.status !== 'Đã hủy').map(x => x.driver_id));
    Store.all('driver').filter(d => d.active !== 'Không').forEach(d => {
      if (have.has(d.id)) { skipped++; return; }
      const T = Store.driverTrips(d.id, ym, tripWage), wage = T.wage; noNorm += T.noNorm;
      const deduct = Store.all('advance_salary').filter(a => a.driver_id === d.id && String(a.month) === String(+ym.slice(5)) && String(a.year) === ym.slice(0, 4)).reduce((s, a) => s + U.num(a.amount), 0);
      const base = Store.baseDays(d, ym, null, true).reduce((s, x) => s + x.amount, 0); // vào làm / nghỉ giữa tháng: chỉ tính ngày công thực tế
      if (!base && !T.trips && !Store.monthExtra(d.id, ym) && !Store.openSalaryAdvances(d.id, ym).length) return;
      const sal = Store.insert('salary', applyCalc(M.salary, { code: Store.nextCode('salary', 'BL'), driver_id: d.id, month: ym, status: 'Tạo mới', base, trip_salary: wage, allowance: 0, deduct, trips: T.trips, note: `Tự tính: ${T.trips} chuyến hoàn thành` }));
      Store.linkSalaryAdvances(sal.id, true);
      created++;
    });
    return { created, skipped, noNorm };
  }
  // Bảng kê: cập nhật trạng thái thanh toán theo phiếu thu
  const syncInvoices = cust => Store.all('invoice').filter(i => i.customer_id === cust).forEach(i => syncInvoice(i.id));
  // Đã trừ tiền khách trả thì không cho xoá bản ghi gốc
  function lockDelete(key, r) {
    if (!r) return ''; const P = (t, i) => Store.paidOf(t, i), m = key === 'order' ? Store.receivables().items.filter(x => x.order === r.id).reduce((s, x) => s + x.paid, 0) : ['revenue', 'chi_ho'].includes(key) ? P(key, r.id) : 0;
    return m ? `${titleOfRec(key, r)}: khách đã trả ${U.money(m)} đ nên không xoá được.\nMuốn xoá thì xoá lần thanh toán ở Công nợ & thanh toán trước.` : '';
  }
  const titleOfRec = (key, r) => key === 'order' ? 'Đơn ' + Store.orderName(r) : r.code || 'Bản ghi';
  function syncInvoice(id) {
    const inv = id && Store.get('invoice', id); if (!inv || inv._deleted) return;
    const pay = Store.invoiceState(inv);
    const patch = {};
    if (inv.pay_status !== pay) patch.pay_status = pay;
    if (pay === 'Đã thanh toán' && !['Đã thu tiền', 'Đã hủy'].includes(inv.status)) patch.status = 'Đã thu tiền';
    if (pay !== 'Đã thanh toán' && inv.status === 'Đã thu tiền') patch.status = 'Đã xác nhận';
    if (Object.keys(patch).length) Store.update('invoice', id, patch);
  }
  const afterRemove = (key, old) => { if (['cost_request', 'order', 'salary_extra'].includes(key) && old) AFTER_SAVE[key](null, old); };
  const AFTER_SAVE = {
    // Cộng lương / thưởng: vào bảng lương tháng đó nếu tài xế chưa xác nhận
    salary_extra: (r, old) => {
      const seen = new Set(); [r, old].filter(Boolean).forEach(x => { const k = x.driver_id + '|' + U.month(x.date); if (seen.has(k)) return; seen.add(k); const s = Store.all('salary').find(s => s.driver_id === x.driver_id && s.month === U.month(x.date) && s.status !== 'Đã hủy'); if (!s) return; if (['Tạo mới', 'Gửi tài xế'].includes(s.status)) Store.linkSalaryAdvances(s.id); else setTimeout(() => alert(`Bảng lương tháng ${U.month(x.date)} của ${Store.label('driver', x.driver_id)} đã được xác nhận nên không tự thay đổi. Hãy ghi khoản này vào tháng sau.`), 50); });
    },
    // Ứng tiền mới khi tài xế đang âm: báo rõ đã trừ bao nhiêu
    payment_voucher: (r, old) => { if (!r || old || r.kind !== 'Tạm ứng cho tài xế' || !r.driver_id) return; const w = Store.advanceWallet(r.driver_id), was = w.total - U.num(r.amount); if (was < 0) setTimeout(() => alert(`${Store.label('driver', r.driver_id)} đã chi hộ công ty ${U.money(-was)} đ.\nĐã trừ vào lần ứng này: ${U.money(r.amount)} − ${U.money(-was)} = ${w.total < 0 ? 'còn âm ' + U.money(-w.total) : 'còn ' + U.money(w.total)} đ.`), 50); },
    // Đề nghị chi phí "Chi hộ khách" đã duyệt -> tự ghi / sửa / gỡ ở mục Chi hộ
    cost_request: (r, old) => {
      const x = r || (old && Store.get('cost_request', old.id)); TMG_BK.syncRequest(x);
      const s = x && x.salary_id && Store.get('salary', x.salary_id); if (s && ['Tạo mới', 'Gửi tài xế'].includes(s.status)) Store.linkSalaryAdvances(s.id);
    },
    // Bảng lương nhập tay: tự trừ các khoản ứng lương qua App đã chi, chưa trừ
    salary: (r, old) => { if (!r) return; const n = Store.linkSalaryAdvances(r.id, !old); if (n && U.num(n.app_advance) !== U.num(old && old.app_advance)) toast('Đã trừ ứng lương qua App ' + U.money(n.app_advance) + ' đ'); },
    // Đơn hàng: tự ghi doanh thu cước (đơn hoàn thành) và chi hộ nâng/hạ
    route: r => TMG_BK.syncRoute(r),
    // Xe và tài xế chính gắn hai chiều: nhập một bên thì bên kia tự có (bên kia đã chọn sẵn thì giữ)
    vehicle: r => { const d = r && r.driver_id && Store.get('driver', r.driver_id); if (d && !d.vehicle_id) Store.update('driver', d.id, { vehicle_id: r.id }); },
    driver: (r, old) => {
      const v = r && r.vehicle_id && Store.get('vehicle', r.vehicle_id); if (v && !v.driver_id) Store.update('vehicle', v.id, { driver_id: r.id });
      if (r && !old && canAcc() && r.active !== 'Không') { loadAcc(); setTimeout(() => { if (confirm(`Đã lưu hồ sơ ${r.name}.\nCấp luôn tài khoản App để tài xế đăng nhập?`)) location.hash = '#/p/accounts'; }, 60); }
    },
    order: (r, old) => {
      if (!r) { if (old) TMG_BK.dropTrips(old); return; }
      // Đơn lập từ chuyến tài xế tự tạo: gắn chuyến đó vào đơn
      if (r.from_route) { const t = Store.get('route', r.from_route); if (t && !(t.order_ids || []).length) Store.update('route', t.id, { order_ids: [r.id] }); Store.update('order', r.id, { from_route: '' }); }
      TMG_BK.syncRoutesOf(r); const s = r && TMG_BK.syncOrder(r); if (s && (s.revenue || s.chiho)) toast(['Đã lưu đơn', s.revenue && s.revenue + ' doanh thu', s.chiho && s.chiho + ' chi hộ'].filter(Boolean).join(' · '));
    },
    // Bảng kê có số hóa đơn -> gắn số đó cho các đơn / doanh thu / chi hộ (theo dõi công nợ theo hóa đơn)
    invoice: (r, old) => { if (r && r.invoice_no && (!old || old.invoice_no !== r.invoice_no)) { const n = TMG_BK.stampInvoiceNo(r); if (n) toast('Đã gắn số hóa đơn ' + r.invoice_no + ' cho ' + n + ' bản ghi'); } },
    customer_payment: (r, old) => { [r, old].filter(Boolean).forEach(x => syncInvoices(x.customer_id)); },
    receipt_voucher: (r, old) => { syncInvoice(r && r.invoice_id); if (old && old.invoice_id && (!r || old.invoice_id !== r.invoice_id)) syncInvoice(old.invoice_id); }
  };
  // Cùng khách, cùng số tiền, lệch không quá 3 ngày: có thể ghi thu hai lần
  function dupPay(r, self) {
    const x = Store.all('customer_payment').concat(Store.all('receipt_voucher')).find(x => x.id !== self && x.customer_id === r.customer_id && U.num(x.amount) === U.num(r.amount) && Math.abs(new Date(x.date) - new Date(r.date)) <= 3 * 864e5);
    return x ? `${Store.label('customer', r.customer_id)} đã có lần thu ${U.money(x.amount)} đ ngày ${U.date(x.date)} (${x.code}).\nVẫn ghi thêm lần này?` : '';
  }
  // Cảnh báo trước khi lưu (trả về câu hỏi xác nhận, rỗng = không cảnh báo)
  const BEFORE_SAVE = {
    order(r, selfId) {
      if (r.status === 'Hủy') return ''; const w = [], v = Store.get('vehicle', r.vehicle_id), d = Store.get('driver', r.driver_id), k = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), old = selfId && Store.get('order', selfId);
      if (v && d && v.driver_id !== d.id && d.vehicle_id !== v.id && !['Hoàn thành'].includes(r.status)) w.push(`Xe ${v.plate} không phải xe của ${d.name}${v.driver_id ? ' mà do ' + Store.label('driver', v.driver_id) + ' phụ trách' : ''}.\nLưu như vậy thì không tài xế nào thấy đơn này trên App.`);
      const dup = k(r.order_no) && (!old || k(old.order_no) !== k(r.order_no)) && Store.all('order').find(o => o.id !== selfId && o.status !== 'Hủy' && k(o.order_no) === k(r.order_no) && Math.abs(new Date(o.pickup_date) - new Date(r.pickup_date || U.today())) <= 2 * 864e5);
      if (dup) w.push(`Số cont ${r.order_no} đã có ở đơn ${dup.code} (${Store.label('vehicle', dup.vehicle_id, 'plate')}, ${U.date(dup.pickup_date)}).`);
      return w.length ? w.join('\n\n') + '\n\nVẫn lưu?' : '';
    },
    customer_payment: (r, self) => dupPay(r, self), receipt_voucher: (r, self) => dupPay(r, self),
    payment_voucher(r) { return r.kind === 'Thanh toán chi phí' && !r.cost_request_id && !r.route_id ? 'Phiếu chi lập tay chỉ ghi tiền ra, KHÔNG tính vào lãi lỗ.\nChi phí của xe thì nhập ở Đề nghị chi phí (duyệt xong tự có phiếu chi) hoặc Chi phí vận hành.\nVẫn lưu phiếu chi này?' : r.kind === 'Tạm ứng cho tài xế' && !r.driver_id ? 'Phiếu tạm ứng chưa chọn tài xế nên tài xế sẽ không nhận được thông báo trên App.\nVẫn lưu?' : ''; },
    revenue(r, selfId) {
      const dup = Store.all('revenue').find(x => x.id !== selfId && x.status !== 'Từ chối' && (x.type || '') === (r.type || '') &&
        ((r.order_id && x.order_id === r.order_id) || (x.vehicle_id === r.vehicle_id && x.date === r.date && U.num(x.amount) === U.num(r.amount))));
      return dup ? `Có thể trùng doanh thu: phiếu ${dup.code} (${U.date(dup.date)}, ${Store.label('vehicle', dup.vehicle_id)}, ${U.money(dup.amount)} đ, ${dup.type || ''}).\nVẫn lưu?` : '';
    }
  };  function reviewModal(title, rows, img, done, x = {}) {
    overlay(`<div class="modal sm"><div class="m-h"><h3>${title}</h3><button class="btn ghost icon" data-close>${ic('x')}</button></div>
      <div class="m-b"><div class="dl">${rows.map(x => `<div>${x[0]}</div><div>${x[1] || '—'}</div>`).join('')}</div>
      ${img ? `<div style="margin-top:12px">${Store.img(img, 'data-zoom style="max-width:100%;border-radius:8px" alt="Chứng từ"')}</div>` : '<div class="muted" style="margin-top:10px">Không có ảnh chứng từ</div>'}
      ${x.html || ''}<div class="field" style="margin-top:14px"><label for="rr">Lý do (khi từ chối)</label><input id="rr"></div></div>
      <div class="m-f"><button class="btn danger" id="rj">${ic('x')} Từ chối</button><button class="btn ok" id="ap">${ic('check')} Duyệt / Xác nhận</button></div></div>`,
      (layer, close) => {
        if (x.init) x.init(layer);
        $('#ap', layer).onclick = () => { const p = x.read ? x.read(layer) : null; if (p === false) return; close(); done(true, p); };
        $('#rj', layer).onclick = () => { const why = $('#rr', layer).value.trim(); if (!why) { $('#rr', layer).focus(); $('#rr', layer).placeholder = 'Nhập lý do từ chối'; return; } close(); done(why); };
      });
  }

  /* ---------- Charts ---------- */
  function barChart(months, series, opts = {}) {
    const W = 560, H = 240, L = 56, B = 26, T = 10, R = 8;
    const max = Math.max(1, ...series.flatMap(s => s.values)); const nice = niceMax(max);
    const gw = (W - L - R) / months.length; const bw = Math.min(24, (gw - 14) / series.length);
    const y = v => T + (H - T - B) * (1 - v / nice);
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ ${series.map(s => s.name).join(', ')}">`;
    for (let i = 0; i <= 4; i++) { const v = nice * i / 4; svg += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`; }
    months.forEach((m, i) => {
      svg += `<rect class="hit" x="${L + gw * i}" y="${T}" width="${gw}" height="${H - T - B}" fill="transparent" data-i="${i}" rx="6"/>`;
      const x0 = L + gw * i + (gw - bw * series.length - 2 * (series.length - 1)) / 2;
      series.forEach((s, j) => { const v = s.values[i]; const x = x0 + j * (bw + 2); const h = Math.max(0, y(0) - y(v)); svg += `<path d="${roundTop(x, y(v), bw, h)}" style="fill:${s.color};pointer-events:none"/>`; });
      svg += `<text x="${L + gw * i + gw / 2}" y="${H - 8}" text-anchor="middle">${m.slice(5)}/${m.slice(2, 4)}</text>`;
    });
    svg += `<line class="ax" x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}"/></svg>`;
    const id = 'c' + U.uid();
    setTimeout(() => {
      const box = document.getElementById(id); if (!box) return; const tt = $('.tt', box);
      $$('rect[data-i]', box).forEach(r => {
        r.onmousemove = e => { const i = +r.dataset.i; const rect = box.getBoundingClientRect(); tt.style.display = 'block'; tt.innerHTML = `<b>Tháng ${months[i].slice(5)}/${months[i].slice(0, 4)}</b><br>` + series.map(s => `<span style="color:${s.color}">■</span> ${s.name}: <b>${U.money(s.values[i])}</b>`).join('<br>') + (series.length === 2 && opts.profit !== false ? `<br>Lợi nhuận: <b class="${series[0].values[i] - series[1].values[i] >= 0 ? 'pos' : 'neg'}">${U.money(series[0].values[i] - series[1].values[i])}</b>` : ''); let lx = e.clientX - rect.left + 14; if (lx + tt.offsetWidth > rect.width) lx = e.clientX - rect.left - tt.offsetWidth - 14; tt.style.left = lx + 'px'; tt.style.top = Math.max(0, e.clientY - rect.top - 20) + 'px'; };
        r.onmouseleave = () => { tt.style.display = 'none'; };
      });
    });
    return `<div class="legend">${series.map(s => `<span style="--c:${s.color}">${s.name}</span>`).join('')}</div><div class="chart" id="${id}">${svg}<div class="tt"></div></div>`;
  }
  const roundTop = (x, y, w, h) => { const r = Math.min(4, h, w / 2); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };
  const niceMax = v => { const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
  const hbars = (items, color) => { const max = Math.max(1, ...items.map(i => i[1])); return items.map(([l, v]) => `<div class="hbar"><span class="lbl" title="${esc(l)}">${esc(l)}</span><div class="track"><div class="fill" style="width:${v / max * 100}%;${color ? 'background:' + color : ''}"></div></div><span class="val">${U.money(v)}</span></div>`).join(''); };

  function expiries() {
    const out = []; const t = new Date(U.today());
    const add = (what, who, d, href) => { if (!d) return; const days = Math.round((new Date(d) - t) / 864e5); out.push({ what, who, d, days, href }); };
    Store.all('vehicle').forEach(v => { add('Đăng kiểm', v.plate, v.inspection_exp, '#/m/vehicle?id=' + v.id); add('Bảo hiểm', v.plate, v.insurance_exp, '#/m/vehicle?id=' + v.id); add('Phí đường bộ', v.plate, v.road_fee_exp, '#/m/vehicle?id=' + v.id); });
    Store.all('driver').forEach(d => add('GPLX', d.name, d.license_exp, '#/m/driver?id=' + d.id));
    Store.all('trailer').forEach(r => add('Đăng kiểm rơ moóc', r.plate, r.inspection_exp, '#/m/trailer?id=' + r.id));
    return out.sort((a, b) => a.days - b.days);
  }
  const head = (title, desc, acts = '') => `<div class="page-head"><div><h1>${title}</h1>${desc ? `<div class="desc">${desc}</div>` : ''}</div><div class="grow"></div><div class="acts">${acts}</div></div>`;
  function periodRange(p) {
    if (/^\d{4}-\d{2}$/.test(p || '')) { const pm = U.addMonths(p, -1); return { from: p + '-01', to: monthEnd(p), prev: { from: pm + '-01', to: monthEnd(pm) }, label: 'tháng ' + +p.slice(5) + '/' + p.slice(0, 4) }; }
    const ym = U.today().slice(0, 7), y = ym.slice(0, 4), m = +ym.slice(5);
    if (p === 'pm') { const k = U.addMonths(ym, -1); return { from: k + '-01', to: monthEnd(k), prev: { from: U.addMonths(ym, -2) + '-01', to: monthEnd(U.addMonths(ym, -2)) }, label: 'tháng trước' }; }
    if (p === 'q') { const qs = Math.floor((m - 1) / 3) * 3 + 1; const a = y + '-' + String(qs).padStart(2, '0'); const pa = U.addMonths(a, -3); return { from: a + '-01', to: monthEnd(U.addMonths(a, 2)), prev: { from: pa + '-01', to: monthEnd(U.addMonths(pa, 2)) }, label: 'quý này' }; }
    if (p === 'y') return { from: y + '-01-01', to: y + '-12-31', prev: { from: (y - 1) + '-01-01', to: (y - 1) + '-12-31' }, label: 'năm nay' };
    const pm = U.addMonths(ym, -1); return { from: ym + '-01', to: monthEnd(ym), prev: { from: pm + '-01', to: monthEnd(pm) }, label: 'tháng này' };
  }

  /* ---------- Pages ---------- */
  // Trang báo cáo có chọn khoảng ngày + xuất Excel; body(st, redraw) trả về HTML
  function exportTable(t, name) { if (!t) return; const lines = [...t.rows].map(tr => [...tr.cells].map(c => '"' + c.innerText.replace(/\s*\n\s*/g, ' · ').replace(/"/g, '""') + '"').join(',')); download(name + '.csv', '﻿' + lines.join('\r\n'), 'text/csv'); }
  function rangePage(el, key, title, sub, body) {
    const ym = U.today().slice(0, 7); const st = PAGES[key] = PAGES[key] || { from: ym + '-01', to: monthEnd(ym) };
    el.innerHTML = head(title, sub, `<button class="btn" id="px">${ic('dl')} Xuất Excel</button>`) + `
      <div class="card" style="margin-bottom:16px"><div class="toolbar"><span class="daterange">${ic('clock')}<input type="date" class="input sm" id="f1" value="${st.from}"> – <input type="date" class="input sm" id="f2" value="${st.to}"></span>
      <div class="seg">${[['m', 'Tháng này'], ['pm', 'Tháng trước'], ['q', 'Quý này'], ['y', 'Năm nay']].map(([k, l]) => `<button data-q="${k}">${l}</button>`).join('')}</div></div></div><div id="rb"></div>`;
    const draw = () => { $('#rb', el).innerHTML = body(st, draw); };
    $('#f1', el).onchange = e => { st.from = e.target.value; draw(); }; $('#f2', el).onchange = e => { st.to = e.target.value; draw(); };
    $$('[data-q]', el).forEach(b => b.onclick = () => { const r = periodRange(b.dataset.q); st.from = r.from; st.to = r.to; $('#f1', el).value = st.from; $('#f2', el).value = st.to; draw(); });
    $('#px', el).onclick = () => { const ts = $$('#rb table', el); exportTable(ts[ts.length - 1], key.replace('_', '') + '_' + st.from + '_' + st.to); };
    draw();
  }
  // Ghi nhận khách thanh toán: tick hóa đơn (cước / chi hộ) cần trừ, hoặc chỉ nhập số tiền (tự trừ khoản cũ nhất)
  function payDialog(custId, groupKey, done) {
    const mOf = x => x.date.slice(0, 7);
    const open = Store.all('customer').filter(c => Store.receivables().items.some(x => x.customer === c.id && x.remain > 0));
    let cust = custId || (open[0] && open[0].id) || (Store.all('customer')[0] || {}).id || '';
    const custs = open.concat(Store.all('customer').filter(c => !open.includes(c)));
    overlay(`<form class="modal" id="pf"><div class="m-h"><h3>Ghi nhận khách thanh toán</h3><button type="button" class="btn ghost icon" data-close>${ic('x')}</button></div><div class="m-b">
      <div class="form-grid">
        <div class="field"><label>Khách hàng</label><select name="c" required>${custs.map(c => `<option value="${c.id}" ${c.id === cust ? 'selected' : ''}>${esc(c.name)}${open.includes(c) ? '' : ' (không còn nợ)'}</option>`).join('')}</select></div>
        <div class="field"><label>Ngày thanh toán</label><input type="date" name="d" value="${U.today()}" required></div>
        <div class="field"><label>Số tiền khách trả (đ)</label><input name="a" inputmode="numeric" required autocomplete="off"></div>
        <div class="field"><label>Hình thức</label><select name="m"><option>Chuyển khoản</option><option>Tiền mặt</option><option>Bù trừ</option></select></div>
        <div class="field" style="grid-column:1/-1"><label>Ghi chú</label><input name="n" autocomplete="off"></div>
      </div>
      <div class="hint">Tick hóa đơn / chi hộ khách trả thì số tiền tự cộng (sửa lại được). Không tick gì: số tiền tự trừ vào khoản cũ nhất. Trả nhiều hơn số tick: phần dư tự trừ tiếp khoản cũ nhất.</div>
      <div id="pl" style="max-height:340px;overflow:auto;margin-top:8px"></div>
    </div><div class="m-f"><button type="button" class="btn" data-close>Huỷ</button><button class="btn primary">${ic('check')} Lưu thanh toán</button></div></form>`, (layer, close) => {
      const form = $('#pf', layer); let groups = [];
      const sum = a => a.reduce((s, x) => s + x.remain, 0);
      const ticked = () => $$('input[data-g]:checked', layer).flatMap(c => groups[+c.dataset.g][c.dataset.t]);
      const list = () => {
        const g = new Map();
        Store.receivables().items.filter(x => x.customer === cust && x.remain > 0).forEach(x => { const k = x.customer + '|' + (x.inv || '~' + mOf(x)); let o = g.get(k); if (!o) g.set(k, o = { k, inv: x.inv, month: mOf(x), rev: [], ch: [] }); (x.t === 'revenue' ? o.rev : o.ch).push(x); });
        groups = [...g.values()].sort((a, b) => a.month.localeCompare(b.month) || String(a.inv).localeCompare(String(b.inv), 'vi', { numeric: true }));
        const box = (o, i, t) => sum(o[t]) ? `<label style="cursor:pointer"><input type="checkbox" data-g="${i}" data-t="${t}" ${o.k === groupKey ? 'checked' : ''}> ${U.money(sum(o[t]))}</label>` : '';
        $('#pl', layer).innerHTML = groups.length ? `<table class="grid"><thead><tr><th class="nosort">Hóa đơn</th><th class="nosort">Tháng</th><th class="num nosort">Cước còn nợ</th><th class="num nosort">Chi hộ còn nợ</th></tr></thead><tbody>${groups.map((o, i) => `<tr><td class="code">${o.inv ? 'HĐ ' + esc(o.inv) : 'Chưa có số HĐ'}</td><td>T${+o.month.slice(5)}/${o.month.slice(0, 4)}</td><td class="num">${box(o, i, 'rev')}</td><td class="num">${box(o, i, 'ch')}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Khách này không còn nợ — số tiền được ghi là trả trước (dư)</div>';
        const upd = () => { const t = ticked(); if (t.length) form.a.value = U.money(sum(t)); };
        $$('input[data-g]', layer).forEach(c => c.onchange = upd); upd();
      };
      form.c.onchange = () => { cust = form.c.value; form.a.value = ''; groupKey = null; list(); };
      list();
      form.onsubmit = e => {
        e.preventDefault(); const amount = U.num(form.a.value); if (amount <= 0) { alert('Nhập số tiền khách trả'); return; }
        const alloc = ticked().map(x => ({ t: x.t, id: x.id, a: x.remain }));
        const dp = dupPay({ customer_id: cust, amount, date: form.d.value }); if (dp && !confirm(dp)) return;
        Store.insert('customer_payment', { code: Store.nextCode('customer_payment', 'TT'), date: form.d.value, customer_id: cust, amount, method: form.m.value, note: form.n.value, alloc }); syncInvoices(cust);
        close(); toast('Đã ghi nhận thanh toán ' + U.money(amount) + ' đ'); done && done();
      };
    });
  }
  const PAGES = {
    // Trang chủ của người không có quyền xem doanh thu: chỉ việc vận hành
    opsHome(el) {
      const td = U.today(), O = Store.all('order').filter(o => o.status !== 'Hủy'), by = s => O.filter(o => o.status === s), run = by('Đang vận chuyển'), wait = O.filter(o => ['Khởi tạo', 'Sẵn sàng', 'Chờ tài xế xác nhận', 'Chờ nhận hàng'].includes(o.status)), doneT = O.filter(o => o.status === 'Hoàn thành' && String(o.drop_date || '').slice(0, 10) === td), vehs = Store.all('vehicle'), pend = Store.all('cost_request').filter(r => r.status === 'Chờ duyệt'), ex = expiries().filter(x => x.days <= 30).slice(0, 8);
      const list = (t, l) => `<div class="card"><div class="card-h"><h3>${t}</h3><span class="grow"></span><a href="#/m/order">Tất cả</a></div><div class="card-b" style="padding-top:4px">${l.slice(0, 8).map(o => `<div class="todo"><span class="ic" style="background:var(--info-bg);color:var(--info)">${ic('truck')}</span><div class="tx"><div><a href="#/m/order?id=${o.id}">${esc(Store.orderName(o))}</a></div><small>${[U.date(o.pickup_date), esc(Store.label('vehicle', o.vehicle_id, 'plate') || 'chưa gán xe'), esc(Store.label('driver', o.driver_id))].filter(Boolean).join(' · ')}</small></div>${chip(o.status)}</div>`).join('') || '<div class="empty">Không có đơn nào</div>'}</div></div>`;
      const k = (go, i, t, v, s) => `<button class="kpi" data-go="${go}"><div class="top"><span class="ico">${ic(i)}</span>${t}</div><div class="v">${v}</div><div class="s">${s}</div></button>`;
      el.innerHTML = head('Xin chào, ' + esc(session().name || ''), 'Tình hình điều xe hôm nay · ' + U.date(td)) + `<div class="stack" id="opsHome"><div class="kpis">${k('#/m/order', 'clock', 'Chờ chạy', wait.length, 'đơn chưa bắt đầu')}${k('#/m/order', 'truck', 'Đang chạy', run.length, 'đơn đang vận chuyển')}${k('#/m/order', 'check', 'Xong hôm nay', doneT.length, 'đơn hoàn thành')}${k('#/m/vehicle', 'car', 'Xe trống', vehs.filter(v => v.state === 'Xe trống').length, 'trên ' + vehs.length + ' xe')}${k('#/m/cost_request?s=Chờ duyệt', 'receipt', 'Chi phí chờ duyệt', pend.length, 'tài xế gửi')}</div>
        <div class="grid2">${list('Đơn đang chạy', run)}${list('Đơn chờ chạy', wait.sort((a, b) => String(a.pickup_date).localeCompare(String(b.pickup_date))))}</div>
        <div class="card"><div class="card-h"><h3>Giấy tờ sắp hết hạn</h3></div><div class="card-b" style="padding-top:4px">${ex.map(x => `<div class="todo"><span class="ic" style="background:var(--bad-bg);color:var(--bad)">${ic('clock')}</span><div class="tx"><div><a href="${x.href}">${esc(x.what)}</a> · ${esc(x.who)}</div><small>Hết hạn ${U.date(x.d)}</small></div></div>`).join('') || '<div class="empty">Không có</div>'}</div></div></div>`;
      $$('[data-go]', el).forEach(b => b.onclick = () => { location.hash = b.dataset.go; });
    },
    dashboard(el) {
      if (!canFin()) return PAGES.opsHome(el);
      const per = PAGES._per || 'm'; const R = periodRange(per);
      const cur = Store.finance(R), prev = Store.finance(R.prev);
      const ym = R.to.slice(0, 7) < U.today().slice(0, 7) ? R.to.slice(0, 7) : U.today().slice(0, 7);
      const months = [...Array(6)].map((_, i) => U.addMonths(ym, i - 5));
      const RC = Store.receivables(); const debtM = months.map(m => RC.items.filter(x => x.date.slice(0, 7) === m));
      const remR = RC.items.filter(x => x.t === 'revenue').reduce((s, x) => s + x.remain, 0), remC = RC.items.filter(x => x.t === 'chi_ho').reduce((s, x) => s + x.remain, 0);
      const fin = months.map(m => Store.finance({ from: m + '-01', to: monthEnd(m) }));
      const routes = Store.all('route'); const running = routes.filter(r => r.status === 'Đang chạy').length;
      const trips = routes.filter(r => r.pickup_date >= R.from && r.pickup_date <= R.to && r.status !== 'Hủy').length;
      const pend = Store.all('cost_request').filter(r => r.status === 'Chờ duyệt' || r.status === 'Kế toán đã duyệt');
      const pendRev = Store.all('revenue').filter(r => r.status === 'Chờ xác nhận');
      const vehs = Store.all('vehicle');
      const byV = vehs.map(v => ({ v, ...Store.finance({ from: R.from, to: R.to, vehicle: v.id }) })).sort((a, b) => b.profit - a.profit);
      const maxAbs = Math.max(1, ...byV.map(x => Math.abs(x.profit)));
      const delta = (a, b, invert) => { if (!b) return ''; const up = a >= b; const good = invert ? !up : up; return `<span class="delta ${good ? 'up' : 'down'}">${up ? '▲' : '▼'} ${pct(Math.abs(a - b), Math.abs(b))}</span>`; };
      const s = session(); const hr = new Date().getHours();
      const todo = [
        ...pend.slice(0, 5).map(r => `<div class="todo"><span class="ic" style="background:var(--warn-bg);color:var(--warn)">${ic('receipt')}</span><div class="tx"><div><a href="#/m/cost_request?id=${r.id}">${esc(r.code)}</a> · ${esc(Store.costName(r))}</div><small>${esc(Store.label('vehicle', r.vehicle_id))} · ${esc(Store.label('driver', r.driver_id))}</small></div><b class="num">${U.money(r.amount)}</b></div>`),
        ...pendRev.slice(0, 3).map(r => `<div class="todo"><span class="ic" style="background:var(--info-bg);color:var(--info)">${ic('dollar')}</span><div class="tx"><div><a href="#/m/revenue?id=${r.id}">${esc(r.code)}</a> · ${esc(r.type)}</div><small>${esc(Store.label('vehicle', r.vehicle_id))} · chờ xác nhận</small></div><b class="num">${U.money(r.amount)}</b></div>`),
        ...expiries().filter(x => x.days <= 30).slice(0, 5).map(x => `<div class="todo"><span class="ic" style="background:var(--bad-bg);color:var(--bad)">${ic('clock')}</span><div class="tx"><div><a href="${x.href}">${esc(x.what)}</a> · ${esc(x.who)}</div><small>Hết hạn ${U.date(x.d)}</small></div>${chip(x.days < 0 ? 'Quá ' + (-x.days) + ' ngày' : 'Còn ' + x.days + ' ngày', x.days < 0 ? 'bad' : 'warn')}</div>`)
      ].join('');
      el.innerHTML = head(`${hr < 11 ? 'Chào buổi sáng' : hr < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'}, ${esc(s.name || '')}`, `Tình hình kinh doanh ${R.label} · ${U.date(R.from)} – ${U.date(R.to)}`,
        `<div class="seg" id="per">${[['m', 'Tháng này'], ['pm', 'Tháng trước'], ['q', 'Quý này'], ['y', 'Năm nay']].map(([k, l]) => `<button data-p="${k}" class="${per === k ? 'on' : ''}">${l}</button>`).join('')}</div> <input type="month" class="input sm" id="perm" title="Chọn tháng bất kỳ" value="${/^\d{4}-\d{2}$/.test(per) ? per : ''}">`) + `
      <div class="stack">
        <div class="kpis">
          <button class="kpi" data-go="#/m/revenue"><div class="top"><span class="ico">${ic('dollar')}</span>Doanh thu</div><div class="v">${U.money(cur.revenue)}</div><div class="s">${delta(cur.revenue, prev.revenue)} so với kỳ trước</div></button>
          <button class="kpi" data-go="#/p/rpt_cat"><div class="top"><span class="ico">${ic('receipt')}</span>Chi phí</div><div class="v">${U.money(cur.cost)}</div><div class="s">${delta(cur.cost, prev.cost, true)} so với kỳ trước</div></button>
          <button class="kpi" data-go="#/p/rpt_vehicle"><div class="top"><span class="ico">${ic('chart')}</span>Lợi nhuận gộp</div><div class="v ${cur.profit >= 0 ? 'pos' : 'neg'}">${U.money(cur.profit)}</div><div class="s">Biên lợi nhuận ${pct(cur.profit, cur.revenue)}</div></button>
          <button class="kpi" data-go="#/m/order"><div class="top"><span class="ico">${ic('truck')}</span>Chuyến xe</div><div class="v">${trips}</div><div class="s">${running} chuyến đang chạy</div></button>
          <button class="kpi" data-go="#/m/cost_request?s=Chờ duyệt"><div class="top"><span class="ico">${ic('clock')}</span>Chờ duyệt chi</div><div class="v">${pend.length}</div><div class="s">${U.money(pend.reduce((a, r) => a + U.num(r.amount), 0))} đ · ${pendRev.length} doanh thu chờ xác nhận</div></button>
        </div>
        <div class="kpis">
          <button class="kpi" data-go="#/m/chi_ho"><div class="top"><span class="ico">${ic('receipt')}</span>Chi hộ khách ${R.label}</div><div class="v">${U.money(cur.chiho)}</div><div class="s">Không tính vào doanh thu / lãi</div></button>
          <button class="kpi" data-go="#/p/receivable"><div class="top"><span class="ico">${ic('dollar')}</span>Cước khách còn nợ</div><div class="v">${U.money(remR)}</div><div class="s">Tất cả các tháng · gồm VAT</div></button>
          <button class="kpi" data-go="#/p/receivable"><div class="top"><span class="ico">${ic('dollar')}</span>Chi hộ khách còn nợ</div><div class="v">${U.money(remC)}</div><div class="s">Tất cả các tháng</div></button>
        </div>
        <div class="grid2">
          <div class="card"><div class="card-h"><h3>Doanh thu và chi phí 6 tháng</h3><span class="grow"></span><a href="#/p/rpt_month">Xem 12 tháng</a></div><div class="card-b">${barChart(months, [{ name: 'Doanh thu', color: 'var(--rev)', values: fin.map(f => f.revenue) }, { name: 'Chi phí', color: 'var(--cost)', values: fin.map(f => f.cost) }])}</div></div>
          <div class="card"><div class="card-h"><h3>Chi phí theo khoản mục</h3><span class="grow"></span><a href="#/p/rpt_cat">Chi tiết</a></div><div class="card-b">${hbars(Object.entries(cur.rows.filter(r => r.kind === 'cost').reduce((a, r) => (a[r.cat] = (a[r.cat] || 0) + r.amount, a), {})).sort((a, b) => b[1] - a[1]).slice(0, 8), 'var(--cost)') || '<div class="empty">Chưa có chi phí</div>'}</div></div>
        </div>
        <div class="grid2">
          <div class="card"><div class="card-h"><h3>Cước và chi hộ phát sinh 6 tháng</h3><span class="grow"></span><a href="#/m/chi_ho">Chi hộ</a></div><div class="card-b">${barChart(months, [{ name: 'Cước (gồm VAT)', color: 'var(--rev)', values: debtM.map(a => a.filter(x => x.t === 'revenue').reduce((s, x) => s + x.due, 0)) }, { name: 'Chi hộ', color: 'var(--chiho)', values: debtM.map(a => a.filter(x => x.t === 'chi_ho').reduce((s, x) => s + x.due, 0)) }], { profit: false })}</div></div>
          <div class="card"><div class="card-h"><h3>Khách còn nợ theo tháng phát sinh</h3><span class="grow"></span><a href="#/p/receivable">Công nợ & thanh toán</a></div><div class="card-b">${barChart(months, [{ name: 'Cước chưa thu', color: 'var(--rev)', values: debtM.map(a => a.filter(x => x.t === 'revenue').reduce((s, x) => s + x.remain, 0)) }, { name: 'Chi hộ chưa thu', color: 'var(--chiho)', values: debtM.map(a => a.filter(x => x.t === 'chi_ho').reduce((s, x) => s + x.remain, 0)) }], { profit: false })}</div></div>
        </div>
        <div class="grid2">
          <div class="card"><div class="card-h"><h3>Hiệu quả theo đầu xe</h3><span class="grow"></span><a href="#/p/rpt_vehicle">Báo cáo lãi lỗ</a></div><div class="card-b" style="padding-top:6px;overflow-x:auto"><table class="grid"><thead><tr><th class="nosort">Biển số</th><th class="nosort">Tài xế</th><th class="num nosort">Doanh thu</th><th class="num nosort">Chi phí</th><th class="num nosort">Lợi nhuận</th><th class="nosort" style="width:120px"></th></tr></thead>
            <tbody>${byV.map(x => `<tr onclick="location.hash='#/p/rpt_vehicle/${x.v.id}'"><td class="code">${esc(x.v.plate)}</td><td>${esc(Store.label('driver', x.v.driver_id))}</td><td class="num">${U.money(x.revenue)}</td><td class="num">${U.money(x.cost)}</td><td class="num ${x.profit >= 0 ? 'pos' : 'neg'}"><b>${U.money(x.profit)}</b></td><td><div class="hbar" style="grid-template-columns:1fr;margin:0"><div class="track"><div class="fill" style="width:${Math.abs(x.profit) / maxAbs * 100}%;background:${x.profit >= 0 ? 'var(--ok)' : 'var(--bad)'}"></div></div></div></td></tr>`).join('')}</tbody></table></div></div>
          <div class="card"><div class="card-h"><h3>Việc cần xử lý</h3></div><div class="card-b" style="padding-top:4px">${todo || `<div class="empty">${ic('check')}Không có việc tồn đọng</div>`}</div></div>
        </div>
        <div class="kpis">${[['Xe trống', 'ok'], ['Xe đang vận chuyển', 'info'], ['Xe hỏng', 'bad'], ['Xe công an giữ', 'bad']].map(([st, k]) => `<a class="kpi" href="#/m/vehicle?s=${encodeURIComponent(st)}" style="text-decoration:none;color:inherit"><div class="top">${chip(st, k)}</div><div class="v">${vehs.filter(v => v.state === st).length}</div></a>`).join('')}</div>
      </div>`;
      $$('[data-go]', el).forEach(k => k.onclick = () => location.hash = k.dataset.go);
      $$('#per button', el).forEach(b => b.onclick = () => { PAGES._per = b.dataset.p; PAGES.dashboard(el); });
      $('#perm', el).onchange = e => { if (e.target.value) { PAGES._per = e.target.value; PAGES.dashboard(el); } };
    },

    board(el) {
      const st = ['Khởi tạo', 'Sẵn sàng', 'Chờ tài xế xác nhận', 'Chờ nhận hàng', 'Đang vận chuyển', 'Hoàn thành'];
      const ym = U.today().slice(0, 7);
      const os = Store.all('order').filter(o => o.status !== 'Hủy' && (o.status !== 'Hoàn thành' || String(o.pickup_date) >= ym));
      el.innerHTML = head('Bảng điều vận', 'Kéo thả thẻ để đổi trạng thái đơn hàng; bấm thẻ để xem chi tiết.', `<button class="btn primary" id="nb">${ic('plus')} Đơn hàng mới</button>`) + `<div class="board">${st.map(s => { const list = os.filter(o => o.status === s); return `<div class="col" data-st="${s}"><h4>${s}<span class="chip">${list.length}</span></h4>${list.map(o => `<div class="tcard" draggable="true" data-id="${o.id}"><b>${esc(Store.orderName(o))}</b><br>${esc(Store.label('customer', o.customer_id))}<br>${esc(Store.label('location', o.pickup_location))} → ${esc(Store.label('location', o.drop_location))}<br>${ic('truck', 'style="width:14px;height:14px"')} ${esc(Store.label('vehicle', o.vehicle_id, 'plate') || 'Chưa gán xe')} · ${U.date(o.pickup_date)}</div>`).join('')}</div>`; }).join('')}</div>`;
      const redraw = () => PAGES.board(el);
      $('#nb', el).onclick = () => openForm(M.order, null, redraw);
      $$('.tcard', el).forEach(c => { c.ondragstart = e => e.dataTransfer.setData('id', c.dataset.id); c.onclick = () => openDetail(M.order, c.dataset.id, redraw); });
      $$('.col', el).forEach(col => { col.ondragover = e => { e.preventDefault(); col.classList.add('drop'); }; col.ondragleave = () => col.classList.remove('drop'); col.ondrop = e => { e.preventDefault(); AFTER_SAVE.order(Store.update('order', e.dataTransfer.getData('id'), { status: col.dataset.st })); redraw(); }; });
    },

    // Depot / địa điểm: tra nhanh link bản đồ, số điện thoại, điều kiện và giá gửi cont rỗng
    depot(el) {
      const st = PAGES._dp = PAGES._dp || { q: '', t: '' }, all = Store.all('location').slice().sort((a, b) => (a.type !== 'Depot') - (b.type !== 'Depot') || String(a.name).localeCompare(String(b.name), 'vi')), types = [...new Set(all.map(l => l.type).filter(Boolean))], redraw = () => PAGES.depot(el);
      const list = () => all.filter(l => (!st.t || l.type === st.t) && (!st.q || norm([l.name, l.address, l.phone, l.empty_terms, l.note, l.contact].join(' ')).includes(norm(st.q))));
      const row = (l, v) => v ? `<div class="dp-r"><span>${l}</span><div>${esc(v).replace(/\n/g, '<br>')}</div></div>` : '';
      const stays = Store.depotStays(), late = s => s.left == null ? '' : s.left < 0 ? chip('Quá hạn ' + -s.left + ' ngày', 'bad') : s.left === 0 ? chip('Lấy hôm nay', 'warn') : chip('Còn ' + s.left + ' ngày', s.left <= 1 ? 'warn' : 'ok');
      const card = l => { const tel = Store.telOf(l.phone), here = stays.filter(s => s.loc.id === l.id); return `<div class="card dp" data-dp="${esc(l.id)}"><div class="dp-h"><div><b>${esc(l.name)}</b><small>${esc([l.address, l.province].filter(Boolean).join(', '))}</small></div>${chip(l.type || 'Khác', l.type === 'Depot' ? 'info' : '')}</div>${row('Điện thoại', [l.phone, l.contact].filter(Boolean).join(' · '))}${row('Giờ làm việc', l.hours)}${row('Gửi cont rỗng', l.empty_terms)}${U.num(l.price_day) ? `<div class="dp-r"><span>Giá 1 ngày</span><div><b>${U.money(l.price_day)} đ</b></div></div>` : ''}${row('Ghi chú', l.note)}${here.length ? `<div class="dp-r"><span>Đang gửi</span><div>${here.map(s => `${esc(s.order.order_no || s.t.cont_no || Store.orderName(s.order))} ${late(s)}`).join('<br>')}</div></div>` : ''}<div class="dp-a"><a class="btn sm ${l.map_url ? 'primary' : ''}" href="${esc(Store.mapUrl(l))}" target="_blank" rel="noopener">${ic('pin')} ${l.map_url ? 'Google Maps' : 'Tìm trên Maps'}</a>${tel ? `<a class="btn sm" href="tel:${tel}">${ic('phone')} Gọi</a>` : ''}<button class="btn sm" data-cp="${esc(l.id)}">${ic('copy')} Sao chép</button><span style="flex:1"></span><button class="btn sm" data-ask="${esc(l.id)}">${ic('truck')} Gửi tài xế</button><button class="btn sm" data-ed="${esc(l.id)}">${ic('edit')} Sửa</button></div></div>`; };
      el.innerHTML = head('Depot / địa điểm', 'Lưu link Google Maps, số điện thoại, điều kiện và giá gửi cont rỗng của từng nơi. Dùng chung với điểm lấy, hạ cont trong đơn hàng, nên tài xế bấm chỉ đường trên App là mở đúng link.', `<a class="btn" href="#/m/location">${ic('list')} Dạng bảng</a> <button class="btn primary" id="dpN">${ic('plus')} Thêm depot</button>`) + `
        ${stays.length ? `<div class="card" style="margin-bottom:16px;overflow:auto"><div class="card-h"><h3>Cont đang gửi ở depot (${stays.length})</h3></div><div class="card-b"><table class="grid" id="dpS"><thead><tr><th class="nosort">Cont / đơn</th><th class="nosort">Depot</th><th class="nosort">Ngày hạ</th><th class="nosort">Ngày lấy lại</th><th class="nosort"></th><th class="num nosort">Tiền gửi tạm tính</th><th class="nosort"></th></tr></thead><tbody>${stays.map((s, i) => `<tr><td class="code">${esc(s.order.order_no || s.t.cont_no || Store.orderName(s.order))}<br><small class="muted" style="font-weight:400">${esc(Store.label('vehicle', s.t.vehicle_id, 'plate'))}</small></td><td>${esc(s.loc.name || '')}</td><td>${U.date(s.from)}</td><td>${U.date(s.due)}</td><td>${late(s)}</td><td class="num">${s.fee ? `<b>${U.money(s.fee)}</b><br><small class="muted">${s.days} ngày</small>` : '<span class="muted">chưa có giá</span>'}</td><td style="text-align:right">${s.pick ? chip('Đã giao lấy: ' + s.pick.status, 'info') : `<button class="btn sm primary" data-pick="${i}">Gửi yêu cầu lấy cont</button>`}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
        <div class="card" style="margin-bottom:16px"><div class="toolbar"><input class="input sm" id="dpQ" style="width:260px" placeholder="Tìm tên, địa chỉ, hãng tàu…" value="${esc(st.q)}"><div class="seg">${[['', 'Tất cả']].concat(types.map(t => [t, t])).map(([k, l]) => `<button data-t="${esc(k)}" class="${st.t === k ? 'on' : ''}">${esc(l)} (${k ? all.filter(x => x.type === k).length : all.length})</button>`).join('')}</div></div></div><div class="dp-g" id="dpL"></div>`;
      const draw = () => {
        const l = list(); $('#dpL', el).innerHTML = l.map(card).join('') || '<div class="card"><div class="empty">Chưa có địa điểm nào. Bấm "Thêm depot" để nhập.</div></div>';
        $$('[data-ask]', el).forEach(b => b.onclick = () => askDriver({ location: b.dataset.ask }, redraw));
        $$('[data-ed]', el).forEach(b => b.onclick = () => openForm(M.location, Store.get('location', b.dataset.ed), redraw));
        $$('[data-cp]', el).forEach(b => b.onclick = async () => { const x = Store.get('location', b.dataset.cp), t = [x.name, x.address, x.phone && 'ĐT: ' + x.phone, x.empty_terms && 'Gửi cont rỗng: ' + x.empty_terms, U.num(x.price_day) && 'Giá: ' + U.money(x.price_day) + ' đ/ngày', Store.mapUrl(x)].filter(Boolean).join('\n'); try { await navigator.clipboard.writeText(t); toast('Đã sao chép, dán vào Zalo'); } catch (e) { prompt('Sao chép:', t); } });
      };
      $$('[data-pick]', el).forEach(b => b.onclick = () => askDriver({ stay: stays[+b.dataset.pick] }, redraw));
      draw(); $('#dpQ', el).oninput = e => { st.q = e.target.value; draw(); }; $$('[data-t]', el).forEach(b => b.onclick = () => { st.t = b.dataset.t; redraw(); }); $('#dpN', el).onclick = () => openForm(M.location, null, redraw);
    },
    // Kiểm tra thất thoát: gom mọi chỗ có thể mất tiền vào một trang, bấm là tới đúng bản ghi
    audit(el) {
      if (needPrice(el, 'Kiểm tra thất thoát')) return;
      const G = Store.audit().slice().sort((a, b) => (a.level === 'warn') - (b.level === 'warn')), st = PAGES._au = PAGES._au || {}, n = l => G.filter(g => g.level === l).reduce((s, g) => s + g.items.length, 0);
      el.innerHTML = head('Kiểm tra thất thoát', 'Hệ thống tự soát chéo đơn hàng, doanh thu, chi hộ, chi phí, dầu và tiền khách trả. Nên xem mỗi sáng: sửa xong dòng nào thì dòng đó tự hết.', `<button class="btn" id="px">${ic('dl')} Xuất Excel</button>`) + `
        <div class="mini-kpis" style="margin-bottom:16px"><div><small>Cần xử lý ngay</small><b class="${n('bad') ? 'neg' : 'pos'}" id="auB">${n('bad')}</b></div><div><small>Nên xem lại</small><b>${n('warn')}</b></div></div>
        ${G.map(g => { const all = st[g.key], l = all ? g.items : g.items.slice(0, 8); return `<div class="card" style="margin-bottom:16px;overflow:auto" data-au="${g.key}"><div class="card-h"><h3>${esc(g.title)}</h3>${chip(g.items.length + '', g.level === 'bad' ? 'bad' : 'warn')}<span class="grow"></span>${g.amount ? `<b>${U.money(g.amount)} đ</b>` : ''}</div><div class="card-b" style="padding-top:0"><div class="hint" style="margin-bottom:8px">${esc(g.why)}</div><table class="grid"><tbody>${l.map(x => `<tr onclick="location.hash='${x.href}'"><td style="white-space:normal"><b>${esc(x.label)}</b><br><small class="muted">${esc(x.sub)}</small></td><td class="num">${U.num(x.amount) ? U.money(x.amount) : ''}</td></tr>`).join('')}</tbody></table>${g.items.length > 8 ? `<button class="btn sm" style="margin-top:8px" data-all="${g.key}">${all ? 'Thu gọn' : `Xem đủ ${g.items.length} dòng`}</button>` : ''}</div></div>`; }).join('') || `<div class="card"><div class="empty">${ic('check')} Không thấy chỗ nào bị sót</div></div>`}`;
      $$('[data-all]', el).forEach(b => b.onclick = () => { st[b.dataset.all] = !st[b.dataset.all]; PAGES.audit(el); });
      $('#px', el).onclick = () => { const t = document.createElement('table'); t.innerHTML = '<tr><th>Loại</th><th>Mục</th><th>Chi tiết</th><th>Số tiền</th></tr>' + G.flatMap(g => g.items.map(x => `<tr><td>${esc(g.title)}</td><td>${esc(x.label)}</td><td>${esc(x.sub)}</td><td>${U.money(x.amount)}</td></tr>`)).join(''); exportTable(t, 'kiem_tra_that_thoat_' + U.today()); };
    },
    rptVehicle(el, vid) {
      const ym = U.today().slice(0, 7);
      const st = PAGES._rv = PAGES._rv || { from: ym + '-01', to: monthEnd(ym) };
      const vehs = Store.all('vehicle');
      const draw = () => {
        const sel = vid && Store.get('vehicle', vid);
        const rows = (sel ? [sel] : vehs).map(v => {
          const f = Store.finance({ from: st.from, to: st.to, vehicle: v.id });
          const isW = r => r.src === 'Lương tài xế' || (r.src === 'Chi phí vận hành' && /lương/i.test(r.cat)); // lương nhập tay ở Chi phí vận hành cũng nằm cột Lương
          const by = src => f.rows.filter(r => r.kind === 'cost' && (src === 'Lương tài xế' ? isW(r) : r.src === src && !isW(r))).reduce((s, r) => s + r.amount, 0);
          const rts = Store.all('route').filter(r => r.vehicle_id === v.id && r.pickup_date >= st.from && r.pickup_date <= st.to && r.status !== 'Hủy');
          const km = rts.reduce((s, r) => s + U.num(r.km_actual), 0);
          return { v, ...f, fuel: by('Nhiên liệu'), wage: by('Lương tài xế'), wBase: f.rows.filter(r => r.cat === 'Lương cơ bản').reduce((s, r) => s + r.amount, 0), wTrip: f.rows.filter(r => r.src === 'Lương tài xế' && r.cat === 'Lương chuyến').reduce((s, r) => s + r.amount, 0), wageOp: f.rows.some(r => r.kind === 'cost' && r.src === 'Chi phí vận hành' && isW(r)), noFuel: Store.all('order').filter(o => o.vehicle_id === v.id && o.status === 'Hoàn thành' && (o.drop_date || o.pickup_date) >= st.from && (o.drop_date || o.pickup_date) <= st.to && !Store.isHired(o) && !Store.orderFuel(o)).length, req: by('Đề nghị chi phí'), hire: by('Thuê xe ngoài'), op: by('Chi phí vận hành') + by('Thuê xe ngoài'), rep: by('Sửa chữa'), trips: Store.tripCount(v.id, st.from, st.to), km };
        });
        // Khoản không gắn xe nào (kế toán, văn phòng, tài xế chưa có xe): dòng riêng để tổng khớp Tổng quan
        if (!sel) { const f = Store.finance({ from: st.from, to: st.to }), ids = new Set(vehs.map(v => v.id)), rs = f.rows.filter(r => r.kind !== 'chiho' && !ids.has(r.vehicle)); if (rs.length) { const isW = r => r.src === 'Lương tài xế', c = (g) => rs.filter(r => r.kind === 'cost' && g(r)).reduce((s, r) => s + r.amount, 0), rev = rs.filter(r => r.kind === 'rev').reduce((s, r) => s + r.amount, 0), cost = c(() => true); rows.push({ common: 1, v: { id: '', plate: 'Chi phí chung' }, rows: rs, revenue: rev, cost, profit: rev - cost, fuel: c(r => r.src === 'Nhiên liệu'), wage: c(isW), wBase: c(r => r.cat === 'Lương cơ bản'), wTrip: c(r => isW(r) && r.cat === 'Lương chuyến'), req: c(r => r.src === 'Đề nghị chi phí'), rep: c(r => r.src === 'Sửa chữa'), op: c(r => ['Chi phí vận hành', 'Thuê xe ngoài'].includes(r.src)), trips: 0, km: 0, hire: 0 }); } }
        const T = k => rows.reduce((s, r) => s + r[k], 0);
        let detail = '';
        if (sel) {
          const f = rows[0];
          const cats = Object.entries(f.rows.filter(r => r.kind === 'cost').reduce((a, r) => (a[r.cat] = (a[r.cat] || 0) + r.amount, a), {})).sort((a, b) => b[1] - a[1]);
          const liters = Store.all('route_fuel').filter(r => r.vehicle_id === sel.id && r.date >= st.from && r.date <= st.to).reduce((s, r) => s + U.num(r.liters), 0);
          detail = `<div class="grid2"><div class="card"><div class="card-h"><h3>Cơ cấu chi phí — ${esc(sel.plate)}</h3></div><div class="card-b">${hbars(cats, 'var(--cost)') || '<div class="empty">Không có chi phí</div>'}</div></div>
            <div class="card"><div class="card-h"><h3>Chỉ số</h3></div><div class="card-b"><div class="dl">
            <div>Doanh thu / chuyến</div><div class="num">${U.money(f.trips ? Math.round(f.revenue / f.trips) : 0)}</div>
            <div>Chi phí / km</div><div class="num">${U.money(f.km ? Math.round(f.cost / f.km) : 0)}</div>
            <div>Doanh thu / km</div><div class="num">${U.money(f.km ? Math.round(f.revenue / f.km) : 0)}</div>
            <div>Nhiên liệu / doanh thu</div><div class="num">${pct(f.fuel, f.revenue)}</div>
            <div>Lít dầu / 100km</div><div class="num">${f.km ? (liters / f.km * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) : '—'} <span class="muted">(định mức ${sel.fuel_norm || '—'})</span></div></div></div></div></div>
            ${dayTable(f, sel.id, st)}
            <div class="card"><div class="card-h"><h3>Chi tiết phát sinh</h3><span class="grow"></span><span class="muted" style="font-size:13px">Lương cơ bản từng ngày xem ở bảng trên</span></div><div class="card-b" style="max-height:440px;overflow:auto"><table class="grid"><thead><tr><th class="nosort">Ngày</th><th class="nosort">Loại</th><th class="nosort">Nguồn</th><th class="nosort">Khoản mục</th><th class="num nosort">Thu</th><th class="num nosort">Chi</th></tr></thead><tbody>
            ${f.rows.filter(r => r.cat !== 'Lương cơ bản').sort((a, b) => String(b.date).localeCompare(String(a.date))).map(r => `<tr><td>${U.date(r.date)}</td><td>${r.kind === 'rev' ? chip('Doanh thu', 'ok') : chip('Chi phí', 'warn')}</td><td>${esc(r.src || 'Doanh thu')}</td><td>${esc(r.cat)}${r.ref ? `<br><small class="muted">${esc(r.ref)}</small>` : ''}</td><td class="num">${r.kind === 'rev' ? U.money(r.amount) : ''}</td><td class="num">${r.kind === 'cost' ? U.money(r.amount) : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
        }
        $('#rv', el).innerHTML = `<div class="card" style="overflow:auto"><table class="grid"><thead><tr><th class="nosort">Xe / tài xế</th><th class="num nosort">Chuyến</th><th class="num nosort">Doanh thu</th><th class="num nosort">Tiền dầu</th><th class="num nosort">Lương tài xế</th><th class="num nosort">Đề nghị CP</th><th class="num nosort">Sửa chữa</th><th class="num nosort">CP vận hành</th><th class="num nosort">Tổng chi phí</th><th class="num nosort">Lợi nhuận</th><th class="num nosort">Biên</th></tr></thead>
          <tbody>${rows.map(r => `<tr ${r.common ? 'id="rvC"' : `onclick="location.hash='#/p/rpt_vehicle/${r.v.id}'"`}><td class="code">${esc(r.v.plate)}<br><small class="muted" style="font-weight:400">${r.common ? 'không gắn xe nào' : esc(Store.label('driver', r.v.driver_id))}</small></td><td class="num">${r.trips}<br><small class="muted">${U.money(r.km)} km</small></td><td class="num">${U.money(r.revenue)}</td><td class="num">${U.money(r.fuel)}${r.noFuel ? `<br><small class="neg">${r.noFuel} đơn chưa tính dầu</small>` : ''}</td><td class="num">${U.money(r.wage)}${r.wageOp ? '<br><small class="muted">nhập tay</small>' : r.wage ? `<br><small class="muted">cơ bản ${U.money(r.wBase)}</small><br><small class="muted">chuyến ${U.money(r.wTrip)}</small>${r.wage - r.wBase - r.wTrip ? `<br><small class="muted">thưởng ${U.money(r.wage - r.wBase - r.wTrip)}</small>` : ''}` : ''}</td><td class="num">${U.money(r.req)}</td><td class="num">${U.money(r.rep)}</td><td class="num">${U.money(r.op)}${r.hire ? `<br><small class="muted">thuê xe ${U.money(r.hire)}</small>` : ''}</td><td class="num">${U.money(r.cost)}</td><td class="num ${r.profit >= 0 ? 'pos' : 'neg'}"><b>${U.money(r.profit)}</b></td><td class="num">${pct(r.profit, r.revenue)}</td></tr>`).join('')}</tbody>
          ${sel ? '' : `<tfoot><tr><td>Tổng</td><td class="num">${T('trips')}<br><small class="muted">${U.money(T('km'))} km</small></td><td class="num">${U.money(T('revenue'))}</td><td class="num">${U.money(T('fuel'))}</td><td class="num">${U.money(T('wage'))}</td><td class="num">${U.money(T('req'))}</td><td class="num">${U.money(T('rep'))}</td><td class="num">${U.money(T('op'))}</td><td class="num">${U.money(T('cost'))}</td><td class="num">${U.money(T('profit'))}</td><td class="num">${pct(T('profit'), T('revenue'))}</td></tr></tfoot>`}</table></div>` + detail;
      };
      el.innerHTML = head('Lãi lỗ theo đầu xe', 'Doanh thu = phiếu doanh thu đã xác nhận. Chi phí = tiền dầu ước tính theo chuyến + lương tài xế (lương cơ bản ÷ 26 mỗi ngày thứ 2 → thứ 7, mỗi ngày trừ 1 lần dù chạy mấy chuyến, tới hôm nay + lương chuyến + thưởng) + đề nghị chi phí đã duyệt + sửa chữa + chi phí vận hành. Tháng nào bạn đã nhập khoản mục "Lương" ở Chi phí vận hành thì lấy số đó, không cộng thêm.', `<button class="btn" id="px">${ic('dl')} Xuất Excel</button>`) + `
        <div class="card" style="margin-bottom:16px"><div class="toolbar"><select class="input sm" id="vv" style="width:auto"><option value="">Tất cả xe</option>${vehs.map(v => `<option value="${v.id}" ${v.id === vid ? 'selected' : ''}>${esc(v.plate)}</option>`).join('')}</select>
        <span class="daterange">${ic('clock')}<input type="date" class="input sm" id="f1" value="${st.from}"> – <input type="date" class="input sm" id="f2" value="${st.to}"></span>
        <div class="seg">${[['m', 'Tháng này'], ['pm', 'Tháng trước'], ['q', 'Quý này'], ['y', 'Năm nay']].map(([k, l]) => `<button data-q="${k}">${l}</button>`).join('')}</div></div></div><div class="stack" id="rv"></div>`;
      $('#vv', el).onchange = e => location.hash = '#/p/rpt_vehicle' + (e.target.value ? '/' + e.target.value : '');
      $('#f1', el).onchange = e => { st.from = e.target.value; draw(); }; $('#f2', el).onchange = e => { st.to = e.target.value; draw(); };
      $$('[data-q]', el).forEach(b => b.onclick = () => { const r = periodRange(b.dataset.q); st.from = r.from; st.to = r.to; $('#f1', el).value = st.from; $('#f2', el).value = st.to; draw(); });
      $('#px', el).onclick = () => { const t = $('#rv table', el); const lines = [...t.rows].map(tr => [...tr.cells].map(c => '"' + c.innerText.replace(/\s*\n\s*/g, ' · ').replace(/"/g, '""') + '"').join(',')); download('lai_lo_dau_xe_' + st.from + '_' + st.to + '.csv', '﻿' + lines.join('\r\n'), 'text/csv'); };
      draw();
    },

    rptMonth(el) {
      const ym = U.today().slice(0, 7);
      const months = [...Array(12)].map((_, i) => U.addMonths(ym, i - 11));
      const fin = months.map(m => Store.finance({ from: m + '-01', to: monthEnd(m) }));
      el.innerHTML = head('Doanh thu - chi phí theo tháng', '12 tháng gần nhất (VNĐ)') + `<div class="stack">
        <div class="card"><div class="card-b">${barChart(months, [{ name: 'Doanh thu', color: 'var(--rev)', values: fin.map(f => f.revenue) }, { name: 'Chi phí', color: 'var(--cost)', values: fin.map(f => f.cost) }])}</div></div>
        <div class="card" style="overflow:auto"><table class="grid"><thead><tr><th class="nosort">Tháng</th><th class="num nosort">Doanh thu</th><th class="num nosort">Chi phí</th><th class="num nosort">Lợi nhuận</th><th class="num nosort">Biên</th></tr></thead><tbody>
        ${months.map((m, i) => `<tr><td>${m.slice(5)}/${m.slice(0, 4)}</td><td class="num">${U.money(fin[i].revenue)}</td><td class="num">${U.money(fin[i].cost)}</td><td class="num ${fin[i].profit >= 0 ? 'pos' : 'neg'}">${U.money(fin[i].profit)}</td><td class="num">${pct(fin[i].profit, fin[i].revenue)}</td></tr>`).reverse().join('')}</tbody></table></div></div>`;
    },

    rptCat(el) {
      const ym = U.today().slice(0, 7);
      const st = PAGES._rc = PAGES._rc || { from: ym + '-01', to: monthEnd(ym) };
      const draw = () => {
        const f = Store.finance(st); const cost = f.rows.filter(r => r.kind === 'cost');
        const cats = Object.entries(cost.reduce((a, r) => (a[r.cat] = (a[r.cat] || 0) + r.amount, a), {})).sort((a, b) => b[1] - a[1]);
        const srcs = Object.entries(cost.reduce((a, r) => (a[r.src] = (a[r.src] || 0) + r.amount, a), {})).sort((a, b) => b[1] - a[1]);
        const vehs = Store.all('vehicle');
        $('#rc', el).innerHTML = `<div class="grid2"><div class="card"><div class="card-h"><h3>Theo khoản mục · tổng ${U.money(f.cost)} đ</h3></div><div class="card-b">${hbars(cats, 'var(--cost)') || '<div class="empty">Không có dữ liệu</div>'}</div></div><div class="card"><div class="card-h"><h3>Theo nguồn</h3></div><div class="card-b">${hbars(srcs, 'var(--cost)')}</div></div></div>
        <div class="card" style="overflow:auto"><table class="grid"><thead><tr><th class="nosort">Khoản mục</th>${vehs.map(v => `<th class="num nosort">${esc(v.plate)}</th>`).join('')}<th class="num nosort">Tổng</th><th class="num nosort">Tỷ trọng</th></tr></thead><tbody>
        ${cats.map(([c, t]) => `<tr><td>${esc(c)}</td>${vehs.map(v => `<td class="num">${U.money(cost.filter(r => r.cat === c && r.vehicle === v.id).reduce((s, r) => s + r.amount, 0))}</td>`).join('')}<td class="num"><b>${U.money(t)}</b></td><td class="num">${pct(t, f.cost)}</td></tr>`).join('')}</tbody></table></div>`;
      };
      el.innerHTML = head('Chi phí theo khoản mục', '', `<span class="daterange">${ic('clock')}<input type="date" class="input sm" id="f1" value="${st.from}"> – <input type="date" class="input sm" id="f2" value="${st.to}"></span>`) + '<div class="stack" id="rc"></div>';
      $('#f1', el).onchange = e => { st.from = e.target.value; draw(); }; $('#f2', el).onchange = e => { st.to = e.target.value; draw(); };
      draw();
    },

    rptExpiry(el) {
      const list = expiries();
      el.innerHTML = head('Cảnh báo hạn giấy tờ', 'Đăng kiểm, bảo hiểm, phí đường bộ của xe/rơ moóc và GPLX của tài xế.') + `<div class="card" style="overflow:auto"><table class="grid"><thead><tr><th class="nosort">Loại giấy tờ</th><th class="nosort">Xe / Tài xế</th><th class="nosort">Ngày hết hạn</th><th class="nosort">Tình trạng</th></tr></thead><tbody>
        ${list.map(x => `<tr onclick="location.hash='${x.href}'"><td>${esc(x.what)}</td><td class="code">${esc(x.who)}</td><td>${U.date(x.d)}</td><td>${x.days < 0 ? chip('Đã hết hạn ' + (-x.days) + ' ngày', 'bad') : x.days <= 30 ? chip('Còn ' + x.days + ' ngày', 'warn') : chip('Còn ' + x.days + ' ngày', 'ok')}</td></tr>`).join('') || '<tr><td colspan="4"><div class="empty">Chưa nhập hạn giấy tờ</div></td></tr>'}</tbody></table></div>`;
    },

    // Lãi lỗ theo chuyến: doanh thu gắn chuyến/đơn của chuyến − chi phí biến đổi của chuyến (không gồm chi phí cố định theo xe)
    // Lãi lỗ theo chuyến: cùng nguồn số với Lãi lỗ theo đầu xe, Tổng quan (Store.tripFinance)
    rptTrip(el) {
      rangePage(el, '_rt', 'Lãi lỗ theo chuyến', 'Mỗi chuyến = cước − tiền dầu − lương chuyến − lương cơ bản của ngày (ngày chạy 2 chuyến thì chia đôi, vẫn chỉ trừ 1 lần) − chi phí đã duyệt. Phần không gắn chuyến nào nằm ở bảng dưới, nên tổng luôn khớp với Lãi lỗ theo đầu xe và Tổng quan.', st => {
        const R = Store.tripFinance({ from: st.from, to: st.to }), rows = R.list, T = k => rows.reduce((s, r) => s + r[k], 0), loss = rows.filter(r => r.profit < 0).length, n = x => `<td class="num">${x ? U.money(x) : '—'}</td>`, oth = R.other.reduce((s, x) => s + x.amount, 0), sg = v => v >= 0 ? 'pos' : 'neg';
        return `<div class="mini-kpis" style="margin-bottom:14px"><div><small>Số chuyến</small><b>${rows.length}</b></div><div><small>Lời / lỗ của các chuyến</small><b class="${sg(T('profit'))}">${U.money(T('profit'))}</b></div><div><small>Chi phí không gắn chuyến</small><b>${U.money(oth)}</b></div><div><small>Lợi nhuận (khớp Tổng quan)</small><b class="${sg(R.profit)}" id="rtP">${U.money(R.profit)}</b></div><div><small>Chuyến lỗ</small><b class="${loss ? 'neg' : ''}">${loss}</b></div></div>
        ${R.other.length ? `<div class="card" style="margin-bottom:16px;overflow:auto"><div class="card-h"><h3>Chi phí không gắn chuyến nào</h3></div><table class="grid" id="rtO"><tbody>${R.other.map(x => `<tr><td>${esc(x.name)}</td><td class="num">${U.money(x.amount)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Tổng</td><td class="num">${U.money(oth)}</td></tr></tfoot></table></div>` : ''}
        <div class="card" style="overflow:auto"><table class="grid" id="rtT"><thead><tr><th class="nosort">Chuyến / đơn</th><th class="nosort">Ngày</th><th class="nosort">Xe / tài xế</th><th class="num nosort">Doanh thu</th><th class="num nosort">Tiền dầu</th><th class="num nosort">Lương chuyến</th><th class="num nosort">Lương cơ bản</th><th class="num nosort">Chi phí</th><th class="num nosort">Lời / lỗ</th><th class="num nosort">Biên</th></tr></thead><tbody>
        ${rows.map(r => `<tr onclick="location.hash='${r.orders[0] ? '#/m/order?id=' + r.orders[0].id : '#/m/route?id=' + r.key.slice(2)}'"><td class="code">${esc(r.orders.map(o => Store.orderName(o)).join(', ') || (r.rt && r.rt.code) || '')}<br><small class="muted" style="font-weight:400">${esc(r.rt ? r.rt.code : 'chưa có chuyến')}${r.km ? ' · ' + U.money(r.km) + ' km' : ''}</small></td><td>${U.date(r.date)}</td><td>${esc(Store.label('vehicle', r.vehicle, 'plate'))}<br><small class="muted">${esc(Store.label('driver', r.driver))}</small></td>${n(r.rev)}${n(r.fuel)}${n(r.trip)}${n(r.base)}${n(r.cost)}<td class="num"><b class="${sg(r.profit)}">${U.money(r.profit)}</b></td><td class="num">${pct(r.profit, r.rev)}</td></tr>`).join('') || '<tr><td colspan="10"><div class="empty">Không có chuyến</div></td></tr>'}</tbody>
        <tfoot><tr><td>Tổng các chuyến</td><td></td><td></td>${['rev', 'fuel', 'trip', 'base', 'cost'].map(k => `<td class="num">${U.money(T(k))}</td>`).join('')}<td class="num">${U.money(T('profit'))}</td><td class="num">${pct(T('profit'), T('rev'))}</td></tr></tfoot></table></div>`;
      });
    },

    // Dầu: định mức (km chuyến hoàn thành × lít/100km) so với lít thực đổ
    // Đơn hàng theo khách: mỗi đơn 1 dòng, cước và chi hộ thu tiền RIÊNG; đã xuất hoá đơn chưa
    custLedger(el) {
      const ym = U.today().slice(0, 7), st = PAGES._cl = PAGES._cl || { cust: '', from: '', to: '', f: '', q: '', sel: new Set() }, redraw = () => PAGES.custLedger(el), m = x => U.money(x);
      if (!st.cust) { const c = Store.all('customer').find(c => Store.all('order').some(o => o.customer_id === c.id && o.status !== 'Hủy')) || Store.all('customer')[0]; st.cust = c ? c.id : ''; }
      const all = custRows(st.cust), inD = r => (!st.from || r.date >= st.from) && (!st.to || r.date <= st.to), hit = r => !st.q || norm([r.name, r.booking, r.invoice, r.plate].join(' ')).includes(norm(st.q));
      const F = { '': () => true, cuoc: r => r.F.remain > 0, chiho: r => r.C.remain > 0, no: r => r.F.remain + r.C.remain > 0, hd: r => r.F.due > 0 && !r.invoice, xong: r => r.F.due + r.C.due > 0 && r.F.remain + r.C.remain <= 0 };
      const base = all.filter(r => inD(r) && hit(r)), list = base.filter(F[st.f]); [...st.sel].forEach(i => { if (!list.some(r => r.key === i)) st.sel.delete(i); });
      const picked = list.filter(r => st.sel.has(r.key)), S2 = (l, f) => l.reduce((s, r) => s + f(r), 0), sm = x => x ? `<br><small class="muted">${x}</small>` : '';
      const pay = (x, t, r) => !x.due ? '<span class="muted">—</span>' : `<b>${m(x.due)}</b><br>${chip(x.state, x.remain <= 0 ? 'ok' : x.paid ? 'info' : 'warn')}${x.paid && x.remain > 0 ? sm(`đã thu ${m(x.paid)}, còn ${m(x.remain)}`) : ''}${x.items.length && x.remain > 0 ? `<br><button class="btn sm" style="margin-top:6px" data-pay="${r.key}|${t}">Thu tiền</button>` : ''}`;
      el.innerHTML = head('Đơn hàng theo khách', 'Mỗi đơn một dòng: cước và chi hộ thu tiền riêng, vì khách có thể trả cước trước, chi hộ sau. Chi hộ gồm các khoản kế toán duyệt là khách trả.', `<button class="btn" id="px">${ic('dl')} Xuất Excel</button>`) + `
        <div class="card" style="margin-bottom:16px"><div class="toolbar"><select class="input sm" id="clc" style="width:auto;max-width:320px">${Store.all('customer').map(c => `<option value="${c.id}" ${c.id === st.cust ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
          <span class="daterange">${ic('clock')}<input type="date" class="input sm" id="cl1" value="${st.from}"> – <input type="date" class="input sm" id="cl2" value="${st.to}"></span><input class="input sm" id="clq" style="width:200px" placeholder="Tìm container, booking, HĐ…" value="${esc(st.q)}">
          <div class="seg">${[['', 'Tất cả'], ['no', 'Còn nợ'], ['cuoc', 'Nợ cước'], ['chiho', 'Nợ chi hộ'], ['hd', 'Chưa xuất HĐ'], ['xong', 'Đã thu đủ']].map(([k, l]) => `<button data-f="${k}" class="${st.f === k ? 'on' : ''}">${l} (${base.filter(F[k]).length})</button>`).join('')}</div></div></div>
        <div class="mini-kpis" style="margin-bottom:16px"><div><small>Tiền cước (gồm VAT)</small><b>${m(S2(list, r => r.F.due))}</b></div><div><small>Cước chưa thu</small><b class="${S2(list, r => r.F.remain) > 0 ? 'neg' : ''}">${m(S2(list, r => r.F.remain))}</b></div><div><small>Chi hộ</small><b>${m(S2(list, r => r.C.due))}</b></div><div><small>Chi hộ chưa thu</small><b class="${S2(list, r => r.C.remain) > 0 ? 'neg' : ''}">${m(S2(list, r => r.C.remain))}</b></div><div><small>Chưa xuất hoá đơn</small><b>${list.filter(F.hd).length} đơn</b></div></div>
        ${picked.length ? `<div class="bulkbar" style="margin-bottom:12px">Đã chọn ${picked.length} đơn<span style="flex:1"></span><button class="btn sm" id="bhd">Đã xuất hoá đơn</button><button class="btn sm ok" id="bpf">Thu tiền cước (${m(S2(picked, r => r.F.remain))})</button><button class="btn sm ok" id="bpc">Thu chi hộ (${m(S2(picked, r => r.C.remain))})</button></div>` : ''}
        <div class="card" style="overflow:auto"><table class="grid" id="clt"><thead><tr><th class="nosort"><input type="checkbox" id="cla" aria-label="Chọn tất cả" ${list.length && picked.length === list.length ? 'checked' : ''}></th><th class="nosort">Ngày</th><th class="nosort">Đơn hàng / booking</th><th class="nosort">Tiền cước</th><th class="nosort">Hoá đơn</th><th class="nosort">Thu cước</th><th class="nosort">Khoản chi hộ</th><th class="nosort">Thu chi hộ</th><th class="num nosort">Còn phải thu</th></tr></thead><tbody>
        ${list.map(r => `<tr data-id="${r.key}" style="vertical-align:top"><td><input type="checkbox" data-c="${r.key}" ${st.sel.has(r.key) ? 'checked' : ''} aria-label="Chọn"></td><td>${U.date(r.date)}</td><td style="white-space:normal;max-width:240px">${r.o ? `<a href="#/m/order?id=${r.o.id}"><b>${esc(r.name)}</b></a>` : `<b>${esc(r.name)}</b>`}${sm([r.booking && 'Booking ' + esc(r.booking), esc(r.plate), r.o && r.o.status !== 'Hoàn thành' ? esc(r.o.status) : ''].filter(Boolean).join(' · '))}</td>
          <td style="white-space:normal">${r.fr.map(x => `<small>${esc(x.name)}: ${m(x.amount)}</small>`).join('<br>') || '<span class="muted">Chưa nhập cước</span>'}</td><td>${!r.F.due ? '<span class="muted">—</span>' : `${r.invoice ? chip('Đã xuất', 'ok') + sm('HĐ ' + esc(r.invoice) + (r.invDate ? ' · ' + U.date(r.invDate) : '')) : chip('Chưa xuất', 'warn')}<br><button class="btn sm" style="margin-top:6px" data-hd="${r.key}">${r.invoice ? 'Sửa' : 'Nhập số HĐ'}</button>`}</td><td>${pay(r.F, 'F', r)}</td>
          <td style="white-space:normal">${r.ch.map(x => `<small>${esc(x.name)}: ${m(x.amount)}${x.inv ? ' <span class="muted">(HĐ ' + esc(x.inv) + ')</span>' : ''}</small>`).join('<br>') || '<span class="muted">—</span>'}</td><td>${pay(r.C, 'C', r)}</td><td class="num"><b class="${r.F.remain + r.C.remain > 0 ? 'neg' : 'pos'}">${m(r.F.remain + r.C.remain)}</b></td></tr>`).join('') || '<tr><td colspan="9"><div class="empty">Không có đơn nào</div></td></tr>'}</tbody></table></div>`;
      $('#clc', el).onchange = e => { st.cust = e.target.value; st.sel.clear(); redraw(); }; $('#cl1', el).onchange = e => { st.from = e.target.value; redraw(); }; $('#cl2', el).onchange = e => { st.to = e.target.value; redraw(); }; $('#clq', el).onchange = e => { st.q = e.target.value; redraw(); };
      $$('[data-f]', el).forEach(b => b.onclick = () => { st.f = b.dataset.f; redraw(); });
      $$('[data-c]', el).forEach(c => c.onchange = () => { c.checked ? st.sel.add(c.dataset.c) : st.sel.delete(c.dataset.c); redraw(); }); $('#cla', el).onchange = e => { list.forEach(r => e.target.checked ? st.sel.add(r.key) : st.sel.delete(r.key)); redraw(); };
      const get = k => list.find(r => r.key === k), clear = () => { st.sel.clear(); redraw(); };
      $$('[data-pay]', el).forEach(b => b.onclick = () => { const [k, t] = b.dataset.pay.split('|'); collectDialog([get(k)], t, redraw); }); $$('[data-hd]', el).forEach(b => b.onclick = () => invoiceDialog([get(b.dataset.hd)], redraw));
      if (picked.length) { $('#bhd', el).onclick = () => invoiceDialog(picked.filter(r => r.F.due), clear); $('#bpf', el).onclick = () => collectDialog(picked, 'F', clear); $('#bpc', el).onclick = () => collectDialog(picked, 'C', clear); }
      $('#px', el).onclick = () => {
        const t = document.createElement('table'), H = ['Ngày', 'Đơn hàng', 'Booking', 'Số xe', 'Cước', 'Phát sinh', 'VAT', 'Tổng cước', 'Số hoá đơn', 'Ngày hoá đơn', 'Cước đã thu', 'Cước còn nợ', 'Chi tiết chi hộ', 'Tổng chi hộ', 'Chi hộ đã thu', 'Chi hộ còn nợ', 'Tổng còn phải thu'];
        t.innerHTML = [H].concat(list.map(r => [U.date(r.date), r.name, r.booking, r.plate, m(r.d ? r.d.main : r.F.due), m(r.d ? r.d.extra : 0), m(r.d ? r.d.vat : 0), m(r.F.due), r.invoice, U.date(r.invDate), m(r.F.paid), m(r.F.remain), r.ch.map(x => `${x.name} ${m(x.amount)}${x.inv ? ' (HĐ ' + x.inv + ')' : ''}`).join('; '), m(r.C.due), m(r.C.paid), m(r.C.remain), m(r.F.remain + r.C.remain)])).map(r => `<tr>${r.map(x => `<td>${esc(x || '')}</td>`).join('')}</tr>`).join('');
        exportTable(t, 'don_hang_' + TMG_BK.nameKey(Store.label('customer', st.cust)).replace(/[^a-z0-9]+/g, '_'));
      };
    },
    // Đơn gửi khách: mỗi đơn chỉ gồm cước, phát sinh, VAT, chi hộ. Không hiện chi phí nội bộ, lương, dầu, lời lỗ
    custOrders(el) {
      const st = PAGES._co = PAGES._co || { ym: U.today().slice(0, 7), cust: '', done: true, sel: new Set() }, redraw = () => PAGES.custOrders(el);
      const list = Store.all('order').filter(o => o.status !== 'Hủy' && (!st.done || o.status === 'Hoàn thành') && (!st.cust || o.customer_id === st.cust) && String(o.drop_date || o.pickup_date || '').slice(0, 7) === st.ym).sort((a, b) => String(b.drop_date || b.pickup_date).localeCompare(String(a.drop_date || a.pickup_date))).map(o => TMG_BK.custDoc(o));
      const ids = new Set(list.map(d => d.o.id)); [...st.sel].forEach(i => { if (!ids.has(i)) st.sel.delete(i); });
      const T = k => list.reduce((s, d) => s + d[k], 0), num = x => `<td class="num">${x ? U.money(x) : '—'}</td>`, picked = list.filter(d => st.sel.has(d.o.id)).map(d => d.o);
      el.innerHTML = head('Đơn gửi khách', 'Mỗi đơn chỉ gồm cước vận chuyển, chi phí phát sinh và chi hộ. Chi phí nội bộ, lương, dầu và lời lỗ không nằm ở đây.', `<button class="btn primary" id="cox" ${picked.length ? '' : 'disabled'}>${ic('dl')} Tải Excel gửi khách${picked.length ? ` (${picked.length} đơn)` : ''}</button>`) + `
        <div class="card" style="margin-bottom:16px"><div class="toolbar"><input type="month" class="input sm" id="com" value="${st.ym}" style="width:auto"><select class="input sm" id="coc" style="width:auto"><option value="">Tất cả khách hàng</option>${Store.all('customer').map(c => `<option value="${c.id}" ${c.id === st.cust ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select><label style="display:flex;gap:6px;align-items:center;font-size:14px"><input type="checkbox" id="cod" ${st.done ? 'checked' : ''}> Chỉ đơn đã hoàn thành</label></div></div>
        <div class="card" style="overflow:auto"><table class="grid" id="cot"><thead><tr><th class="nosort"><input type="checkbox" id="coa" aria-label="Chọn tất cả" ${list.length && picked.length === list.length ? 'checked' : ''}></th><th class="nosort">Ngày</th><th class="nosort">Đơn hàng / khách</th>${['Cước', 'Phát sinh', 'VAT', 'Chi hộ', 'Khách phải trả'].map(x => `<th class="num nosort">${x}</th>`).join('')}<th class="nosort">Thanh toán</th><th class="nosort"></th></tr></thead><tbody>
        ${list.map(d => `<tr data-id="${d.o.id}"><td><input type="checkbox" data-c="${d.o.id}" ${st.sel.has(d.o.id) ? 'checked' : ''} aria-label="Chọn"></td><td>${U.date(d.o.drop_date || d.o.pickup_date)}</td><td class="code">${esc(Store.orderName(d.o))}<br><small class="muted" style="font-weight:400">${esc(Store.label('customer', d.o.customer_id))}</small></td>${num(d.main)}${num(d.extra)}${num(d.vat)}<td class="num" title="${esc(d.chiho.map(x => x.name + ' ' + U.money(x.amount)).join('; '))}">${d.chihoTotal ? U.money(d.chihoTotal) : '—'}</td><td class="num"><b>${U.money(d.total)}</b></td><td>${chip(custStatus(d.o))}</td><td><button class="btn sm" data-p="${d.o.id}">Xem phiếu</button></td></tr>`).join('') || '<tr><td colspan="10"><div class="empty">Không có đơn nào trong tháng này</div></td></tr>'}</tbody>
        ${list.length ? `<tfoot><tr><td></td><td>Tổng</td><td></td>${['main', 'extra', 'vat', 'chihoTotal', 'total'].map(k => `<td class="num">${U.money(T(k))}</td>`).join('')}<td></td><td></td></tr></tfoot>` : ''}</table></div>`;
      $('#com', el).onchange = e => { if (e.target.value) { st.ym = e.target.value; redraw(); } }; $('#coc', el).onchange = e => { st.cust = e.target.value; redraw(); }; $('#cod', el).onchange = e => { st.done = e.target.checked; redraw(); };
      $('#coa', el).onchange = e => { list.forEach(d => e.target.checked ? st.sel.add(d.o.id) : st.sel.delete(d.o.id)); redraw(); };
      $$('[data-c]', el).forEach(c => c.onchange = () => { c.checked ? st.sel.add(c.dataset.c) : st.sel.delete(c.dataset.c); redraw(); });
      $$('#cot tbody tr[data-id]', el).forEach(t => t.onclick = e => { if (!e.target.closest('input')) custPaper(Store.get('order', t.dataset.id)); });
      $('#cox', el).onclick = () => {
        if (new Set(picked.map(o => o.customer_id)).size > 1) return alert('Các đơn đã chọn thuộc nhiều khách khác nhau. Lọc một khách rồi chọn lại.');
        if (new Set(picked.map(o => o.vat || '8%')).size > 1) return alert('Các đơn đã chọn có mức VAT khác nhau. Chọn các đơn cùng mức VAT.');
        const bad = picked.filter(o => !U.num(o.freight)).length, wt = picked.filter(o => chWait(o)).length;
        if ((bad || wt) && !confirm([bad && `${bad} đơn chưa nhập cước`, wt && `${wt} đơn còn chi hộ chưa duyệt`].filter(Boolean).join(', ') + '. Vẫn tải file?')) return;
        downloadBK(custInv(picked));
      };
    },
    // Theo dõi dầu theo xe, theo tháng: đầu kỳ + đổ thêm − cuối kỳ = thực dùng, so với dầu tính trên các đơn đã chạy
    fuelTrack(el) {
      const st = PAGES._ft = PAGES._ft || { ym: U.today().slice(0, 7), v: '' }, redraw = () => PAGES.fuelTrack(el), n1 = x => (Math.round(x * 10) / 10).toLocaleString('vi-VN');
      const rows = Store.all('vehicle').map(v => Object.assign({ v }, Store.fuelBook(v.id, st.ym)));
      const sg = (x, f) => `<span class="${x > 0 ? 'neg' : x < 0 ? 'pos' : ''}">${x > 0 ? '+' : ''}${f(x)}</span>`;
      const flag = r => r.noFuel ? chip(`${r.noFuel} đơn chưa tính dầu`, 'warn') : !r.orders.length ? chip('Chưa có đơn chạy xong') : r.left < 0 ? chip('Tính vượt số dầu xe có', 'bad') : r.close == null ? chip('Chưa đo dầu cuối kỳ', 'warn') : Math.abs(r.diff) <= r.est * 0.05 ? chip('Khớp', 'ok') : r.diff > 0 ? chip('Xe hao hơn tính ' + pct(r.diff, r.est), 'bad') : chip('Xe hao ít hơn tính ' + pct(-r.diff, r.est), 'info');
      const sel = rows.find(r => r.v.id === st.v);
      el.innerHTML = head('Theo dõi dầu', 'Dầu đầu kỳ + đổ thêm − còn cuối kỳ = dầu thực dùng. So với dầu bạn tính trên các đơn đã chạy xong trong tháng để biết chênh lệch.', `<button class="btn" id="px">${ic('dl')} Xuất Excel</button>`) + `
        <div class="card" style="margin-bottom:16px"><div class="toolbar"><input type="month" class="input sm" id="ftm" value="${st.ym}" style="width:auto"><span class="muted" style="font-size:13px">Chênh lệch dấu <b>+</b>: xe dùng nhiều hơn bạn tính. Lệch trong 5% coi là khớp. Số lớn tính bằng lít.</span></div></div>
        <div class="card" style="overflow:auto"><table class="grid"><thead><tr>${['Biển số', 'Đầu kỳ', 'Đổ thêm', 'Tính theo đơn', 'Phải còn', 'Còn thực tế', 'Thực dùng', 'Chênh lệch', 'Đánh giá', ''].map((x, i) => `<th class="nosort ${i && i < 8 ? 'num' : ''}">${x}</th>`).join('')}</tr></thead><tbody>
        ${rows.map(r => { const m = x => `<br><small class="muted">${x}</small>`; return `<tr data-v="${r.v.id}" class="${r.v.id === st.v ? 'sel' : ''}"><td class="code">${esc(r.v.plate)}</td><td class="num">${n1(r.open)}${r.carried ? m('từ tháng trước') : ''}</td><td class="num">${n1(r.fillL)}${m(U.money(r.fillM) + ' đ')}</td><td class="num">${n1(r.est)}${m(U.money(r.estM) + ' đ')}</td><td class="num">${n1(r.left)}</td><td class="num">${r.close == null ? '—' : n1(r.close)}</td><td class="num">${r.used == null ? '—' : n1(r.used)}</td><td class="num">${r.diff == null ? '—' : `<b>${sg(r.diff, n1)}</b>${m((r.diffM > 0 ? '+' : '') + U.money(r.diffM) + ' đ')}`}</td><td>${flag(r)}</td><td style="white-space:nowrap;max-width:none"><button class="btn sm" data-k="${r.v.id}">Đầu / cuối kỳ</button> <button class="btn sm" data-f="${r.v.id}">+ Đổ dầu</button></td></tr>`; }).join('') || '<tr><td colspan="10"><div class="empty">Chưa có xe</div></td></tr>'}</tbody></table></div>
        ${sel ? `<div class="grid2" style="margin-top:16px;grid-template-columns:minmax(0,1fr) minmax(0,1fr)"><div class="card" style="overflow:auto"><div class="card-h"><h3>${esc(sel.v.plate)}: đơn đã chạy xong</h3></div><table class="grid"><thead><tr><th class="nosort">Ngày</th><th class="nosort">Đơn hàng</th><th class="num nosort">Km</th><th class="num nosort">Lít tính</th><th class="num nosort">Tiền dầu</th><th></th></tr></thead><tbody>${sel.orders.map(o => `<tr><td>${U.date(o.drop_date || o.pickup_date)}</td><td class="code"><a href="#/m/order?id=${o.id}">${esc(Store.orderName(o))}</a></td><td class="num">${(Store.tripOf(o.id) || {}).km_actual || '—'}</td><td class="num">${(f => f ? n1(f.l) + (f.auto ? '<br><small class="muted">theo định mức</small>' : '') : chip('Chưa tính', 'warn'))(Store.orderFuel(o))}</td><td class="num">${U.money((Store.orderFuel(o) || {}).money)}</td><td><button class="btn sm" data-o="${o.id}">${U.num(o.fuel_l) ? 'Sửa' : 'Tính dầu'}</button></td></tr>`).join('') || '<tr><td colspan="6"><div class="empty">Chưa có đơn hoàn thành</div></td></tr>'}</tbody></table></div>
          <div class="card" style="overflow:auto"><div class="card-h"><h3>${esc(sel.v.plate)}: các lần đổ dầu</h3></div><table class="grid"><thead><tr><th class="nosort">Ngày</th><th class="nosort">Người đổ</th><th class="num nosort">Lít</th><th class="num nosort">Đơn giá</th><th class="num nosort">Tiền</th><th class="nosort">Nguồn</th></tr></thead><tbody>${sel.fills.map(x => `<tr><td><a href="#/m/route_fuel?id=${x.id}">${U.date(x.date)}</a></td><td>${esc(Store.label('driver', x.driver_id))}</td><td class="num">${n1(U.num(x.liters))}</td><td class="num">${U.money(x.price)}</td><td class="num">${U.money(x.total)}</td><td>${esc(x.source)}</td></tr>`).join('') || '<tr><td colspan="6"><div class="empty">Chưa đổ dầu</div></td></tr>'}</tbody></table></div></div>` : '<div class="hint" style="margin-top:10px">Bấm vào một xe để xem từng đơn và từng lần đổ dầu.</div>'}`;
      $('#ftm', el).onchange = e => { if (e.target.value) { st.ym = e.target.value; redraw(); } };
      $('#px', el).onclick = () => { // file Excel tách riêng cột lít và cột tiền
        const t = document.createElement('table'), N = x => x == null ? '' : x, H = ['Biển số', 'Đầu kỳ (lít)', 'Đổ thêm (lít)', 'Tiền đổ thêm', 'Dầu tính theo đơn (lít)', 'Tiền dầu tính', 'Phải còn (lít)', 'Còn thực tế (lít)', 'Thực dùng (lít)', 'Chênh lệch (lít)', 'Chênh lệch (đ)'];
        t.innerHTML = `<thead><tr>${H.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${[esc(r.v.plate), n1(r.open), n1(r.fillL), U.money(r.fillM), n1(r.est), U.money(r.estM), n1(r.left), r.close == null ? '' : n1(r.close), r.used == null ? '' : n1(r.used), r.diff == null ? '' : n1(r.diff), r.diffM == null ? '' : U.money(r.diffM)].map((x, i) => `<td class="${i ? 'num' : ''}">${N(x)}</td>`).join('')}</tr>`).join('')}</tbody>`;
        exportTable(t, 'theo_doi_dau_' + st.ym);
      };
      $$('[data-v]', el).forEach(t => t.onclick = e => { if (e.target.closest('button')) return; st.v = st.v === t.dataset.v ? '' : t.dataset.v; redraw(); });
      $$('[data-o]', el).forEach(b => b.onclick = () => ROW_ACTIONS.setFuel.run(Store.get('order', b.dataset.o), redraw));
      $$('[data-f]', el).forEach(b => b.onclick = () => { const v = Store.get('vehicle', b.dataset.f), d = st.ym === U.today().slice(0, 7) ? U.today() : st.ym + '-01'; openForm(M.route_fuel, { vehicle_id: v.id, driver_id: v.driver_id || '', date: d, price: Store.fuelPrice(v.id, d) || '', fuel_type: 'Dầu Diesel 0,05S-II', pay_type: 'Công ty thanh toán', pay_status: 'Đã thanh toán', source: 'Web' }, redraw); });
      $$('[data-k]', el).forEach(b => b.onclick = () => {
        const v = Store.get('vehicle', b.dataset.k), r = Store.fuelBook(v.id, st.ym), rec = r.rec || {};
        overlay(`<form class="modal sm" id="fk" novalidate><div class="m-h"><h3>Dầu đầu / cuối kỳ · ${esc(v.plate)} · ${st.ym.slice(5)}/${st.ym.slice(0, 4)}</h3><button type="button" class="btn ghost icon" data-close>${ic('x')}</button></div><div class="m-b">
          <div class="field" style="margin-bottom:10px"><label>Dầu đầu kỳ (lít có sẵn trong bình đầu tháng)</label><input name="open_l" type="number" step="0.1" min="0" value="${rec.open_l ?? (r.carried ? r.open : '')}"></div>
          <div class="field" style="margin-bottom:10px"><label>Giá dầu đầu kỳ (đ/lít)</label><input name="open_price" inputmode="numeric" value="${U.money(U.num(rec.open_price) || r.openPrice || '') || ''}"></div>
          <div class="field" style="margin-bottom:10px"><label>Dầu còn thực tế cuối kỳ (lít)</label><input name="close_l" type="number" step="0.1" min="0" value="${rec.close_l ?? ''}"><div class="hint">Đo cuối tháng rồi điền. Để trống khi chưa đo. Số này tự thành dầu đầu kỳ của tháng sau.</div></div>
          <div class="field"><label>Ghi chú</label><input name="note" value="${esc(rec.note || '')}"></div><div class="err" id="fkE"></div></div>
          <div class="m-f"><button type="button" class="btn" data-close>Huỷ</button><button class="btn primary">${ic('check')} Lưu</button></div></form>`, (layer, close) => {
          const f = $('#fk', layer).elements; f.open_price.oninput = () => { f.open_price.value = f.open_price.value === '' ? '' : U.money(U.num(f.open_price.value)); };
          $('#fk', layer).onsubmit = e => {
            e.preventDefault(); const N = x => x === '' ? '' : Number(x), p = { open_l: N(f.open_l.value), open_price: U.num(f.open_price.value) || '', close_l: N(f.close_l.value), note: f.note.value.trim() };
            if (p.close_l !== '' && p.close_l > U.num(p.open_l) + r.fillL) { $('#fkE', layer).textContent = `Dầu còn cuối kỳ không thể lớn hơn đầu kỳ + đổ thêm (${n1(U.num(p.open_l) + r.fillL)} lít)`; return; }
            if (r.rec) Store.update('fuel_stock', r.rec.id, p); else Store.insert('fuel_stock', Object.assign({ vehicle_id: v.id, month: st.ym }, p)); close(); toast('Đã lưu'); redraw();
          };
        });
      });
    },
    rptFuel(el) {
      rangePage(el, '_rf', 'Dầu: định mức và thực tế', 'Định mức = km thực tế các chuyến hoàn thành × định mức của xe (hoặc Định mức dầu theo chủng loại; chuyến rỗng dùng mức không hàng). Thực tế = số lít đổ trong khoảng ngày. Vượt quá 5% được cảnh báo.', st => {
        const rows = Store.all('vehicle').map(v => {
          const q = Store.all('fuel_quota').find(x => x.vehicle_group === v.group_id) || {};
          const loaded = U.num(v.fuel_norm) || U.num(q.loaded); const empty = U.num(q.empty) || loaded;
          const rts = Store.all('route').filter(r => r.vehicle_id === v.id && r.status === 'Hoàn thành' && (r.pickup_date || '') >= st.from && (r.pickup_date || '') <= st.to);
          const km = rts.reduce((s, r) => s + U.num(r.km_actual), 0);
          const norm = Math.round(rts.reduce((s, r) => s + U.num(r.km_actual) * (r.type === 'Chuyến rỗng' ? empty : loaded) / 100, 0));
          const fu = Store.all('route_fuel').filter(r => r.vehicle_id === v.id && (r.date || '') >= st.from && (r.date || '') <= st.to);
          const lit = fu.reduce((s, r) => s + U.num(r.liters), 0); const money = fu.reduce((s, r) => s + U.num(r.total), 0);
          const diff = lit - norm; const rate = norm ? diff / norm : 0; const price = lit ? money / lit : U.num(Store.settings().fuel_price);
          return { v, loaded, km, norm, lit, diff, rate, value: Math.round(diff * price) };
        });
        const flag = r => !r.loaded ? chip('Chưa có định mức', 'warn') : !r.norm ? chip('Không có chuyến', '') : r.rate > 0.05 ? chip('Vượt ' + pct(r.diff, r.norm), 'bad') : r.rate < -0.05 ? chip('Thấp hơn ' + pct(-r.diff, r.norm), 'info') : chip('Đạt', 'ok');
        return `<div class="card" style="overflow:auto"><table class="grid"><thead><tr><th class="nosort">Biển số</th><th class="num nosort">Định mức (l/100km)</th><th class="num nosort">Km chạy</th><th class="num nosort">Lít định mức</th><th class="num nosort">Lít thực tế</th><th class="num nosort">Chênh lệch (lít)</th><th class="num nosort">Giá trị chênh lệch</th><th class="nosort">Đánh giá</th></tr></thead><tbody>
        ${rows.map(r => `<tr onclick="location.hash='#/p/rpt_vehicle/${r.v.id}'"><td class="code">${esc(r.v.plate)}</td><td class="num">${r.loaded || '—'}</td><td class="num">${U.money(r.km)}</td><td class="num">${U.money(r.norm)}</td><td class="num">${U.money(r.lit)}</td><td class="num ${r.diff > 0 ? 'neg' : ''}">${r.diff > 0 ? '+' : ''}${U.money(r.diff)}</td><td class="num ${r.value > 0 ? 'neg' : ''}">${U.money(r.value)}</td><td>${flag(r)}</td></tr>`).join('')}</tbody></table></div>`;
      });
    },

    // Công nợ khách hàng: doanh thu công nợ đã xác nhận (sau VAT) − phiếu thu; tuổi nợ theo hạn công nợ của khách (thu tiền trừ dần khoản cũ nhất)
    rptDebt(el) {
      const today = U.today(); const dd = (a, b) => Math.round((new Date(a) - new Date(b)) / 864e5);
      const B = [['Trong hạn', x => x <= 0], ['Quá hạn 1–30', x => x > 0 && x <= 30], ['31–60', x => x > 30 && x <= 60], ['61–90', x => x > 60 && x <= 90], ['> 90 ngày', x => x > 90]];
      const rows = Store.all('customer').map(c => {
        const days = U.num(c.debt_days) || 30;
        // Cước (gồm VAT) + chi hộ; tiền khách trả (Khách thanh toán và Phiếu thu cũ) đã trừ sẵn trong Store.receivables
        const its = Store.receivables().items.filter(x => x.customer === c.id);
        const items = its.map(x => ({ date: x.date, amt: x.remain }));
        const owed = its.reduce((s, x) => s + x.due, 0);
        const paid = its.reduce((s, x) => s + x.paid, 0), age = B.map(() => 0);
        items.forEach(x => { const rest = x.amt; if (rest <= 0) return; const over = dd(today, x.date) - days; age[B.findIndex(b => b[1](over))] += rest; });
        return { c, days, owed, paid, debt: owed - paid, age };
      }).filter(r => r.owed || r.paid).sort((a, b) => b.debt - a.debt);
      const T = k => rows.reduce((s, r) => s + r[k], 0); const TA = i => rows.reduce((s, r) => s + r.age[i], 0);
      const overdue = rows.reduce((s, r) => s + r.age.slice(1).reduce((a, b) => a + b, 0), 0);
      el.innerHTML = head('Công nợ khách hàng', `Tính đến ${U.date(today)}. Phát sinh = cước hình thức "Công nợ" đã xác nhận (gồm VAT) + chi hộ. Đã thu = Khách thanh toán + Phiếu thu. Chi tiết theo hóa đơn xem tại <a href="#/p/receivable">Công nợ &amp; thanh toán</a>.`, `<button class="btn" id="px">${ic('dl')} Xuất Excel</button>`) + `
        <div class="mini-kpis" style="margin-bottom:14px"><div><small>Tổng còn phải thu</small><b>${short(T('debt'))}</b></div><div><small>Đã quá hạn</small><b class="${overdue ? 'neg' : ''}">${short(overdue)}</b></div><div><small>Đã thu</small><b>${short(T('paid'))}</b></div></div>
        <div class="card" style="overflow:auto" id="rb"><table class="grid"><thead><tr><th class="nosort">Khách hàng</th><th class="num nosort">Hạn (ngày)</th><th class="num nosort">Phát sinh</th><th class="num nosort">Đã thu</th><th class="num nosort">Còn nợ</th>${B.map(b => `<th class="num nosort">${b[0]}</th>`).join('')}</tr></thead><tbody>
        ${rows.map(r => `<tr onclick="location.hash='#/m/customer?id=${r.c.id}'"><td>${esc(r.c.name)}</td><td class="num">${r.days}</td><td class="num">${U.money(r.owed)}</td><td class="num">${U.money(r.paid)}</td><td class="num"><b>${U.money(r.debt)}</b></td>${r.age.map((a, i) => `<td class="num ${i && a ? 'neg' : ''}">${a ? U.money(a) : ''}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${5 + B.length}"><div class="empty">Không có công nợ</div></td></tr>`}</tbody>
        <tfoot><tr><td>Tổng</td><td></td><td class="num">${U.money(T('owed'))}</td><td class="num">${U.money(T('paid'))}</td><td class="num">${U.money(T('debt'))}</td>${B.map((b, i) => `<td class="num">${U.money(TA(i))}</td>`).join('')}</tr></tfoot></table></div>`;
      $('#px', el).onclick = () => exportTable($('#rb table', el), 'cong_no_khach_hang_' + today);
    },

    // Quyết toán tạm ứng tài xế theo chuyến
    rptSettle(el) {
      rangePage(el, '_rs', 'Quyết toán tạm ứng tài xế', 'Theo từng chuyến hoàn thành: tạm ứng chuyến − chi phí tài xế đã ứng (đề nghị đã duyệt, chưa chi) − dầu tài xế tự trả. Số dương: tài xế hoàn lại; số âm: công ty trả thêm.', (st, redraw) => {
        const rows = Store.all('route').filter(r => r.status === 'Hoàn thành' && (r.pickup_date || '') >= st.from && (r.pickup_date || '') <= st.to)
          .map(rt => ({ rt, s: rt.settle === 'Đã quyết toán' ? null : settlement(rt) })).sort((a, b) => String(b.rt.pickup_date).localeCompare(String(a.rt.pickup_date)));
        const open = rows.filter(r => r.s);
        const byDrv = Object.entries(open.reduce((a, r) => { const k = r.rt.driver_id || ''; a[k] = (a[k] || 0) + r.s.balance; return a; }, {})).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
        setTimeout(() => $$('[data-settle]', el).forEach(b => b.onclick = e => { e.stopPropagation(); ROW_ACTIONS.settleRoute.run(Store.get('route', b.dataset.settle), redraw); }));
        return `<div class="grid2" style="margin-bottom:14px"><div class="card"><div class="card-h"><h3>Theo tài xế (chưa quyết toán)</h3></div><div class="card-b"><div class="dl">${byDrv.map(([d, v]) => `<div>${esc(Store.label('driver', d) || '—')}</div><div class="num ${v < 0 ? 'neg' : ''}">${v >= 0 ? 'Hoàn lại ' + U.money(v) : 'Công ty trả ' + U.money(-v)} đ</div>`).join('') || '<div class="muted">Không còn chuyến chưa quyết toán</div>'}</div></div></div>
          <div class="card"><div class="card-b"><div class="mini-kpis"><div><small>Chuyến chưa quyết toán</small><b>${open.length}</b></div><div><small>Đã quyết toán</small><b>${rows.length - open.length}</b></div></div></div></div></div>
          <div class="card" style="overflow:auto"><table class="grid"><thead><tr><th class="nosort">Mã chuyến</th><th class="nosort">Ngày</th><th class="nosort">Tài xế</th><th class="nosort">Xe</th><th class="num nosort">Tạm ứng</th><th class="num nosort">Tài xế đã chi</th><th class="num nosort">Kết quả</th><th class="nosort">Trạng thái</th><th class="nosort"></th></tr></thead><tbody>
          ${rows.map(r => { const v = r.s ? r.s.balance : U.num(r.rt.settle_amount); return `<tr onclick="location.hash='#/m/route?id=${r.rt.id}'"><td class="code">${esc(r.rt.code)}</td><td>${U.date(r.rt.pickup_date)}</td><td>${esc(Store.label('driver', r.rt.driver_id))}</td><td>${esc(Store.label('vehicle', r.rt.vehicle_id, 'plate'))}</td><td class="num">${U.money(r.s ? r.s.advance : r.rt.advance)}</td><td class="num">${r.s ? U.money(r.s.spent) : ''}</td><td class="num ${v < 0 ? 'neg' : ''}">${v >= 0 ? 'Hoàn lại ' : 'Trả thêm '}${U.money(Math.abs(v))}</td><td>${chip(r.s ? 'Chưa quyết toán' : 'Đã quyết toán')}${r.s && r.s.pending.length ? ' ' + chip(r.s.pending.length + ' chờ duyệt', 'warn') : ''}</td><td>${r.s ? `<button class="btn sm ok" data-settle="${r.rt.id}">Quyết toán</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="9"><div class="empty">Không có chuyến hoàn thành trong khoảng ngày</div></td></tr>'}</tbody></table></div>`;
      });
    },

    // Công nợ & thanh toán: cước (gồm VAT) và chi hộ theo từng hóa đơn / tháng; ghi nhận khách thanh toán
    receivable(el) {
      const st = PAGES._recv = PAGES._recv || { cust: '', month: '', status: 'open', view: 'inv' };
      const redraw = () => PAGES.receivable(el);
      const RC = Store.receivables(), mOf = x => x.date.slice(0, 7), mL = m => m ? 'T' + +m.slice(5) + '/' + m.slice(0, 4) : '—';
      const contOf = x => x.t === 'chi_ho' ? x.rec.cont_no || Store.label('order', x.rec.order_id, 'order_no') : Store.label('order', x.rec.order_id, 'order_no') || '';
      const byCust = RC.items.filter(x => !st.cust || x.customer === st.cust);
      const months = [...new Set(RC.items.map(mOf).filter(Boolean))].sort();
      const shown = byCust.filter(x => (!st.month || mOf(x) === st.month) && (st.status === 'all' || (st.status === 'open' ? x.remain > 0 : x.remain <= 0)));
      // Gom theo hóa đơn (khách + số HĐ; chưa có số HĐ thì gom theo tháng)
      const groups = new Map();
      byCust.filter(x => !st.month || mOf(x) === st.month).forEach(x => {
        const k = x.customer + '|' + (x.inv || '~' + mOf(x)); let g = groups.get(k);
        if (!g) groups.set(k, g = { k, customer: x.customer, inv: x.inv, month: mOf(x), conts: new Set(), rev: [0, 0, 0], ch: [0, 0, 0], items: [] });
        if (mOf(x) < g.month) g.month = mOf(x);
        const c = contOf(x); if (c) g.conts.add(c); g.items.push(x);
        const a = x.t === 'revenue' ? g.rev : g.ch; a[0] += x.due; a[1] += x.paid; a[2] += x.remain;
      });
      const gl = [...groups.values()].filter(g => st.status === 'all' || (st.status === 'open' ? g.rev[2] + g.ch[2] > 0 : g.rev[2] + g.ch[2] <= 0))
        .sort((a, b) => b.month.localeCompare(a.month) || String(a.inv).localeCompare(String(b.inv), 'vi', { numeric: true }));
      const gst = g => { const due = g.rev[0] + g.ch[0], rem = g.rev[2] + g.ch[2]; return rem <= 0 ? 'Đã thanh toán' : rem < due ? 'Thanh toán một phần' : 'Chưa thanh toán'; };
      // Theo tháng
      const mm = {}; byCust.forEach(x => { const m = mOf(x); const o = mm[m] = mm[m] || { rd: 0, rr: 0, cd: 0, cr: 0 }; if (x.t === 'revenue') { o.rd += x.due; o.rr += x.remain; } else { o.cd += x.due; o.cr += x.remain; } });
      const mk = Object.keys(mm).sort().slice(-12);
      const S = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
      const rRev = S(byCust.filter(x => x.t === 'revenue'), x => x.remain), rCh = S(byCust.filter(x => x.t === 'chi_ho'), x => x.remain);
      const pays = Store.all('customer_payment').filter(p => !st.cust || p.customer_id === st.cust).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const over = S(pays, p => (RC.payInfo[p.id] || { left: 0 }).left);
      const custs = Store.all('customer').filter(c => RC.items.some(x => x.customer === c.id) || Store.all('customer_payment').some(p => p.customer_id === c.id));
      const sel = (id, opts, v) => `<select class="input sm" id="${id}" style="width:auto;min-width:170px;flex:0 0 auto">${opts.map(([val, l]) => `<option value="${esc(val)}" ${val === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
      el.innerHTML = head('Công nợ & thanh toán', 'Doanh thu cước (gồm VAT) và chi hộ (nâng/hạ, cược) tách riêng, theo từng hóa đơn và từng tháng. Khách trả tiền: bấm "Ghi nhận thanh toán", chọn hóa đơn cần trừ hoặc chỉ nhập số tiền (tự trừ khoản cũ nhất).',
        `<button class="btn" id="px">${ic('dl')} Xuất Excel</button> <button class="btn primary" id="pay">${ic('plus')} Ghi nhận thanh toán</button>`) + `<div class="stack">
        <div class="kpis">
          <div class="kpi"><div class="top">Tổng còn phải thu</div><div class="v">${U.money(rRev + rCh)}</div></div>
          <div class="kpi"><div class="top">Cước chưa thu (gồm VAT)</div><div class="v">${U.money(rRev)}</div><div class="s">${new Set(byCust.filter(x => x.t === 'revenue' && x.remain > 0).map(x => x.inv || '?')).size} hóa đơn</div></div>
          <div class="kpi"><div class="top">Chi hộ chưa thu</div><div class="v">${U.money(rCh)}</div><div class="s">${byCust.filter(x => x.t === 'chi_ho' && x.remain > 0).length} khoản chi hộ</div></div>
          <div class="kpi"><div class="top">Khách trả dư chưa trừ</div><div class="v">${U.money(over)}</div></div>
        </div>
        <div class="grid2">
          <div class="card"><div class="card-h"><h3>Còn phải thu theo tháng phát sinh</h3></div><div class="card-b">${mk.length ? barChart(mk, [{ name: 'Cước chưa thu', color: 'var(--rev)', values: mk.map(m => mm[m].rr) }, { name: 'Chi hộ chưa thu', color: 'var(--chiho)', values: mk.map(m => mm[m].cr) }], { profit: false }) : '<div class="empty">Chưa có công nợ</div>'}</div></div>
          <div class="card" style="overflow:auto"><div class="card-h"><h3>Tổng hợp theo tháng</h3></div><div class="card-b"><table class="grid"><thead><tr><th class="nosort">Tháng</th><th class="num nosort">Cước (gồm VAT)</th><th class="num nosort">Cước còn nợ</th><th class="num nosort">Chi hộ</th><th class="num nosort">Chi hộ còn nợ</th></tr></thead><tbody>
            ${mk.slice().reverse().map(m => `<tr data-m="${m}" style="cursor:pointer"><td class="code">${mL(m)}</td><td class="num">${U.money(mm[m].rd)}</td><td class="num ${mm[m].rr ? 'neg' : ''}">${U.money(mm[m].rr)}</td><td class="num">${U.money(mm[m].cd)}</td><td class="num ${mm[m].cr ? 'neg' : ''}">${U.money(mm[m].cr)}</td></tr>`).join('') || '<tr><td colspan="5"><div class="empty">Chưa có dữ liệu</div></td></tr>'}</tbody></table></div></div>
        </div>
        <div class="card" style="overflow:auto"><div class="toolbar" style="flex-wrap:wrap;gap:8px">
          ${sel('fc', [['', 'Tất cả khách']].concat(custs.map(c => [c.id, c.name])), st.cust)}
          ${sel('fm', [['', 'Tất cả tháng']].concat(months.slice().reverse().map(m => [m, 'Tháng ' + mL(m).slice(1)])), st.month)}
          ${sel('fs', [['open', 'Chưa thanh toán xong'], ['paid', 'Đã thanh toán'], ['all', 'Tất cả']], st.status)}
          <div class="seg"><button data-v="inv" class="${st.view === 'inv' ? 'on' : ''}">Theo hóa đơn</button><button data-v="item" class="${st.view === 'item' ? 'on' : ''}">Chi tiết từng cont</button></div></div>
          <div class="card-b" id="rtab">${st.view === 'inv' ? `<table class="grid"><thead><tr><th class="nosort">Tháng</th><th class="nosort">Khách</th><th class="nosort">Số HĐ</th><th class="num nosort">Số cont</th><th class="num nosort">Cước (gồm VAT)</th><th class="num nosort">Cước còn nợ</th><th class="num nosort">Chi hộ</th><th class="num nosort">Chi hộ còn nợ</th><th class="nosort">Trạng thái</th><th class="nosort"></th></tr></thead><tbody>
            ${gl.map(g => `<tr><td>${mL(g.month)}</td><td class="code">${esc(Store.label('customer', g.customer))}</td><td>${g.inv ? esc(g.inv) : '<span class="muted">chưa có số</span>'}</td><td class="num">${g.conts.size}</td><td class="num">${U.money(g.rev[0])}</td><td class="num ${g.rev[2] ? 'neg' : ''}">${U.money(g.rev[2])}</td><td class="num">${U.money(g.ch[0])}</td><td class="num ${g.ch[2] ? 'neg' : ''}">${U.money(g.ch[2])}</td><td>${chip(gst(g))}</td><td style="text-align:right">${g.rev[2] + g.ch[2] > 0 ? `<button class="btn sm ok" data-payg="${esc(g.k)}">Thu tiền</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="10"><div class="empty">Không có hóa đơn phù hợp</div></td></tr>'}</tbody>
            <tfoot><tr><td colspan="4">Tổng</td><td class="num">${U.money(S(gl, g => g.rev[0]))}</td><td class="num">${U.money(S(gl, g => g.rev[2]))}</td><td class="num">${U.money(S(gl, g => g.ch[0]))}</td><td class="num">${U.money(S(gl, g => g.ch[2]))}</td><td colspan="2"></td></tr></tfoot></table>`
            : `<table class="grid"><thead><tr><th class="nosort">Ngày</th><th class="nosort">Khách</th><th class="nosort">Số HĐ</th><th class="nosort">Container</th><th class="nosort">Loại</th><th class="num nosort">Phải thu</th><th class="num nosort">Đã thu</th><th class="num nosort">Còn nợ</th><th class="nosort">Trạng thái</th></tr></thead><tbody>
            ${shown.slice().reverse().map(x => `<tr onclick="location.hash='#/m/${x.t}?id=${x.id}'"><td>${U.date(x.date)}</td><td class="code">${esc(Store.label('customer', x.customer))}</td><td>${esc(x.inv)}</td><td>${esc(contOf(x))}</td><td>${x.t === 'revenue' ? 'Cước' : 'Chi hộ' + (x.rec.kind && x.rec.kind !== 'Nâng + hạ' ? ' · ' + esc(x.rec.kind) : '')}</td><td class="num">${U.money(x.due)}</td><td class="num">${U.money(x.paid)}</td><td class="num ${x.remain ? 'neg' : ''}">${U.money(x.remain)}</td><td>${chip(x.status)}</td></tr>`).join('') || '<tr><td colspan="9"><div class="empty">Không có khoản phù hợp</div></td></tr>'}</tbody>
            <tfoot><tr><td colspan="5">Tổng</td><td class="num">${U.money(S(shown, x => x.due))}</td><td class="num">${U.money(S(shown, x => x.paid))}</td><td class="num">${U.money(S(shown, x => x.remain))}</td><td></td></tr></tfoot></table>`}</div></div>
        <div class="card" style="overflow:auto"><div class="card-h"><h3>Các lần khách thanh toán</h3><span class="grow"></span><a href="#/m/customer_payment">Xem tất cả</a></div><div class="card-b"><table class="grid"><thead><tr><th class="nosort">Ngày</th><th class="nosort">Mã</th><th class="nosort">Khách</th><th class="num nosort">Số tiền</th><th class="nosort">Đã trừ vào</th><th class="num nosort">Dư chưa trừ</th><th class="nosort"></th></tr></thead><tbody>
          ${pays.slice(0, 30).map(p => `<tr><td>${U.date(p.date)}</td><td class="code">${esc(p.code)}</td><td>${esc(Store.label('customer', p.customer_id))}</td><td class="num">${U.money(p.amount)}</td><td style="white-space:normal;min-width:220px"><small>${esc(M.customer_payment.fields.find(f => f.k === 'applied').virtual(p))}</small></td><td class="num">${U.money((RC.payInfo[p.id] || {}).left)}</td><td style="text-align:right"><button class="btn sm danger" data-rmp="${p.id}">Xoá</button></td></tr>`).join('') || '<tr><td colspan="7"><div class="empty">Chưa ghi nhận thanh toán nào</div></td></tr>'}</tbody></table></div></div></div>`;
      $('#fc', el).onchange = e => { st.cust = e.target.value; redraw(); };
      $('#fm', el).onchange = e => { st.month = e.target.value; redraw(); };
      $('#fs', el).onchange = e => { st.status = e.target.value; redraw(); };
      $$('[data-v]', el).forEach(b => b.onclick = () => { st.view = b.dataset.v; redraw(); });
      $$('[data-m]', el).forEach(r => r.onclick = () => { st.month = r.dataset.m; st.status = 'all'; redraw(); });
      $('#px', el).onclick = () => exportTable($('#rtab table', el), 'cong_no_' + (st.month || 'tat_ca'));
      $('#pay', el).onclick = () => payDialog(st.cust, null, redraw);
      $$('[data-payg]', el).forEach(b => b.onclick = () => { const g = groups.get(b.dataset.payg); payDialog(g.customer, g.k, redraw); });
      $$('[data-rmp]', el).forEach(b => b.onclick = () => { if (!confirm('Xoá lần thanh toán này? Các hóa đơn đã trừ sẽ quay lại "chưa thanh toán". (Vào Thùng rác, khôi phục được)')) return; { const old = Store.get('customer_payment', b.dataset.rmp); Store.remove('customer_payment', b.dataset.rmp); syncInvoices(old.customer_id); } toast('Đã xoá'); redraw(); });
    },

    // Nhập "Bảng tổng hợp tháng" (Excel) -> đơn hàng, doanh thu, chi hộ nâng/hạ, chi phí tháng
    importMonth(el) {
      if (needPrice(el, 'Nhập bảng tổng hợp tháng (Excel)')) return;
      const I = window.TMG_Import, st = PAGES._im = PAGES._im || { parsed: null, file: '', vat: '8%', done: null, busy: false };
      const redraw = () => PAGES.importMonth(el), rate = TMG_vatRate(st.vat);
      const ck = (got, want) => want == null ? '' : got === want ? chip('Khớp TOTAL', 'ok') : chip('Lệch ' + U.money(got - want), 'warn');
      const mLabel = ym => 'Tháng ' + +ym.slice(5) + '/' + ym.slice(0, 4);
      const bs = I.batches();
      // Xe cho các dòng không ghi số xe: chọn trong các xe có trong file / đã có trong TMG (mặc định 50E-661.41 nếu có)
      const trips = st.parsed ? st.parsed.flatMap(p => p.trips) : [], noPlate = trips.filter(t => !t.plate).length;
      const pk = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), plates = [];
      trips.map(t => t.plate).concat(Store.all('vehicle').map(v => v.plate)).forEach(pl => { if (pl && !plates.some(x => pk(x) === pk(pl))) plates.push(pl); });
      if (noPlate && st.fb == null) st.fb = plates.find(pl => pk(pl) === '50E66141') || plates[0] || '';
      el.innerHTML = head('Nhập bảng tổng hợp tháng', 'Đọc file Excel "Bảng tổng hợp tháng" (mỗi sheet một tháng: danh sách container + các khoản chi phí (1)…(9) cuối bảng) và đưa vào TMG.') + `<div class="stack">
        ${isFinal() ? '' : '<div class="card"><div class="card-b muted">Chỉ Quản trị viên được nhập bảng tổng hợp (vì dữ liệu nhập vào được tính là đã duyệt / đã chi).</div></div>'}
        <div class="card" ${isFinal() ? '' : 'hidden'}><div class="card-h"><h3>1. Chọn file</h3></div><div class="card-b">
          <div class="form-grid"><div class="field"><label>File Excel (.xlsx)</label><input type="file" id="imf" accept=".xlsx"></div>
          <div class="field"><label>Cột "CƯỚC (gồm VAT)" đang tính VAT</label><select id="imv">${['8%', '10%', '5%', 'Không chịu thuế'].map(v => `<option ${v === st.vat ? 'selected' : ''}>${v}</option>`).join('')}</select></div></div>
          <div class="hint">Mỗi dòng container → <b>Đơn hàng</b> (đã hoàn thành) + <b>Doanh thu cước</b> (gồm VAT, kèm số hóa đơn) · Phí nâng/hạ + cược → mục <b>Chi hộ</b> (khách trả lại; không tính vào doanh thu / lãi) · Dòng ghi "ĐÃ THANH TOÁN" → tự ghi <b>Khách thanh toán</b> cho hóa đơn đó · Các khoản (1)…(9) → <b>Chi phí vận hành</b> của tháng, phân bổ cho các xe theo số chuyến. Xe, khách, địa điểm chưa có sẽ được tạo mới. Dòng đã nhập trước sẽ tự bỏ qua.</div>
        </div></div>
        ${st.parsed ? `<div class="card" style="overflow:auto"><div class="card-h"><h3>2. Kiểm tra trước khi nhập — ${esc(st.file)}</h3></div><div class="card-b">
          <table class="grid"><thead><tr><th class="nosort"></th><th class="nosort">Sheet</th><th class="nosort">Tháng</th><th class="num nosort">Số cont</th><th class="nosort">Cước gồm VAT</th><th class="nosort">Nâng / hạ chi hộ</th><th class="num nosort">Chi phí tháng</th><th class="num nosort">Lãi ước tính</th><th class="nosort">Cảnh báo</th></tr></thead><tbody>
          ${st.parsed.map((p, i) => { const ex = I.existing(p), rev = p.trips.reduce((s, t) => s + (rate && Store.revBasis() === 'Trước VAT' ? Math.round(t.freight / (1 + rate)) : t.freight), 0); return `<tr>
            <td><input type="checkbox" data-pi="${i}" ${ex < p.trips.length ? 'checked' : ''}></td><td class="code">${esc(p.name)}</td><td>${mLabel(p.ym)}</td>
            <td class="num">${p.trips.length}${ex ? `<br><small class="muted">đã có ${ex}</small>` : ''}</td>
            <td>${U.money(p.got.freight)} ${ck(p.got.freight, p.total && p.total.freight)}</td><td>${U.money(p.got.lolo)} ${ck(p.got.lolo, p.total && p.total.lolo)}</td>
            <td class="num">${U.money(p.got.cost)}<br><small class="muted">${p.costs.filter(c => c.amount > 0).length} khoản</small></td>
            <td class="num ${rev - p.got.cost < 0 ? 'neg' : ''}">${U.money(rev - p.got.cost)}</td>
            <td style="white-space:normal;min-width:220px">${p.warn.length ? `<details><summary>${chip(p.warn.length + ' cảnh báo', 'warn')}</summary><small>${p.warn.map(esc).join('<br>')}</small></details>` : chip('Không có', 'ok')}</td></tr>`; }).join('')}
          </tbody></table>
          ${noPlate ? `<div class="field" style="max-width:420px;margin-top:12px"><label>Dòng thiếu số xe (${noPlate} container) gán cho xe</label><select id="imfb"><option value="">— Để trống, bổ sung sau —</option>${plates.map(pl => `<option ${pl === st.fb ? 'selected' : ''}>${esc(pl)}</option>`).join('')}</select></div>` : ''}
          <p class="muted" style="margin:10px 0">"Lãi ước tính" = cước (${esc(Store.revBasis().toLowerCase())}) − chi phí tháng. Phí nâng/hạ là chi hộ nên không tính vào lãi. Đổi cách tính doanh thu tại Thiết lập công ty.</p>
          <button class="btn primary" id="imgo" ${st.busy ? 'disabled' : ''}>${ic('check')} Nhập các tháng đã chọn</button> <button class="btn" id="imx">Huỷ</button>
        </div></div>` : ''}
        ${st.done ? `<div class="card"><div class="card-h"><h3>Đã nhập xong</h3></div><div class="card-b">
          ${st.done.map(r => `<div style="margin-bottom:8px"><b>${mLabel(r.ym)}</b> (${esc(r.sheet)}): ${r.trips} container${r.skipped ? `, bỏ qua ${r.skipped} đã có` : ''} · cước (gồm VAT) ${U.money(r.revenue)} đ · chi hộ ${U.money(r.lolo)} đ · chi phí tháng ${U.money(r.costs)} đ${r.paid ? ` · khách đã thanh toán ${U.money(r.paid)} đ` : ''}
            <br><small class="muted">Tạo mới: ${Object.entries(r.created).filter(([, n]) => n).map(([c, n]) => `${esc(M[c] ? M[c].title : c)} ${n}`).join(', ') || 'không có'}</small></div>`).join('')}
          <a class="btn primary" href="#/p/receivable">Công nợ & thanh toán</a> <a class="btn" href="#/p/rpt_month">Doanh thu - chi phí theo tháng</a> <a class="btn" href="#/p/rpt_vehicle">Lãi lỗ theo đầu xe</a>
        </div></div>` : ''}
        <div class="card" style="overflow:auto"><div class="card-h"><h3>Các tháng đã nhập từ bảng tổng hợp</h3></div><div class="card-b">
          <table class="grid"><thead><tr><th class="nosort">Tháng</th><th class="nosort">Số bản ghi</th><th class="nosort">Lúc nhập</th><th class="nosort"></th></tr></thead><tbody>
          ${bs.map(b => `<tr><td class="code">${mLabel(b.ym)}</td><td>${Object.entries(b.counts).map(([c, n]) => `${esc(M[c].title)} ${n}`).join(' · ')}</td><td>${U.date(b.at)}</td><td style="text-align:right">${isFinal() ? `<button class="btn sm danger" data-undo="${esc(b.batch)}">Gỡ đợt nhập</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="4"><div class="empty">Chưa nhập tháng nào</div></td></tr>'}
          </tbody></table><div class="hint">"Gỡ đợt nhập" chuyển đơn hàng, doanh thu, chi hộ, thanh toán từ file, chi phí của tháng đó vào Thùng rác (khôi phục được). Xe, khách hàng, địa điểm đã tạo được giữ lại.</div></div></div></div>`;
      $('#imv', el).onchange = e => { st.vat = e.target.value; if (st.parsed) redraw(); };
      $('#imf', el).onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const sheets = await I.readXlsx(await f.arrayBuffer());
          const parsed = sheets.map(I.parseSheet).filter(p => p && (p.trips.length || p.costs.length));
          if (!parsed.length) { alert('Không tìm thấy bảng tổng hợp trong file (cần có dòng tiêu đề chứa "Số Container").'); return; }
          Object.assign(st, { parsed, file: f.name, done: null, fb: null }); redraw();
        } catch (err) { alert('Không đọc được file: ' + err.message); }
      };
      if (st.parsed) {
        $('#imx', el).onclick = () => { st.parsed = null; redraw(); };
        if ($('#imfb', el)) $('#imfb', el).onchange = e => { st.fb = e.target.value; };
        $('#imgo', el).onclick = async () => {
          const pick = $$('[data-pi]', el).filter(c => c.checked).map(c => st.parsed[+c.dataset.pi]);
          if (!pick.length) { alert('Chưa chọn tháng nào'); return; }
          if (!confirm(`Nhập ${pick.length} tháng (${pick.map(p => mLabel(p.ym)).join(', ')}) vào TMG?`)) return;
          st.busy = true; redraw(); const done = [];
          try { for (const p of pick) done.push(await I.apply(p, { vat: st.vat, fallbackPlate: noPlate ? st.fb : '' })); toast('Đã nhập ' + done.length + ' tháng'); }
          catch (err) { alert('Lỗi khi nhập: ' + err.message + (done.length ? `\nĐã nhập xong: ${done.map(r => mLabel(r.ym)).join(', ')}` : '')); }
          Object.assign(st, { busy: false, parsed: null, done }); redraw();
        };
      }
      $$('[data-undo]', el).forEach(b => b.onclick = () => {
        if (!confirm('Gỡ toàn bộ dữ liệu đã nhập của ' + mLabel(b.dataset.undo.slice(3)) + '? (chuyển vào Thùng rác, khôi phục được)')) return;
        toast('Đã chuyển ' + I.undo(b.dataset.undo) + ' bản ghi vào Thùng rác'); st.done = null; redraw();
      });
    },

    // Nhập nhanh nhiều container một lần (gõ hoặc dán từ Excel) -> đơn hàng hoàn thành + doanh thu + chi hộ
    quickOrders(el) {
      if (needPrice(el, 'Nhập nhanh container')) return;
      const st = PAGES._qo = PAGES._qo || { cust: '', vat: '8%', plate: '', date: U.today(), pick: '', drop: '', freight: '', rows: [] };
      const COLS = [
        ['cont', 'Số container *', 'w'], ['booking', 'Booking', 'w'], ['plate', 'Số xe', ''], ['date', 'Ngày (dd/mm/yyyy)', ''], ['size', 'Cont', 'sel'], ['move', 'X/N/Rỗng', 'sel'],
        ['pick', 'Cảng nâng', 'w'], ['place', 'Đóng / rút hàng', 'w'], ['drop', 'Cảng hạ', 'w'],
        ['freight', 'Cước (chưa VAT)', 'm'], ['anchor', 'Neo cont', 'm'], ['storage', 'Lưu bãi', 'm'],
        ['lift', 'Phí nâng', 'm'], ['lift_inv', 'Số HĐ nâng', ''], ['dropf', 'Phí hạ', 'm'], ['drop_inv', 'Số HĐ hạ', ''], ['note', 'Ghi chú', 'w']
      ];
      const SEL = { size: ['', "20'", "40'", "45'"], move: ['', 'Xuất', 'Nhập', 'Rỗng', 'Nội địa'] };
      const blank = () => ({});
      if (!st.rows.length) st.rows = Array.from({ length: 10 }, blank);
      const plates = Store.all('vehicle').map(v => v.plate).filter(Boolean), locs = Store.all('location').map(l => l.name).filter(Boolean);
      const toISO = v => {
        v = String(v || '').trim(); if (!v) return '';
        if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
        if (/^\d{5}(\.\d+)?$/.test(v)) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+v) * 864e5); return d.toISOString().slice(0, 10); }
        const m = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/.exec(v); if (!m) return null;
        const y = m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : st.date.slice(0, 4);
        return `${y}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
      };
      const sizeOf = v => { v = String(v || ''); return /45/.test(v) ? "45'" : /40/.test(v) ? "40'" : /20/.test(v) ? "20'" : ''; };
      const moveOf = v => { const n = norm(v); return !n ? '' : /^x/.test(n) ? 'Xuất' : /^n(h|$)/.test(n) ? 'Nhập' : /rong|^r/.test(n) ? 'Rỗng' : /noi/.test(n) ? 'Nội địa' : ''; };
      const cellHTML = (r, i, [k, , cls]) => cls === 'sel' ? `<select data-r="${i}" data-k="${k}">${SEL[k].map(o => `<option ${o === (r[k] || '') ? 'selected' : ''}>${o}</option>`).join('')}</select>`
        : `<input data-r="${i}" data-k="${k}" class="${cls}" value="${esc(cls === 'm' && r[k] ? U.money(r[k]) : r[k] || '')}" ${k === 'plate' ? 'list="qo-pl"' : ['pick', 'drop'].includes(k) ? 'list="qo-loc"' : ''} autocomplete="off">`;
      const draw = () => {
        const custs = Store.all('customer').slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'vi'));
        el.innerHTML = head('Nhập nhanh container', 'Mỗi dòng là 1 container. Gõ trực tiếp hoặc copy các cột từ Excel rồi dán (Ctrl + V) vào ô đầu tiên. Lưu xong: đơn hàng "Hoàn thành", doanh thu cước và chi hộ nâng/hạ được tạo tự động; cuối tháng vào Bảng kê để xuất file gửi khách.') + `
          <div class="card"><div class="card-b"><div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
            <div class="field"><label>Khách hàng <span class="req">*</span></label><select id="qc"><option value="">— Chọn khách —</option>${custs.map(c => `<option value="${c.id}" ${c.id === st.cust ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
            <div class="field"><label>VAT cước</label><select id="qv">${['8%', '10%', '5%', '0%', 'Không chịu thuế'].map(v => `<option ${v === st.vat ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
            <div class="field"><label>Xe mặc định</label><input id="qp" list="qo-pl" value="${esc(st.plate)}" placeholder="Dòng không ghi số xe"></div>
            <div class="field"><label>Ngày mặc định</label><input id="qd" type="date" value="${esc(st.date)}"></div>
            <div class="field"><label>Cảng nâng mặc định</label><input id="qpk" list="qo-loc" value="${esc(st.pick)}"></div>
            <div class="field"><label>Cảng hạ mặc định</label><input id="qdr" list="qo-loc" value="${esc(st.drop)}"></div>
            <div class="field"><label>Cước mặc định (chưa VAT)</label><input id="qf" data-money value="${st.freight ? U.money(st.freight) : ''}"></div>
          </div></div></div>
          <div class="card list-card"><div class="tbl-wrap" style="max-height:62vh"><table class="qgrid" id="qg"><thead>
            <tr><th rowspan="2">#</th><th colspan="6" class="grp">Container</th><th colspan="3" class="grp">Tuyến đường</th><th colspan="3" class="grp">Cước – doanh thu (chưa VAT)</th><th colspan="4" class="grp">Chi hộ (gồm VAT)</th><th rowspan="2">Ghi chú</th><th rowspan="2"></th></tr>
            <tr>${COLS.slice(0, -1).map(c => `<th>${c[1]}</th>`).join('')}</tr></thead>
            <tbody>${st.rows.map((r, i) => `<tr class="${r._bad ? 'bad' : r._dup ? 'dup' : ''}" title="${esc(r._bad || r._dup || '')}"><td class="n">${i + 1}</td>${COLS.map(c => `<td>${cellHTML(r, i, c)}</td>`).join('')}<td class="x"><button data-del="${i}" title="Xoá dòng">${ic('x')}</button></td></tr>`).join('')}</tbody>
            <tfoot><tr><td colspan="10" id="qsum" style="text-align:left"></td><td id="qs_f"></td><td></td><td></td><td id="qs_l"></td><td></td><td id="qs_d"></td><td colspan="3"></td></tr></tfoot></table></div>
            <div class="foot"><button class="btn sm" id="qadd">${ic('plus')} Thêm 10 dòng</button><button class="btn sm ghost" id="qclr">${ic('trash')} Xoá hết</button><div class="grow"></div><span id="qmsg" class="muted"></span>
              <button class="btn primary" id="qsave">${ic('check')} Lưu các container</button></div></div>
          <datalist id="qo-pl">${plates.map(p => `<option value="${esc(p)}">`).join('')}</datalist><datalist id="qo-loc">${locs.map(p => `<option value="${esc(p)}">`).join('')}</datalist>`;
        bind(); sums();
      };
      const sums = () => {
        const used = st.rows.filter(r => String(r.cont || '').trim());
        const s = k => used.reduce((a, r) => a + U.num(r[k] || (k === 'freight' ? st.freight : 0)), 0);
        $('#qsum', el).textContent = `${used.length} container`; $('#qs_f', el).textContent = U.money(s('freight')); $('#qs_l', el).textContent = U.money(s('lift')); $('#qs_d', el).textContent = U.money(s('dropf'));
      };
      const bind = () => {
        const hdr = { qc: 'cust', qv: 'vat', qp: 'plate', qd: 'date', qpk: 'pick', qdr: 'drop' };
        Object.entries(hdr).forEach(([id, k]) => { const i = $('#' + id, el); i.onchange = i.oninput = () => { st[k] = i.value; }; });
        const qf = $('#qf', el); qf.oninput = () => { const n = U.num(qf.value); st.freight = qf.value ? n : ''; qf.value = qf.value ? U.money(n) : ''; sums(); };
        $$('#qg [data-k]', el).forEach(inp => {
          const r = +inp.dataset.r, k = inp.dataset.k, isM = inp.classList.contains('m');
          const set = () => { st.rows[r][k] = isM ? (inp.value ? U.num(inp.value) : '') : inp.value; delete st.rows[r]._bad; delete st.rows[r]._dup; if (isM && inp.value) inp.value = U.money(U.num(inp.value)); sums(); };
          inp.oninput = inp.onchange = set;
          inp.onpaste = e => {
            const txt = (e.clipboardData || window.clipboardData).getData('text'); if (!/[\t\n]/.test(txt)) return;
            e.preventDefault();
            const lines = txt.replace(/\r/g, '').replace(/\n+$/, '').split('\n'), c0 = COLS.findIndex(c => c[0] === k);
            while (st.rows.length < r + lines.length) st.rows.push(blank());
            lines.forEach((ln, j) => ln.split('\t').forEach((v, q) => {
              const col = COLS[c0 + q]; if (!col) return; v = v.trim();
              st.rows[r + j][col[0]] = col[2] === 'm' ? (v ? U.num(v) : '') : col[0] === 'size' ? sizeOf(v) : col[0] === 'move' ? moveOf(v) : v;
            }));
            toast(`Đã dán ${lines.length} dòng`); draw();
          };
          inp.onkeydown = e => { // Enter: xuống dòng dưới, cùng cột
            if (e.key !== 'Enter') return; e.preventDefault();
            if (r + 1 >= st.rows.length) { st.rows.push(blank()); draw(); }
            const nx = $(`#qg [data-r="${r + 1}"][data-k="${k}"]`, el); nx && nx.focus();
          };
        });
        $$('[data-del]', el).forEach(b => b.onclick = () => { st.rows.splice(+b.dataset.del, 1); if (!st.rows.length) st.rows.push(blank()); draw(); });
        $('#qadd', el).onclick = () => { for (let i = 0; i < 10; i++) st.rows.push(blank()); draw(); };
        $('#qclr', el).onclick = () => { if (confirm('Xoá hết các dòng đang nhập (chưa lưu)?')) { st.rows = []; draw(); } };
        $('#qsave', el).onclick = save;
      };
      const save = async () => {
        if (!st.cust) return alert('Chọn khách hàng trước.');
        const vmap = new Map(Store.all('vehicle').map(v => [TMG_BK.plateKey(v.plate), v.id]));
        const used = st.rows.filter(r => String(r.cont || '').trim());
        if (!used.length) return alert('Chưa có container nào.');
        const have = new Set(Store.all('order').map(o => `${o.customer_id}|${String(o.order_no || '').toUpperCase()}|${o.drop_date || o.pickup_date || ''}`));
        const seen = new Set(); let bad = 0, dup = 0;
        const ok = used.map(r => {
          delete r._bad; delete r._dup;
          const date = toISO(r.date) ?? null, d = date || st.date, plate = r.plate || st.plate, vid = vmap.get(TMG_BK.plateKey(plate));
          if (date === null) { r._bad = 'Ngày không đọc được: ' + r.date; bad++; return null; }
          if (!plate) { r._bad = 'Chưa có số xe (ghi số xe hoặc chọn Xe mặc định)'; bad++; return null; }
          if (!vid) { r._bad = 'Không tìm thấy xe ' + plate + ' trong danh mục Xe'; bad++; return null; }
          const key = `${st.cust}|${String(r.cont).trim().toUpperCase()}|${d}`;
          if (have.has(key) || seen.has(key)) { r._dup = 'Đã có đơn cùng container, cùng ngày — bỏ qua'; dup++; return null; }
          seen.add(key); return { r, d, vid };
        }).filter(Boolean);
        if (bad) { draw(); return alert(`${bad} dòng có lỗi (tô đỏ, rê chuột vào dòng để xem lý do). Sửa rồi bấm Lưu lại.`); }
        if (!ok.length) { draw(); return alert('Tất cả container đã có trong hệ thống (tô vàng).'); }
        if (!confirm(`Lưu ${ok.length} container cho ${Store.label('customer', st.cust)}?${dup ? `\n(${dup} dòng trùng sẽ bỏ qua)` : ''}`)) return;
        const lmap = new Map(Store.all('location').map(l => [TMG_BK.nameKey(l.name), l.id]));
        const loc = name => { name = String(name || '').trim(); if (!name) return ''; const k = TMG_BK.nameKey(name); if (!lmap.has(k)) lmap.set(k, Store.insert('location', { code: Store.nextCode('location', 'DD'), name, type: /cảng|icd|depot|cát lái|tân cảng|sotrans|solog|sowatco|bãi/i.test(name) ? 'Cảng' : 'Khác' }).id); return lmap.get(k); };
        const codes = await Store.codes('order', 'DH', ok.length); let rv = 0, ch = 0;
        ok.forEach(({ r, d, vid }, i) => {
          const v = Store.get('vehicle', vid) || {}, freight = r.freight !== '' && r.freight != null ? U.num(r.freight) : U.num(st.freight);
          const o = applyCalc(M.order, { code: codes[i], status: 'Hoàn thành', order_no: String(r.cont).trim().toUpperCase(), customer_id: st.cust, vehicle_id: vid, driver_id: v.driver_id || '', booking: String(r.booking || '').trim(), cont_size: r.size || '', move_type: r.move || '',
            pickup_location: loc(r.pick || st.pick), stuff_place: r.place || '', drop_location: loc(r.drop || st.drop), pickup_date: d, drop_date: d,
            freight, anchor_fee: U.num(r.anchor), storage_fee: U.num(r.storage), extra_fee: 0, vat: st.vat, lift_fee: U.num(r.lift), lift_inv: r.lift_inv || '', drop_fee: U.num(r.dropf), drop_inv: r.drop_inv || '', deposit: 0, note: r.note || '' });
          const saved = Store.insert('order', o); TMG_BK.absorbQuick(saved); const s = TMG_BK.syncOrder(Store.get('order', saved.id));
          if (s.revenue) rv++; if (s.chiho) ch++;
        });
        const ym = (ok[0].d || U.today()).slice(0, 7), cust = st.cust;
        st.rows = st.rows.filter(r => r._dup); if (!st.rows.length) st.rows = Array.from({ length: 10 }, blank);
        draw();
        $('#qmsg', el).innerHTML = `Đã lưu <b>${ok.length}</b> container · ${rv} doanh thu · ${ch} chi hộ. <a href="#" id="qbk">Tạo bảng kê cho khách này</a>`;
        $('#qbk', el).onclick = e => { e.preventDefault(); buildInvoiceDialog(null, { customer_id: cust, ym }); };
        toast(`Đã lưu ${ok.length} container`);
      };
      draw();
    },

    settings(el) {
      const s = Store.settings();
      el.innerHTML = head('Thiết lập công ty') + `<form class="card" id="sf" style="max-width:760px"><div class="card-b"><div class="form-grid">
        ${[['company', 'Tên công ty'], ['company_en', 'Tên tiếng Anh ở đầu bảng kê (để trống = tên công ty)'], ['tax_code', 'Mã số thuế'], ['address', 'Địa chỉ'], ['phone', 'Điện thoại (VD: 0900 000 000 (Ms. A))'], ['email', 'Email'], ['bank', 'Tài khoản nhận tiền cước (VD: 0123456789 Tại Ngân hàng A)'],
          ['chiho_payee', 'Người thụ hưởng tiền chi hộ (để trống = tên công ty)'], ['chiho_bank', 'Tài khoản nhận tiền chi hộ (để trống = tài khoản cước)']].map(([k, l]) => `<div class="field"><label>${l}</label><input name="${k}" value="${esc(s[k] || '')}"></div>`).join('')}
        <div class="field"><label>Logo công ty (in trên bảng kê Excel)</label><div class="img-field"><input type="file" accept="image/png,image/jpeg" id="lgf"><input type="hidden" name="logo" value="${esc(s.logo || '')}"><img id="lgp" alt="" style="max-height:64px;${s.logo ? '' : 'display:none'}" src="${esc(s.logo || '')}">${s.logo ? '<a id="lgx">Xoá logo</a>' : ''}</div></div>
        <div class="field"><label>Giá dầu tham chiếu (đ/lít)</label><input name="fuel_price" type="number" value="${esc(s.fuel_price || '')}"></div>
        <div class="field"><label>Nhắc thu lại tiền cược sau (ngày)</label><input name="deposit_days" type="number" min="0" step="1" placeholder="10" value="${esc(s.deposit_days ?? '')}"><div class="hint">Quá số ngày này khách chưa trả thì hiện ở Kiểm tra thất thoát và chuông thông báo. Để trống = 10 ngày.</div></div>
        <div class="field"><label>Nhắc xuất hoá đơn sau (ngày)</label><input name="invoice_days" type="number" min="0" step="1" placeholder="15" value="${esc(s.invoice_days ?? '')}"><div class="hint">Để trống = 15 ngày. Hạn trả tiền cước thì đặt riêng từng khách, ở hồ sơ khách hàng.</div></div>
        <div class="field"><label>Tiền dầu trong báo cáo lãi lỗ</label><select name="fuel_basis">${['Ước tính theo chuyến', 'Theo phiếu đổ dầu'].map(v => `<option ${(s.fuel_basis || 'Ước tính theo chuyến') === v ? 'selected' : ''}>${v}</option>`).join('')}</select><div class="hint">Ước tính: số lít bạn tính trên đơn, chưa nhập thì km × định mức xe. Chênh lệch với dầu thực đổ xem ở Theo dõi dầu.</div></div>
        <div class="field"><label>Doanh thu tính theo</label><select name="rev_basis">${['Gồm VAT', 'Trước VAT'].map(v => `<option ${(s.rev_basis || 'Gồm VAT') === v ? 'selected' : ''}>${v}</option>`).join('')}</select><div class="hint">Áp dụng cho Tổng quan, báo cáo lãi lỗ, biểu đồ. Phí nâng/hạ chi hộ không bao giờ tính vào doanh thu.</div></div></div>
        <button class="btn primary">${ic('check')} Lưu thiết lập</button></div></form>`;
      $('#lgf', el).onchange = async e => {
        const file = e.target.files[0]; if (!file) return;
        // Giữ PNG (nền trong) nếu ảnh nhỏ; ảnh lớn thì thu nhỏ còn 300px
        const url = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(file); });
        const v = file.size > 150000 || !/png/.test(file.type) ? await U.resizeImage(file, 300) : url;
        $('#sf', el).elements.logo.value = v; const p = $('#lgp', el); p.src = v; p.style.display = '';
      };
      if ($('#lgx', el)) $('#lgx', el).onclick = () => { $('#sf', el).elements.logo.value = ''; $('#lgp', el).style.display = 'none'; };
      $('#sf', el).onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); delete d['']; Store.saveSettings(d); toast('Đã lưu thiết lập'); };
    },

    async backup(el) {
      const kb = n => (n / 1024).toLocaleString('vi-VN', { maximumFractionDigits: 0 }) + ' KB';
      const dlFile = async () => download('tmg_tms_backup_' + U.today() + '.json', await Store.exportJSON(), 'application/json');
      const list = await Store.Backups.list();
      el.innerHTML = head('Sao lưu / Khôi phục dữ liệu', 'Dữ liệu đang lưu trên trình duyệt của máy này.') + `<div class="stack">
        ${Store.isLegacy() ? '<div class="card"><div class="card-b" style="color:var(--bad)"><b>Trình duyệt này không hỗ trợ IndexedDB</b> — đang chạy chế độ dự phòng, không có sao lưu tự động. Hãy tải file sao lưu thường xuyên.</div></div>' : ''}
        <div class="grid2">
          <div class="card"><div class="card-h"><h3>Tải file sao lưu</h3></div><div class="card-b"><p class="muted" style="margin-top:0">Dữ liệu chữ dùng ${kb(Store.usage())}; ảnh chứng từ lưu riêng trong IndexedDB. File tải về gồm cả ảnh.</p><button class="btn primary" id="ex">${ic('dl')} Tải file sao lưu (.json)</button></div></div>
          <div class="card"><div class="card-h"><h3>Khôi phục từ file</h3></div><div class="card-b"><p class="muted" style="margin-top:0">Thay thế dữ liệu hiện tại (tự sao lưu bản hiện tại trước). Nhận cả file của phiên bản cũ.</p><input type="file" accept=".json" id="im"></div></div>
        </div>
        <div class="card"><div class="card-h"><h3>Bản sao lưu tự động trên máy này</h3><span class="grow"></span><button class="btn sm" id="snap">${ic('plus')} Tạo bản sao lưu ngay</button></div>
          <div class="card-b"><p class="muted" style="margin-top:0">Tự lưu 1 bản mỗi ngày (giữ 10 bản) và trước mọi thao tác ghi đè (khôi phục, khởi tạo lại, xoá sạch, nâng cấp dữ liệu).</p>
          <table class="grid"><thead><tr><th class="nosort">Thời điểm</th><th class="nosort">Lý do</th><th class="num nosort">Kích thước</th><th class="nosort"></th></tr></thead><tbody>
          ${list.map(b => `<tr><td>${U.date(b.at)}</td><td>${esc(b.reason)}</td><td class="num">${kb(b.size)}</td><td style="text-align:right"><button class="btn sm" data-dl="${b.id}">${ic('dl')} Tải</button> <button class="btn sm" data-rs="${b.id}">${ic('undo')} Khôi phục</button></td></tr>`).join('') || '<tr><td colspan="4"><div class="empty">Chưa có bản sao lưu</div></td></tr>'}</tbody></table></div></div>
        ${CLOUD ? '<div class="card"><div class="card-b muted">Đang chạy trên máy chủ: khôi phục từ file sẽ <b>gộp</b> dữ liệu trong file lên máy chủ (bản ghi cùng mã bị ghi đè), không xoá bản ghi khác. Các thao tác khởi tạo lại / xoá sạch bị tắt để bảo vệ dữ liệu dùng chung.</div></div>' : ''}
        <div class="card" ${CLOUD ? 'hidden' : ''}><div class="card-h"><h3>Dữ liệu mẫu</h3></div><div class="card-b"><p class="muted" style="margin-top:0">Hai thao tác dưới <b>bắt buộc tải file sao lưu</b> về máy trước khi thực hiện.</p><button class="btn danger" id="rs">Khởi tạo lại dữ liệu mẫu</button> <button class="btn danger" id="clr">Xoá sạch, bắt đầu dữ liệu thật</button></div></div></div>`;
      const reload = () => setTimeout(() => location.reload(), 700);
      $('#ex', el).onclick = dlFile;
      $('#snap', el).onclick = async () => { await Store.Backups.snapshot('Thủ công'); toast('Đã tạo bản sao lưu'); PAGES.backup(el); };
      $$('[data-dl]', el).forEach(a => a.onclick = async () => { const b = await Store.Backups.get(a.dataset.dl); download('tmg_tms_backup_' + b.at.replace(/[:T]/g, '-') + '.json', b.data, 'application/json'); });
      $$('[data-rs]', el).forEach(a => a.onclick = async () => { if (!confirm('Khôi phục dữ liệu về bản sao lưu này? (Bản hiện tại sẽ được sao lưu tự động trước)')) return; try { await Store.restoreBackup(a.dataset.rs); toast('Đã khôi phục'); reload(); } catch (err) { alert('Lỗi: ' + err.message); } });
      $('#im', el).onchange = async e => { const f = e.target.files[0]; if (!f) return; if (!confirm('Thay thế toàn bộ dữ liệu hiện tại bằng file này? (Bản hiện tại sẽ được sao lưu tự động trước)')) return; try { await Store.importJSON(await f.text()); toast('Đã khôi phục'); reload(); } catch (err) { alert('Lỗi: ' + err.message); } };
      $('#rs', el).onclick = async () => { if (!confirm('Tải file sao lưu về máy, sau đó xoá dữ liệu hiện tại và tạo lại dữ liệu mẫu?')) return; await dlFile(); await Store.reset(); Store.clearSession(); reload(); };
      $('#clr', el).onclick = async () => {
        if (!confirm('Tải file sao lưu về máy, sau đó xoá sạch giao dịch, xe, tài xế, khách hàng? (Giữ lại người dùng, vai trò, khoản mục chi phí, chủng loại xe, phòng ban)')) return;
        await dlFile(); await Store.wipe(['admin', 'role', 'cost_category', 'vehicle_group', 'department']); toast('Đã xoá dữ liệu'); reload();
      };
    },

    trash(el) {
      const items = Store.trash().filter(x => !blocked(x.col));
      el.innerHTML = head('Thùng rác', 'Bản ghi bị xoá được giữ ở đây và không tính vào báo cáo. "Xoá vĩnh viễn" không thể hoàn tác.') + `<div class="card" style="overflow:auto"><table class="grid"><thead><tr><th class="nosort">Module</th><th class="nosort">Bản ghi</th><th class="nosort">Xoá lúc</th><th class="nosort">Người xoá</th><th class="nosort"></th></tr></thead><tbody>
        ${items.map(({ col, rec }) => `<tr><td>${esc(M[col] ? M[col].title : col)}</td><td class="code">${esc(titleOf(rec) || rec.id)}</td><td>${U.date(rec._deleted)}</td><td>${esc(rec._deleted_by)}</td><td style="text-align:right"><button class="btn sm" data-r="${col}|${rec.id}">${ic('undo')} Khôi phục</button> <button class="btn sm danger" data-p="${col}|${rec.id}">Xoá vĩnh viễn</button></td></tr>`).join('') || `<tr><td colspan="5"><div class="empty">${ic('trash')}Thùng rác trống</div></td></tr>`}</tbody></table></div>`;
      $$('[data-r]', el).forEach(a => a.onclick = () => { const [c, id] = a.dataset.r.split('|'); Store.restore(c, id); if (c === 'cost_request') AFTER_SAVE.cost_request(Store.get(c, id)); if (c === 'salary_extra') AFTER_SAVE.salary_extra(Store.get(c, id)); if (c === 'order') TMG_BK.backTrips(Store.get(c, id)); toast('Đã khôi phục'); PAGES.trash(el); refreshBell(); });
      $$('[data-p]', el).forEach(a => a.onclick = () => { const [c, id] = a.dataset.p.split('|'); if (confirm('Xoá vĩnh viễn bản ghi này? Không thể hoàn tác (trừ khi khôi phục từ bản sao lưu).')) { Store.purge(c, id); toast('Đã xoá vĩnh viễn'); PAGES.trash(el); } });
    }
  };
  /* ---------- Máy chủ dữ liệu & tài khoản (Supabase) ---------- */
  PAGES.cloud = async (el) => {
    const C = Store.cloud;
    if (!CLOUD) {
      el.innerHTML = head('Máy chủ dữ liệu', 'Đang chạy trên máy: dữ liệu chỉ nằm trên trình duyệt này.') + `<div class="card"><div class="card-b">Để văn phòng và điện thoại tài xế dùng chung dữ liệu: cấu hình <code>js/config.js</code> (địa chỉ + khoá anon Supabase), chạy <code>supabase/setup.sql</code>, rồi mở trang không kèm <code>?local=1</code>.</div></div>`;
      return;
    }
    const st = C.state(); const failed = C.failedList();
    const src = C.localSource(); const isAdmin = session().role === 'admin';
    el.innerHTML = head('Máy chủ dữ liệu', 'Dữ liệu dùng chung giữa văn phòng và App tài xế. Mọi thay đổi được lưu ngay trên máy, rồi tự gửi lên máy chủ (kể cả khi vừa mất mạng).', `<button class="btn primary" id="sn">${ic('refresh')} Đồng bộ ngay</button>`) + `<div class="stack">
      <div class="card"><div class="card-b"><div class="dl">
        <div>Kết nối</div><div>${st.online ? chip('Có mạng', 'ok') : chip('Mất mạng', 'bad')} ${st.realtime === 'SUBSCRIBED' ? chip('Cập nhật tức thời', 'ok') : chip('Cập nhật định kỳ 60 giây', 'warn')}</div>
        <div>Tài khoản</div><div>${esc(st.user || '')} · ${esc(ROLE_LABEL[st.role] || st.role || '')}</div>
        <div>Chờ gửi lên máy chủ</div><div>${st.pending ? chip(st.pending + ' thay đổi', 'warn') : chip('Không có', 'ok')}</div>
        <div>Đồng bộ lần cuối</div><div>${U.date(st.lastSync) || '—'}</div>
        ${st.error ? `<div>Lỗi gần nhất</div><div style="color:var(--bad)">${esc(st.error)}</div>` : ''}
      </div></div></div>
      ${failed.length ? `<div class="card"><div class="card-h"><h3>Thay đổi bị máy chủ từ chối</h3></div><div class="card-b"><table class="grid"><thead><tr><th class="nosort">Lúc</th><th class="nosort">Module</th><th class="nosort">Lý do</th></tr></thead><tbody>${failed.slice().reverse().map(f => `<tr><td>${U.date(f.at)}</td><td>${esc(M[f.col] ? M[f.col].title : f.col)}</td><td style="white-space:normal">${esc(f.msg)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
      ${isAdmin ? `<div class="card"><div class="card-h"><h3>Đưa dữ liệu từ trình duyệt này lên máy chủ</h3></div><div class="card-b">
        ${src ? `<p class="muted" style="margin-top:0">Trình duyệt này có <b>${src.total.toLocaleString('vi-VN')}</b> bản ghi từ bản chạy trên máy (${Object.entries(src.counts).filter(([, n]) => n).slice(0, 8).map(([c, n]) => `${esc(M[c] ? M[c].title : c)}: ${n}`).join(', ')}…). Bản ghi cùng mã trên máy chủ sẽ bị ghi đè; mật khẩu và PIN dạng chữ <b>không</b> được gửi lên. Dữ liệu trên máy vẫn được giữ nguyên.</p>
          <button class="btn" id="up">${ic('dl', 'style="transform:rotate(180deg)"')} Đưa ${src.total.toLocaleString('vi-VN')} bản ghi lên máy chủ</button> <span id="upst" class="muted"></span>` : '<p class="muted" style="margin:0">Trình duyệt này không có dữ liệu chạy trên máy.</p>'}
      </div></div>` : ''}</div>`;
    $('#sn', el).onclick = async () => { await C.sync(); toast(C.state().error || 'Đã đồng bộ'); PAGES.cloud(el); };
    const up = $('#up', el);
    if (up) up.onclick = async () => {
      if (!confirm(`Đưa ${src.total} bản ghi từ trình duyệt này lên máy chủ dùng chung?`)) return;
      up.disabled = true;
      try { const n = await C.uploadLocal(k => { $('#upst', el).textContent = `Đã xử lý ${k.toLocaleString('vi-VN')}…`; }); toast(`Đã đưa ${n} bản ghi lên máy chủ`); PAGES.cloud(el); }
      catch (e) { alert('Lỗi: ' + e.message); up.disabled = false; }
    };
  };
  PAGES.accounts = async (el) => {
    const C = Store.cloud;
    if (!CLOUD) { location.hash = '#/m/admin'; return; }
    const boss = session().role === 'admin'; // điều vận: chỉ phần tài xế, chỉ cấp mới
    if (!canAcc()) { el.innerHTML = head('Tài khoản đăng nhập') + '<div class="card"><div class="card-b muted">Chỉ quản trị viên được quản lý tài khoản.</div></div>'; return; }
    el.innerHTML = head('Tài khoản đăng nhập') + '<div class="muted">Đang tải…</div>';
    let users, priced = []; try { users = await C.users.list(); if (boss) priced = await C.users.priceUsers(); } catch (e) { el.innerHTML = head('Tài khoản đăng nhập') + `<div class="card"><div class="card-b" style="color:var(--bad)">${esc(e.message)}</div></div>`; return; }
    accIds = new Set(users.map(u => u.driver_id).filter(Boolean)); refreshBell(); const me = session().id; const drivers = Store.all('driver');
    const ts = v => { if (!v) return '—'; const d = new Date(v); return U.date(new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16)); }; // giờ máy chủ (UTC) -> giờ địa phương
    const redraw = () => PAGES.accounts(el);
    const act = async (fn, ok) => { try { await fn(); toast(ok); redraw(); } catch (e) { alert('Lỗi: ' + e.message); } };
    el.innerHTML = head('Tài khoản đăng nhập', 'Tài khoản do máy chủ quản lý. Mật khẩu được mã hoá, không ai xem được — chỉ đặt lại được.', !boss ? `<a class="btn" href="#/m/driver">${ic('users')} Hồ sơ tài xế</a>` : `<button class="btn primary" id="nu">${ic('plus')} Thêm tài khoản văn phòng</button>`) + `<div class="stack">
      ${!boss ? '' : `<div class="card" style="overflow:auto"><div class="card-h"><h3>Văn phòng</h3></div><div class="card-b"><table class="grid"><thead><tr><th class="nosort">Họ tên</th><th class="nosort">Email</th><th class="nosort">Vai trò</th><th class="nosort">Xem doanh thu, nhập cước</th><th class="nosort">Đăng nhập gần nhất</th><th class="nosort"></th></tr></thead><tbody>
        ${users.filter(u => u.role !== 'driver').map(u => `<tr><td class="code">${esc(u.name)}</td><td>${esc(u.email)}</td><td>${chip(ROLE_LABEL[u.role], u.role === 'admin' ? 'info' : '')}</td><td>${u.role === 'dispatcher' ? `<label style="display:flex;gap:8px"><input type="checkbox" data-price="${u.user_id}" ${priced.includes(u.user_id) ? 'checked' : ''}> Cho phép</label>` : 'Có sẵn quyền'}</td><td>${ts(u.last_sign_in_at)}</td><td style="text-align:right"><button class="btn sm" data-pw="${u.user_id}">Đặt lại mật khẩu</button> ${u.user_id === me ? '' : `<button class="btn sm danger" data-rm="${u.user_id}">Xoá</button>`}</td></tr>`).join('')}</tbody></table></div></div>`}
      <div class="card" style="overflow:auto"><div class="card-h"><h3>Tài xế</h3><span class="grow"></span><span class="muted" style="font-size:13px">Tài xế đăng nhập App bằng số điện thoại + mã PIN</span></div><div class="card-b"><table class="grid"><thead><tr><th class="nosort">Tài xế</th><th class="nosort">Số điện thoại</th><th class="nosort">Xe phụ trách</th><th class="nosort">Tài khoản</th><th class="nosort"></th></tr></thead><tbody>
        ${drivers.map(d => { const u = users.find(x => x.driver_id === d.id); return `<tr><td class="code">${esc(d.name)}</td><td>${esc(d.phone)}${u && u.email !== C.driverEmail(d.phone) ? `<br><small style="color:var(--bad)">App vẫn đăng nhập bằng số cũ ${esc(String(u.email).replace(/^tx|@.*$/g, ''))}</small>` : ''}</td><td>${esc(Store.label('vehicle', d.vehicle_id)) || '<span style="color:var(--bad)">Chưa gắn xe, tài xế sẽ không thấy đơn</span>'}</td><td>${u ? chip('Đã cấp', 'ok') + (u.last_sign_in_at ? ` <span class="muted">· ${ts(u.last_sign_in_at)}</span>` : '') : chip('Chưa cấp', 'warn')}</td><td style="text-align:right">${u ? !boss ? '' : `<button class="btn sm" data-pin="${u.user_id}">Đặt lại PIN</button> <button class="btn sm danger" data-rm="${u.user_id}">Thu hồi</button>` : `<button class="btn sm primary" data-give="${d.id}" ${d.phone ? '' : 'disabled title="Chưa có số điện thoại"'}>Cấp tài khoản</button>`}</td></tr>`; }).join('') || '<tr><td colspan="5"><div class="empty">Chưa có tài xế</div></td></tr>'}</tbody></table></div></div></div>`;
    const askPw = (title, label, min, pattern, done) => overlay(`<form class="modal sm" id="pf"><div class="m-h"><h3>${title}</h3><button type="button" class="btn ghost icon" data-close>${ic('x')}</button></div><div class="m-b"><div class="field"><label>${label}</label><input name="p" type="password" minlength="${min}" ${pattern ? `pattern="${pattern}" inputmode="numeric"` : ''} required autocomplete="new-password"></div></div><div class="m-f"><button type="button" class="btn" data-close>Huỷ</button><button class="btn primary">Lưu</button></div></form>`, (layer, close) => { $('#pf', layer).onsubmit = e => { e.preventDefault(); const v = new FormData(e.target).get('p'); close(); done(v); }; });
    $$('[data-price]', el).forEach(b => b.onchange = () => act(() => C.users.setPrice(b.dataset.price, b.checked), b.checked ? 'Đã cấp quyền xem doanh thu và nhập cước (người đó tải lại trang để dùng)' : 'Đã thu hồi quyền (có hiệu lực khi người đó tải lại trang)'));
    $$('[data-pw]', el).forEach(b => b.onclick = () => askPw('Đặt lại mật khẩu', 'Mật khẩu mới (tối thiểu 8 ký tự)', 8, '', v => act(() => C.users.setPassword(b.dataset.pw, v), 'Đã đặt lại mật khẩu')));
    $$('[data-pin]', el).forEach(b => b.onclick = () => askPw('Đặt lại PIN tài xế', 'PIN mới (6–8 chữ số, không dùng 123456, 111111…)', 6, '\\d{6,8}', v => act(() => C.users.setPassword(b.dataset.pin, v), 'Đã đặt lại PIN')));
    $$('[data-rm]', el).forEach(b => b.onclick = () => { if (confirm('Xoá tài khoản này? Người dùng sẽ không đăng nhập được nữa (dữ liệu đã nhập vẫn giữ nguyên).')) act(() => C.users.remove(b.dataset.rm), 'Đã xoá tài khoản'); });
    $$('[data-give]', el).forEach(b => b.onclick = () => { const d = Store.get('driver', b.dataset.give); askPw('Cấp tài khoản cho ' + esc(d.name), `PIN đăng nhập (6–8 chữ số, không dùng 123456, 111111…) — tài xế đăng nhập bằng SĐT ${esc(d.phone)}`, 6, '\\d{6,8}', v => act(async () => { await C.sync(); await C.users.create(C.driverEmail(d.phone), v, d.name, 'driver', d.id); }, 'Đã cấp tài khoản cho ' + d.name)); });
    if (boss) $('#nu', el).onclick = () => overlay(`<form class="modal sm" id="uf"><div class="m-h"><h3>Thêm tài khoản văn phòng</h3><button type="button" class="btn ghost icon" data-close>${ic('x')}</button></div><div class="m-b">
        <div class="field"><label>Họ tên</label><input name="n" required></div><div class="field"><label>Email đăng nhập</label><input name="e" type="email" required></div>
        <div class="field"><label>Vai trò</label><select name="r">${['accountant', 'dispatcher', 'admin'].map(r => `<option value="${r}">${ROLE_LABEL[r]}</option>`).join('')}</select></div>
        <div class="field"><label>Mật khẩu ban đầu (tối thiểu 8 ký tự)</label><input name="p" type="password" minlength="8" required autocomplete="new-password"></div>
        <div class="hint">Điều vận: tạo đơn, điều xe, nhập xe và tài xế, cấp tài khoản App cho tài xế; không thấy doanh thu, giá cước, lợi nhuận, lương và không duyệt chi phí (trừ khi được cấp quyền xem doanh thu). Kế toán: được duyệt chi. Quản trị viên: toàn quyền, kể cả quản lý tài khoản.</div></div>
        <div class="m-f"><button type="button" class="btn" data-close>Huỷ</button><button class="btn primary">Tạo tài khoản</button></div></form>`, (layer, close) => {
      $('#uf', layer).onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); close(); act(() => C.users.create(f.get('e'), f.get('p'), f.get('n'), f.get('r')), 'Đã tạo tài khoản ' + f.get('e')); };
    });
  };
  PAGES.rpt_vehicle = PAGES.rptVehicle; PAGES.rpt_month = PAGES.rptMonth; PAGES.rpt_cat = PAGES.rptCat; PAGES.rpt_expiry = PAGES.rptExpiry; PAGES.rpt_trip = PAGES.rptTrip; PAGES.rpt_fuel = PAGES.rptFuel; PAGES.rpt_debt = PAGES.rptDebt; PAGES.rpt_settle = PAGES.rptSettle; PAGES.import_month = PAGES.importMonth; PAGES.quick_orders = PAGES.quickOrders; PAGES.fuel_track = PAGES.fuelTrack; PAGES.cust_orders = PAGES.custOrders; PAGES.cust_ledger = PAGES.custLedger;

  // Tab khác (VD: App tài xế) vừa ghi dữ liệu -> vẽ lại nếu người dùng không đang thao tác
  Store.onChange = () => {
    refreshBell();
    const busy = $('#modal-root').children.length || $('.popover') || (document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName));
    if (!busy && session() && $('.app')) route();
  };
  // Máy kế toán / quản trị viên: ghi doanh thu cho đơn vừa được bấm hoàn thành ở máy khác
  const tidy = () => { if (!CLOUD || !session() || !canFin() || $('#modal-root').children.length) return; const c = Store.cloud.state(); if (c.online && c.lastSync && !c.pending && !c.error) TMG_BK.catchUp(); };
  setInterval(tidy, 60000);
  Store.ready().then(route).then(() => { loadAcc(); setTimeout(tidy, 8000); }).catch(err => { $('#app').innerHTML = `<div class="empty">Không khởi động được dữ liệu: ${esc(err.message)}</div>`; console.error(err); });
})();
