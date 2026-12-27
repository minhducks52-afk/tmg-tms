/* TMG Driver - App cho tài xế, làm việc theo đầu xe */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = U.esc;
  const SKEY = 'tmg_driver_session' + (Store.NS ? '_' + Store.NS : '');
  const P = {
    truck: 'M1 5h14v11H1zM15 9h4l4 4v3h-8zM5.5 19a2 2 0 1 0 0-.1M18.5 19a2 2 0 1 0 0-.1', home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
    route: 'M6 19a2 2 0 1 0 0-.1M18 5a2 2 0 1 0 0-.1M6 17V9a4 4 0 0 1 4-4h6M18 7v8a4 4 0 0 1-4 4H8', plus: 'M12 5v14M5 12h14',
    wallet: 'M3 7h18v13H3zM3 7l3-4h12l3 4M16 13h2', user: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM3 22a9 9 0 0 1 18 0',
    fuel: 'M4 21V4a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v17M3 21h12M6 8h6M14 9h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3',
    receipt: 'M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2zM9 7h6M9 11h6M9 15h4', dollar: 'M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
    alert: 'M12 2L1 21h22zM12 9v5M12 17.5v.01', logout: 'M9 21H4V3h5M16 17l5-5-5-5M21 12H9', camera: 'M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z'
  };
  const ic = n => `<svg class="i" viewBox="0 0 24 24"><path d="${P[n]}"/></svg>`;
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2400); };
  const CH = { ok: ['Hoàn thành', 'Đã duyệt', 'Đã chi', 'Đã xác nhận', 'Đã xử lý', 'Đã thanh toán'], warn: ['Chờ duyệt', 'Chờ xác nhận', 'Chưa bắt đầu', 'Chưa xử lý', 'Chưa thanh toán'], bad: ['Từ chối', 'Hủy'], info: ['Đang chạy', 'Đang xử lý', 'Kế toán đã duyệt'] };
  const chip = v => `<span class="chip ${Object.keys(CH).find(k => CH[k].includes(v)) || ''}">${esc(v)}</span>`;
  const short = v => { v = U.num(v); return Math.abs(v) >= 1e9 ? (v / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + ' tỷ' : Math.abs(v) >= 1e6 ? (v / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr' : U.money(v); };

  let S = null; try { S = JSON.parse(localStorage.getItem(SKEY)); } catch (e) {}
  let tab = 'home', sub = null;
  // Chế độ sáng/tối: tự động theo điện thoại, hoặc chọn tay trong tab Cá nhân
  const THEME_KEY = 'tmg_driver_theme';
  const applyTheme = () => { const t = localStorage.getItem(THEME_KEY) || 'auto'; if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; };
  applyTheme();
  // Thông báo khi văn phòng duyệt / từ chối / xác nhận
  const seenKey = () => SKEY + ':seen:' + S.driver_id;
  const seenAt = () => { let v = localStorage.getItem(seenKey()); if (!v) { v = U.stamp(); localStorage.setItem(seenKey(), v); } return v; };
  const markSeen = () => localStorage.setItem(seenKey(), U.stamp());
  // Mỗi mục: { id, code, title, by, at, amount, status, reason }
  function updates() {
    const since = seenAt(), name = me().name, out = [];
    const push = (r, title) => out.push({ id: r.id, code: r.code, title, by: r.updated_by, at: r.updated_at, amount: r.amount, status: r.status, reason: r.reject_reason });
    myCosts().forEach(r => { if (r.updated_at > since && r.updated_by !== name && ['Kế toán đã duyệt', 'Đã duyệt', 'Từ chối', 'Đã chi'].includes(r.status)) push(r, (Store.costName(r) || 'Chi phí') + (r.salary_id ? ' (đã trừ vào bảng lương)' : '') + (r.del_status === 'Không cho xoá' ? ' — văn phòng không cho xoá: ' + (r.del_reply || '') : '')); });
    delCosts().forEach(r => { if (r._deleted > since && r._deleted_by !== name) out.push({ id: r.id, code: r.code, title: Store.costName(r) || 'Chi phí', by: r._deleted_by, at: r._deleted, amount: r.amount, status: 'Đã xoá' }); });
    myCollect().forEach(r => { if (r.updated_at > since && r.updated_by !== name && ['Đã xác nhận', 'Từ chối'].includes(r.status)) push(r, r.type); });
    mySalary().forEach(r => { const at = r.updated_at || r.created_at; if (at > since && (r.updated_by || r.created_by) !== name) out.push({ id: r.id, code: r.code, title: 'Bảng lương tháng ' + r.month, by: r.updated_by || r.created_by, at, amount: r.total, status: r.status }); });
    // Văn phòng lập phiếu chi tạm ứng cho tài xế
    Store.all('payment_voucher').forEach(r => { if (r.driver_id === S.driver_id && r.kind === 'Tạm ứng cho tài xế' && r.created_at > since && r.created_by !== name) out.push({ id: r.id, code: r.code, title: 'Tạm ứng' + (r.purpose ? ': ' + r.purpose : ''), by: r.created_by, at: r.created_at, amount: r.amount, status: 'Tiền tạm ứng mới' }); });
    return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }  // Đề nghị của xe mình; ứng lương là chuyện riêng của từng tài xế nên chỉ hiện cho đúng người
  const myCosts = () => Store.all('cost_request').filter(r => Store.isSalaryAdvance(r) ? r.driver_id === S.driver_id : r.vehicle_id === S.vehicle_id);
  // Xoá đề nghị: máy chủ từ phiên bản 4 mới cho phép (chưa duyệt: tự xoá; đã duyệt: xin văn phòng)
  const CAN_DEL = () => !CLOUD || ((Store.cloud.profile || {}).version || 0) >= 4;
  const delCosts = () => Store.trash().filter(x => x.col === 'cost_request' && x.rec.driver_id === S.driver_id).map(x => x.rec);
  const me = () => Store.get('driver', S.driver_id);
  const car = () => Store.get('vehicle', S.vehicle_id);
  // Tài xế KHÔNG được xem doanh thu công ty: chỉ thấy các khoản thu của khách do chính mình báo từ App
  const myCollect = () => Store.all('revenue').filter(r => r.source === 'App' && r.driver_id === S.driver_id);
  // Máy chủ (từ phiên bản 3) chỉ gửi bản rút gọn của đơn hàng, không có giá cước, và tự cập nhật trạng thái đơn theo chuyến
  const LITE = () => CLOUD && ((Store.cloud.profile || {}).version || 0) >= 3;
  const orderOf = id => Store.get(LITE() ? 'order_lite' : 'order', id);
  // Đơn văn phòng vừa giao, chưa tiếp nhận (chưa nằm trong chuyến nào)
  const newOrders = () => { const inRoute = new Set(Store.all('route').filter(r => r.status !== 'Hủy').flatMap(r => r.order_ids || [])); return Store.all(LITE() ? 'order_lite' : 'order').filter(o => o.vehicle_id === S.vehicle_id && (!o.driver_id || o.driver_id === S.driver_id) && o.status === 'Chờ tài xế xác nhận' && !inRoute.has(o.id)).sort((a, b) => String(a.pickup_date).localeCompare(String(b.pickup_date))); };
  const setOrders = (r, patch) => { if (!LITE()) (r.order_ids || []).forEach(id => Store.update('order', id, patch, me().name)); };
  // Bảng lương kế toán / giám đốc đã gửi (bản nháp "Tạo mới" chưa hiện)
  const mySalary = () => Store.all('salary').filter(s => s.driver_id === S.driver_id && ['Gửi tài xế', 'Chờ xác nhận', 'Đã xác nhận', 'Đã duyệt'].includes(s.status)).sort((a, b) => String(b.month).localeCompare(String(a.month)));
  const ins = (col, rec) => Store.insert(col, Object.assign({ source: 'App' }, rec), me().name);

  /* ---------- Login ---------- */
  const CLOUD = Store.cloud.on;
  const hero = () => `<div class="hero"><div class="logo">${ic('truck')}</div><h1>TMG Driver</h1><p>App tài xế theo đầu xe${Store.settings().company ? ' · ' + esc(Store.settings().company) : ''}</p></div>`;
  function chooseVehicle(driverId) {
    const d = Store.get('driver', driverId);
    const vehs = Store.all('vehicle').filter(v => v.active !== 'Không hoạt động');
    const start = vid => { S = { driver_id: driverId, vehicle_id: vid, at: U.now() }; localStorage.setItem(SKEY, JSON.stringify(S)); render(); };
    if (!d) { $('#le').textContent = 'Tài khoản chưa gắn với hồ sơ tài xế — liên hệ văn phòng'; return; }
    if (!vehs.length) { $('#le').textContent = 'Bạn chưa được phân công xe — liên hệ điều vận'; return; }
    if (vehs.length === 1) return start(vehs[0].id);
    $('#app').innerHTML = `<div class="login">${hero()}<div class="panel"><div class="f"><label>Chào ${esc(d.name)}, chọn xe làm việc hôm nay</label></div>${vehs.map(v => `<button class="btn ghost" style="margin-bottom:8px" data-v="${v.id}">${ic('truck')} ${esc(v.plate)}</button>`).join('')}</div></div>`;
    $$('[data-v]').forEach(b => b.onclick = () => start(b.dataset.v));
  }
  function cloudLogin() {
    const C = Store.cloud;
    $('#app').innerHTML = `<div class="login">${hero()}
      <form class="panel" id="lf">
        <div class="f"><label>Số điện thoại</label><input name="p" type="tel" inputmode="tel" required autocomplete="username"></div>
        <div class="f"><label>Mã PIN</label><input name="pin" type="password" inputmode="numeric" required maxlength="8" autocomplete="current-password"></div>
        <div class="err" id="le">${C.client ? '' : esc(C.error)}</div><button class="btn">Vào ca làm việc</button>
        <div class="hint">Tài khoản và PIN do văn phòng cấp.<br>Dùng trên điện thoại: Chia sẻ → "Thêm vào màn hình chính".</div>
      </form></div>`;
    $('#lf').onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target); const b = e.target.querySelector('button'); b.disabled = true; $('#le').textContent = '';
      try {
        await C.signIn(C.driverEmail(f.get('p')), f.get('pin'));
        const s = Store.session();
        if (s.role !== 'driver') { C.signOut(); throw new Error('Đây là tài khoản văn phòng — hãy dùng trang quản trị'); }
        chooseVehicle(s.driver_id);
      } catch (x) { $('#le').textContent = /Sai tài khoản/.test(x.message) ? 'Sai số điện thoại hoặc mã PIN' : x.message; b.disabled = false; }
    };
  }
  function login() {
    if (CLOUD) return cloudLogin();
    const vehs = Store.all('vehicle').filter(v => v.active !== 'Không hoạt động');
    $('#app').innerHTML = `<div class="login"><div class="hero"><div class="logo">${ic('truck')}</div><h1>TMG Driver</h1><p>App tài xế theo đầu xe · ${esc(Store.settings().company || '')}</p></div>
      <form class="panel" id="lf">
        <div class="f"><label>Biển số xe</label><select name="v" required><option value="">— Chọn xe —</option>${vehs.map(v => `<option value="${v.id}">${esc(v.plate)}</option>`).join('')}</select></div>
        <div class="f"><label>Số điện thoại</label><input name="p" type="tel" inputmode="tel" required autocomplete="tel"></div>
        <div class="f"><label>Mã PIN</label><input name="pin" type="password" inputmode="numeric" required maxlength="8"></div>
        <div class="err" id="le"></div><button class="btn">Vào ca làm việc</button>
        <div class="hint">PIN do điều vận cấp trong mục Tài xế (mặc định dữ liệu mẫu: 1234).<br>Dùng trên điện thoại: Chia sẻ → "Thêm vào màn hình chính".</div>
      </form></div>`;
    $('#lf').onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target);
      const phone = String(f.get('p')).replace(/\D/g, '');
      const d = Store.all('driver').find(x => String(x.phone || '').replace(/\D/g, '') === phone && x.active !== 'Không');
      const v = Store.get('vehicle', f.get('v'));
      if (!d || String(d.pin || '') !== f.get('pin')) return ($('#le').textContent = 'Sai số điện thoại hoặc mã PIN');
      if (v.driver_id !== d.id && d.vehicle_id !== v.id && !confirm(`Bạn không phải tài xế được phân công cho xe ${v.plate}. Vẫn nhận xe này?`)) return;
      S = { driver_id: d.id, vehicle_id: v.id, at: U.now() }; localStorage.setItem(SKEY, JSON.stringify(S));
      render();
    };
  }

  /* ---------- Shell ---------- */
  function render() {
    if (CLOUD && S && (!Store.session() || Store.session().driver_id !== S.driver_id)) S = null; // phiên máy chủ hết hạn / đổi người
    if (!S || !me() || !car()) { localStorage.removeItem(SKEY); S = null; Store.actor = null; return login(); }
    Store.actor = me().name; // nhật ký ghi đúng tên tài xế
    const ym = U.today().slice(0, 7); const [y, m] = ym.split('-').map(Number);
    const fin = Store.finance({ from: ym + '-01', to: ym + '-' + new Date(y, m, 0).getDate(), vehicle: S.vehicle_id, basic: true });
    const trips = Store.all('route').filter(r => r.vehicle_id === S.vehicle_id && U.month(r.pickup_date) === ym && r.status !== 'Hủy').length;
    const nUpd = tab === 'money' ? 0 : updates().length;
    $('#app').innerHTML = `<div class="wrap">
      <div class="hdr"><div class="row"><span class="plate">${esc(car().plate)}</span><div class="who"><b>${esc(me().name)}</b><small>${esc(Store.label('vehicle_group', car().group_id))}${CLOUD ? ' · <span id="dsync"></span>' : ''}</small></div><button class="out" id="lo" title="Kết thúc ca">${ic('logout')}</button></div></div>
      <div class="stats"><div class="stat"><div class="l">Chuyến T${m}</div><div class="v">${trips}</div></div><div class="stat"><div class="l">Chi phí T${m}</div><div class="v">${short(fin.cost)}</div></div><div class="stat"><div class="l">Tạm ứng còn</div><div class="v">${short(advLeft())}</div></div></div>
      <div id="view"></div></div>
      <nav class="nav"><div class="in">${[['home', 'home', 'Trang chủ'], ['trips', 'route', 'Chuyến'], ['new', 'plus', ''], ['money', 'wallet', 'Thu chi'], ['me', 'user', 'Cá nhân']].map(([k, i, l]) => k === 'new' ? `<button class="fab" data-t="new"><span>${ic('plus')}</span></button>` : `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${ic(i)}${l}${k === 'money' && nUpd ? `<span class="bd">${nUpd}</span>` : k === 'trips' && newOrders().length ? `<span class="bd">${newOrders().length}</span>` : ''}</button>`).join('')}</div></nav>`;
    $('#lo').onclick = () => {
      const pend = CLOUD ? Store.cloud.state().pending : 0;
      if (!confirm(pend ? `Còn ${pend} thay đổi chưa gửi lên máy chủ (cần có mạng). Đăng xuất bây giờ có thể làm mất các thay đổi này. Vẫn kết thúc ca?` : 'Kết thúc ca và đăng xuất?')) return;
      localStorage.removeItem(SKEY); S = null; if (CLOUD) Store.cloud.signOut(); render();
    };
    if (CLOUD) dsync(Store.cloud.state());
    $$('.nav button').forEach(b => b.onclick = () => { if (b.dataset.t === 'new') return newMenu(); tab = b.dataset.t; sub = null; render(); });
    if (tab === 'money') markSeen();
    VIEWS[tab]($('#view'));
  }

  function dsync(st) { const el = $('#dsync'); if (el) el.textContent = !st.online ? `Mất mạng${st.pending ? ' · ' + st.pending + ' chờ gửi' : ''}` : st.pending ? `Đang gửi ${st.pending}…` : 'Đã đồng bộ'; }
  if (CLOUD) { Store.cloud.onStatus(dsync); Store.cloud.onError = m => toast(m); }

  const QA = [
    ['cost', 'receipt', 'Đề nghị chi phí', '#eb6834'], ['fuel', 'fuel', 'Đổ nhiên liệu', '#1f5fae'],
    ['rev', 'dollar', 'Báo tiền đã thu', '#0a8a3a'], ['inc', 'alert', 'Báo sự cố', '#c62828']
  ];
  const quick = () => `<div class="grid4">${QA.map(([k, i, l, c]) => `<button class="qa" data-qa="${k}"><span class="ic" style="background:${c}">${ic(i)}</span>${l}</button>`).join('')}</div>`;
  const bindQuick = el => $$('[data-qa]', el).forEach(b => b.onclick = () => FORMS[b.dataset.qa]());
  function newMenu() {
    sheet('Tạo mới', `<div class="grid4" style="margin:0">${QA.map(([k, i, l, c]) => `<button class="qa" data-qa="${k}"><span class="ic" style="background:${c}">${ic(i)}</span>${l}</button>`).join('')}</div>`, (root, close) => $$('[data-qa]', root).forEach(b => b.onclick = () => { close(); FORMS[b.dataset.qa](); }));
  }

  /* ---------- Views ---------- */
  const myRoutes = () => Store.all('route').filter(r => r.vehicle_id === S.vehicle_id);
  // Tuyến 3 điểm: lấy rỗng → kho đóng → hạ (xuất) hoặc lấy hàng → rút hàng → trả rỗng (nhập)
  const pointLine = pts => `<div style="margin:10px 0 4px">${pts.map(([l, v], i) => `<div style="display:flex;gap:10px"><div style="display:flex;flex-direction:column;align-items:center"><span style="flex:none;width:22px;height:22px;border-radius:50%;background:${i === pts.length - 1 ? 'var(--ok)' : 'var(--brand)'};color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center">${i + 1}</span>${i < pts.length - 1 ? '<span style="flex:1;width:2px;min-height:10px;background:var(--line)"></span>' : ''}</div><div style="padding-bottom:10px"><div class="m" style="margin:0">${esc(l)}</div><b>${esc(v || '—')}</b></div></div>`).join('')}</div>`;
  // Lương chuyến của CHÍNH tài xế này. Máy chủ gửi riêng (wage_lite) và chỉ gửi cho đúng người
  const myWages = () => CLOUD ? Store.all('wage_lite').filter(w => w.driver_id === S.driver_id) : Store.all('order').filter(o => o.driver_id === S.driver_id && U.num(o.trip_wage) > 0).map(o => ({ order_id: o.id, driver_id: o.driver_id, amount: o.trip_wage, status: o.status, date: o.drop_date || o.pickup_date }));
  // Chuyến đã hoàn thành (kể cả vừa bấm xong, máy chủ chưa kịp báo lại) thì cộng lương ngay
  const wageDone = w => { const r = myRoutes().find(x => (x.order_ids || []).includes(w.order_id) && x.status === 'Hoàn thành'); return w.status === 'Hoàn thành' ? String(w.date || '') : r ? String(r.drop_date || U.today()) : ''; };
  const wageOf = id => { const w = myWages().find(x => x.order_id === id); return w ? U.num(w.amount) : 0; };
  function orderInfo(o, pts = true) {
    const spent = myCosts().filter(c => c.order_id === o.id && c.status !== 'Từ chối'), line = (l, v) => v ? `<div class="kv"><span>${l}</span><b style="text-align:right">${esc(v)}</b></div>` : '';
    return `<div style="margin-top:8px"><b>${esc(Store.orderName(o))}</b>${line('Khách hàng', Store.label('customer', o.customer_id))}${line('Số container', o.order_no)}${line('Loại cont', o.cont_size)}${pts ? pointLine(Store.pointsOf(o.move_type, o.pickup_location, o.stuff_place, o.drop_location)) : ''}${line('Dặn dò', o.driver_note)}${wageOf(o.id) ? line('Lương chuyến của bạn', U.money(wageOf(o.id)) + ' đ') : ''}${spent.length ? line('Chi phí đã nhập', `${U.money(spent.reduce((s, c) => s + U.num(c.amount), 0))} đ (${spent.length} khoản)`) : ''}</div>`;
  }
  const newOrderCards = () => { const l = newOrders(); return l.length ? `<div class="sec"><h2>Đơn mới chờ tiếp nhận (${l.length})</h2></div>` + l.map(o => `<div class="card new"><div class="t"><small>${esc(o.code)} · ${U.date(o.pickup_date)}</small>${chip('Đơn mới')}</div>${orderInfo(o)}<div class="acts"><button class="btn sm ok" data-acc="${o.id}">Tiếp nhận đơn</button></div></div>`).join('') : ''; };
  // Tiếp nhận = tạo chuyến cho đơn đó; máy chủ tự đổi trạng thái đơn
  async function acceptOrder(id) {
    let o = orderOf(id);
    if (LITE()) { try { o = await Store.cloud.fetchOne('order_lite', id); } catch (x) { return toast(x.message); } }
    if (!o || o._deleted || o.vehicle_id !== S.vehicle_id || o.status !== 'Chờ tài xế xác nhận') { toast('Đơn này đã thay đổi hoặc giao cho xe khác'); return render(); }
    if (!newOrders().some(x => x.id === id)) return render();
    const r = ins('route', { code: Store.nextCode('route', 'CX'), type: o.move_type === 'Rỗng' ? 'Chuyến rỗng' : 'Chuyến có hàng', status: 'Chưa bắt đầu', approve: 'Chưa phê duyệt', vehicle_id: S.vehicle_id, driver_id: S.driver_id, order_ids: [id], from_location: o.pickup_location || '', to_location: o.drop_location || '', stuff_place: o.stuff_place || '', move_type: o.move_type || '', pickup_date: o.pickup_date || U.today(), cont_no: '' });
    setOrders(r, { status: 'Chờ nhận hàng', driver_id: o.driver_id || S.driver_id, accepted_by: me().name, accepted_at: U.now() });
    toast('Đã tiếp nhận ' + Store.orderName(o)); tab = 'trips'; sub = 'active'; render();
  }
  // Số container thường chỉ biết sau khi lấy rỗng: tài xế nhập / sửa số do chính mình báo
  const canCont = (r, ords) => ords.length === 1 && r.status !== 'Hủy' && r.settle !== 'Đã quyết toán' && (!ords[0].order_no || ords[0].order_no === r.cont_no);
  function routeCard(r) {
    const ords = (r.order_ids || []).map(orderOf).filter(Boolean);
    return `<div class="card" data-r="${r.id}"><div class="t"><div><b>${esc(r.code)}</b> · <small>${U.date(r.pickup_date)}</small></div>${chip(r.status)}</div>
      ${ords.length > 1 ? '' : pointLine(Store.routePoints(r, ords))}
      ${ords.map(o => orderInfo(o, ords.length > 1)).join('')}
      <div class="m">Km: ${r.km_start || '—'} → ${r.km_end || '—'}${r.advance ? ` · Tạm ứng ${U.money(r.advance)}` : ''}</div>
      <div class="acts">${r.status === 'Chưa bắt đầu' ? `<button class="btn sm" data-go="start">Bắt đầu chuyến</button>` : ''}${r.status === 'Đang chạy' ? `<button class="btn sm ok" data-go="end">Hoàn thành chuyến</button>` : ''}${r.status !== 'Hủy' && r.settle !== 'Đã quyết toán' ? `<button class="btn sm ghost" data-go="cost">+ Chi phí</button>` : ''}${canCont(r, ords) ? `<button class="btn sm ghost" data-go="cont">${ords[0].order_no ? 'Sửa số cont' : '+ Số cont'}</button>` : ''}</div></div>`;
  }
  function bindRoutes(el) {
    $$('[data-r] [data-go]', el).forEach(b => b.onclick = () => { const r = Store.get('route', b.closest('[data-r]').dataset.r); ({ start: () => FORMS.start(r), end: () => FORMS.end(r), cost: () => FORMS.cost(r), cont: () => FORMS.cont(r) })[b.dataset.go](); });
    $$('[data-acc]', el).forEach(b => b.onclick = () => { b.disabled = true; acceptOrder(b.dataset.acc); });
  }
  function itemCard(x) {
    const del = !x.del || !CAN_DEL() ? '' : x.del.del_status === Store.DEL_WAIT ? `<div class="m"><b>Đã xin xoá, chờ văn phòng duyệt</b></div>` : `<div class="acts"><button class="btn sm ghost" data-del="${x.del.id}">${x.del.status === 'Chờ duyệt' ? 'Xoá' : 'Xin xoá'}</button></div>`;
    return `<div class="card"><div class="t"><div><b>${esc(x.title)}</b><div class="m">${U.date(x.date)} · ${esc(x.code || '')}${x.sub ? ' · ' + esc(x.sub) : ''}</div></div><div style="text-align:right"><div class="amt" style="color:${x.sign > 0 ? 'var(--ok)' : 'var(--ink)'}">${x.sign > 0 ? '+' : '−'}${U.money(x.amount)}</div>${x.status ? chip(x.status) : ''}</div></div>${x.reason ? `<div class="m" style="color:var(--bad)">${esc(x.reason)}</div>` : ''}${del}</div>`;
  }
  function askDelete(id) {
    const r = Store.get('cost_request', id); if (!r || r._deleted) return render();
    const own = r.status === 'Chờ duyệt';
    sheet(own ? 'Xoá đề nghị' : 'Xin xoá đề nghị', `<form id="f"><div class="card" style="margin:0 0 14px"><div class="t"><div><b>${esc(Store.costName(r) || 'Chi phí')}</b><div class="m">${esc(r.code)} · ${U.date(r.date)}</div></div><b class="amt">${U.money(r.amount)} đ</b></div></div>
      <div class="f"><label>Lý do xoá</label><textarea name="why" rows="2" required placeholder="VD: Nhập nhầm số tiền"></textarea></div>
      <div class="m" style="margin-bottom:14px">${own ? 'Văn phòng chưa duyệt nên khoản này được xoá ngay.' : 'Văn phòng đã duyệt khoản này nên phải chờ văn phòng đồng ý mới xoá.'} Việc xoá được lưu trong nhật ký.</div><button class="btn">${own ? 'Xoá đề nghị' : 'Gửi yêu cầu xoá'}</button></form>`, (root, close) => {
      $('#f', root).onsubmit = e => {
        e.preventDefault(); const why = String(new FormData(e.target).get('why') || '').trim(); if (!why) return toast('Nhập lý do xoá');
        const n = Store.get('cost_request', id); if (!n || n._deleted) return done(close, 'Đề nghị đã được xoá');
        // Văn phòng có thể vừa duyệt trong lúc đang mở màn hình này
        if (n.status === 'Chờ duyệt') { Store.remove('cost_request', id, me().name, { action: 'Tài xế xoá', record: Store.costLog(n, why) }); return done(close, 'Đã xoá đề nghị'); }
        Store.update('cost_request', id, { del_status: Store.DEL_WAIT, del_reason: why, del_at: U.now(), del_reply: '' }, me().name, { action: 'Tài xế xin xoá', record: Store.costLog(n, why) });
        done(close, 'Đã gửi yêu cầu xoá — chờ văn phòng duyệt');
      };
    });
  }
  const bindDel = el => $$('[data-del]', el).forEach(b => b.onclick = () => askDelete(b.dataset.del));
  function myMoney() {
    const v = S.vehicle_id; const out = [];
    myCosts().forEach(r => out.push({ k: Store.isSalaryAdvance(r) ? 'sal' : 'cost', title: Store.costName(r) || 'Chi phí', date: r.date, code: r.code, amount: r.amount, sign: -1, status: r.status, sub: r.description, reason: r.del_status === 'Không cho xoá' ? 'Văn phòng không cho xoá: ' + (r.del_reply || '') : r.reject_reason ? 'Lý do: ' + r.reject_reason : r.adjust_note || '', del: r.driver_id === S.driver_id && r.status !== 'Từ chối' ? r : null }));
    Store.all('route_fuel').filter(r => r.vehicle_id === v).forEach(r => out.push({ k: 'fuel', title: 'Nhiên liệu ' + (r.liters || '') + ' lít', date: r.date, code: r.code, amount: r.total, sign: -1, status: r.pay_status, sub: r.fuel_type }));
    Store.all('payment_voucher').filter(r => r.driver_id === S.driver_id && r.kind === 'Tạm ứng cho tài xế').forEach(r => { const u = Store.advanceUse(r); out.push({ k: 'adv', title: 'Nhận tạm ứng' + (r.purpose ? ': ' + r.purpose : ''), date: r.date, code: r.code, amount: r.amount, sign: 1, status: r.adv_status === 'Đã quyết toán' ? 'Đã quyết toán' : (u.remain < 0 ? 'Âm ' + U.money(-u.remain) : 'Còn ' + U.money(u.remain)) + ' đ', sub: 'Đã dùng ' + U.money(u.used) + ' đ' }); });
    myCollect().forEach(r => out.push({ k: 'rev', title: 'Đã thu: ' + r.type, date: r.date, code: r.code, amount: r.amount, sign: 1, status: r.status, sub: Store.label('customer', r.customer_id) }));
    return out.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }
  // Tiền tạm ứng (phiếu chi văn phòng lập cho tài xế) còn lại
  const advLeft = () => Store.advanceWallet(S.driver_id).total; // âm = tài xế đã chi hộ công ty
  const hasAdv = () => Store.openAdvances(S.driver_id).length > 0;
  const advText = v => v < 0 ? `âm ${U.money(-v)} đ, bạn đã chi hộ công ty` : `còn ${U.money(v)} đ`;
  function advCards() {
    const list = Store.openAdvances(S.driver_id); if (!list.length) return '';
    return `<div class="sec"><h2>Tiền tạm ứng</h2><a data-tab="money" data-sub="adv">Chi tiết</a></div>${advLeft() < 0 ? `<div class="card"><div class="t"><span>Bạn đã chi hộ công ty</span><b class="amt" style="color:var(--bad)">${U.money(-advLeft())} đ</b></div><div class="m">Lần công ty ứng tiền tiếp theo sẽ tự trừ số này.</div></div>` : ''}` + list.map(a => {
      const pct = U.num(a.pv.amount) ? Math.min(100, Math.round(a.used / U.num(a.pv.amount) * 100)) : 0;
      return `<div class="card"><div class="t"><div><b>${esc(a.pv.code)}</b>${a.pv.purpose ? ' · ' + esc(a.pv.purpose) : ''}<div class="m">${U.date(a.pv.date)} · Ứng ${U.money(a.pv.amount)} đ · Đã dùng ${U.money(a.used)} đ${a.moves.map(m => m.to === a.pv.id ? `<br>Trừ ${U.money(m.a)} đ bạn đã chi hộ từ phiếu trước` : `<br>Phần âm ${U.money(m.a)} đ đã trừ vào phiếu sau`).join('')}</div></div><div style="text-align:right"><div class="amt" style="color:${a.remain < 0 ? 'var(--bad)' : 'var(--ok)'}">${a.remain < 0 ? 'Âm ' + U.money(-a.remain) : 'Còn ' + U.money(a.remain)}</div></div></div>
        <div style="height:6px;border-radius:3px;background:var(--line,#e5e7eb);margin-top:8px;overflow:hidden"><div style="height:100%;width:${pct}%;background:${a.remain < 0 ? 'var(--bad)' : 'var(--brand,#e8202e)'}"></div></div></div>`;
    }).join('');
  }
  // Lương tạm tính tháng này: hiện tới khi văn phòng gửi bảng lương chính thức của tháng
  function wageCard(d) {
    const ym = U.today().slice(0, 7); if (mySalary().some(s => s.month === ym)) return '';
    const ws = myWages().filter(w => wageDone(w).slice(0, 7) === ym), trip = ws.reduce((s, w) => s + U.num(w.amount), 0), days = Store.baseDays(d, ym, U.today()), base = days.reduce((s, x) => s + x.amount, 0), ex = Store.monthExtra(d.id, ym), adv = Store.openSalaryAdvances(d.id, ym).reduce((s, r) => s + U.num(r.amount), 0);
    if (!base && !trip && !adv && !ex) return '';
    const row = (l, v) => `<div class="kv"><span>${l}</span><b>${v}</b></div>`;
    return `<div class="sec"><h2>Lương tháng ${ym.slice(5)} (tạm tính)</h2></div><div class="card">${row(`Lương cơ bản (${days.length} ngày công)`, U.money(base) + ' đ')}${row(`Lương chuyến (${ws.length} chuyến xong)`, U.money(trip) + ' đ')}${ex ? row('Cộng lương / thưởng', U.money(ex) + ' đ') : ''}${adv ? row('Đã ứng', '-' + U.money(adv) + ' đ') : ''}${row('Tạm tính', U.money(base + trip + ex - adv) + ' đ')}<div class="m">Số chính thức theo bảng lương văn phòng gửi.</div></div>`;
  }
  const VIEWS = {
    home(el) {
      const act = myRoutes().filter(r => r.status === 'Đang chạy' || r.status === 'Chưa bắt đầu').sort((a, b) => (a.status === 'Đang chạy' ? -1 : 1));
      const pend = myCosts().filter(r => r.status === 'Chờ duyệt' || r.status === 'Kế toán đã duyệt');
      const upd = updates();
      el.innerHTML = `${upd.length ? `<div class="sec"><h2>Văn phòng vừa xử lý (${upd.length})</h2><a data-tab="money">Đã xem</a></div>${upd.slice(0, 4).map(r => `<div class="card new"><div class="t"><div><b>${esc(r.code)}</b> · ${esc(r.title)}<div class="m">${esc(r.by)} · ${U.date(r.at)}${r.reason ? '<br>Lý do: ' + esc(r.reason) : ''}</div></div><div style="text-align:right"><div class="amt">${U.money(r.amount)}</div>${chip(r.status)}</div></div></div>`).join('')}` : ''}
        ${newOrderCards()}
        ${advCards()}
        <div class="sec"><h2>Thao tác nhanh</h2></div>${quick()}
        <div class="sec"><h2>Chuyến hiện tại</h2><a data-tab="trips">Tất cả</a></div>
        ${act.length ? act.slice(0, 3).map(routeCard).join('') : `<div class="card empty">Chưa có chuyến được giao<br><button class="btn sm ghost" style="margin:10px auto 0" id="selfroute">+ Tự tạo chuyến</button></div>`}
        ${pend.length ? `<div class="sec"><h2>Đang chờ duyệt (${pend.length})</h2><a data-tab="money">Xem</a></div><div class="card"><div class="t"><span>${pend.length} đề nghị chi phí</span><b class="amt">${U.money(pend.reduce((s, r) => s + U.num(r.amount), 0))} đ</b></div></div>` : ''}
        <div class="sec"><h2>Gần đây</h2></div>${myMoney().slice(0, 5).map(itemCard).join('') || '<div class="empty">Chưa có giao dịch</div>'}`;
      bindQuick(el); bindRoutes(el); bindDel(el);
      $$('[data-tab]', el).forEach(a => a.onclick = () => { tab = a.dataset.tab; sub = a.dataset.sub || null; render(); });
      const sr = $('#selfroute', el); if (sr) sr.onclick = () => FORMS.route();
    },
    trips(el) {
      sub = sub || 'active';
      const all = myRoutes();
      const list = sub === 'active' ? all.filter(r => ['Đang chạy', 'Chưa bắt đầu'].includes(r.status)) : all.filter(r => r.status === 'Hoàn thành' || r.status === 'Hủy');
      el.innerHTML = `<div class="sec"><h2>Chuyến xe</h2><a id="nr">+ Tạo chuyến</a></div>
        <div class="tabs"><button data-s="active" class="${sub === 'active' ? 'on' : ''}">Đang thực hiện</button><button data-s="done" class="${sub === 'done' ? 'on' : ''}">Đã xong</button></div>
        ${sub === 'active' ? newOrderCards() : ''}
        ${list.slice(0, 60).map(routeCard).join('') || '<div class="empty">Không có chuyến</div>'}`;
      $$('[data-s]', el).forEach(b => b.onclick = () => { sub = b.dataset.s; VIEWS.trips(el); });
      $('#nr', el).onclick = () => FORMS.route(); bindRoutes(el);
    },
    money(el) {
      sub = sub || 'all';
      const items = sub === 'del' ? delCosts().map(r => ({ title: Store.costName(r) || 'Chi phí', date: r.date, code: r.code, amount: r.amount, sign: -1, status: 'Đã xoá', sub: r.description, reason: `${r._deleted_by === me().name ? 'Bạn xoá' : 'Văn phòng xoá'} ngày ${U.date(r._deleted)}` })) : myMoney().filter(x => sub === 'all' || x.k === sub);
      el.innerHTML = `<div class="sec"><h2>Thu chi của xe</h2></div>
        <div class="tabs">${[['all', 'Tất cả'], ['adv', 'Tạm ứng'], ['cost', 'Đề nghị chi phí'], ['sal', 'Ứng lương'], ['fuel', 'Nhiên liệu'], ['rev', 'Tiền đã thu'], ['del', 'Đã xoá']].map(([k, l]) => `<button data-s="${k}" class="${sub === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        ${items.slice(0, 100).map(itemCard).join('') || '<div class="empty">Chưa có dữ liệu</div>'}`;
      $$('[data-s]', el).forEach(b => b.onclick = () => { sub = b.dataset.s; VIEWS.money(el); }); bindDel(el);
    },
    me(el) {
      const d = me(), v = car();
      const sal = mySalary().slice(0, 12);
      const adv = Store.all('cost_request').filter(r => r.driver_id === d.id && r.pay_method === 'Tài xế ứng trước' && r.status === 'Đã duyệt').reduce((s, r) => s + U.num(r.amount), 0);
      const unset = Store.all('route').filter(r => r.driver_id === d.id && r.status === 'Hoàn thành' && r.settle !== 'Đã quyết toán' && U.num(r.advance)).reduce((s, r) => s + U.num(r.advance), 0);
      const row = (l, val) => `<div class="kv"><span>${l}</span><b>${val || '—'}</b></div>`;
      const th = localStorage.getItem(THEME_KEY) || 'auto';
      el.innerHTML = `<div class="sec"><h2>Tài xế</h2></div><div class="card">${row('Họ tên', esc(d.name))}${row('Mã', esc(d.code))}${row('Điện thoại', esc(d.phone))}${row('Bằng lái', esc(d.license_class))}${row('Hạn GPLX', U.date(d.license_exp))}</div>
        <div class="card"><div class="t"><span>Công ty còn nợ bạn (đã duyệt, chưa chi)</span><b class="amt">${U.money(adv)} đ</b></div></div>
        <div class="card"><div class="t"><span>Đã ứng lương, chưa trừ</span><b class="amt">${U.money(Store.openSalaryAdvances(d.id).reduce((s, r) => s + U.num(r.amount), 0))} đ</b></div></div>
        <div class="card"><div class="t"><span>Tiền tạm ứng còn lại (phiếu chi)</span><b class="amt">${U.money(Store.advanceWallet(d.id).total)} đ</b></div></div>
        <div class="card"><div class="t"><span>Tạm ứng chuyến chưa quyết toán</span><b class="amt">${U.money(unset)} đ</b></div></div>
        <div class="sec"><h2>Xe ${esc(v.plate)}</h2></div><div class="card">${row('Chủng loại', esc(Store.label('vehicle_group', v.group_id)))}${row('Số km', U.money(v.odometer))}${row('Hạn đăng kiểm', U.date(v.inspection_exp))}${row('Hạn bảo hiểm', U.date(v.insurance_exp))}${row('Định mức dầu', v.fuel_norm ? v.fuel_norm + ' L/100km' : '')}</div>
        ${wageCard(d)}
        <div class="sec"><h2>Bảng lương</h2></div>${sal.map(s => `<div class="card"><div class="t"><span>Tháng ${esc(s.month)}</span><div style="text-align:right"><b class="amt">${U.money(s.total)}</b><br>${chip(s.status)}</div></div>${[['Lương cơ bản', s.base], ['Lương chuyến', s.trip_salary], ['Phụ cấp', s.allowance], ['Cộng lương / thưởng', s.extra], ['Khấu trừ / tạm ứng', U.num(s.deduct) ? -U.num(s.deduct) : 0], ['Ứng lương qua App', U.num(s.app_advance) ? -U.num(s.app_advance) : 0]].filter(x => U.num(x[1])).map(([l, n]) => row(l, U.money(n))).join('')}${s.note ? `<div class="m">${esc(s.note)}</div>` : ''}${s.status === 'Gửi tài xế' ? `<div class="acts"><button class="btn sm ok" data-sal="${s.id}">Xác nhận lương</button></div>` : ''}</div>`).join('') || '<div class="empty">Chưa có bảng lương</div>'}
        <div class="sec"><h2>Giao diện</h2></div><div class="tabs" id="thm">${[['auto', 'Theo điện thoại'], ['light', 'Sáng'], ['dark', 'Tối']].map(([k, l]) => `<button data-th="${k}" class="${th === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <div style="margin:16px 14px"><button class="btn ghost" id="pin">Đổi mã PIN</button></div>`;
      $$('[data-th]', el).forEach(b => b.onclick = () => { localStorage.setItem(THEME_KEY, b.dataset.th); applyTheme(); VIEWS.me(el); });
      $$('[data-sal]', el).forEach(b => b.onclick = () => { Store.update('salary', b.dataset.sal, { status: 'Đã xác nhận' }, d.name); toast('Đã xác nhận bảng lương'); render(); });
      $('#pin', el).onclick = () => sheet('Đổi mã PIN', `<form id="pf"><div class="f"><label>PIN hiện tại</label><input name="o" type="password" inputmode="numeric" required></div><div class="f"><label>PIN mới (4-8 số)</label><input name="n" type="password" inputmode="numeric" pattern="\\d{4,8}" required></div><button class="btn">Lưu</button></form>`, (root, close) => {
        $('#pf', root).onsubmit = async e => {
          e.preventDefault(); const f = new FormData(e.target);
          if (CLOUD) { // PIN là mật khẩu tài khoản trên máy chủ (được mã hoá)
            const C = Store.cloud;
            try { await C.signIn(C.driverEmail(d.phone), f.get('o')); } catch (x) { return toast(/Sai tài khoản/.test(x.message) ? 'PIN hiện tại không đúng' : x.message); }
            try { await C.users.setPassword(Store.session().id, f.get('n')); close(); toast('Đã đổi PIN'); } catch (x) { toast(x.message); }
            return;
          }
          if (f.get('o') !== String(d.pin)) return toast('PIN hiện tại không đúng'); Store.update('driver', d.id, { pin: f.get('n') }, d.name); close(); toast('Đã đổi PIN');
        };
      });
    }
  };

  /* ---------- Sheet + forms ---------- */
  function sheet(title, body, onOpen) {
    const root = $('#sheet-root');
    root.innerHTML = `<div class="sheet-bg"><div class="sheet"><div class="sheet-h"><h3>${title}</h3><button data-x>×</button></div><div class="sheet-b">${body}</div></div></div>`;
    const close = () => { root.innerHTML = ''; };
    $('[data-x]', root).onclick = close; $('.sheet-bg', root).addEventListener('mousedown', e => { if (e.target.classList.contains('sheet-bg')) close(); });
    // money inputs
    $$('input.money', root).forEach(i => i.addEventListener('input', () => { const n = U.num(i.value); i.value = i.value === '' ? '' : U.money(n); }));
    // photo
    $$('.photo input', root).forEach(i => i.onchange = async () => { const f = i.files[0]; if (!f) return; const url = await U.resizeImage(f); i.closest('.photo').dataset.v = url; i.closest('.photo').querySelector('.pv').innerHTML = `<img src="${url}">`; });
    // chống bấm gửi 2 lần khi đang lưu ảnh
    root.addEventListener('submit', e => { const b = e.target.querySelector('button.btn'); if (!b) return; if (b.disabled) { e.stopImmediatePropagation(); e.preventDefault(); return; } setTimeout(() => { b.disabled = true; setTimeout(() => { b.disabled = false; }, 1500); }); }, true);
    onOpen && onOpen(root, close);
    return close;
  }
  const photo = (label = 'Chụp ảnh hoá đơn / chứng từ') => `<div class="f"><label class="photo" data-photo><input type="file" accept="image/*" capture="environment"><div class="pv">${ic('camera')}<br>${label}</div></label></div>`;
  const routeSelect = (sel) => { const rs = myRoutes().filter(r => r.status !== 'Hủy').slice(0, 20); return `<div class="f"><label>Chuyến xe</label><select name="route"><option value="">— Không gắn chuyến —</option>${rs.map(r => `<option value="${r.id}" ${(sel ? sel.id === r.id : r.status === 'Đang chạy') ? 'selected' : ''}>${esc(r.code)} · ${U.date(r.pickup_date)} · ${esc(Store.label('location', r.to_location))}</option>`).join('')}</select></div>`; };
  // Lưu ảnh vào IndexedDB, trả về mã tham chiếu để gắn vào bản ghi
  const photoVal = async root => { const v = ($('[data-photo]', root) || {}).dataset?.v || ''; return v ? Store.Files.put(v) : ''; };
  const done = (close, msg) => { close(); toast(msg); render(); };

  // Báo thiếu thông tin ngay trên nút gửi (chữ ở mép trên màn hình dễ bị bỏ sót) và đưa tới ô cần nhập
  const warn = (form, msg, field) => {
    let e = form.querySelector('.ferr'); if (!e) { e = document.createElement('div'); e.className = 'ferr'; e.style.cssText = 'color:var(--bad);background:var(--bad-bg);border-radius:12px;padding:10px 14px;margin:0 0 10px;font-weight:600'; form.querySelector('button.btn').before(e); }
    e.textContent = msg; const el = field && form.elements[field], x = el && (el.length && !el.tagName ? el[0].closest('.f') : el); if (x) x.scrollIntoView({ block: 'center' }); else e.scrollIntoView({ block: 'center' }); if (el && el.focus) el.focus({ preventScroll: true });
    form.addEventListener('input', () => e.remove(), { once: true }); toast(msg);
  };
  const FORMS = {
    cont(r) {
      sheet('Số container', `<form id="f"><div class="f"><label>Số container</label><input name="c" autocapitalize="characters" required value="${esc(r.cont_no || '')}" placeholder="VD: EISU8359506"></div><button class="btn">Lưu</button></form>`, (root, close) => {
        $('#f', root).onsubmit = e => {
          e.preventDefault(); const c = String(new FormData(e.target).get('c') || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!c) return toast('Nhập số container');
          if (!/^[A-Z]{4}\d{7}$/.test(c) && !confirm(`Số "${c}" không đúng dạng 4 chữ + 7 số. Vẫn lưu?`)) return;
          Store.update('route', r.id, { cont_no: c }, me().name); setOrders(r, { order_no: c }); done(close, 'Đã lưu số container ' + c);
        };
      });
    },
    cost(route) {
      const cats = Store.all('cost_category').filter(c => c.driver_app !== 'Không');
      const thisYm = U.today().slice(0, 7), prevYm = U.addMonths(thisYm, -1), salSum = l => l.reduce((s, r) => s + U.num(r.amount), 0);
      // Đơn của xe trong 45 ngày gần đây; chọn sẵn đơn của chuyến đang chạy
      const from = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10), run = route || myRoutes().find(r => r.status === 'Đang chạy');
      const ords = Store.all(LITE() ? 'order_lite' : 'order').filter(o => o.vehicle_id === S.vehicle_id && o.status !== 'Hủy' && (o.drop_date || o.pickup_date || U.today()) >= from).sort((a, b) => String(b.pickup_date).localeCompare(String(a.pickup_date))).slice(0, 40);
      // Không có chuyến đang chạy: chọn sẵn đơn của chuyến gần nhất trong 3 ngày (chi phí hay nhập sau khi đã hoàn thành)
      const d3 = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10), near = run || myRoutes().filter(r => r.status !== 'Hủy' && (r.order_ids || []).length && String(r.drop_date || r.pickup_date) >= d3).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
      const ordSel = ((near && near.order_ids) || []).find(id => ords.some(o => o.id === id)) || '';
      const salWait = myCosts().filter(r => Store.isSalaryAdvance(r) && ['Chờ duyệt', 'Kế toán đã duyệt', 'Đã duyệt'].includes(r.status));
      sheet('Đề nghị chi phí', `<form id="f">
        <div class="f"><label>Khoản chi</label><div class="chips">${Store.COST_ITEMS.map(([n]) => `<label><input type="radio" name="cat" value="item:${n}"><span>${n}</span></label>`).join('')}${cats.map(c => `<label><input type="radio" name="cat" value="${c.id}"><span>${esc(c.name)}</span></label>`).join('') || '<label><input type="radio" name="cat" value="khac"><span>Chi phí khác</span></label>'}<label><input type="radio" name="cat" value="luong"><span>Ứng lương</span></label></div></div>
        <div class="f"><label>Số tiền (đ)</label><input class="money" name="amt" inputmode="numeric" required placeholder="0"></div>
        <div class="two"><div class="f"><label>Ngày</label><input type="date" name="date" value="${U.today()}" required></div>
        <div class="f" data-cost><label>Hình thức</label><select name="pm">${hasAdv() ? `<option value="Trừ vào tạm ứng" selected>Trừ vào tạm ứng (${advText(advLeft())})</option>` : ''}<option>Tài xế ứng trước</option><option>Đề nghị tạm ứng</option></select></div></div>
        <div data-sal hidden><div class="f"><label>Trừ vào lương tháng</label><select name="sm">${[thisYm, prevYm].map(m => `<option value="${m}">Tháng ${m.slice(5)}/${m.slice(0, 4)}</option>`).join('')}</select></div>
        <div class="card" style="margin:0 0 14px"><div class="t"><span>Đã ứng, chưa trừ lương</span><b class="amt">${U.money(salSum(Store.openSalaryAdvances(S.driver_id)))} đ</b></div><div class="m">Đang chờ duyệt / chờ chi: ${U.money(salSum(salWait))} đ. Tiền ứng chỉ trừ vào lương sau khi văn phòng đã chi.</div></div></div>
        <div data-cost><div class="f"><label>Đơn hàng</label><select name="od">${ords.map(o => `<option value="${o.id}" ${o.id === ordSel ? 'selected' : ''}>${esc(Store.orderName(o))} · ${esc(Store.label('customer', o.customer_id))} · ${U.date(o.pickup_date)}</option>`).join('')}<option value="" ${ordSel ? '' : 'selected'}>— Không có trong danh sách —</option></select></div>
        <div data-man><div class="f"><label>Số container</label><input name="cont" autocapitalize="characters" placeholder="VD: EISU8359506"></div><div class="f"><label>Khách hàng (nếu biết)</label><select name="cust"><option value="">— Văn phòng chọn khi duyệt —</option>${Store.all('customer').map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div></div>
        <div class="f" data-inv><label>Số hoá đơn (nếu có)</label><input name="inv"></div></div>
        <div data-rt>${routeSelect(route)}</div>
        <div class="f"><label>Nội dung</label><textarea name="desc" rows="2" placeholder="VD: Vé BOT Pháp Vân, bốc xếp tại kho..."></textarea></div>
        <div data-cost>${photo()}</div><button class="btn">Gửi đề nghị</button></form>`, (root, close) => {
        // Chọn "Ứng lương": ẩn hình thức / chuyến / ảnh, hiện tháng lương sẽ trừ
        const form = $('#f', root); const isSal = () => form.cat.value === 'luong';
        const routeOf = id => id && myRoutes().find(r => r.status !== 'Hủy' && (r.order_ids || []).includes(id)); // đã chọn đơn thì tự biết chuyến
        const itemOf = () => Store.COST_ITEMS.find(([n]) => form.cat.value === 'item:' + n);
        const sync = () => { const on = isSal(); $$('[data-cost]', form).forEach(x => { x.hidden = on; }); $$('[data-sal]', form).forEach(x => { x.hidden = !on; }); const it = itemOf(), ch = !!it && it[1] === Store.CHI_HO; $('[data-man]', form).hidden = !ch || !!form.od.value; $('[data-rt]', form).hidden = on || !!routeOf(form.od.value); $('[data-inv]', form).hidden = !ch || !/nâng|hạ/i.test(it[0]); form.desc.placeholder = on ? 'Lý do ứng lương (không bắt buộc)' : 'VD: Vé BOT Pháp Vân, bốc xếp tại kho...'; };
        form.addEventListener('change', sync); sync();
        form.onsubmit = async e => {
          e.preventDefault(); const f = new FormData(e.target); const amt = U.num(f.get('amt')); if (amt <= 0) return warn(form, 'Nhập số tiền', 'amt');
          if (!form.cat.value) return warn(form, 'Chọn khoản chi ở đầu trang', 'cat');
          const it = itemOf(), ch = !!it && it[1] === Store.CHI_HO, od = !isSal() && f.get('od') ? ords.find(o => o.id === f.get('od')) : null, cont = od ? od.order_no || '' : ch ? String(f.get('cont') || '').trim().toUpperCase() : '';
          if (ch && !od && !cont && !confirm('Chưa chọn đơn hàng và chưa có số container.\nVẫn gửi? Văn phòng sẽ gắn đơn khi duyệt.')) return warn(form, 'Chọn đơn hàng hoặc nhập số container', 'od');
          if (isSal()) {
            const sm = f.get('sm');
            ins('cost_request', { code: Store.nextCode('cost_request', 'DN'), advance_id: '', date: f.get('date'), vehicle_id: S.vehicle_id, driver_id: S.driver_id, route_id: '', category_id: '', amount: amt, pay_method: Store.SALARY_ADVANCE, salary_month: sm, description: f.get('desc') || 'Ứng lương tháng ' + sm.slice(5) + '/' + sm.slice(0, 4), image: '', status: 'Chờ duyệt', approver: '' });
            return done(close, 'Đã gửi đề nghị ứng lương — chờ duyệt');
          }
          const adv = f.get('pm') === 'Trừ vào tạm ứng' ? Store.pickAdvance(S.driver_id, amt) : null;
          if (f.get('pm') === 'Trừ vào tạm ứng' && !adv) return warn(form, 'Phiếu tạm ứng đã quyết toán, chọn hình thức khác', 'pm');
          ins('cost_request', { code: Store.nextCode('cost_request', 'DN'), advance_id: adv ? adv.id : '', date: f.get('date'), vehicle_id: S.vehicle_id, driver_id: S.driver_id, route_id: (routeOf(od && od.id) || { id: f.get('route') }).id, category_id: it || f.get('cat') === 'khac' ? '' : f.get('cat'), item: it ? it[0] : '', charge: it ? it[1] : 'Chi phí xe', order_id: od ? od.id : '', cont_no: cont, customer_id: od ? od.customer_id : ch ? f.get('cust') : '', inv_no: ch && /nâng|hạ/i.test(it[0]) ? String(f.get('inv') || '').trim() : '', amount: amt, pay_method: f.get('pm'), description: f.get('desc') || (it ? it[0] + (cont ? ' ' + cont : '') : Store.label('cost_category', f.get('cat')) || 'Chi phí khác'), image: (await photoVal(root)), status: 'Chờ duyệt', approver: '' });
          done(close, adv ? `Đã gửi — trừ vào tạm ứng, ${advText(advLeft())}` : 'Đã gửi đề nghị — chờ duyệt');
        };
      });
    },
    fuel() {
      const v = car(); const price = Store.settings().fuel_price || '';
      sheet('Đổ nhiên liệu', `<form id="f">
        <div class="f"><label>Loại nhiên liệu</label><select name="t">${['Dầu Diesel 0,05S-II', 'Dầu Diesel 0,001S-V', 'Xăng A95', 'Xăng E5 RON92', 'Khí thải Ure'].map(x => `<option>${x}</option>`).join('')}</select></div>
        <div class="two"><div class="f"><label>Số lít</label><input name="l" type="number" step="0.01" inputmode="decimal" required></div><div class="f"><label>Đơn giá (đ/lít)</label><input name="p" class="money" inputmode="numeric" value="${price ? U.money(price) : ''}" required></div></div>
        <div class="f"><label>Thành tiền</label><input id="tt" class="money" readonly></div>
        <div class="two"><div class="f"><label>Km đồng hồ</label><input name="km" type="number" inputmode="numeric" value="${v.odometer || ''}" required></div><div class="f"><label>Thanh toán</label><select name="pt">${hasAdv() ? `<option value="Trừ vào tạm ứng">Trừ vào tạm ứng (${advText(advLeft())})</option>` : ''}<option selected>Công ty thanh toán</option><option>Tự thanh toán</option></select></div></div>
        <div class="f"><label>Cây xăng</label><input name="st" placeholder="Tên cây xăng / địa điểm"></div>
        ${routeSelect()}${photo('Chụp hoá đơn đổ dầu')}<button class="btn">Lưu</button></form>`, (root, close) => {
        const form = $('#f', root); const calc = () => { $('#tt', root).value = U.money(Math.round((Number(form.l.value) || 0) * U.num(form.p.value))); };
        form.addEventListener('input', calc); calc();
        form.onsubmit = async e => {
          e.preventDefault(); const f = new FormData(form); const km = Number(f.get('km')); const liters = Number(f.get('l')); const p = U.num(f.get('p'));
          const adv = f.get('pt') === 'Trừ vào tạm ứng' ? Store.pickAdvance(S.driver_id, Math.round(liters * p)) : null;
          if (f.get('pt') === 'Trừ vào tạm ứng' && !adv) return warn(form, 'Phiếu tạm ứng đã quyết toán, chọn cách thanh toán khác', 'pt');
          ins('route_fuel', { code: Store.nextCode('route_fuel', 'NL'), advance_id: adv ? adv.id : '', pay_type: f.get('pt'), pay_status: f.get('pt') === 'Tự thanh toán' ? 'Chưa thanh toán' : 'Đã thanh toán', date: U.today(), fuel_type: f.get('t'), liters, price: p, total: Math.round(liters * p), route_id: f.get('route'), vehicle_id: S.vehicle_id, driver_id: S.driver_id, km_old: v.odometer || '', km_now: km, station: f.get('st'), image: (await photoVal(root)) });
          if (km > U.num(v.odometer)) Store.update('vehicle', v.id, { odometer: km }, me().name);
          done(close, 'Đã ghi nhận đổ nhiên liệu');
        };
      });
    },
    rev() {
      const custs = Store.all('customer');
      sheet('Báo tiền đã thu của khách', `<form id="f">
        <div class="f"><label>Loại</label><div class="chips">${['Cước vận chuyển', 'Phụ phí', 'Bốc xếp', 'Lưu ca / lưu đêm', 'Doanh thu khác'].map((t, i) => `<label><input type="radio" name="t" value="${t}" ${i === 0 ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></div>
        <div class="f"><label>Khách hàng</label><select name="c"><option value="">—</option>${custs.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
        <div class="f"><label>Số tiền (đ)</label><input class="money" name="a" inputmode="numeric" required placeholder="0"></div>
        <div class="two"><div class="f"><label>Hình thức thu</label><select name="h"><option>Tài xế thu tiền mặt</option><option>Chuyển khoản</option><option>Công nợ</option></select></div><div class="f"><label>Ngày</label><input type="date" name="d" value="${U.today()}"></div></div>
        ${routeSelect()}<div class="f"><label>Ghi chú</label><input name="n"></div>${photo('Chụp biên nhận / phiếu giao hàng')}
        <button class="btn ok">Gửi xác nhận</button></form>`, (root, close) => {
        $('#f', root).onsubmit = async e => {
          e.preventDefault(); const f = new FormData(e.target); const a = U.num(f.get('a')); if (a <= 0) return warn(e.target, 'Nhập số tiền', 'a');
          ins('revenue', { code: Store.nextCode('revenue', 'DT'), date: f.get('d'), type: f.get('t'), vehicle_id: S.vehicle_id, driver_id: S.driver_id, customer_id: f.get('c'), route_id: f.get('route'), amount: a, vat: 'Không chịu thuế', total: a, collect: f.get('h'), status: 'Chờ xác nhận', note: f.get('n'), image: (await photoVal(root)) });
          done(close, 'Đã gửi — chờ kế toán xác nhận');
        };
      });
    },
    inc() {
      sheet('Báo sự cố', `<form id="f">
        <div class="f"><label>Loại sự cố</label><div class="chips">${['Hỏng xe dọc đường', 'Tai nạn giao thông', 'Hư hỏng hàng hóa', 'Bị phạt / CSGT giữ'].map((t, i) => `<label><input type="radio" name="k" value="${t}" ${i === 0 ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></div>
        <div class="f"><label>Nơi xảy ra</label><input name="p" required placeholder="VD: QL5 km 32"></div>
        <div class="f"><label>Mô tả</label><textarea name="d" rows="3" required></textarea></div>
        <div class="f"><label>Thiệt hại ước tính (đ)</label><input class="money" name="a" inputmode="numeric"></div>
        ${photo('Chụp ảnh hiện trường')}<button class="btn">Gửi báo cáo</button></form>`, (root, close) => {
        $('#f', root).onsubmit = async e => {
          e.preventDefault(); const f = new FormData(e.target);
          ins('incident', { code: Store.nextCode('incident', 'SC'), kind: f.get('k'), status: 'Chưa xử lý', target: f.get('k') === 'Hư hỏng hàng hóa' ? 'Hàng hóa' : 'Phương tiện', driver_id: S.driver_id, vehicle_id: S.vehicle_id, date: U.now(), place: f.get('p'), insurance: 'Không', damage: U.num(f.get('a')), description: f.get('d'), image: (await photoVal(root)) });
          if (f.get('k') === 'Hỏng xe dọc đường') Store.update('vehicle', S.vehicle_id, { state: 'Xe hỏng' }, me().name);
          if (f.get('k') === 'Bị phạt / CSGT giữ') Store.update('vehicle', S.vehicle_id, { state: 'Xe công an giữ' }, me().name);
          done(close, 'Đã báo sự cố cho điều vận');
        };
      });
    },
    start(r) {
      sheet('Bắt đầu chuyến ' + esc(r.code), `<form id="f"><div class="f"><label>Km đồng hồ lúc xuất phát</label><input name="km" type="number" inputmode="numeric" value="${car().odometer || ''}" required></div><button class="btn">Bắt đầu</button></form>`, (root, close) => {
        $('#f', root).onsubmit = async e => {
          e.preventDefault(); const km = Number(new FormData(e.target).get('km'));
          Store.update('route', r.id, { status: 'Đang chạy', km_start: km, actual_start: U.now() }, me().name);
          Store.update('vehicle', S.vehicle_id, { state: 'Xe đang vận chuyển', odometer: Math.max(km, U.num(car().odometer)) }, me().name);
          setOrders(r, { status: 'Đang vận chuyển' });
          done(close, 'Chúc thượng lộ bình an!');
        };
      });
    },
    end(r) {
      sheet('Hoàn thành chuyến ' + esc(r.code), `<form id="f"><div class="f"><label>Km đồng hồ khi kết thúc</label><input name="km" type="number" inputmode="numeric" required min="${r.km_start || 0}"></div>
        <div class="f"><label>Ghi chú giao hàng</label><input name="n"></div>${photo('Chụp biên bản giao hàng / POD')}<button class="btn ok">Hoàn thành</button></form>`, (root, close) => {
        $('#f', root).onsubmit = async e => {
          e.preventDefault(); const f = new FormData(e.target); const km = Number(f.get('km'));
          Store.update('route', r.id, { status: 'Hoàn thành', km_end: km, km_actual: Math.max(0, km - U.num(r.km_start)), actual_end: U.now(), drop_date: U.today(), note: [r.note, f.get('n')].filter(Boolean).join(' | ') }, me().name);
          Store.update('vehicle', S.vehicle_id, { state: 'Xe trống', odometer: Math.max(km, U.num(car().odometer)) }, me().name);
          setOrders(r, { status: 'Hoàn thành', drop_date: U.today() });
          const pod = (await photoVal(root)); if (pod) (r.order_ids || []).forEach(id => ins('document', { code: Store.nextCode('document', 'CT'), order_id: id, name: 'POD chuyến ' + r.code, date: U.today(), image: pod }));
          const earned = (r.order_ids || []).reduce((s, id) => s + wageOf(id), 0);
          done(close, earned ? `Đã hoàn thành chuyến — cộng ${U.money(earned)} đ lương chuyến` : 'Đã hoàn thành chuyến');
        };
      });
    },
    route() {
      const locs = Store.all('location');
      const opt = locs.map(l => `<option value="${l.id}">${esc(l.name)}</option>`).join('');
      sheet('Tạo chuyến mới', `<form id="f"><div class="f"><label>Loại chuyến</label><select name="t"><option value="Xuất">Hàng xuất (đóng hàng)</option><option value="Nhập">Hàng nhập (rút hàng)</option><option value="Rỗng">Chuyến rỗng</option></select></div>
        <div class="f"><label data-l="0"></label><select name="a" required><option value=""></option>${opt}</select></div><div class="f" data-m><label data-l="1"></label><input name="m" list="rl" autocomplete="off" placeholder="Tên kho / nhà máy"><datalist id="rl">${locs.map(l => `<option value="${esc(l.name)}">`).join('')}</datalist></div><div class="f"><label data-l="2"></label><select name="b" required><option value=""></option>${opt}</select></div>
        <div class="f"><label>Ngày</label><input type="date" name="d" value="${U.today()}"></div><button class="btn">Tạo chuyến</button></form>`, (root, close) => {
        const pts = () => { const n = Store.pointNames($('#f', root).t.value); $$('[data-l]', root).forEach(x => { x.textContent = `${+x.dataset.l + 1}. ${n[x.dataset.l]}`; }); $('[data-m]', root).hidden = !n[1]; }; $('#f', root).t.onchange = pts; pts();
        $('#f', root).onsubmit = async e => {
          e.preventDefault(); const f = new FormData(e.target);
          ins('route', { code: Store.nextCode('route', 'CX'), type: f.get('t') === 'Rỗng' ? 'Chuyến rỗng' : 'Chuyến có hàng', move_type: f.get('t'), stuff_place: f.get('t') === 'Rỗng' ? '' : String(f.get('m') || '').trim(), status: 'Chưa bắt đầu', approve: 'Chưa phê duyệt', vehicle_id: S.vehicle_id, driver_id: S.driver_id, order_ids: [], from_location: f.get('a'), to_location: f.get('b'), pickup_date: f.get('d') });
          tab = 'trips'; sub = 'active'; done(close, 'Đã tạo chuyến');
        };
      });
    }
  };

  // Văn phòng duyệt/sửa ở tab khác -> cập nhật lại màn hình
  Store.onChange = () => { if (S && !$('.sheet-bg')) render(); };
  Store.ready().then(render).catch(err => { $('#app').innerHTML = `<div class="empty">Không khởi động được dữ liệu: ${esc(err.message)}</div>`; console.error(err); });
})();
