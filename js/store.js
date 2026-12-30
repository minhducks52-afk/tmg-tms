/* TMG TMS - lớp lưu trữ dữ liệu v2
 * - Mỗi bảng (collection) một khoá localStorage, ghi theo từng bản ghi (gộp với dữ liệu tab khác)
 * - Ảnh/chứng từ lưu trong IndexedDB (không còn giới hạn ~5MB của localStorage)
 * - Có phiên bản cấu trúc + chuyển đổi tự động, luôn sao lưu bản cũ trước khi chuyển đổi
 * - Xoá mềm (thùng rác) + sao lưu tự động hằng ngày
 */
(function (global) {
  'use strict';
  const SCHEMA_VERSION = 2;
  const qs = new URLSearchParams(global.location ? location.search : '');
  const NS = String(global.TMG_DB_NS || qs.get('db') || '').replace(/[^\w-]/g, '');
  const SUF = NS ? '_' + NS : '';
  // Chế độ máy chủ (Supabase): bật khi có js/config.js; ?local=1 hoặc vùng thử nghiệm (?db=) luôn chạy trên máy
  const CLOUD_CFG = global.TMG_CLOUD || null;
  const CLOUD_ON = !!(CLOUD_CFG && CLOUD_CFG.url && CLOUD_CFG.anonKey && !NS && qs.get('local') !== '1');
  const LOCAL_P = 'tmg_tms_v2' + SUF + ':';   // dữ liệu chạy trên máy
  // App tài xế có phiên đăng nhập + bản sao riêng => mở song song với trang quản trị trên cùng trình duyệt được
  const IS_DRIVER_APP = global.TMG_APP === 'driver';
  const AUTH_KEY = IS_DRIVER_APP ? 'tmg_drv_auth' : 'tmg_tms_auth';
  const P = CLOUD_ON ? (IS_DRIVER_APP ? 'tmg_drv_cloud:' : 'tmg_tms_cloud:') : LOCAL_P;  // bản sao (cache) dữ liệu máy chủ
  const CP = P + 'c:';
  const MKEY = P + 'meta';
  const OKEY = P + 'outbox';
  const LEGACY_KEY = 'tmg_tms_db_v1' + SUF;
  const SESSION_KEY = 'tmg_tms_session' + SUF;
  const LOCAL_IDB = 'tmg_tms' + SUF;
  const IDB_NAME = CLOUD_ON ? 'tmg_tms_cloud' : LOCAL_IDB;
  const BUCKET = 'tmg-files';

  const U = {
    uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },
    today() { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); },
    now() { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); },
    // Dấu thời gian bản ghi (giờ địa phương, tới giây)
    stamp() { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 19); },
    money(v) { const n = Number(v) || 0; return n.toLocaleString('vi-VN'); },
    // Số kiểu VN: "1.250.000" hoặc "12,5" -> 1250000 / 12.5
    num(v) { if (typeof v === 'number') return isFinite(v) ? v : 0; return Number(String(v ?? '').replace(/[^\d,-]/g, '').replace(',', '.')) || 0; },
    date(v) { if (!v) return ''; const s = String(v); const d = s.slice(0, 10).split('-'); return d.length === 3 ? `${d[2]}/${d[1]}/${d[0]}` + (s.length > 10 ? ' ' + s.slice(11, 16) : '') : s; },
    month(v) { return String(v || '').slice(0, 7); },
    esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
    pad(n, l = 4) { return String(n).padStart(l, '0'); },
    addMonths(ym, k) { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + k, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); },
    monthEnd(ym) { const [y, m] = ym.split('-').map(Number); return ym + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0'); },
    resizeImage(file, max = 1280) {
      return new Promise((res, rej) => {
        const r = new FileReader();
        r.onerror = rej;
        r.onload = () => {
          const img = new Image();
          img.onload = () => {
            const k = Math.min(1, max / Math.max(img.width, img.height));
            const c = document.createElement('canvas');
            c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            res(c.toDataURL('image/jpeg', 0.75));
          };
          img.onerror = rej; img.src = r.result;
        };
        r.readAsDataURL(file);
      });
    }
  };

  /* ---------------- IndexedDB (ảnh + bản sao lưu) ---------------- */
  const idbs = {};
  function idb(name = IDB_NAME) {
    if (!idbs[name]) idbs[name] = new Promise((res, rej) => {
      if (!global.indexedDB) return rej(new Error('Trình duyệt không hỗ trợ IndexedDB'));
      let r; try { r = indexedDB.open(name, 1); } catch (e) { return rej(e); }
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('files')) d.createObjectStore('files');
        if (!d.objectStoreNames.contains('backups')) d.createObjectStore('backups', { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('IndexedDB bị chặn'));
    });
    return idbs[name];
  }
  function tx(store, mode, fn, dbName) {
    return idb(dbName).then(d => new Promise((res, rej) => {
      const t = d.transaction(store, mode); const s = t.objectStore(store); let out;
      const r = fn(s); if (r) r.onsuccess = () => { out = r.result; };
      t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort'));
    }));
  }

  const fileCache = new Map();
  const Files = {
    isRef: v => typeof v === 'string' && v.startsWith('idb:'),
    isData: v => typeof v === 'string' && v.startsWith('data:'),
    async put(dataUrl) {
      if (!dataUrl || Files.isRef(dataUrl)) return dataUrl || '';
      if (legacy) return dataUrl; // không có IndexedDB: giữ ảnh trong bản ghi như cũ
      const ref = 'idb:' + U.uid();
      await tx('files', 'readwrite', s => s.put(dataUrl, ref));
      fileCache.set(ref, dataUrl);
      if (CLOUD_ON) enqueue([{ k: 'f|' + ref, t: 'file', ref }]);
      return ref;
    },
    async putAs(ref, dataUrl, dbName) { await tx('files', 'readwrite', s => s.put(dataUrl, ref), dbName); if (!dbName) fileCache.set(ref, dataUrl); },
    async get(ref, dbName) {
      if (!ref) return '';
      if (!Files.isRef(ref)) return ref;
      if (!dbName && fileCache.has(ref)) return fileCache.get(ref);
      let v = '';
      try { v = await tx('files', 'readonly', s => s.get(ref), dbName) || ''; } catch (e) { v = ''; }
      if (!v && CLOUD_ON && !dbName) v = await Cloud.download(ref); // máy khác chụp: tải từ máy chủ
      if (v && !dbName) fileCache.set(ref, v);
      return v;
    }
  };
  // Tự nạp ảnh cho mọi <img data-file="idb:...">
  function hydrate(node) {
    if (!node || node.nodeType !== 1) return;
    const list = node.matches('img[data-file]') ? [node] : [...node.querySelectorAll('img[data-file]')];
    list.forEach(img => {
      const ref = img.getAttribute('data-file'); img.removeAttribute('data-file');
      Files.get(ref).then(src => { if (src) img.src = src; else { img.alt = 'Không tìm thấy ảnh'; img.classList.add('missing'); } });
    });
  }
  if (global.MutationObserver && global.document) {
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(hydrate))).observe(document.documentElement, { childList: true, subtree: true });
  }

  /* ---------------- Bộ nhớ + localStorage ---------------- */
  let mem = null;        // { meta: {__v, __seq, settings}, cols: {name: [records]} }
  let legacy = false;    // chế độ dự phòng khi không có IndexedDB: giữ định dạng v1
  const views = {};
  const bump = c => { delete views[c]; };
  const readJSON = (k, d) => { try { const t = localStorage.getItem(k); return t ? JSON.parse(t) : d; } catch (e) { return d; } };
  function writeJSON(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); }
    catch (e) { alert('Bộ nhớ trình duyệt đã đầy — chưa lưu được thay đổi. Hãy vào Thiết lập → Sao lưu để tải bản sao lưu.'); throw e; }
  }
  const colKeys = () => { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(CP)) out.push(k.slice(CP.length)); } return out; };
  function ensure() { if (!mem) throw new Error('Store chưa sẵn sàng — gọi Store.ready() trước'); }
  function col(c) { ensure(); if (!mem.cols[c]) mem.cols[c] = legacy ? [] : readJSON(CP + c, []); return mem.cols[c]; }
  function refresh(c) { if (!legacy) { mem.cols[c] = readJSON(CP + c, []); bump(c); } }
  function saveLegacy() {
    const blob = Object.assign({ __v: 1, __seq: mem.meta.__seq || {}, settings: mem.meta.settings || {} }, mem.cols);
    writeJSON(LEGACY_KEY, blob);
  }
  // Ghi theo bản ghi: gộp với bản đang lưu (có thể do tab khác vừa ghi)
  function persist(c, changed, purged, opts) {
    if (legacy) { const list = col(c); changed.forEach(r => { if (!list.includes(r)) list.unshift(r); }); if (purged) mem.cols[c] = list.filter(r => !purged.includes(r.id)); bump(c); return saveLegacy(); }
    if (CLOUD_ON && !(opts && opts.remote)) enqueue(changed.map(r => ({ k: 'r|' + c + '|' + r.id, t: 'up', col: c, id: r.id, data: r })).concat((purged || []).map(id => ({ k: 'r|' + c + '|' + id, t: 'del', col: c, id }))));
    const stored = readJSON(CP + c, []);
    const idx = new Map(stored.map((r, i) => [r.id, i]));
    const fresh = [];
    changed.forEach(r => { if (idx.has(r.id)) stored[idx.get(r.id)] = r; else fresh.push(r); });
    let out = fresh.concat(stored);
    if (purged && purged.length) { const p = new Set(purged); out = out.filter(r => !p.has(r.id)); }
    if (c === 'activity_log' && out.length > 3000) out.length = 3000;
    writeJSON(CP + c, out);
    mem.cols[c] = out; bump(c);
  }
  function saveMeta(mut) {
    if (legacy) { mut(mem.meta); return saveLegacy(); }
    const m = readJSON(MKEY, mem.meta); mut(m); writeJSON(MKEY, m); mem.meta = m;
  }

  /* ---------------- Máy chủ Supabase: hàng đợi gửi + đồng bộ ---------------- */
  // Mọi thay đổi ghi ngay vào máy (dùng được khi mất mạng), rồi xếp hàng gửi lên máy chủ
  function enqueue(ops) {
    if (!ops.length) return;
    const ob = readJSON(OKEY, []);
    ops.forEach(op => { op.ts = U.stamp() + Math.random().toString(36).slice(2, 5); const i = ob.findIndex(x => x.k === op.k); if (i >= 0) ob.splice(i, 1); ob.push(op); });
    writeJSON(OKEY, ob); Cloud.emit();
    clearTimeout(Cloud._ft); Cloud._ft = setTimeout(() => Cloud.flush().catch(e => { Cloud.error = isNetErr(e) ? 'Mất kết nối máy chủ — dữ liệu được lưu tạm trên máy' : e.message; Cloud.emit(); }), 300);
  }
  const dequeue = sent => { const keep = readJSON(OKEY, []).filter(o => !sent.some(s => s.k === o.k && s.ts === o.ts)); writeJSON(OKEY, keep); };
  const isNetErr = e => !e || /fetch|network|Failed to|timeout|load failed/i.test(String(e.message || e)) || e.code === '' ;
  // Lỗi tạm thời (mạng, máy chủ bận, phiên hết hạn): giữ lại trong hàng đợi để gửi lại. Còn lại là máy chủ từ chối thật (VD: không có quyền)
  const isRetry = (e, status) => isNetErr(e) || !status || status === 401 || status === 408 || status === 429 || status >= 500 || /^PGRST(00|30)/.test(e.code || '');
  // Ghi dữ liệu nhận từ máy chủ vào bản sao trên máy (không xếp hàng gửi lại)
  // Điều vận chưa được cấp quyền xem doanh thu: máy chủ chỉ gửi bản đơn hàng / tài xế đã bỏ giá cước, lương (order_ops, driver_ops)
  const opsView = p => CLOUD_ON && !IS_DRIVER_APP && !!p && p.role === 'dispatcher' && !p.can_price && (p.version || 0) >= 9;
  const fromOps = r => /^(order|driver)_ops$/.test(r.col) ? Object.assign({}, r, { col: r.col.slice(0, -4) }) : r;
  function applyRemote(rows, deletes) {
    if (opsView(Cloud.profile)) { rows = rows.map(fromOps); deletes = (deletes || []).map(fromOps); }
    else { rows = rows.filter(r => !/_ops$/.test(r.col)); deletes = (deletes || []).filter(r => !/_ops$/.test(r.col)); }
    const pend = new Set(readJSON(OKEY, []).map(o => o.k));
    const byCol = {};
    // Mã bản ghi lạ (có dấu nháy, ngoặc…) có thể là mã độc: bỏ qua, không đưa lên màn hình
    rows = rows.filter(r => /^[A-Za-z0-9_:.-]{1,80}$/.test(r.id));
    rows.forEach(r => { if (!pend.has('r|' + r.col + '|' + r.id)) (byCol[r.col] = byCol[r.col] || { up: [], del: [] }).up.push(Object.assign({}, r.data, { id: r.id })); });
    (deletes || []).forEach(d => { if (!pend.has('r|' + d.col + '|' + d.id)) (byCol[d.col] = byCol[d.col] || { up: [], del: [] }).del.push(d.id); });
    Object.entries(byCol).forEach(([c, x]) => persist(c, x.up, x.del, { remote: true }));
    return Object.keys(byCol).length > 0;
  }
  const dataUrlToBlob = d => fetch(d).then(r => r.blob());
  const blobToDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
  const CODE_COLS = () => { const s = new Set(['revenue', 'cost_request', 'route_fuel', 'incident', 'document', 'route', 'order']); Object.values(global.TMG_MODULES || {}).forEach(m => m.fields.some(f => f.type === 'code') && s.add(m.key)); return [...s]; };

  const Cloud = {
    on: CLOUD_ON, client: null, user: null, profile: null, error: '', realtime: '', lastSync: '', syncing: false, listeners: [],
    emit() { Cloud.listeners.forEach(f => { try { f(Cloud.state()); } catch (e) { } }); },
    onStatus(f) { Cloud.listeners.push(f); },
    onError: null,
    state() { return { on: CLOUD_ON, user: Cloud.user && Cloud.user.email, role: Cloud.profile && Cloud.profile.role, pending: readJSON(OKEY, []).length, failed: (mem && mem.meta.failed || []).length, online: global.navigator ? navigator.onLine : true, realtime: Cloud.realtime, lastSync: Cloud.lastSync, syncing: Cloud.syncing, error: Cloud.error }; },
    failedList() { return (mem && mem.meta.failed) || []; },
    driverEmail(phone) { return 'tx' + String(phone || '').replace(/\D/g, '') + '@taixe.tmgtms.vn'; },
    async rpc(fn, args) { const { data, error } = await Cloud.client.rpc(fn, args || {}); if (error) throw new Error(error.message); return data; },
    async status() { return Cloud.rpc('tmg_status'); },
    async signIn(email, password) {
      if (!Cloud.client) throw new Error(Cloud.error || 'Chưa kết nối được máy chủ');
      const { data, error } = await Cloud.client.auth.signInWithPassword({ email: String(email).trim().toLowerCase(), password });
      if (error) throw new Error(/invalid/i.test(error.message) ? 'Sai tài khoản hoặc mật khẩu' : error.message);
      await Cloud.afterLogin(data.user, false);
    },
    signOut() { try { Object.keys(localStorage).filter(k => k.startsWith(AUTH_KEY)).forEach(k => localStorage.removeItem(k)); } catch (e) { } if (Cloud.client) Cloud.client.auth.signOut().catch(() => { }); Cloud.user = Cloud.profile = null; Cloud.emit(); },
    // Đăng xuất: gửi nốt thay đổi đang chờ, rồi xoá dữ liệu công ty lưu trên máy này (máy chủ vẫn giữ đủ).
    // Chưa gửi được (mất mạng) thì cất riêng phần chưa gửi, tự gửi khi người đó đăng nhập lại trên máy này.
    async logout(withBackups) {
      try { await Promise.race([Cloud.flush(), new Promise(r => setTimeout(r, 6000))]); } catch (e) { /* mất mạng / hết phiên: cất lại bên dưới */ }
      const left = readJSON(OKEY, []), own = (Cloud.user && Cloud.user.id) || mem.meta.owner, keep = mem.meta;
      if (left.length && own) writeJSON(OKEY + ':' + own, readJSON(OKEY + ':' + own, []).concat(left));
      try { if (Cloud.client) Cloud.client.removeAllChannels(); } catch (e) { }
      Cloud.signOut();
      colKeys().forEach(c => localStorage.removeItem(CP + c)); if (own || !left.length) localStorage.removeItem(OKEY);
      mem = { meta: { __v: SCHEMA_VERSION, __seq: {}, settings: {}, noRevenue: keep.noRevenue, ownPayOnly: keep.ownPayOnly }, cols: {} }; writeJSON(MKEY, mem.meta); Object.keys(views).forEach(bump); fileCache.clear();
      // Ảnh: giữ lại ảnh chưa gửi (của mọi phiên trên máy), xoá phần còn lại
      const need = new Set(); for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/_cloud:outbox/.test(k)) readJSON(k, []).forEach(o => { if (o.t === 'file') need.add(o.ref); }); }
      try { for (const k of await tx('files', 'readonly', s => s.getAllKeys()) || []) if (!need.has(k)) await tx('files', 'readwrite', s => { s.delete(k); }); if (withBackups) await tx('backups', 'readwrite', s => { s.clear(); }); } catch (e) { console.warn('Không xoá được ảnh trên máy', e); }
      return left.length;
    },
    async afterLogin(user, background) {
      const st = await Cloud.status();
      if (!st || !st.role) { Cloud.signOut(); throw new Error('Tài khoản chưa được cấp quyền sử dụng hệ thống'); }
      const prev = readJSON(MKEY, {});
      // Quyền xem doanh thu vừa được cấp / thu hồi: xoá bản sao cũ, lấy lại đúng phần được xem
      const view = opsView(st) ? 'ops' : 'full', flip = prev.owner === user.id && (prev.view || 'full') !== view;
      if (prev.owner && (prev.owner !== user.id || flip)) { // máy dùng chung: xoá bản sao của người trước
        // thay đổi chưa gửi của người trước được cất riêng, gửi tiếp khi người đó đăng nhập lại trên máy này
        const left = readJSON(OKEY, []); if (left.length) writeJSON(OKEY + ':' + prev.owner, readJSON(OKEY + ':' + prev.owner, []).concat(left));
        colKeys().forEach(c => localStorage.removeItem(CP + c)); localStorage.removeItem(OKEY);
        mem = { meta: { __v: SCHEMA_VERSION, __seq: {}, settings: {} }, cols: {} }; writeJSON(MKEY, mem.meta); Object.keys(views).forEach(bump);
      }
      saveMeta(m => { m.owner = user.id; m.profile = st; m.view = view; });
      const mine = readJSON(OKEY + ':' + user.id, []);
      if (mine.length) { writeJSON(OKEY, mine.concat(readJSON(OKEY, []))); localStorage.removeItem(OKEY + ':' + user.id); }
      Cloud.user = user; Cloud.profile = st; Cloud.error = '';
      Cloud.subscribe();
      // App tài xế: máy chủ từ phiên bản 3 không còn gửi doanh thu / giá cước -> xoá phần đã lưu trên điện thoại từ trước rồi lấy lại
      if (IS_DRIVER_APP && (st.version || 0) >= 3 && !mem.meta.noRevenue) {
        writeJSON(OKEY, readJSON(OKEY, []).filter(o => o.col !== 'order'));
        ['order', 'revenue'].forEach(c => { localStorage.removeItem(CP + c); delete mem.cols[c]; bump(c); });
        saveMeta(m => { m.noRevenue = 1; m.lastPull = ''; });
      }
      // Từ phiên bản 6: không gửi chi phí vận hành và ứng lương của người khác về App -> xoá bản cũ trên điện thoại rồi lấy lại
      if (IS_DRIVER_APP && (st.version || 0) >= 6 && !mem.meta.ownPayOnly) {
        try { await Cloud.flush(); } catch (e) { /* chưa có mạng: vẫn còn trong hàng đợi */ }
        ['op_cost', 'cost_request'].forEach(c => { localStorage.removeItem(CP + c); delete mem.cols[c]; bump(c); });
        saveMeta(m => { m.ownPayOnly = 1; m.lastPull = ''; });
      }
      const first = !mem.meta.lastPull;
      const p = Cloud.sync().then(() => Cloud.reserve(CODE_COLS(), true)).catch(e => { Cloud.error = e.message; Cloud.emit(); });
      if (first || !background) await p;
      Cloud.emit();
    },
    async sync() {
      if (!Cloud.user || Cloud.syncing) return;
      Cloud.syncing = true; Cloud.emit();
      try { await Cloud.flush(); await Cloud.pull(); Cloud.lastSync = U.stamp(); Cloud.error = ''; Cloud.subscribe(); Cloud.autoBackup(); }
      catch (e) { Cloud.error = isNetErr(e) ? 'Mất kết nối máy chủ — dữ liệu được lưu tạm trên máy' : e.message; }
      finally { Cloud.syncing = false; Cloud.emit(); }
    },
    // Máy văn phòng tự lưu 1 bản sao dữ liệu mỗi ngày (máy tài xế chỉ có dữ liệu xe mình nên không cần)
    autoBackup() {
      if (Cloud._bk === U.today() || !Cloud.profile || Cloud.profile.role === 'driver') return;
      Cloud._bk = U.today(); Backups.auto().catch(e => console.warn('Không tạo được bản sao lưu tự động', e));
    },
    async pull() {
      // PULL_V tăng khi quyền đọc trên máy chủ mở rộng (VD: tài xế được đọc phiếu chi tạm ứng) -> lấy lại toàn bộ 1 lần
      const PULL_V = 2; const full = mem.meta.pullV !== PULL_V;
      const last = (!full && mem.meta.lastPull) || '1970-01-01T00:00:00+00:00'; let off = 0, max = last, changed = false;
      for (;;) {
        const { data, error } = await Cloud.client.from('tmg_records').select('col,id,data,updated_at').gt('updated_at', last).order('updated_at').order('col').order('id').range(off, off + 999);
        if (error) throw new Error(error.message);
        if (applyRemote(data)) changed = true;
        data.forEach(r => { if (r.updated_at > max) max = r.updated_at; });
        off += data.length; if (data.length < 1000) break;
      }
      saveMeta(m => { m.lastPull = max; m.pullV = PULL_V; });
      if (changed && Store.onChange) Store.onChange('cloud');
    },
    subscribe() {
      if (Cloud._ch || !Cloud.client) return;
      Cloud._ch = Cloud.client.channel('tmg-records').on('postgres_changes', { event: '*', schema: 'public', table: 'tmg_records' }, p => {
        const ch = p.eventType === 'DELETE' ? applyRemote([], [p.old]) : applyRemote([p.new]);
        if (ch && Store.onChange) Store.onChange('cloud');
      }).subscribe(s => { Cloud.realtime = s; Cloud.emit(); });
    },
    async flush() {
      if (!Cloud.client || !Cloud.user || Cloud._flushing) return;
      Cloud._flushing = true;
      try {
        if (!readJSON(OKEY, []).length) return;
        const { data: ses, error: sesErr } = await Cloud.client.auth.getSession();
        if (!ses || !ses.session) throw sesErr && isNetErr(sesErr) ? sesErr : new Error('Phiên đăng nhập đã hết hạn — hãy đăng xuất rồi đăng nhập lại để gửi dữ liệu đang chờ');
        let ob = readJSON(OKEY, []);
        // ảnh trước, để bản ghi tới máy khác là có ảnh
        for (const op of ob.filter(o => o.t === 'file')) {
          const d = await Files.get(op.ref); if (!d) { dequeue([op]); continue; }
          const { error } = await Cloud.client.storage.from(BUCKET).upload(op.ref.slice(4) + '.jpg', await dataUrlToBlob(d), { upsert: true, contentType: 'image/jpeg' });
          if (error && !/exists/i.test(error.message)) throw new Error(error.message);
          dequeue([op]); Cloud.emit();
        }
        ob = readJSON(OKEY, []).filter(o => o.t !== 'file');
        for (let i = 0; i < ob.length; i += 200) {
          const batch = ob.slice(i, i + 200), ups = batch.filter(o => o.t === 'up'), dels = batch.filter(o => o.t === 'del');
          if (ups.length) {
            const { error, status } = await Cloud.upsert(ups);
            if (error) { if (isRetry(error, status)) throw error; for (const o of ups) await Cloud.sendOne(o); } else dequeue(ups);
          }
          for (const o of dels) { const { error, status } = await Cloud.client.from('tmg_records').delete().eq('col', o.col).eq('id', o.id); if (error && isRetry(error, status)) throw error; dequeue([o]); }
          Cloud.emit();
        }
      } finally { Cloud._flushing = false; Cloud.emit(); }
    },
    async upsert(ops) {
      const rows = ops.map(o => ({ col: o.col, id: o.id, data: o.data })), via = opsView(Cloud.profile) ? rows.filter(r => r.col === 'order' || r.col === 'driver') : [], rest = rows.filter(r => !via.includes(r));
      if (via.length) { const r = await Cloud.client.rpc('tmg_ops_write', { p_rows: via }); if (r.error) return r; }
      return rest.length ? Cloud.client.from('tmg_records').upsert(rest, { onConflict: 'col,id', returning: 'minimal' }) : { error: null, status: 200 };
    },
    // Gửi từng bản ghi khi cả lô bị từ chối, để tách bản ghi lỗi (VD: không có quyền)
    async sendOne(o) {
      const { error, status } = await Cloud.upsert([o]);
      if (error && isRetry(error, status)) throw error;
      dequeue([o]);
      if (error) {
        saveMeta(m => { m.failed = (m.failed || []).concat([{ at: U.stamp(), col: o.col, id: o.id, msg: error.message }]).slice(-50); m.lastPull = ''; }); // lấy lại bản đúng từ máy chủ
        if (Cloud.onError) Cloud.onError('Máy chủ từ chối lưu ' + o.col + ': ' + error.message);
      }
    },
    // Hỏi máy chủ bản mới nhất của 1 bản ghi; không còn quyền xem / đã xoá thì gỡ bản trên máy, trả về null
    async fetchOne(c, id) {
      const { data, error } = await Cloud.client.from('tmg_records').select('col,id,data').eq('col', c).eq('id', id);
      if (error) throw new Error(isNetErr(error) ? 'Cần có mạng để tiếp nhận đơn' : error.message);
      applyRemote(data || [], data && data.length ? [] : [{ col: c, id }]); return data && data[0] ? Object.assign({}, data[0].data, { id }) : null;
    },
    async download(ref) {
      if (!Cloud.client || !Cloud.user) return '';
      try {
        const { data, error } = await Cloud.client.storage.from(BUCKET).download(ref.slice(4) + '.jpg');
        if (error || !data) return '';
        const d = await blobToDataUrl(data); await Files.putAs(ref, d); return d;
      } catch (e) { return ''; }
    },
    async reserve(cols, onlyMissing) {
      const need = cols.filter(c => { const b = (mem.meta.codes || {})[c]; return !onlyMissing || !b || b.end - b.next < 3; });
      if (!need.length || !Cloud.user) return;
      const res = await Cloud.rpc('tmg_reserve_many', { p_cols: need, p_n: 20 });
      saveMeta(m => { m.codes = m.codes || {}; Object.entries(res).forEach(([c, start]) => { m.codes[c] = { next: Number(start), end: Number(start) + 19 }; }); });
    },
    users: {
      list: () => Cloud.rpc('tmg_list_users'),
      create: (email, password, name, role, driverId) => Cloud.rpc('tmg_create_user', { p_email: email, p_password: password, p_name: name, p_role: role, p_driver_id: driverId || null }),
      setPassword: (userId, password) => Cloud.rpc('tmg_set_password', { p_user: userId, p_password: password }),
      // Quyền nhập cước / lương chuyến cấp riêng cho tài khoản Điều vận
      priceUsers: async () => { const { data, error } = await Cloud.client.from('tmg_profiles').select('user_id,can_price'); if (error) return []; return data.filter(x => x.can_price).map(x => x.user_id); },
      setPrice: (userId, on) => Cloud.rpc('tmg_set_price_perm', { p_user: userId, p_on: on }),
      remove: userId => Cloud.rpc('tmg_delete_user', { p_user: userId })
    },
    bootstrapAdmin: (email, password, name) => Cloud.rpc('tmg_bootstrap_admin', { p_email: email, p_password: password, p_name: name }),
    // Dữ liệu đang có trên trình duyệt này (bản chạy trên máy, v2 hoặc v1)
    localSource() {
      const meta = readJSON(LOCAL_P + 'meta', null); const blob = { __seq: {}, settings: {} };
      if (meta) { blob.__seq = meta.__seq || {}; blob.settings = meta.settings || {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(LOCAL_P + 'c:')) blob[k.slice(LOCAL_P.length + 2)] = readJSON(k, []); } }
      else { const old = readJSON(LEGACY_KEY, null); if (!old) return null; Object.assign(blob, old); }
      const counts = {}; let total = 0; Object.entries(blob).forEach(([k, v]) => { if (isCol(k, v) && k !== 'activity_log') { counts[k] = v.length; total += v.length; } });
      return { blob, counts, total };
    },
    async uploadLocal(progress) {
      const src = Cloud.localSource(); if (!src) throw new Error('Trình duyệt này không có dữ liệu chạy trên máy');
      const { blob } = src; let n = 0;
      for (const [c, list] of Object.entries(blob)) {
        if (!isCol(c, list) || c === 'activity_log') continue;
        for (const r of list) {
          if (c === 'admin') delete r.password; // không đưa mật khẩu dạng chữ lên máy chủ
          if (c === 'driver') delete r.pin;
          for (const [f, v] of Object.entries(r)) {
            if (Files.isRef(v)) { const d = await Files.get(v, LOCAL_IDB); if (d) { await Files.putAs(v, d); enqueue([{ k: 'f|' + v, t: 'file', ref: v }]); } }
            else if (Files.isData(v)) r[f] = await Files.put(v);
          }
        }
        persist(c, list); n += list.length; progress && progress(n);
      }
      if (blob.settings && Object.keys(blob.settings).length) persist('_settings', [Object.assign({}, Store.settings(), blob.settings, { id: 'main' })]);
      await Cloud.rpc('tmg_seq_floor', { p_vals: blob.__seq || {} });
      saveMeta(m => { m.codes = {}; });
      await Cloud.flush(); await Cloud.reserve(CODE_COLS());
      return n;
    }
  };

  async function bootCloud() {
    try { await idb(); } catch (e) { console.warn('Không có IndexedDB — ảnh chỉ xem được khi có mạng'); }
    mem = { meta: readJSON(MKEY, null) || { __v: SCHEMA_VERSION, __seq: {}, settings: {} }, cols: {} };
    if (!readJSON(MKEY, null)) writeJSON(MKEY, mem.meta);
    if (!global.supabase || !global.supabase.createClient) { Cloud.error = 'Không tải được thư viện kết nối máy chủ (kiểm tra mạng)'; return; }
    Cloud.client = global.supabase.createClient(CLOUD_CFG.url, CLOUD_CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: AUTH_KEY } });
    global.addEventListener('online', () => Cloud.sync());
    global.addEventListener('offline', () => Cloud.emit());
    setInterval(() => { if (Cloud.user) Cloud.sync(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Cloud.user) Cloud.sync(); });
    try {
      // Mất mạng mà phiên cần gia hạn thì thư viện thử lại rất lâu: chờ tối đa 4 giây rồi mở bằng dữ liệu trên máy
      const signedIn = !!localStorage.getItem(AUTH_KEY);
      const { data, error } = await Promise.race([Cloud.client.auth.getSession(), new Promise((_, rej) => { if (signedIn) setTimeout(() => rej(new Error('Network timeout')), 4000); })]);
      if (error && !(data && data.session)) throw error; // mất mạng đúng lúc phiên cần gia hạn: dùng dữ liệu trên máy
      if (data && data.session) await Cloud.afterLogin(data.session.user, true);
    } catch (e) {
      // Không có mạng: vẫn mở bằng dữ liệu đã lưu trên máy nếu đã đăng nhập trước đó
      Cloud.error = e.message;
      if (isNetErr(e) && mem.meta.owner && mem.meta.profile) { Cloud.user = { id: mem.meta.owner, email: mem.meta.profile.email }; Cloud.profile = mem.meta.profile; }
    }
    if (Cloud.profile) saveMeta(m => { m.profile = Cloud.profile; });
  }

  /* ---------------- Chuyển đổi / ghi toàn bộ ---------------- */
  const isCol = (k, v) => Array.isArray(v) && !k.startsWith('__');
  async function migrateBlob(blob) {
    // v1 -> v2: chuyển ảnh base64 trong bản ghi sang IndexedDB
    if (!blob.__v || blob.__v < 2) {
      for (const [k, list] of Object.entries(blob)) {
        if (!isCol(k, list)) continue;
        for (const r of list) for (const [f, v] of Object.entries(r)) if (Files.isData(v)) r[f] = await Files.put(v);
      }
      blob.__v = 2;
    }
    return blob;
  }
  function writeBlob(blob) {
    colKeys().forEach(c => localStorage.removeItem(CP + c));
    Object.entries(blob).forEach(([k, v]) => { if (isCol(k, v)) writeJSON(CP + k, v); });
    writeJSON(MKEY, { __v: SCHEMA_VERSION, __seq: blob.__seq || {}, settings: blob.settings || {} }); // ghi meta sau cùng = đánh dấu hoàn tất
    mem = { meta: readJSON(MKEY), cols: {} }; Object.keys(views).forEach(bump);
  }
  function currentBlob() {
    const blob = { __v: SCHEMA_VERSION, __seq: Object.assign({}, mem.meta.__seq), settings: Object.assign({}, mem.meta.settings) };
    (legacy ? Object.keys(mem.cols) : colKeys()).forEach(c => { blob[c] = legacy ? mem.cols[c] : readJSON(CP + c, []); });
    return blob;
  }
  async function migrateLegacy(oldText, fromPending) {
    const blob = JSON.parse(oldText);
    if (!fromPending) await Backups.add('Tự động trước khi nâng cấp dữ liệu v1 → v2', oldText, { pending: true, kind: 'migration' });
    await migrateBlob(blob);
    localStorage.removeItem(LEGACY_KEY); // đã có bản sao lưu trong IndexedDB — giải phóng chỗ trước khi ghi
    writeBlob(blob);
    await Backups.markDone();
  }

  /* ---------------- Sao lưu trong IndexedDB ---------------- */
  const Backups = {
    async add(reason, text, extra = {}) {
      if (legacy) return null;
      const rec = Object.assign({ id: 'bk_' + Date.now().toString(36) + U.uid().slice(-3), at: U.stamp(), reason, size: text.length, kind: 'manual', data: text }, extra);
      await tx('backups', 'readwrite', s => s.put(rec));
      await Backups.prune(); return rec;
    },
    async list() { if (legacy) return []; const all = await tx('backups', 'readonly', s => s.getAll()); return (all || []).map(b => Object.assign({}, b, { data: undefined })).sort((a, b) => b.id.localeCompare(a.id)); },
    async get(id) { return tx('backups', 'readonly', s => s.get(id)); },
    async markDone() { const all = await tx('backups', 'readonly', s => s.getAll()); for (const b of all || []) if (b.pending) { b.pending = false; await tx('backups', 'readwrite', s => s.put(b)); } },
    async pending() { const all = await tx('backups', 'readonly', s => s.getAll()); return (all || []).filter(b => b.pending).sort((a, b) => b.id.localeCompare(a.id))[0]; },
    async prune() {
      const all = (await tx('backups', 'readonly', s => s.getAll()) || []).sort((a, b) => b.id.localeCompare(a.id));
      const auto = all.filter(b => b.kind === 'auto'), other = all.filter(b => b.kind !== 'auto' && b.kind !== 'migration');
      const drop = auto.slice(10).concat(other.slice(30)); // bản nâng cấp dữ liệu không bao giờ tự xoá
      for (const b of drop) await tx('backups', 'readwrite', s => s.delete(b.id));
    },
    async snapshot(reason, kind = 'manual') { return Backups.add(reason, JSON.stringify(currentBlob()), { kind }); },
    async auto() {
      if (legacy) return;
      const last = (await Backups.list()).find(b => b.kind === 'auto');
      if (!last || last.at.slice(0, 10) !== U.today()) await Backups.snapshot('Tự động hằng ngày', 'auto');
    }
  };

  /* ---------------- Khởi động ---------------- */
  let readyP = null;
  async function boot() {
    if (CLOUD_ON) return bootCloud();
    let hasIDB = true; try { await idb(); } catch (e) { hasIDB = false; }
    const m = readJSON(MKEY, null);
    const old = localStorage.getItem(LEGACY_KEY);
    if (m && m.__v >= 2) {
      mem = { meta: m, cols: {} };
      if (old && hasIDB) localStorage.removeItem(LEGACY_KEY); // lần chuyển đổi trước đã sao lưu bản này
    } else if (!hasIDB) {
      legacy = true;
      const blob = old ? JSON.parse(old) : global.TMG_SEED();
      mem = { meta: { __v: 1, __seq: blob.__seq || {}, settings: blob.settings || {} }, cols: {} };
      Object.entries(blob).forEach(([k, v]) => { if (isCol(k, v)) mem.cols[k] = v; });
      if (!old) saveLegacy();
      console.warn('TMG: chạy chế độ dự phòng (không có IndexedDB)');
    } else if (old) {
      await migrateLegacy(old);
    } else {
      const pend = await Backups.pending(); // chuyển đổi trước đó bị ngắt giữa chừng
      if (pend) await migrateLegacy((await Backups.get(pend.id)).data, true);
      else writeBlob(await migrateBlob(global.TMG_SEED()));
    }
    try { await Backups.auto(); } catch (e) { console.warn('Không tạo được bản sao lưu tự động', e); }
  }

  /* ---------------- API ---------------- */
  const Store = {
    U, Files, Backups, SCHEMA_VERSION, NS,
    ready() { return readyP || (readyP = boot()); },
    isLegacy: () => legacy,
    all(c) { ensure(); return views[c] || (views[c] = col(c).filter(r => !r._deleted)); },
    get(c, id) { if (!id) return undefined; return col(c).find(r => r.id === id); }, // gồm cả bản ghi trong thùng rác (để hiển thị tên)
    cols() { ensure(); return legacy ? Object.keys(mem.cols) : colKeys(); },
    nextCode(c, prefix) {
      let n;
      if (CLOUD_ON) { // lấy số từ dải đã giữ chỗ trên máy chủ => không trùng giữa các máy
        saveMeta(m => { const b = (m.codes || {})[c]; if (b && b.next <= b.end) { n = b.next; b.next++; } });
        Cloud.reserve([c], true).catch(() => { });
        return n != null ? prefix + U.pad(n) : prefix + '-' + Date.now().toString(36).toUpperCase().slice(-6); // mất mạng: mã tạm không trùng
      }
      saveMeta(m => { m.__seq = m.__seq || {}; const base = m.__seq[c] != null ? m.__seq[c] : col(c).length; n = base + 1; m.__seq[c] = n; });
      return prefix + U.pad(n);
    },
    insert(c, rec, user) {
      const r = Object.assign({ id: U.uid() }, rec, { created_at: U.stamp(), created_by: user || Store.userName(), updated_at: '', updated_by: '' });
      persist(c, [r]); log('Thêm', c, r, user); return r;
    },
    // lg = { action, record }: ghi nhật ký với nội dung riêng thay cho "Sửa" / "Xoá"
    update(c, id, patch, user, lg) {
      refresh(c);
      const r = col(c).find(x => x.id === id); if (!r) return null;
      Object.assign(r, patch, { updated_at: U.stamp(), updated_by: user || Store.userName() });
      persist(c, [r]); log(lg ? lg.action : 'Sửa', c, lg ? { code: lg.record } : r, user); return r;
    },
    remove(c, id, user, lg) { // xoá mềm -> thùng rác
      refresh(c);
      const r = col(c).find(x => x.id === id); if (!r || r._deleted) return;
      Object.assign(r, { _deleted: U.stamp(), _deleted_by: user || Store.userName() });
      persist(c, [r]); log(lg ? lg.action : 'Xoá', c, lg ? { code: lg.record } : r, user);
    },
    // Lấy liền n mã cho nhập hàng loạt (trên máy chủ: giữ chỗ 1 dải riêng => không trùng giữa các máy)
    async codes(c, prefix, n) {
      if (!n) return [];
      if (CLOUD_ON) { const res = await Cloud.rpc('tmg_reserve_many', { p_cols: [c], p_n: n }); const s = Number(res[c]); return Array.from({ length: n }, (_, i) => prefix + U.pad(s + i)); }
      return Array.from({ length: n }, () => Store.nextCode(c, prefix));
    },
    // Ghi / xoá mềm hàng loạt (nhập file): ghi 1 lần cho cả bảng, 1 dòng nhật ký
    insertMany(c, recs, user, note) {
      if (!recs.length) return [];
      const by = user || Store.userName(), at = U.stamp();
      const out = recs.map(rec => Object.assign({ id: U.uid() }, rec, { created_at: at, created_by: by, updated_at: '', updated_by: '' }));
      persist(c, out); log(note || 'Nhập file', c, { code: out.length + ' bản ghi' }, user); return out;
    },
    removeMany(c, ids, user, note) {
      refresh(c); const set = new Set(ids), at = U.stamp(), by = user || Store.userName();
      const rs = col(c).filter(r => set.has(r.id) && !r._deleted); if (!rs.length) return 0;
      rs.forEach(r => Object.assign(r, { _deleted: at, _deleted_by: by }));
      persist(c, rs); log(note || 'Xoá hàng loạt', c, { code: rs.length + ' bản ghi' }, user); return rs.length;
    },
    restore(c, id, user) {
      refresh(c);
      const r = col(c).find(x => x.id === id); if (!r) return;
      delete r._deleted; delete r._deleted_by;
      persist(c, [r]); log('Khôi phục', c, r, user);
    },
    purge(c, id, user) { const r = Store.get(c, id); persist(c, [], [id]); log('Xoá vĩnh viễn', c, r || { id }, user); },
    trash() {
      const out = [];
      Store.cols().forEach(c => { if (c !== 'activity_log') col(c).forEach(r => { if (r._deleted) out.push({ col: c, rec: r }); }); });
      return out.sort((a, b) => String(b.rec._deleted).localeCompare(String(a.rec._deleted)));
    },
    settings() { ensure(); if (CLOUD_ON) { const r = Store.get('_settings', 'main'); return r ? Object.assign({}, r) : {}; } return (mem.meta.settings = mem.meta.settings || {}); },
    saveSettings(s) { if (CLOUD_ON) { persist('_settings', [Object.assign({}, Store.settings(), s, { id: 'main' })]); return; } saveMeta(m => { m.settings = Object.assign(m.settings || {}, s); }); },
    // Sao lưu ra file: gồm cả ảnh
    async exportJSON() {
      const blob = currentBlob(); const files = {};
      for (const [k, list] of Object.entries(blob)) if (isCol(k, list)) for (const r of list) for (const v of Object.values(r)) if (Files.isRef(v) && !files[v]) { const d = await Files.get(v); if (d) files[v] = d; }
      blob.__files = files;
      return JSON.stringify(blob);
    },
    async importJSON(txt, reason = 'Tự động trước khi khôi phục từ file') {
      const blob = JSON.parse(txt);
      if (!blob || typeof blob !== 'object' || !Object.entries(blob).some(([k, v]) => isCol(k, v))) throw new Error('File sao lưu không hợp lệ');
      if (legacy) throw new Error('Trình duyệt này không hỗ trợ khôi phục (thiếu IndexedDB)');
      await Backups.snapshot(reason);
      if (blob.__files) { for (const [ref, d] of Object.entries(blob.__files)) { await Files.putAs(ref, d); if (CLOUD_ON) enqueue([{ k: 'f|' + ref, t: 'file', ref }]); } delete blob.__files; }
      await migrateBlob(blob);
      if (CLOUD_ON) { // máy chủ: gộp theo mã bản ghi rồi gửi lên (không xoá bản ghi khác trên máy chủ)
        Object.entries(blob).forEach(([c, list]) => { if (isCol(c, list) && c !== 'activity_log') persist(c, list.map(r => { const x = Object.assign({}, r); delete x.password; return x; })); });
        await Cloud.flush(); return;
      }
      writeBlob(blob);
    },
    async restoreBackup(id) { const b = await Backups.get(id); if (!b) throw new Error('Không tìm thấy bản sao lưu'); await Store.importJSON(b.data, 'Tự động trước khi khôi phục bản ' + b.at); },
    async reset() { if (CLOUD_ON) throw new Error('Không dùng được khi chạy trên máy chủ'); await Backups.snapshot('Tự động trước khi khởi tạo lại dữ liệu mẫu'); writeBlob(await migrateBlob(global.TMG_SEED())); },
    async wipe(keep) { if (CLOUD_ON) throw new Error('Không dùng được khi chạy trên máy chủ'); await Backups.snapshot('Tự động trước khi xoá sạch dữ liệu'); const b = currentBlob(); Object.keys(b).forEach(k => { if (isCol(k, b[k]) && !keep.includes(k)) delete b[k]; }); b.__seq = {}; writeBlob(b); },
    usage() { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && (k.startsWith(P) || k === LEGACY_KEY)) n += (localStorage.getItem(k) || '').length; } return n; },
    // Phiên đăng nhập quản trị
    session() {
      if (CLOUD_ON) { const p = Cloud.profile; return p && Cloud.user ? { id: Cloud.user.id, name: p.name || Cloud.user.email, username: p.email || Cloud.user.email, role: p.role, driver_id: p.driver_id, can_price: !!p.can_price } : null; }
      try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY)); } catch (e) { return null; }
    },
    setSession(s, remember) { const t = JSON.stringify(s); sessionStorage.setItem(SESSION_KEY, t); if (remember) localStorage.setItem(SESSION_KEY, t); },
    clearSession() { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_KEY); if (CLOUD_ON) Cloud.signOut(); },
    logout: withBackups => { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_KEY); return CLOUD_ON ? Cloud.logout(withBackups) : Promise.resolve(0); },
    cloud: Cloud,
    actor: null, // App tài xế đặt tên tài xế ở đây để nhật ký ghi đúng người
    userName() { if (Store.actor) return Store.actor; const s = Store.session(); return s ? s.name : 'Hệ thống'; },
    label(c, id, field) { const r = id && Store.get(c, id); if (!r) return ''; return r[field || 'name'] || (c === 'order' && r.name) || r.plate || r.code || ''; },
    // HTML ảnh: tham chiếu IndexedDB được nạp tự động
    img(v, attrs = '') { if (!v) return ''; return Files.isRef(v) ? `<img data-file="${U.esc(v)}" ${attrs}>` : `<img src="${U.esc(v)}" ${attrs}>`; },
    onChange: null
  };
  function log(action, c, r, user) {
    if (c === 'activity_log') return;
    const e = { id: U.uid(), time: U.stamp(), user: user || Store.userName(), action, module: c, record: (r && (r.code || r.plate || r.name || r.order_no || r.id)) || '' };
    try { persist('activity_log', [e]); } catch (err) { /* nhật ký không được chặn thao tác chính */ }
  }

  /* ---- Tính toán tài chính dùng chung cho Admin & App tài xế ---- */
  // basic: chỉ phiếu chi thực tế, không tính lương và dầu ước tính (App tài xế dùng: tài xế không xem lương trong chi phí xe)
  const manualWages = () => new Set(Store.all('op_cost').filter(r => /lương/i.test(Store.label('cost_category', r.category_id))).flatMap(r => [...Array({ 'Quý': 3, 'Năm': 12 }[r.period] || 1)].map((_, i) => r.vehicle_id + '|' + (i ? U.addMonths(String(r.date).slice(0, 7), i) : String(r.date).slice(0, 7)))));
  /* ---- Lương cơ bản của ngày chia cho các chuyến chạy xong ngày đó (cùng xe) ----
     1 ngày 2 chuyến: mỗi chuyến gánh một nửa, tổng vẫn đúng 1 ngày lương. Khoá chuyến: 'r:<chuyến>' hoặc 'o:<đơn chưa có chuyến>' */
  const dayOf = x => String(x.drop_date || x.pickup_date || '').slice(0, 10);
  Store.unitOf = o => { const t = Store.tripOf(o.id); return t ? 'r:' + t.id : 'o:' + o.id; };
  let dayMemo = null;
  const dayData = () => {
    const deps = ['order', 'route', 'driver', 'vehicle', 'salary', 'op_cost', 'cost_category'].map(c => Store.all(c)); if (dayMemo && dayMemo.today === U.today() && dayMemo.deps.every((x, i) => x === deps[i])) return dayMemo;
    const units = new Map(), put = (v, d, k) => { const q = v + '|' + d; if (!units.has(q)) units.set(q, new Set()); units.get(q).add(k); };
    deps[1].forEach(r => { if (r.status === 'Hoàn thành' && r.vehicle_id) put(r.vehicle_id, dayOf(r), 'r:' + r.id); }); deps[0].forEach(o => { if (o.status === 'Hoàn thành' && o.vehicle_id && !Store.tripOf(o.id)) put(o.vehicle_id, dayOf(o), 'o:' + o.id); });
    return dayMemo = { deps, today: U.today(), units, manual: manualWages(), base: new Map() };
  };
  // [{ key, amount }] chia lương cơ bản của xe trong 1 ngày
  Store.shareBase = function (vehicle, date, amount) { const l = [...(dayData().units.get(vehicle + '|' + date) || [])].sort(), each = Math.floor(amount / (l.length || 1)); return l.map((key, i) => ({ key, amount: i === 0 ? amount - each * (l.length - 1) : each })); };
  Store.dayBase = function (vehicle, date) {
    const M = dayData(), ym = date.slice(0, 7); if (!vehicle || !date || date > M.today || M.manual.has(vehicle + '|' + ym)) return 0;
    const k = vehicle + '|' + ym; if (!M.base.has(k)) { const m = new Map(); Store.all('driver').forEach(d => { const v = d.vehicle_id || (Store.all('vehicle').find(x => x.driver_id === d.id) || {}).id; if (v === vehicle) Store.baseDays(d, ym).forEach(x => m.set(x.date, (m.get(x.date) || 0) + x.amount)); }); M.base.set(k, m); }
    return M.base.get(k).get(date) || 0;
  };
  // Số chuyến đã chạy xong + đơn xong chưa có chuyến (dùng chung cho mọi báo cáo)
  Store.tripCount = (vehicle, from, to) => { let n = 0; dayData().units.forEach((s, k) => { const i = k.lastIndexOf('|'), d = k.slice(i + 1); if (k.slice(0, i) === vehicle && (!from || d >= from) && (!to || d <= to)) n += s.size; }); return n; };
  Store.dayTrips = o => { const x = Store.tripOf(o.id) || o; return (dayData().units.get(x.vehicle_id + '|' + dayOf(x)) || new Set()).size; };
  // Phần lương cơ bản 1 đơn phải gánh
  Store.orderBase = function (o) {
    if (o.status !== 'Hoàn thành') return 0; const t = Store.tripOf(o.id), x = t || o, d = dayOf(x), s = Store.shareBase(x.vehicle_id, d, Store.dayBase(x.vehicle_id, d)).find(y => y.key === Store.unitOf(o)); return s ? Math.round(s.amount / ((t && t.order_ids || []).length || 1)) : 0;
  };
  /* Lãi lỗ theo chuyến: phân bổ ĐÚNG các dòng của Store.finance, nên tổng các chuyến + phần không gắn chuyến = lợi nhuận ở mọi báo cáo khác */
  Store.tripFinance = function (opts) {
    const f = Store.finance(opts), U1 = new Map(), other = new Map(), get = k => { if (!U1.has(k)) U1.set(k, { key: k, rev: 0, fuel: 0, trip: 0, base: 0, cost: 0 }); return U1.get(k); };
    const keyOf = r => { const o = r.oid && Store.get('order', r.oid); if (o && !o._deleted) return Store.unitOf(o); const t = r.rid && Store.get('route', r.rid); return t && !t._deleted ? 'r:' + t.id : ''; };
    const inR = d => (!opts.from || d >= opts.from) && (!opts.to || d <= opts.to), rest = (n, a) => other.set(n, (other.get(n) || 0) + a);
    Store.all('route').forEach(r => { if (r.status !== 'Hủy' && inR(dayOf(r)) && (!opts.vehicle || r.vehicle_id === opts.vehicle)) get('r:' + r.id); });
    Store.all('order').forEach(o => { if (o.status === 'Hoàn thành' && !Store.tripOf(o.id) && inR(dayOf(o)) && (!opts.vehicle || o.vehicle_id === opts.vehicle)) get('o:' + o.id); });
    f.rows.forEach(r => {
      if (r.kind === 'chiho') return;
      if (r.cat === 'Lương cơ bản' && r.src === 'Lương tài xế') { const l = Store.shareBase(r.vehicle, r.date, r.amount); if (!l.length) rest('Lương cơ bản ngày không có chuyến', r.amount); l.forEach(x => { get(x.key).base += x.amount; }); return; }
      const k = keyOf(r); if (!k) return rest(r.kind === 'rev' ? 'Doanh thu không gắn chuyến' : r.src === 'Lương tài xế' ? r.cat : r.src + ': ' + r.cat, r.kind === 'rev' ? -r.amount : r.amount);
      const x = get(k); if (r.kind === 'rev') x.rev += r.amount; else if (r.src === 'Nhiên liệu') x.fuel += r.amount; else if (r.src === 'Lương tài xế') x.trip += r.amount; else x.cost += r.amount;
    });
    const list = [...U1.values()].map(x => { const id = x.key.slice(2), t = x.key[0] === 'r' ? Store.get('route', id) : null, os = (t ? t.order_ids || [] : [id]).map(i => Store.get('order', i)).filter(o => o && !o._deleted), z = t || os[0] || {}; return Object.assign(x, { rt: t, orders: os, date: dayOf(z), vehicle: z.vehicle_id, driver: z.driver_id, km: t ? U.num(t.km_actual) : 0, profit: x.rev - x.fuel - x.trip - x.base - x.cost }); }).sort((a, b) => b.date.localeCompare(a.date));
    return { list, other: [...other.entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount), revenue: f.revenue, cost: f.cost, profit: f.profit };
  };
  /* ---- Kiểm tra thất thoát: soát chéo các mục, mỗi nhóm là một loại việc có thể làm mất tiền ----
     level: 'bad' = đang mất / sắp mất tiền, 'warn' = cần xem */
  const AUDIT_COLS = ['order', 'route', 'revenue', 'chi_ho', 'customer', 'customer_payment', 'receipt_voucher', 'invoice', 'cost_request', 'repair_ticket', 'vehicle', 'driver', 'route_fuel', 'fuel_stock', 'op_cost', 'cost_category', 'salary_extra']; let audMemo = null;
  // Số ngày nhắc, đổi ở Thiết lập công ty (để trống = mặc định)
  const remindDays = (k, def) => { const v = Store.settings()[k]; return v === '' || v == null || isNaN(v) ? def : Math.max(0, Math.round(Number(v))); }, audKey = () => { const s = Store.settings(); return [s.fuel_price, s.deposit_days, s.invoice_days].join('|'); };
  Store.audit = function () { // giữ kết quả tới khi dữ liệu đổi hoặc sang ngày mới
    const deps = AUDIT_COLS.map(c => Store.all(c)); if (!audMemo || audMemo.day !== U.today() || audMemo.fp !== audKey() || audMemo.deps.some((x, i) => x !== deps[i])) audMemo = { deps, day: U.today(), fp: audKey(), out: runAudit() };
    return audMemo.out;
  };
  const runAudit = function () {
    const depD = remindDays('deposit_days', 10), invD = remindDays('invoice_days', 15);
    const today = U.today(), ago = n => { const d = new Date(today + 'T12:00:00'); d.setDate(d.getDate() - n); return U.ymd ? U.ymd(d) : d.toISOString().slice(0, 10); }, days = d => Math.round((new Date(today) - new Date(String(d).slice(0, 10))) / 864e5);
    const O = Store.all('order'), done = O.filter(o => o.status === 'Hoàn thành'), out = [], N = U.num, base = o => N(o.freight) + N(o.anchor_fee) + N(o.storage_fee) + N(o.extra_fee), oh = o => '#/m/order?id=' + o.id, nm = o => Store.orderName(o), sub = o => [U.date(dayOf(o)), Store.label('vehicle', o.vehicle_id, 'plate'), Store.label('customer', o.customer_id)].filter(Boolean).join(' · ');
    const add = (key, level, title, why, items) => { if (items.length) out.push({ key, level, title, why, items, amount: items.reduce((s, x) => s + N(x.amount), 0) }); }, oi = (o, amount, extra) => ({ label: nm(o), sub: [sub(o), extra].filter(Boolean).join(' · '), amount, href: oh(o) });
    const RC = Store.receivables(), owes = new Set(RC.items.filter(x => x.t === 'revenue' && x.remain > 0).map(x => x.order)), revOf = new Map(); Store.all('revenue').forEach(r => { if (r.order_id && r.status !== 'Từ chối') revOf.set(r.order_id, (revOf.get(r.order_id) || []).concat(r)); });
    // --- Doanh thu
    add('no_price', 'bad', 'Đơn chạy xong chưa nhập cước', 'Chưa có cước thì chưa có doanh thu và khách chưa bị ghi nợ.', done.filter(o => !base(o) && !revOf.has(o.id)).map(o => oi(o)));
    add('no_rev', 'bad', 'Đơn có cước nhưng chưa ghi doanh thu', 'Mở đơn, bấm "Nhập cước" rồi Lưu. Đơn chưa gán xe thì gán xe trước.', done.filter(o => base(o) && !revOf.has(o.id)).map(o => oi(o, base(o))));
    add('rev_diff', 'bad', 'Doanh thu không khớp với đơn', 'Số ở mục Doanh thu khác cước trên đơn, ghi hai lần, hoặc đơn đã huỷ / xoá mà doanh thu còn.', [...revOf.entries()].flatMap(([id, l]) => { const o = Store.get('order', id), dead = !o || o._deleted || o.status === 'Hủy', f = l.filter(r => (r.type || 'Cước vận chuyển') === 'Cước vận chuyển'), s = f.reduce((a, r) => a + N(r.amount), 0); if (!f.length || (!dead && (s === base(o) || !base(o)))) return []; return [{ label: dead ? f[0].code : nm(o), sub: dead ? 'Đơn đã huỷ hoặc xoá, doanh thu vẫn còn' : `Đơn ${U.money(base(o))}, doanh thu ${U.money(s)}${f.length > 1 ? ` (${f.length} phiếu)` : ''}`, amount: Math.abs(s - (dead ? 0 : base(o))), href: '#/m/revenue?id=' + f[f.length - 1].id }]; }));
    add('dup_cont', 'bad', 'Hai đơn trùng số container', 'Cùng số container, lệch không quá 2 ngày: có thể nhập hai lần. Chuyến lấy và chuyến trả khác ngày thì không sao.', (() => { const m = new Map(), l = []; O.filter(o => o.status !== 'Hủy' && String(o.order_no || '').trim()).forEach(o => { const k = String(o.order_no).toUpperCase().replace(/[^A-Z0-9]/g, ''), x = m.get(k) || []; const d = x.find(y => Math.abs(days(dayOf(y)) - days(dayOf(o))) <= 2 && y.move_type === o.move_type); if (d) l.push(oi(o, base(o), 'trùng ' + nm(d))); m.set(k, x.concat(o)); }); return l; })());
    add('trip_no_order', 'bad', 'Chuyến chạy xong không có đơn hàng', 'Xe có chạy, tốn dầu mà không có đơn để tính tiền khách.', Store.all('route').filter(r => r.status === 'Hoàn thành' && r.type !== 'Chuyến rỗng' && !(r.order_ids || []).some(i => { const o = Store.get('order', i); return o && !o._deleted; })).map(r => ({ label: r.code, sub: [U.date(dayOf(r)), Store.label('vehicle', r.vehicle_id, 'plate'), N(r.km_actual) ? r.km_actual + ' km' : ''].filter(Boolean).join(' · '), href: '#/m/route?id=' + r.id })));
    add('stuck', 'warn', 'Đơn quá 3 ngày chưa bấm hoàn thành', 'Đơn chưa hoàn thành thì chưa ghi doanh thu, chưa tính lương chuyến.', O.filter(o => ['Đang vận chuyển', 'Chờ nhận hàng', 'Chờ tài xế xác nhận', 'Sẵn sàng'].includes(o.status) && o.pickup_date && o.pickup_date < ago(3)).map(o => oi(o, base(o), o.status)));
    // --- Thu tiền khách
    add('no_invoice', 'warn', `Quá ${invD} ngày chưa xuất hoá đơn`, 'Chưa xuất hoá đơn thì khách chưa có căn cứ trả tiền.', done.filter(o => base(o) && !o.invoice_ref && dayOf(o) && dayOf(o) < ago(invD) && !(revOf.get(o.id) || []).some(r => r.invoice_ref) && owes.has(o.id)).map(o => oi(o, base(o))));
    add('overdue', 'bad', 'Khách nợ quá hạn', 'Quá số ngày cho nợ ghi ở hồ sơ khách (để trống là 30 ngày).', Store.all('customer').flatMap(c => { const lim = ago(N(c.debt_days) || 30), l = RC.items.filter(x => x.customer === c.id && x.remain > 0 && x.date && x.date < lim); return l.length ? [{ label: c.name, sub: `${l.length} khoản, cũ nhất ${U.date(l.map(x => x.date).sort()[0])}`, amount: l.reduce((s, x) => s + x.remain, 0), href: '#/p/receivable' }] : []; }));
    add('left', 'warn', 'Khách trả dư chưa trừ vào đơn nào', 'Trả nhầm, hoặc đơn của khách chưa được nhập cước.', [['customer_payment', Store.all('customer_payment')], ['receipt_voucher', Store.all('receipt_voucher')]].flatMap(([k, l]) => l.filter(p => (RC.payInfo[p.id] || { left: 0 }).left > 0).map(p => ({ label: Store.label('customer', p.customer_id), sub: `${p.code || ''} · ${U.date(p.date)}`, amount: RC.payInfo[p.id].left, href: '#/m/' + k + '?id=' + p.id }))));
    add('bk', 'warn', 'Bảng kê không còn đúng với đơn', 'Đơn được sửa cước sau khi lập bảng kê, hoặc một đơn nằm ở hai bảng kê.', (() => { const seen = new Map(), l = []; Store.all('invoice').filter(i => i.status !== 'Đã hủy').forEach(i => { const os = (i.order_ids || []).map(x => Store.get('order', x)).filter(o => o && !o._deleted), s = os.reduce((a, o) => a + base(o), 0); if ((i.order_ids || []).length && s !== N(i.amount)) l.push({ label: i.code, sub: `Bảng kê ${U.money(i.amount)}, các đơn hiện là ${U.money(s)} (chưa VAT)`, amount: Math.abs(s - N(i.amount)), href: '#/m/invoice?id=' + i.id }); os.forEach(o => { if (seen.has(o.id)) l.push(oi(o, base(o), `nằm ở cả ${seen.get(o.id)} và ${i.code}`)); else seen.set(o.id, i.code); }); }); return l; })());
    // --- Chi hộ, cược
    const Q = Store.all('cost_request').filter(r => !Store.isSalaryAdvance(r) && r.status !== 'Từ chối'), qi = (r, extra) => ({ label: Store.costName(r) || 'Chi phí', sub: [U.date(r.date), Store.label('vehicle', r.vehicle_id, 'plate'), r.cont_no, r.code, extra].filter(Boolean).join(' · '), amount: r.amount, href: '#/m/cost_request?id=' + r.id }), ch = new Set(Store.all('chi_ho').map(c => c.cost_request_id).filter(Boolean));
    add('ch_lost', 'bad', 'Chi hộ đã duyệt nhưng chưa đòi khách', 'Công ty đã trả tiền mà khoản này chưa ghi nợ khách, thường vì chưa gắn đơn hoặc chưa chọn khách.', Q.filter(r => Store.isChiHo(r) && ['Kế toán đã duyệt', 'Đã duyệt', 'Đã chi'].includes(r.status) && !ch.has(r.id)).map(r => qi(r)));
    add('deposit', 'bad', 'Tiền cược container chưa thu lại', `Quá ${depD} ngày khách chưa trả lại (đổi số ngày ở Thiết lập công ty). Khách trả thì ghi ở Đơn hàng theo khách, phần chi hộ.`, RC.items.filter(x => x.t === 'chi_ho' && x.remain > 0 && x.date < ago(depD) && (x.rec.kind === 'Cược cont' || (N(x.rec.deposit) > 0 && !x.rec.cost_request_id) || /cược/i.test(x.rec.note || ''))).map(x => ({ label: x.rec.cont_no || x.rec.code, sub: `${U.date(x.date)} · ${Store.label('customer', x.customer)} · đã ${days(x.date)} ngày`, amount: Math.min(x.remain, N(x.rec.deposit) || x.remain), href: '#/m/chi_ho?id=' + x.id })));
    // --- Chi phí
    add('dup_cost', 'bad', 'Chi phí có thể bị báo hai lần', 'Cùng xe, cùng khoản, cùng số tiền trong 3 ngày; hoặc trùng số hoá đơn.', (() => { const l = [], tx = x => String(x || '').trim(), A = Q.map(r => ({ r, n: Math.round(Date.parse(String(r.date).slice(0, 10)) / 864e5), what: Store.costName(r) })).sort((a, b) => a.n - b.n), by = new Map(), put = (k, x) => (by.get(k) || by.set(k, []).get(k)).push(x);
      A.forEach(x => { const r = x.r, k1 = [r.vehicle_id, x.what, N(r.amount)].join('|'), k2 = tx(r.inv_no) && 'HD|' + x.what + '|' + tx(r.inv_no), p = (by.get(k1) || []).find(p => x.n - p.n <= 3 && (!p.r.cont_no || !r.cont_no || p.r.cont_no === r.cont_no)) || (k2 && (by.get(k2) || []).find(p => x.n - p.n <= 30)); if (p) l.push(qi(r, 'giống ' + p.r.code)); put(k1, x); if (k2) put(k2, x); });
      return l; })());
    add('dup_fix', 'warn', 'Sửa xe có thể tính hai lần', 'Tài xế báo Sửa xe, văn phòng lại lập Phiếu sửa chữa cùng số tiền cho xe đó.', Q.filter(r => !Store.isChiHo(r) && ['Đã duyệt', 'Đã chi'].includes(r.status) && Store.all('repair_ticket').some(t => t.approved === 'Có' && t.vehicle_id === r.vehicle_id && N(t.total) === N(r.amount) && Math.abs(days(t.start_date) - days(r.date)) <= 7)).map(r => qi(r)));
    add('wait', 'warn', 'Đề nghị chi phí chờ duyệt quá 3 ngày', 'Chưa duyệt thì chưa vào chi phí, chưa đòi được khách khoản chi hộ.', Q.filter(r => ['Chờ duyệt', 'Kế toán đã duyệt'].includes(r.status) && String(r.date).slice(0, 10) < ago(3)).map(r => qi(r, r.status)));
    add('hire', 'warn', 'Đơn xe thuê ngoài chưa nhập tiền thuê', 'Chưa có tiền thuê thì đơn hiện lời nhiều hơn thực tế.', done.filter(o => Store.isHired(o) && !N(o.hire_cost)).map(o => oi(o)));
    add('no_fuel', 'warn', 'Đơn chưa tính tiền dầu', 'Lời lỗ của đơn đang cao hơn thực tế. Điền định mức dầu ở hồ sơ xe và km chuyến thì tự tính.', done.filter(o => o.vehicle_id && !Store.isHired(o) && dayOf(o) >= ago(60) && !Store.orderFuel(o)).map(o => oi(o)));
    add('no_wage', 'warn', 'Đơn chưa nhập lương chuyến', 'Tài xế sẽ thiếu lương chuyến này khi tính lương tháng.', done.filter(o => o.driver_id && !Store.isHired(o) && dayOf(o) >= ago(60) && !N(o.trip_wage)).map(o => oi(o)));
    add('dup_fuel', 'bad', 'Tiền dầu đang tính hai lần', 'Tháng này vừa có dầu tính cho từng chuyến, vừa có khoản dầu nhập tay ở Chi phí vận hành. Chỉ giữ một cách.', Store.all('op_cost').filter(r => /dầu|nhiên liệu/i.test(Store.label('cost_category', r.category_id)) && done.some(o => (!r.vehicle_id || o.vehicle_id === r.vehicle_id) && dayOf(o).slice(0, 7) === String(r.date).slice(0, 7) && Store.orderFuel(o))).map(r => ({ label: r.vehicle_id ? Store.label('vehicle', r.vehicle_id, 'plate') : 'Chi phí chung', sub: `${U.date(r.date)} · ${r.code || ''}`, amount: r.amount, href: '#/m/op_cost?id=' + r.id })));
    add('fuel', 'warn', 'Dầu đổ nhiều hơn dầu tính cho chuyến', 'So dầu thực đổ với dầu ước tính của các chuyến trong tháng. Lệch lớn thì xem lại phiếu đổ hoặc định mức.', Store.all('vehicle').filter(v => v.subcontract !== 'Có').flatMap(v => [U.addMonths(today.slice(0, 7), -1), today.slice(0, 7)].flatMap(ym => { const b = Store.fuelBook(v.id, ym); if (!b.est || !b.fillL) return []; const over = b.diff != null ? b.diff : b.left > 400 ? b.left : 0; return over > Math.max(20, b.est * 0.05) ? [{ label: v.plate, sub: `Tháng ${ym.slice(5)}/${ym.slice(0, 4)}: đổ ${U.money(b.fillL)} lít, tính cho chuyến ${U.money(b.est)} lít${b.diff == null ? ' (chưa chốt dầu cuối tháng)' : ''}`, amount: Math.round(over * Store.fuelPrice(v.id, ym + '-28')), href: '#/p/fuel_track' }] : []; })));
    add('sunday', 'warn', 'Chủ nhật có chạy, chưa cộng ngày công', 'Vào Tài xế → Cộng lương / thưởng để cộng.', [U.addMonths(today.slice(0, 7), -1), today.slice(0, 7)].flatMap(m => Store.sundayTrips(m)).map(x => ({ label: Store.label('driver', x.driver_id), sub: `${U.date(x.date)} · ${x.trips} chuyến`, amount: Math.round(Store.dayWage(Store.get('driver', x.driver_id))), href: '#/m/salary_extra' })));
    return out;
  };
  Store.finance = function (opts) {
    const { from, to, vehicle, basic } = opts || {}; // from/to: YYYY-MM-DD
    const inRange = d => { const x = String(d || '').slice(0, 10); return (!from || x >= from) && (!to || x <= to); };
    const vOk = v => !vehicle || v === vehicle;
    const rows = [];
    Store.all('revenue').forEach(r => { if (r.status !== 'Đã xác nhận' || !inRange(r.date) || !vOk(r.vehicle_id)) return; rows.push({ kind: 'rev', vehicle: r.vehicle_id, date: r.date, cat: r.type || 'Cước vận chuyển', amount: Store.revValue(r), oid: r.order_id, rid: r.route_id }); });
    // Chi hộ khách (nâng/hạ, cược…): theo dõi riêng, KHÔNG tính vào doanh thu / chi phí / lãi
    Store.all('chi_ho').forEach(r => { if (!inRange(r.date) || !vOk(r.vehicle_id)) return; rows.push({ kind: 'chiho', vehicle: r.vehicle_id, date: r.date, cat: r.kind || 'Chi hộ', amount: U.num(r.amount) }); });
    // Không phải chi phí của xe: ứng lương (trừ lại ở bảng lương) và chi hộ khách (khách trả lại, tính qua chi_ho)
    Store.all('cost_request').forEach(r => { if (Store.isSalaryAdvance(r) || Store.isChiHo(r) || !['Đã duyệt', 'Đã chi'].includes(r.status) || !inRange(r.date) || !vOk(r.vehicle_id)) return; rows.push({ kind: 'cost', src: 'Đề nghị chi phí', vehicle: r.vehicle_id, date: r.date, cat: Store.costName(r) || 'Khác', amount: U.num(r.amount), oid: r.order_id, rid: r.route_id }); });
    // Chi phí vận hành kỳ Quý / Năm: chia đều 3 / 12 tháng kể từ tháng hạch toán (phần lẻ dồn vào tháng cuối)
    Store.all('op_cost').forEach(r => {
      if (!vOk(r.vehicle_id)) return;
      const n = { 'Quý': 3, 'Năm': 12 }[r.period] || 1; const total = U.num(r.amount); const each = Math.floor(total / n);
      const d0 = String(r.date || '').slice(0, 10); const cat = Store.label('cost_category', r.category_id) || 'Khác';
      for (let i = 0; i < n; i++) {
        const date = i === 0 ? d0 : U.addMonths(d0.slice(0, 7), i) + '-01';
        if ((n > 1 && !d0) || !inRange(date)) continue;
        rows.push({ kind: 'cost', src: 'Chi phí vận hành', vehicle: r.vehicle_id, date, cat, amount: i === n - 1 ? total - each * (n - 1) : each });
      }
    });
    // Tiền dầu: mặc định theo dầu ước tính của từng chuyến. Tháng nào xe có dầu ước tính thì KHÔNG cộng thêm phiếu đổ dầu diesel (tránh trừ hai lần);
    // tháng xe chưa ước tính chuyến nào thì lấy theo phiếu đổ. Chênh lệch ước tính / thực đổ xem ở Theo dõi dầu.
    const vm = (v, d) => v + '|' + String(d || '').slice(0, 7), done = o => o.status === 'Hoàn thành' && o.vehicle_id && vOk(o.vehicle_id), dOf = o => String(o.drop_date || o.pickup_date || '').slice(0, 10);
    const estOn = !basic && (Store.settings().fuel_basis || 'Ước tính theo chuyến') !== 'Theo phiếu đổ dầu', estM = new Set();
    if (estOn) Store.all('order').filter(done).forEach(o => { const f = Store.orderFuel(o); if (!f) return; estM.add(vm(o.vehicle_id, dOf(o))); if (inRange(dOf(o))) rows.push({ kind: 'cost', src: 'Nhiên liệu', vehicle: o.vehicle_id, date: dOf(o), cat: 'Dầu ước tính theo chuyến', ref: Store.orderName(o), amount: f.money, oid: o.id }); });
    if (!basic) Store.all('order').forEach(o => { if (U.num(o.hire_cost) && done(o) && inRange(dOf(o))) rows.push({ kind: 'cost', src: 'Thuê xe ngoài', vehicle: o.vehicle_id, date: dOf(o), cat: 'Thuê xe ngoài', ref: Store.orderName(o), amount: U.num(o.hire_cost), oid: o.id }); });
    if (!basic) Store.wageRows({ from, to, vehicle }, manualWages()).forEach(r => rows.push(r));
    Store.all('route_fuel').forEach(r => { if (!inRange(r.date) || !vOk(r.vehicle_id) || (estM.has(vm(r.vehicle_id, r.date)) && Store.isDiesel(r))) return; rows.push({ kind: 'cost', src: 'Nhiên liệu', vehicle: r.vehicle_id, date: r.date, cat: 'Nhiên liệu', amount: U.num(r.total), rid: r.route_id }); });
    Store.all('repair_ticket').forEach(r => { if (r.approved !== 'Có' || !inRange(r.start_date) || !vOk(r.vehicle_id)) return; rows.push({ kind: 'cost', src: 'Sửa chữa', vehicle: r.vehicle_id, date: r.start_date, cat: 'Sửa chữa, bảo dưỡng', amount: U.num(r.total) }); });
    const revenue = rows.filter(r => r.kind === 'rev').reduce((s, r) => s + r.amount, 0);
    const cost = rows.filter(r => r.kind === 'cost').reduce((s, r) => s + r.amount, 0);
    const chiho = rows.filter(r => r.kind === 'chiho').reduce((s, r) => s + r.amount, 0);
    return { rows, revenue, cost, chiho, profit: revenue - cost };
  };

  /* ---- Doanh thu tính theo cước GỒM VAT (mặc định) hoặc TRƯỚC VAT — chọn trong Thiết lập công ty ---- */
  Store.revBasis = () => Store.settings().rev_basis || 'Gồm VAT';
  Store.revValue = function (r) {
    const a = U.num(r.amount); if (Store.revBasis() === 'Trước VAT') return a;
    return U.num(r.total) || a + Math.round(a * (global.TMG_vatRate ? global.TMG_vatRate(r.vat) : 0));
  };

  /* ---- Công nợ khách: cước (doanh thu công nợ, gồm VAT) + chi hộ − khách thanh toán ----
     Mỗi lần thanh toán: trừ trước vào các khoản được chọn (alloc), phần còn lại tự trừ vào khoản CŨ NHẤT của khách. */
  let recMemo = null;
  Store.receivables = function () {
    const R = Store.all('revenue'), C = Store.all('chi_ho'), P = Store.all('customer_payment'), V = Store.all('receipt_voucher');
    if (recMemo && recMemo.R === R && recMemo.C === C && recMemo.P === P && recMemo.V === V) return recMemo.out;
    const vr = global.TMG_vatRate || (() => 0);
    const items = [];
    R.forEach(r => { if (r.status !== 'Đã xác nhận' || r.collect !== 'Công nợ' || !r.customer_id) return; const a = U.num(r.amount); items.push({ t: 'revenue', id: r.id, rec: r, customer: r.customer_id, date: r.date || '', inv: r.invoice_ref || '', order: r.order_id || '', due: U.num(r.total) || a + Math.round(a * vr(r.vat)), paid: 0 }); });
    C.forEach(r => { if (!r.customer_id) return; items.push({ t: 'chi_ho', id: r.id, rec: r, customer: r.customer_id, date: r.date || '', inv: r.invoice_ref || '', order: r.order_id || '', due: U.num(r.amount), paid: 0 }); });
    items.sort((a, b) => a.date.localeCompare(b.date) || a.inv.localeCompare(b.inv) || (a.t === b.t ? 0 : a.t === 'revenue' ? -1 : 1));
    const byKey = new Map(items.map(x => [x.t + '|' + x.id, x]));
    // Phiếu thu (mục cũ) cũng là tiền khách trả: trừ vào các đơn của bảng kê gắn kèm trước, dư thì trừ khoản cũ nhất
    const fromVoucher = V.map(v => { const ids = new Set((Store.get('invoice', v.invoice_id) || {}).order_ids || []); return Object.assign({}, v, { auto: '', alloc: ids.size ? items.filter(x => ids.has(x.order)).map(x => ({ t: x.t, id: x.id })) : [] }); });
    const pays = P.concat(fromVoucher).sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.created_at || '').localeCompare(String(b.created_at || '')));
    const payInfo = {};
    pays.forEach(p => {
      let left = U.num(p.amount); const used = [];
      const take = (x, want) => { const n = Math.max(0, Math.min(left, x.due - x.paid, want)); if (n > 0) { x.paid += n; left -= n; used.push({ t: x.t, id: x.id, a: n }); } };
      (p.alloc || []).forEach(a => { const x = byKey.get(a.t + '|' + a.id); if (x && x.customer === p.customer_id) take(x, U.num(a.a) || Infinity); });
      if (p.auto !== 'Không') items.forEach(x => { if (left > 0 && x.customer === p.customer_id) take(x, Infinity); });
      payInfo[p.id] = { used, left };
    });
    items.forEach(x => { x.remain = x.due - x.paid; x.status = x.remain <= 0 ? 'Đã thanh toán' : x.paid > 0 ? 'Thanh toán một phần' : 'Chưa thanh toán'; });
    const out = { items, byKey, payInfo };
    recMemo = { R, C, P, V, out }; return out;
  };
  // Tiền cước đã thu của 1 bảng kê, dù ghi ở Khách thanh toán hay Phiếu thu
  Store.invoicePaid = function (inv) {
    const ids = new Set(inv.order_ids || []), its = ids.size ? Store.receivables().items.filter(x => x.t === 'revenue' && ids.has(x.order)) : [];
    return its.length ? its.reduce((s, x) => s + x.paid, 0) : Store.all('receipt_voucher').filter(x => x.invoice_id === inv.id).reduce((s, x) => s + U.num(x.amount), 0);
  };
  Store.invoiceState = inv => { const p = Store.invoicePaid(inv), t = U.num(inv.total) || U.num(inv.amount); return p <= 0 ? 'Chưa thanh toán' : p >= t ? 'Đã thanh toán' : 'Thanh toán chưa đủ'; };
  // Máy này đang xem bản không có tiền (điều vận): việc gỡ / trả doanh thu do máy chủ làm
  Store.isOps = () => !!CLOUD_ON && opsView(Cloud.profile);
  Store.paidOf = (t, id) => { const x = Store.receivables().byKey.get(t + '|' + id); return x ? x.paid : 0; };

  /* ---- Phiếu chi tạm ứng cho tài xế: trừ dần theo chi phí / dầu tài xế nhập "Trừ vào tạm ứng" ---- */
  /* Số dư tạm ứng được phép ÂM: tài xế chi vượt tiền ứng = tài xế chi hộ công ty. Phiếu âm tự được bù bằng phiếu còn tiền khác của
     cùng tài xế (cũ trước), nên công ty ứng tiếp là tự trừ phần âm. Phần bù chỉ ghi cố định (carry_in / carry_out) khi quyết toán. */
  const advRaw = function (pv) {
    const reqs = Store.all('cost_request').filter(c => c.advance_id === pv.id && c.status !== 'Từ chối');
    const fuels = Store.all('route_fuel').filter(f => f.advance_id === pv.id);
    const pending = reqs.filter(c => !['Đã duyệt', 'Đã chi'].includes(c.status)).reduce((s, c) => s + U.num(c.amount), 0);
    const used = reqs.reduce((s, c) => s + U.num(c.amount), 0) + fuels.reduce((s, f) => s + U.num(f.total), 0);
    return { reqs, fuels, used, pending, raw: U.num(pv.amount) - used - U.num(pv.carry_in) + U.num(pv.carry_out) };
  };
  const isOpenAdv = p => p.kind === 'Tạm ứng cho tài xế' && p.adv_status !== 'Đã quyết toán';
  // { list: [{ pv, used, pending, raw, remain, moves }], total, pending }; moves: { from, to, a } = phiếu "to" bù cho phiếu "from"
  Store.advanceWallet = function (driverId) {
    const list = driverId ? Store.all('payment_voucher').filter(p => p.driver_id === driverId && isOpenAdv(p)).map(pv => Object.assign({ pv, moves: [] }, advRaw(pv))).sort((a, b) => String(a.pv.date).localeCompare(String(b.pv.date)) || String(a.pv.created_at).localeCompare(String(b.pv.created_at))) : [];
    list.forEach(x => { x.remain = x.raw; });
    list.filter(x => x.raw < 0).forEach(n => list.filter(x => x.raw > 0).forEach(p => { const a = Math.min(-n.remain, p.remain); if (a > 0) { n.remain += a; p.remain -= a; const m = { from: n.pv.id, to: p.pv.id, a }; n.moves.push(m); p.moves.push(m); } }));
    return { list, total: list.reduce((s, x) => s + x.raw, 0), pending: list.reduce((s, x) => s + x.pending, 0) };
  };
  Store.advanceUse = function (pv) {
    const x = isOpenAdv(pv) && Store.advanceWallet(pv.driver_id).list.find(a => a.pv.id === pv.id); if (x) return x;
    const r = advRaw(pv); return Object.assign(r, { remain: r.raw, moves: [] });
  };
  /* ---- Ứng lương: đề nghị chi phí với hình thức "Ứng lương (trừ vào lương)" ----
     Chỉ khoản ĐÃ CHI mới trừ. Mỗi khoản gắn với đúng 1 bảng lương (salary_id) nên không trừ hai lần;
     chi sau khi tài xế đã xác nhận lương tháng đó thì chuyển sang bảng lương tháng kế tiếp. */
  Store.SALARY_ADVANCE = 'Ứng lương (trừ vào lương)';
  Store.isSalaryAdvance = r => !!r && r.pay_method === Store.SALARY_ADVANCE;
  Store.costName = r => Store.isSalaryAdvance(r) ? 'Ứng lương' : r.item || Store.label('cost_category', r.category_id);
  // Nội dung ghi nhật ký khi xoá đề nghị chi phí
  Store.costLog = (r, why) => [r.code, Store.costName(r) || 'Chi phí', U.money(r.amount) + ' đ', r.cont_no, why && 'Lý do: ' + why].filter(Boolean).join(' · ');
  // Đơn khởi tạo nhanh có tên, số container có thể bổ sung sau
  Store.orderName = o => !o ? '' : [o.name, o.order_no].filter(Boolean).join(' · ') || o.code || '';
  // Tên 3 điểm của tuyến theo loại hàng. Xuất: lấy rỗng -> kho đóng -> hạ; Nhập: lấy hàng -> rút hàng -> trả rỗng
  Store.pointNames = move => ({ 'Nhập': ['Điểm lấy hàng', 'Điểm rút hàng', 'Nơi trả rỗng'], 'Rỗng': ['Nơi lấy rỗng', '', 'Nơi hạ rỗng'], 'Nội địa': ['Điểm lấy hàng', 'Điểm dừng', 'Điểm trả hàng'] }[move] || ['Nơi lấy rỗng', 'Kho đóng hàng', 'Điểm hạ']);
  /* ---- Yêu cầu văn phòng gửi tài xế (driver_task) ----
     Hạ tạm depot: Mới gửi → Đã nhận → Đã hạ → Đã lấy. Loại khác: Mới gửi → Đã nhận → Đã xong */
  Store.TASK_DROP = 'Hạ tạm depot'; Store.TASK_PICK = 'Lấy cont từ depot';
  Store.TASK_KINDS = [Store.TASK_DROP, Store.TASK_PICK, 'Đi đóng / rút hàng', 'Yêu cầu khác'];
  Store.TASK_END = ['Đã lấy', 'Đã xong', 'Hủy'];
  Store.taskNext = t => t.status === 'Mới gửi' ? ['Đã nhận', 'Đã nhận yêu cầu', 'received_at'] : t.kind === Store.TASK_DROP ? (t.status === 'Đã nhận' ? ['Đã hạ', 'Đã hạ cont ở depot', 'dropped_at'] : t.status === 'Đã hạ' ? ['Đã lấy', 'Đã lấy cont ra', 'picked_at'] : null) : t.status === 'Đã nhận' ? ['Đã xong', t.kind === Store.TASK_PICK ? 'Đã lấy cont ra' : 'Đã làm xong', 'done_at'] : null;
  const dayGap = (a, b) => Math.round((new Date(String(b).slice(0, 10)) - new Date(String(a).slice(0, 10))) / 864e5);
  // Cont đang nằm ở depot: đã hạ mà chưa lấy (tài xế bấm "Đã lấy", hoặc yêu cầu "Lấy cont" gắn với nó đã xong)
  Store.depotStays = function () {
    const T = Store.all('driver_task'), today = U.today();
    return T.filter(t => t.kind === Store.TASK_DROP && t.status === 'Đã hạ' && !T.some(p => p.kind === Store.TASK_PICK && p.drop_id === t.id && p.status === 'Đã xong')).map(t => {
      const l = Store.get('location', t.location_id) || {}, from = String(t.dropped_at || t.date || today).slice(0, 10), days = Math.max(1, dayGap(from, today) + 1), o = Store.get('order', t.order_id) || {};
      return { t, loc: l, order: o, from, days, due: t.due_date || '', left: t.due_date ? dayGap(today, t.due_date) : null, fee: days * U.num(l.price_day), pick: T.find(p => p.kind === Store.TASK_PICK && p.drop_id === t.id && !Store.TASK_END.includes(p.status)) };
    }).sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')));
  };
  // Link chỉ đường của 1 nơi: ưu tiên link Google Maps đã lưu, không có thì tìm theo tên + địa chỉ
  Store.mapUrl = l => { const u = String((l || {}).map_url || '').trim(), x = u && !/^[a-z]+:/i.test(u) && /^[\w-]+(\.[\w-]+)+/.test(u) ? 'https://' + u : u; return /^https?:\/\//i.test(x) ? x : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([(l || {}).name, (l || {}).address, (l || {}).province].filter(Boolean).join(', ')); };
  Store.telOf = p => { const m = /\+?\d[\d .-]{6,}\d/.exec(p || ''); return m ? m[0].replace(/[^\d+]/g, '') : ''; };
  Store.pointsOf = (move, a, b, c) => { const n = Store.pointNames(move); return [[n[0], Store.label('location', a)], [n[1] || 'Kho hàng', b || ''], [n[2], Store.label('location', c)]].filter((x, i) => i !== 1 || n[1] || x[1]); };
  // Tuyến của chuyến: chuyến 1 đơn thì lấy theo đơn (văn phòng sửa đơn là App đổi theo), điểm nào đơn chưa có thì lấy ở chuyến
  Store.routePoints = (r, orders) => { const o = orders && orders.length === 1 ? orders[0] : {}; return Store.pointsOf(o.move_type || r.move_type || (r.type === 'Chuyến rỗng' ? 'Rỗng' : ''), o.pickup_location || r.from_location, o.stuff_place || r.stuff_place, o.drop_location || r.to_location); };
  // Chuyến xe của một đơn (mỗi đơn thường có đúng 1 chuyến) — dùng để xem chung một chỗ
  let tripMemo = null;
  Store.tripOf = function (orderId) {
    const R = Store.all('route'); if (!tripMemo || tripMemo.R !== R) { const m = new Map(); R.forEach(r => { if (r.status !== 'Hủy') (r.order_ids || []).forEach(i => { if (!m.has(i)) m.set(i, r); }); }); tripMemo = { R, m }; }
    return tripMemo.m.get(orderId);
  };
  // Đơn đi tới đâu về tiền cước: chạy xong mới nhập cước, nhập xong tự ghi doanh thu
  let revMemo = null;
  Store.freightState = function (o) {
    const R = Store.all('revenue'); if (!revMemo || revMemo.R !== R) revMemo = { R, s: new Set(R.filter(r => r.status !== 'Từ chối').map(r => r.order_id)) };
    if (o.status === 'Hủy') return ''; if (revMemo.s.has(o.id)) return 'Đã ghi doanh thu';
    const has = U.num(o.freight) + U.num(o.anchor_fee) + U.num(o.storage_fee) + U.num(o.extra_fee) > 0;
    return o.status === 'Hoàn thành' ? (has ? 'Chờ ghi doanh thu' : 'Chờ nhập cước') : has ? 'Đã có cước' : '';
  };
  /* ---- Lương theo chuyến ghi trên đơn hàng (trip_wage), trả cho tài xế của đơn ----
     Đơn có ghi lương chuyến thì dùng số đó; chuyến không ghi thì tính theo định mức (norm). Trả về { wage, trips, noNorm } */
  Store.driverTrips = function (driverId, ym, norm) {
    const inM = x => String(x.drop_date || x.pickup_date || '').slice(0, 7) === ym, done = x => x.driver_id === driverId && x.status === 'Hoàn thành' && inM(x);
    const paid = Store.all('order').filter(o => done(o) && U.num(o.trip_wage) > 0), rts = Store.all('route').filter(done);
    const hasWage = r => (r.order_ids || []).some(i => { const o = Store.get('order', i); return o && !o._deleted && U.num(o.trip_wage) > 0; });
    let wage = paid.reduce((s, o) => s + U.num(o.trip_wage), 0), noNorm = 0;
    rts.filter(r => !hasWage(r)).forEach(r => { const w = norm ? norm(r) : 0; if (w == null) noNorm++; else wage += w; });
    return { wage, noNorm, trips: rts.length + paid.filter(o => !rts.some(r => (r.order_ids || []).includes(o.id))).length };
  };
  /* ---- Theo dõi dầu ---- */
  Store.fuelNorm = function (v, empty) { const q = Store.all('fuel_quota').find(x => x.vehicle_group === (v || {}).group_id) || {}, l = U.num((v || {}).fuel_norm) || U.num(q.loaded); return empty ? U.num(q.empty) || l : l; };
  // Giá dầu gần nhất xe đã đổ tới ngày đó, không có thì giá tham chiếu trong Thiết lập
  Store.isDiesel = r => !/xăng|ure/i.test(r.fuel_type || '');
  let priceMemo = null;
  Store.fuelPrice = function (vehicleId, date) {
    const F = Store.all('route_fuel'), ref = Store.settings().fuel_price; if (!priceMemo || priceMemo.F !== F || priceMemo.ref !== ref) priceMemo = { F, ref, m: new Map() };
    const k = vehicleId + '|' + (date || ''); if (!priceMemo.m.has(k)) priceMemo.m.set(k, fuelPrice0(vehicleId, date)); return priceMemo.m.get(k);
  };
  // Dầu ước tính của 1 chuyến: số bạn nhập trên đơn; chưa nhập thì tự tính km thực chạy × định mức xe × giá dầu
  // Xe thuê ngoài: dầu và tài xế do chủ xe lo, công ty chỉ trả tiền thuê (order.hire_cost)
  Store.isHired = o => (Store.get('vehicle', o.vehicle_id) || {}).subcontract === 'Có';
  Store.orderFuel = function (o) {
    if (U.num(o.fuel_cost)) return { l: U.num(o.fuel_l), money: U.num(o.fuel_cost), auto: false };
    if (Store.isHired(o)) return null;
    const t = Store.tripOf(o.id), km = t ? U.num(t.km_actual) / ((t.order_ids || []).length || 1) : 0, norm = km ? Store.fuelNorm(Store.get('vehicle', o.vehicle_id), o.move_type === 'Rỗng') : 0;
    const l = Math.round(km * norm / 10) / 10, p = l ? U.num(o.fuel_price) || Store.fuelPrice(o.vehicle_id, o.drop_date || o.pickup_date) : 0;
    return l && p ? { l, money: Math.round(l * p), auto: true } : null;
  };
  /* ---- Lương cơ bản theo ngày công ----
     1 ngày = lương tháng ÷ 26. Chỉ tính thứ 2 → thứ 7; chủ nhật không tính (có làm thì cộng ở "Cộng lương / thưởng").
     Tháng làm đủ thì tổng đúng bằng lương tháng: tháng 27 ngày thường không vượt, tháng 24-25 ngày thường thì ngày công cuối bù cho đủ. */
  Store.WORK_DAYS = 26;
  Store.dayWage = d => U.num((d || {}).base_salary) / Store.WORK_DAYS;
  const isSunday = d => new Date(d + 'T12:00:00').getDay() === 0;
  // Danh sách { date, amount } các ngày công của tài xế trong tháng, tới ngày `upto` (mặc định cả tháng)
  Store.baseDays = function (d, ym, upto, whole) {
    const slip = Store.all('salary').find(s => s.driver_id === d.id && s.month === ym && s.status !== 'Đã hủy'), base = slip ? U.num(slip.base) + U.num(slip.allowance) : U.num(d.base_salary);
    // Chưa điền ngày bắt đầu: tính từ ngày tạo hồ sơ; tháng đã lập bảng lương (hoặc đang lập: whole) thì tính cả tháng
    const start = String(d.salary_from || (slip || whole ? ym + '-01' : d.created_at) || '').slice(0, 10); if (!start || !base || (d.active === 'Không' && !d.salary_to)) return [];
    const end = U.monthEnd(ym), a = start > ym + '-01' ? start : ym + '-01', b = d.salary_to && d.salary_to < end ? d.salary_to : end, days = [];
    for (let k = +a.slice(8); a <= b && k <= +b.slice(8); k++) { const x = ym + '-' + String(k).padStart(2, '0'); if (!isSunday(x)) days.push(x); }
    const full = a === ym + '-01' && b === end; let sum = 0;
    // có bảng lương: chia đúng số trên bảng lương; chưa có: lương tháng ÷ 26 mỗi ngày
    return days.map((date, n) => { const cum = ((full || slip) && n === days.length - 1) || n + 1 >= Store.WORK_DAYS ? base : Math.min(base, Math.round(base / Store.WORK_DAYS) * (n + 1)), amount = cum - sum; sum = cum; return { date, amount }; }).filter(x => !upto || x.date <= upto);
  };
  // Cộng lương / thưởng / trừ lương: số có dấu
  Store.EXTRA_KINDS = ['Làm chủ nhật / ngày lễ', 'Thưởng', 'Phụ cấp', 'Nghỉ không lương', 'Phạt / trừ khác'];
  Store.extraByDay = r => ['Làm chủ nhật / ngày lễ', 'Nghỉ không lương'].includes(r.kind);
  Store.extraSigned = r => (['Nghỉ không lương', 'Phạt / trừ khác'].includes(r.kind) ? -1 : 1) * U.num(r.amount);
  Store.monthExtra = (driverId, ym) => Store.all('salary_extra').filter(r => r.driver_id === driverId && U.month(r.date) === ym).reduce((s, r) => s + Store.extraSigned(r), 0);
  // Chủ nhật có chạy chuyến mà chưa cộng ngày công
  Store.sundayTrips = function (ym) {
    const out = new Map(); Store.all('route').filter(r => r.status === 'Hoàn thành' && r.driver_id).forEach(r => { const d = String(r.drop_date || r.pickup_date || '').slice(0, 10); if (d.slice(0, 7) !== ym || !isSunday(d)) return; const k = r.driver_id + '|' + d; if (!Store.all('salary_extra').some(x => x.driver_id === r.driver_id && x.date === d && x.kind === Store.EXTRA_KINDS[0])) out.set(k, { driver_id: r.driver_id, date: d, trips: (out.get(k) || { trips: 0 }).trips + 1 }); });
    return [...out.values()].sort((a, b) => a.date.localeCompare(b.date));
  };
  /* Lương tài xế trong báo cáo: lương cơ bản mỗi ngày công trừ 1 LẦN (chạy mấy chuyến cũng vậy, không chạy vẫn trừ), lương chuyến trừ theo từng chuyến,
     cộng lương / thưởng theo ngày ghi. Chỉ tính tới hôm nay. Xe-tháng đã nhập "Lương" ở Chi phí vận hành (manual) thì dùng số đó, không cộng thêm. */
  Store.wageRows = function (opts, manual) {
    const { from, to, vehicle } = opts, rows = [], skip = (v, d) => manual.has(v + '|' + String(d).slice(0, 7)), dOf = o => String(o.drop_date || o.pickup_date || '').slice(0, 10);
    const add = (v, d, cat, amount, ref, oid) => { if (amount && (!vehicle || v === vehicle) && !skip(v, d)) rows.push({ kind: 'cost', src: 'Lương tài xế', vehicle: v, date: d, cat, amount, ref, oid }); };
    const ins = d => (!from || d >= from) && (!to || d <= to), today = U.today(), paid = {};
    Store.all('order').forEach(o => { if (o.status !== 'Hoàn thành' || !U.num(o.trip_wage)) return; const d = dOf(o), k = o.driver_id + '|' + d.slice(0, 7); paid[k] = (paid[k] || 0) + U.num(o.trip_wage); if (ins(d)) add(o.vehicle_id, d, 'Lương chuyến', U.num(o.trip_wage), Store.orderName(o), o.id); });
    Store.all('driver').forEach(d => {
      const v = d.vehicle_id || (Store.all('vehicle').find(x => x.driver_id === d.id) || {}).id || ''; if (vehicle && v !== vehicle) return;
      Store.all('salary_extra').filter(r => r.driver_id === d.id && ins(r.date)).forEach(r => add(v, r.date, 'Cộng lương / thưởng', Store.extraSigned(r), [r.kind, r.note].filter(Boolean).join(': ')));
      const start = String(d.salary_from || d.created_at || '').slice(0, 10); if (!start) return;
      const a = from && from > start ? from : start, b = [today, d.salary_to, to].filter(Boolean).sort()[0]; if (a > b) return;
      for (let ym = a.slice(0, 7); ym <= b.slice(0, 7); ym = U.addMonths(ym, 1)) {
        Store.baseDays(d, ym, today).filter(x => ins(x.date)).forEach(x => add(v, x.date, 'Lương cơ bản', x.amount, d.name));
        // Bảng lương có lương chuyến cao hơn số ghi trên đơn (tính theo định mức tuyến): cộng phần chênh vào cuối kỳ
        const s = Store.all('salary').find(s => s.driver_id === d.id && s.month === ym && s.status !== 'Đã hủy'), last = U.monthEnd(ym) < today ? U.monthEnd(ym) : today, more = s ? U.num(s.trip_salary) - (paid[d.id + '|' + ym] || 0) : 0; if (more > 0 && ins(last)) add(v, last, 'Lương chuyến', more, `${d.name}: theo bảng lương ${s.code || ''}`);
      }
    });
    return rows;
  };
  const fuelPrice0 = function (vehicleId, date) {
    const f = Store.all('route_fuel').filter(r => r.vehicle_id === vehicleId && U.num(r.price) && (!date || String(r.date) <= date)).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    return f ? U.num(f.price) : U.num(Store.settings().fuel_price);
  };
  // Sổ dầu 1 xe trong 1 tháng. used / diff chỉ có khi đã đo dầu cuối kỳ (close); dấu + = xe dùng nhiều hơn tính
  Store.fuelBook = function (vehicleId, ym) {
    const of = m => Store.all('fuel_stock').find(x => x.vehicle_id === vehicleId && x.month === m), has = x => x !== '' && x != null;
    const rec = of(ym), prev = of(U.addMonths(ym, -1)), carried = !(rec && has(rec.open_l)) && !!prev && has(prev.close_l);
    const inM = d => String(d || '').slice(0, 7) === ym, r1 = x => Math.round(x * 100) / 100;
    const fills = Store.all('route_fuel').filter(r => r.vehicle_id === vehicleId && inM(r.date) && Store.isDiesel(r)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const orders = Store.all('order').filter(o => o.vehicle_id === vehicleId && o.status === 'Hoàn thành' && inM(o.drop_date || o.pickup_date)).sort((a, b) => String(a.drop_date || a.pickup_date).localeCompare(String(b.drop_date || b.pickup_date)));
    const open = rec && has(rec.open_l) ? U.num(rec.open_l) : carried ? U.num(prev.close_l) : 0, openPrice = U.num(rec && rec.open_price) || Store.fuelPrice(vehicleId, ym + '-01');
    const fillL = r1(fills.reduce((s, r) => s + U.num(r.liters), 0)), fillM = fills.reduce((s, r) => s + U.num(r.total), 0), E = orders.map(o => Store.orderFuel(o)), est = r1(E.reduce((s, f) => s + (f ? f.l : 0), 0)), estM = E.reduce((s, f) => s + (f ? f.money : 0), 0);
    const close = rec && has(rec.close_l) ? U.num(rec.close_l) : null, avg = open + fillL ? (open * (openPrice || (fillL ? fillM / fillL : 0)) + fillM) / (open + fillL) : 0;
    const used = close == null ? null : r1(open + fillL - close), noFuel = E.filter(f => !f).length;
    return { rec, open, openPrice, carried, fills, fillL, fillM, orders, est, estM, noFuel, left: r1(open + fillL - est), close, used, diff: used == null ? null : r1(used - est), diffM: used == null ? null : Math.round(used * avg - estM) };
  };
  /* ---- Sổ chi phí của một đơn / chuyến (nội bộ): mọi khoản chi tách rõ + lời lỗ ----
     Kế toán duyệt là khoản tài xế báo vào đơn. Chi phí xe = khoản đã duyệt + dầu + lương chuyến. Chi hộ khách trả lại nên đứng riêng, không tính lời lỗ. */
  let reqMemo = null, fuelMemo = null;
  const groupBy = (list, key) => { const m = new Map(); list.forEach(r => { const k = r[key]; if (k) (m.get(k) || m.set(k, []).get(k)).push(r); }); return m; };
  Store.orderBook = function (o) {
    const C = Store.all('cost_request'), F = Store.all('route_fuel');
    if (!reqMemo || reqMemo.C !== C) reqMemo = { C, byOrder: groupBy(C, 'order_id'), byRoute: groupBy(C.filter(r => !r.order_id), 'route_id') };
    if (!fuelMemo || fuelMemo.F !== F) fuelMemo = { F, byRoute: groupBy(F, 'route_id') };
    const t = Store.tripOf(o.id), n = t ? (t.order_ids || []).length : 1; // chuyến chở nhiều đơn: khoản ghi chung cho chuyến chia đều
    const own = (reqMemo.byOrder.get(o.id) || []).map(r => ({ r, amount: U.num(r.amount) })), shared = (t && reqMemo.byRoute.get(t.id) || []).map(r => ({ r, amount: Math.round(U.num(r.amount) / n), shared: n > 1 }));
    const rows = own.concat(shared).filter(x => !Store.isSalaryAdvance(x.r) && x.r.status !== 'Từ chối').map(x => Object.assign(x, { name: Store.costName(x.r) || 'Chi phí khác', chiho: Store.isChiHo(x.r), ok: ['Kế toán đã duyệt', 'Đã duyệt', 'Đã chi'].includes(x.r.status) })).sort((a, b) => a.chiho - b.chiho || String(a.r.date).localeCompare(String(b.r.date)));
    const sum = f => rows.filter(f).reduce((s, x) => s + x.amount, 0), fills = t ? fuelMemo.byRoute.get(t.id) || [] : [];
    const ef = Store.orderFuel(o), fuel = ef ? ef.money : Math.round(fills.reduce((s, r) => s + U.num(r.total), 0) / n), fuelSrc = ef ? (ef.auto ? `Tự tính theo định mức: ${ef.l} lít` : `Dầu tính cho chuyến ${ef.l} lít`) : fuel ? 'Dầu đổ trong chuyến' : '';
    const base = U.num(o.freight) + U.num(o.anchor_fee) + U.num(o.storage_fee) + U.num(o.extra_fee), rev = Store.revBasis() === 'Trước VAT' ? base : base + Math.round(base * (global.TMG_vatRate ? global.TMG_vatRate(o.vat || '8%') : 0));
    const wage = U.num(o.trip_wage), cost = sum(x => !x.chiho && x.ok), base1 = Store.orderBase(o), hire = U.num(o.hire_cost), total = cost + fuel + wage + base1 + hire;
    return { rows, cost, hire, base: base1, wait: sum(x => !x.ok), fuel, fuelSrc, wage, rev, total, profit: rev - total };
  };
  Store.DEL_WAIT = 'Chờ duyệt xoá';
  // Khoản chi có sẵn trên App tài xế; charge = tính vào đâu (văn phòng đổi được khi duyệt)
  Store.CHI_HO = 'Chi hộ khách';
  Store.COST_ITEMS = [['Phí nâng', Store.CHI_HO], ['Phí hạ', Store.CHI_HO], ['Vé cổng', Store.CHI_HO], ['Lấy cont rỗng', Store.CHI_HO], ['Sửa xe', 'Chi phí xe']];
  Store.isChiHo = r => !!r && r.charge === Store.CHI_HO && !Store.isSalaryAdvance(r);
  Store.advanceMonth = r => r.salary_month || U.month(r.date);
  // Khoản ứng lương đã chi mà chưa trừ vào bảng lương nào (bảng lương bị huỷ / xoá thì tính lại là chưa trừ)
  Store.openSalaryAdvances = function (driverId, ym) {
    return Store.all('cost_request').filter(r => {
      if (!Store.isSalaryAdvance(r) || r.driver_id !== driverId || r.status !== 'Đã chi' || (ym && Store.advanceMonth(r) > ym)) return false;
      const s = Store.get('salary', r.salary_id); return !s || !!s._deleted || s.status === 'Đã hủy';
    });
  };
  // Gắn các khoản chưa trừ vào bảng lương rồi tính lại thực lĩnh
  Store.linkSalaryAdvances = function (salaryId, isNew) {
    const s = Store.get('salary', salaryId); if (!s || s._deleted || s.status === 'Đã hủy') return s;
    if (isNew || ['Tạo mới', 'Gửi tài xế'].includes(s.status)) Store.openSalaryAdvances(s.driver_id, s.month).forEach(r => Store.update('cost_request', r.id, { salary_id: s.id }));
    const sum = Store.all('cost_request').filter(r => r.salary_id === s.id && r.status === 'Đã chi').reduce((a, r) => a + U.num(r.amount), 0);
    const extra = isNew || ['Tạo mới', 'Gửi tài xế'].includes(s.status) ? Store.monthExtra(s.driver_id, s.month) : U.num(s.extra);
    if (sum === U.num(s.app_advance) && extra === U.num(s.extra)) return s;
    return Store.update('salary', s.id, { app_advance: sum, extra, total: Store.salaryTotal(Object.assign({}, s, { app_advance: sum, extra })) });
  };
  Store.salaryTotal = r => U.num(r.base) + U.num(r.trip_salary) + U.num(r.allowance) + U.num(r.extra) - U.num(r.deduct) - U.num(r.app_advance);

  // Các phiếu tạm ứng còn hiệu lực của tài xế, cũ nhất trước
  Store.openAdvances = function (driverId) {
    return Store.advanceWallet(driverId).list;
  };
  // Chọn phiếu để trừ: phiếu cũ nhất còn đủ tiền, nếu không có thì phiếu cũ nhất còn tiền
  Store.pickAdvance = function (driverId, amount) {
    // Hết tiền vẫn trừ được: ghi vào phiếu mới nhất, số dư thành âm
    const all = Store.openAdvances(driverId), open = all.filter(a => a.remain > 0), a = open.find(x => x.remain >= amount) || open[0] || all[all.length - 1];
    return a ? a.pv : null;
  };

  // Đồng bộ khi tab khác (VD: App tài xế) thay đổi dữ liệu
  global.addEventListener('storage', e => {
    if (!mem || legacy) return;
    if (e.key === null) { mem.cols = {}; Object.keys(views).forEach(bump); }
    else if (e.key === MKEY) mem.meta = readJSON(MKEY, mem.meta);
    else if (e.key.startsWith(CP)) { const c = e.key.slice(CP.length); delete mem.cols[c]; bump(c); }
    else return;
    if (Store.onChange) Store.onChange(e.key);
  });

  global.Store = Store;
  global.U = U;
})(window);
