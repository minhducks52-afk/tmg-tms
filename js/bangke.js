/* TMG TMS - Bảng kê cước + bảng chi hộ gửi khách (theo mẫu Excel của TMG) và đồng bộ đơn hàng -> doanh thu / chi hộ */
(function (global) {
  'use strict';
  const S = () => global.Store, U = global.U;
  const num = v => U.num(v);
  const rateOf = v => global.TMG_vatRate(v);
  const plateKey = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const nameKey = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
  const loc = id => (id && S().get('location', id) || {}).name || '';
  const dOf = o => o.drop_date || o.pickup_date || '';

  // Chi hộ của 1 đơn: ưu tiên bản ghi Chi hộ gắn đơn (có thể đã sửa tay), không có thì lấy từ đơn
  let chMemo = null; // chi hộ gom theo đơn, dựng lại khi dữ liệu đổi
  const recsOf = id => { const C = S().all('chi_ho'); if (!chMemo || chMemo.C !== C) { const m = new Map(); C.forEach(c => { if (c.order_id) (m.get(c.order_id) || m.set(c.order_id, []).get(c.order_id)).push(c); }); chMemo = { C, m }; } return chMemo.m.get(id) || []; };
  function chihoRec(o) { return recsOf(o.id).find(c => !c.cost_request_id); }
  // Các khoản tài xế gửi từ App, đã duyệt, thuộc đơn này
  const appRecs = o => recsOf(o.id).filter(c => c.cost_request_id).sort((a, b) => String(a.code).localeCompare(String(b.code)));
  const appSum = (o, k) => appRecs(o).reduce((s, c) => s + num(c[k]), 0);
  function chihoOfOrder(o) {
    const b = chihoBase(o), ap = appRecs(o); if (!ap.length) return Object.assign(b, { note: '' });
    const inv = (a, k) => [...new Set([a].concat(ap.map(c => c[k])).filter(Boolean))].join(', ');
    const other = {}; ap.filter(c => num(c.deposit)).forEach(c => { other[c.kind] = (other[c.kind] || 0) + num(c.deposit); });
    return { lift: b.lift + appSum(o, 'lift'), liftInv: inv(b.liftInv, 'lift_inv'), drop: b.drop + appSum(o, 'drop'), dropInv: inv(b.dropInv, 'drop_inv'), dep: b.dep + appSum(o, 'deposit'), total: b.total + appSum(o, 'amount'), note: Object.entries(other).map(([k, v]) => k + ' ' + U.money(v)).join('; ') };
  }
  function chihoBase(o) {
    const c = chihoRec(o);
    if (c) return { lift: num(c.lift), liftInv: c.lift_inv || o.lift_inv || '', drop: num(c.drop), dropInv: c.drop_inv || o.drop_inv || '', dep: num(c.deposit), total: num(c.amount) };
    const lift = Math.max(0, num(o.lift_fee) - appSum(o, 'lift')), drop = Math.max(0, num(o.drop_fee) - appSum(o, 'drop')), dep = num(o.deposit);
    return { lift, liftInv: o.lift_inv || '', drop, dropInv: o.drop_inv || '', dep, total: lift + drop + dep };
  }

  // Phần GỬI KHÁCH của 1 đơn: cước + phát sinh (có VAT) + từng khoản chi hộ. Không chứa chi phí nội bộ, lương, dầu, lãi lỗ
  function custDoc(o) {
    const rate = rateOf(o.vat || '8%'), ch = chihoOfOrder(o), b = chihoRec(o);
    const freight = [['Cước vận chuyển', num(o.freight)], ['Neo cont', num(o.anchor_fee)], ['Lưu bãi', num(o.storage_fee)], ['Phụ phí khác', num(o.extra_fee)]].filter(x => x[1]).map(([name, amount]) => ({ name, amount }));
    const base = freight.reduce((s, x) => s + x.amount, 0), vat = Math.round(base * rate), chiho = [];
    if (ch.lift) chiho.push({ name: 'Phí nâng', inv: ch.liftInv, amount: ch.lift });
    if (ch.drop) chiho.push({ name: 'Phí hạ', inv: ch.dropInv, amount: ch.drop });
    const kinds = {}; appRecs(o).filter(c => num(c.deposit)).forEach(c => { kinds[c.kind] = (kinds[c.kind] || 0) + num(c.deposit); });
    Object.entries(kinds).forEach(([name, amount]) => chiho.push({ name, amount }));
    const left = ch.total - chiho.reduce((s, x) => s + x.amount, 0); if (left > 0) chiho.push({ name: b && b.kind === 'Phí khác' ? 'Chi hộ khác' : 'Cược cont / chi hộ khác', amount: left });
    const main = num(o.freight);
    return { o, freight, main, extra: base - main, base, vatRate: o.vat || '8%', vat, freightTotal: base + vat, chiho, chihoTotal: ch.total, total: base + vat + ch.total };
  }
  // Đơn hàng thuộc bảng kê: theo danh sách đơn đã chốt, không có thì theo khách + khoảng ngày (+ booking)
  function ordersOf(inv) {
    const ids = inv.order_ids || [];
    let os = ids.length ? ids.map(id => S().get('order', id)).filter(o => o && !o._deleted)
      : S().all('order').filter(o => o.customer_id === inv.customer_id && o.status === 'Hoàn thành' && (!inv.from || dOf(o) >= inv.from) && (!inv.to || dOf(o) <= inv.to));
    const bks = String(inv.booking || '').split(/[,;\s]+/).map(s => s.trim().toUpperCase()).filter(Boolean);
    if (!ids.length && bks.length) os = os.filter(o => bks.includes(String(o.booking || '').toUpperCase()));
    return os.sort((a, b) => dOf(a).localeCompare(dOf(b)) || String(a.order_no).localeCompare(String(b.order_no)));
  }

  function rows(inv) {
    const rate = rateOf(inv.vat || '8%');
    const list = ordersOf(inv).map((o, i) => {
      const plate = (o.vehicle_id && S().get('vehicle', o.vehicle_id) || {}).plate || '';
      const freight = num(o.freight), anchor = num(o.anchor_fee), storage = num(o.storage_fee), extra = num(o.extra_fee);
      const base = freight + anchor + storage + extra, vat = Math.round(base * rate);
      const pick = loc(o.pickup_location), drop = loc(o.drop_location), ch = chihoOfOrder(o);
      const big = /40|45/.test(o.cont_size || '');
      return {
        no: i + 1, id: o.id, cont: o.order_no || '', booking: o.booking || '', plate, date: dOf(o), s20: o.cont_size && !big ? 1 : 0, s40: big || !o.cont_size ? 1 : 0,
        pick, place: o.stuff_place || '', drop, freight, anchor, storage, extra, base, vat, total: base + vat, note: '',
        desc: `Cước vận chuyển tuyến: lấy ${o.move_type === 'Rỗng' ? 'rỗng ' : ''}tại: ${pick}${o.stuff_place ? ', đóng/rút hàng tại: ' + o.stuff_place : ''}, hạ tại: ${drop}, số cont ${o.order_no || ''}, biển kiểm soát: ${plate}`,
        ch
      };
    });
    const sum = k => list.reduce((s, r) => s + (typeof k === 'function' ? k(r) : r[k]), 0);
    const t = { n20: sum('s20'), n40: sum('s40'), freight: sum('freight'), anchor: sum('anchor'), storage: sum('storage'), extra: sum('extra'), vat: sum('vat'), total: sum('total'),
      lift: sum(r => r.ch.lift), drop: sum(r => r.ch.drop), dep: sum(r => r.ch.dep), chiho: sum(r => r.ch.total) };
    const has = { place: list.some(r => r.place), anchor: t.anchor > 0, storage: t.storage > 0, extra: t.extra > 0, dep: t.dep > 0, chiho: t.chiho > 0 };
    return { list, t, has, rate };
  }
  const chihoOf = inv => rows(inv).t.chiho;

  // "THÁNG 10 NĂM 2026" hoặc "TỪ 01/10/2026 ĐẾN 15/10/2026"
  function periodText(inv, list) {
    const ds = list.map(r => r.date).filter(Boolean).sort();
    const f = inv.from || ds[0] || '', t = inv.to || ds[ds.length - 1] || '';
    const lastDay = t && U.monthEnd(t.slice(0, 7)) === t;
    if (f && t && f.slice(0, 7) === t.slice(0, 7) && (f.endsWith('-01') && lastDay || !inv.from)) return `THÁNG ${f.slice(5, 7)} NĂM ${f.slice(0, 4)}`;
    if (f && t) return `TỪ ${U.date(f)} ĐẾN ${U.date(t)}`;
    return f ? `THÁNG ${f.slice(5, 7)} NĂM ${f.slice(0, 4)}` : '';
  }

  /* ---------- Excel ---------- */
  function excel(inv) {
    const X = global.TMG_XLSX, set = S().settings(), cust = S().get('customer', inv.customer_id) || {};
    const { list, t, has, rate } = rows(inv);
    const per = periodText(inv, list), vatPct = Math.round(rate * 100);
    const logo = () => { const im = X.imageFrom(set.logo, 92); if (im) Object.assign(im, { col: 0, row: 0, dx: 6, dy: 4 }); return im; };
    const header = (sh, lastCol, title, withTax) => {
      sh.image = logo();
      sh.merge(2, 1, lastCol, 1, set.company || 'CÔNG TY TNHH TMG LOGISTICS', 'company');
      let r = 2;
      if (withTax && set.tax_code) sh.merge(2, r++, lastCol, r - 1, 'MST: ' + set.tax_code, 'bold');
      if (set.address) sh.merge(2, r++, lastCol, r - 1, set.address, 'small');
      const ct = [set.email, set.phone ? 'Phone: ' + set.phone : ''].filter(Boolean).join('   ·   ');
      if (ct) sh.merge(2, r++, lastCol, r - 1, ct, 'small');
      sh.height(6, 26).merge(0, 6, lastCol, 6, title + ' ' + per, 'title');
      sh.merge(1, 8, lastCol, 8, 'KÍNH GỬI: ' + String(cust.name || '').toUpperCase(), 'bold');
      sh.merge(1, 9, lastCol, 9, 'Địa chỉ: ' + (cust.address || ''), 'def');
      sh.merge(1, 10, lastCol, 10, 'MST: ' + (cust.tax_code || ''), 'def');
    };
    // Cột chung A..G (+ tuyến đường)
    const common = (sh, c0) => {
      const H = 12;
      [['Số', 0], ['Số Container', 1], ['Booking', 2], ['Số xe', 3], ['Ngày vận chuyển', 4]].forEach(([l, c]) => sh.merge(c, H, c, H + 2, l, 'th'));
      sh.merge(5, H, 6, H + 1, 'CONT', 'th').set(5, H + 2, '20', 'th').set(6, H + 2, '40', 'th');
      const route = [['CẢNG NÂNG\n(Pick up)', 'pick']].concat(has.place ? [['Địa điểm đóng/ rút hàng', 'place']] : []).concat([['Cảng Hạ\n(Drop-off)', 'drop']]);
      sh.merge(c0, H, c0 + route.length - 1, H, 'Tuyến đường', 'th');
      route.forEach(([l], i) => sh.merge(c0 + i, H + 1, c0 + i, H + 2, l, 'th'));
      return route;
    };
    const rowCommon = (sh, r, x, c0, route) => {
      sh.set(0, r, x.no, 'int').set(1, r, x.cont, 'td').set(2, r, x.booking, 'td').set(3, r, x.plate, 'td');
      const sd = X.serial(x.date); sh.set(4, r, sd == null ? '' : sd, 'date');
      sh.set(5, r, x.s20 || '', 'int').set(6, r, x.s40 || '', 'int');
      route.forEach(([, k], i) => sh.set(c0 + i, r, x[k], 'td'));
    };
    const footer = (sh, r, lastCol, label, total, payee, bank, sign) => {
      sh.merge(0, r, 1, r, label, 'bold').set(2, r, total, 'boldMoney').merge(3, r, 5, r, '(Đã gồm thuế GTGT)', 'italic');
      r += 2;
      sh.merge(0, r++, lastCol, r - 1, 'Đề nghị quý công ty thanh toán cho công ty chúng tôi số tiền nêu trên bằng chuyển khoản.', 'nowrap');
      if (payee) sh.merge(0, r++, lastCol, r - 1, payee, 'nowrap');
      if (bank) sh.merge(0, r++, lastCol, r - 1, '- Số tài khoản: ' + bank, 'nowrap');
      r += 1;
      sh.merge(1, r, 4, r, 'XÁC NHẬN CỦA KHÁCH HÀNG', 'center').merge(Math.max(7, lastCol - 3), r, lastCol, r, sign, 'center');
      sh.printArea = 'A1:' + X.colName(lastCol) + (r + 6); // chừa chỗ ký tên; cột diễn giải nằm ngoài vùng in
    };
    const sheets = [];

    // Sheet 1: bảng kê cước
    {
      const sh = X.Sheet('bảng kê'), c0 = 7, H = 12, first = H + 3;
      const route = common(sh, c0);
      let c = c0 + route.length;
      const money = [['Cước Vận Chuyển\n( Chưa VAT )', 'freight', true]].concat(has.anchor ? [['Neo cont', 'anchor']] : []).concat(has.storage ? [['Lưu bãi', 'storage']] : []).concat(has.extra ? [['Phụ phí khác', 'extra']] : []);
      const mc = money.map(([l, k]) => { sh.merge(c, H, c, H + 2, l, 'th'); return { k, c: c++ }; });
      const cVat = c++, cTot = c++, cNote = c++, cDesc = c + 1;
      sh.merge(cVat, H, cVat, H + 2, `Thuế VAT\n( ${vatPct}%)`, 'th').merge(cTot, H, cTot, H + 2, 'Tổng tiền XHĐ\nTotal Amount', 'th').merge(cNote, H, cNote, H + 2, 'Ghi chú', 'th');
      sh.set(cDesc, H + 2, 'Diễn giải xuất hóa đơn', 'bold');
      header(sh, cNote, 'BẢNG KÊ CƯỚC VẬN CHUYỂN', false);
      const A = X.colName, m1 = A(mc[0].c), mN = A(mc[mc.length - 1].c);
      list.forEach((x, i) => {
        const r = first + i; rowCommon(sh, r, x, c0, route);
        mc.forEach(({ k, c }) => sh.set(c, r, x[k] || '', 'money'));
        sh.set(cVat, r, x.vat, 'money', `ROUND(SUM(${m1}${r}:${mN}${r})*${rate},0)`).set(cTot, r, x.total, 'money', `SUM(${m1}${r}:${A(cVat)}${r})`).set(cNote, r, x.note, 'tdl');
        sh.set(cDesc, r, x.desc, 'nowrap');
      });
      const last = first + list.length - 1, tr = last + 1;
      sh.merge(0, tr, 4, tr, 'TỔNG CỘNG', 'tot');
      [[5, t.n20], [6, t.n40]].forEach(([cc, v]) => sh.set(cc, tr, v, 'totInt', list.length ? `SUM(${A(cc)}${first}:${A(cc)}${last})` : ''));
      route.forEach((_, i) => sh.set(c0 + i, tr, '', 'tot'));
      const tv = { freight: t.freight, anchor: t.anchor, storage: t.storage, extra: t.extra };
      mc.forEach(({ k, c }) => sh.set(c, tr, tv[k], 'totMoney', list.length ? `SUM(${A(c)}${first}:${A(c)}${last})` : ''));
      sh.set(cVat, tr, t.vat, 'totMoney', list.length ? `SUM(${A(cVat)}${first}:${A(cVat)}${last})` : '').set(cTot, tr, t.total, 'totMoney', list.length ? `SUM(${A(cTot)}${first}:${A(cTot)}${last})` : '').set(cNote, tr, '', 'tot');
      footer(sh, tr + 2, cNote, 'Tổng phí xuất HĐ cần TT:', t.total, '- Đơn vị thụ hưởng: ' + (set.company || 'CÔNG TY TNHH TMG LOGISTICS'), set.bank, set.company || 'CÔNG TY TNHH TMG LOGISTICS');
      sh.set(2, tr + 2, t.total, 'boldMoney', `${A(cTot)}${tr}`);
      sh.cols = [7, 17, 18, 12.5, 12.5, 6, 6].concat(route.map(([, k]) => k === 'place' ? 40 : 24)).concat(mc.map(() => 15)).concat([14, 17, 18, 3, 60]);
      sh.height(H, 22).height(H + 1, 30);
      sheets.push(sh);
    }

    // Sheet 2: chi hộ (chỉ các cont có chi hộ)
    if (has.chiho) {
      const sh = X.Sheet('chi hộ'), c0 = 7, H = 12, first = H + 3;
      const route = common(sh, c0);
      let c = c0 + route.length;
      const cols = [['PHÍ NÂNG', 'lift', 'money'], ['SỐ HĐ', 'liftInv', 'td'], ['PHÍ HẠ', 'drop', 'money'], ['SỐ HĐ', 'dropInv', 'td']].concat(has.dep ? [['CƯỢC / KHÁC', 'dep', 'money']] : []);
      sh.merge(c, H, c + cols.length - 1, H, 'Phí Chi Hộ\nĐã bao gồm VAT', 'th');
      const cc = cols.map(([l, k, st]) => { sh.merge(c, H + 1, c, H + 2, l, 'th'); return { k, st, c: c++ }; });
      const cTot = c++, cNote = c++, cDesc = c + 1;
      sh.merge(cTot, H, cTot, H + 2, 'Tổng phí chi hộ', 'th').merge(cNote, H, cNote, H + 2, 'Ghi chú', 'th');
      sh.set(cDesc, H + 2, 'Diễn giải', 'bold');
      header(sh, cNote, 'BẢNG CHI HỘ', true);
      const A = X.colName, moneyCols = cc.filter(x => x.st === 'money');
      const chl = list.filter(x => x.ch.total > 0).map((x, i) => Object.assign({}, x, { no: i + 1 }));
      chl.forEach((x, i) => {
        const r = first + i; rowCommon(sh, r, x, c0, route);
        cc.forEach(({ k, st, c }) => sh.set(c, r, x.ch[k] || '', st));
        sh.set(cTot, r, x.ch.total, 'money', moneyCols.map(m => A(m.c) + r).join('+')).set(cNote, r, x.ch.note || '', 'tdl');
        sh.set(cDesc, r, x.desc.replace('Cước vận chuyển tuyến', 'Chi hộ nâng/hạ tuyến'), 'nowrap');
      });
      const last = first + chl.length - 1, tr = last + 1;
      sh.merge(0, tr, 4, tr, 'TỔNG CỘNG', 'tot');
      [[5, chl.reduce((s, x) => s + x.s20, 0)], [6, chl.reduce((s, x) => s + x.s40, 0)]].forEach(([k, v]) => sh.set(k, tr, v, 'totInt', `SUM(${A(k)}${first}:${A(k)}${last})`));
      route.forEach((_, i) => sh.set(c0 + i, tr, '', 'tot'));
      const tv = { lift: t.lift, drop: t.drop, dep: t.dep };
      cc.forEach(({ k, st, c }) => sh.set(c, tr, st === 'money' ? tv[k] : '', st === 'money' ? 'totMoney' : 'tot', st === 'money' ? `SUM(${A(c)}${first}:${A(c)}${last})` : ''));
      sh.set(cTot, tr, t.chiho, 'totMoney', `SUM(${A(cTot)}${first}:${A(cTot)}${last})`).set(cNote, tr, '', 'tot');
      const payee = set.chiho_payee ? '- Tên người thụ hưởng: ' + set.chiho_payee : '- Đơn vị thụ hưởng: ' + (set.company || 'CÔNG TY TNHH TMG LOGISTICS');
      footer(sh, tr + 2, cNote, 'Tổng phí chi hộ cần TT:', t.chiho, payee, set.chiho_bank || set.bank, set.company || 'CÔNG TY TNHH TMG LOGISTICS');
      sh.set(2, tr + 2, t.chiho, 'boldMoney', `${A(cTot)}${tr}`);
      sh.cols = [7, 17, 18, 12.5, 12.5, 6, 6].concat(route.map(([, k]) => k === 'place' ? 40 : 22)).concat(cc.map(x => x.st === 'money' ? 14 : 12)).concat([16, 16, 3, 60]);
      sh.height(H, 30).height(H + 1, 22);
      sheets.push(sh);
    }
    return X.build(sheets);
  }
  function fileName(inv) {
    const cust = (S().get('customer', inv.customer_id) || {}).name || 'khach';
    const short = nameKey(cust).replace(/cong ty|co phan|tnhh|cp /g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
    return `Bang-ke-${short || 'khach'}-${(inv.booking || inv.code || '').replace(/[^A-Za-z0-9]+/g, '')}-${(inv.from || inv.to || U.today()).slice(0, 7)}.xlsx`;
  }

  /* ---------- Đồng bộ đơn hàng -> doanh thu + chi hộ ---------- */
  // Phí nâng / hạ ghi trên đơn là TỔNG của container: phần tài xế đã gửi từ App được trừ ra để không tính hai lần
  function syncChiho(o, user) {
    const st = S(); let did = '';
    const lift = Math.max(0, num(o.lift_fee) - appSum(o, 'lift')), drop = Math.max(0, num(o.drop_fee) - appSum(o, 'drop')), dep = num(o.deposit), sum = o.status === 'Hủy' ? 0 : lift + drop + dep;
    const c = chihoRec(o);
    const kind = lift && drop ? 'Nâng + hạ' : lift ? 'Phí nâng' : drop ? 'Phí hạ' : 'Cược cont';
    const chv = { date: dOf(o) || U.today(), customer_id: o.customer_id, vehicle_id: o.vehicle_id || '', cont_no: o.order_no, lift, drop, deposit: dep, amount: sum, lift_inv: o.lift_inv || '', drop_inv: o.drop_inv || '', kind };
    if (sum > 0) {
      if (!c) { st.insert('chi_ho', Object.assign({ code: st.nextCode('chi_ho', 'CH'), order_id: o.id, invoice_ref: o.invoice_ref || '' }, chv), user); did = 'tạo'; }
      else { const p = {}; Object.keys(chv).forEach(k => { if (String(c[k] ?? '') !== String(chv[k] ?? '')) p[k] = chv[k]; }); if (Object.keys(p).length) { st.update('chi_ho', c.id, p, user); did = 'sửa'; } }
    } else if (c && (num(c.lift) || num(c.drop) || num(c.deposit)) && (!st.paidOf('chi_ho', c.id) || appRecs(o).length)) { st.remove('chi_ho', c.id, user); did = 'xoá'; } // đã có khoản từ App thay thế: tiền khách trả tự chuyển sang khoản đó
    return did;
  }
  const dayDiff = (a, b) => Math.abs(new Date(String(a).slice(0, 10)) - new Date(String(b).slice(0, 10))) / 864e5;
  const sameCont = (o, no, date) => plateKey(no) && plateKey(o.order_no) === plateKey(no) && dayDiff(dOf(o) || U.today(), date || U.today()) <= 15;
  const live = id => { const o = id && S().get('order', id); return !!o && !o._deleted; };
  // Nhập từ file Excel: đơn trùng container với khoản tài xế đã gửi thì gộp, không tính hai lần
  const mergeApp = (o, user) => { absorbQuick(o, user); linkApp(o, user); if (appRecs(o).length) syncChiho(fillOrder(S().get('order', o.id), user), user); };
  // Đơn nhập sau khi tài xế đã gửi chi phí: gắn theo số container (lệch tối đa 15 ngày); đổi khách trên đơn thì đổi theo
  // Khoản tài xế gửi đã duyệt tự điền vào ô Phí nâng / Phí hạ + số HĐ trên đơn, kế toán không nhập lại.
  // Ô văn phòng đã nhập thì giữ số lớn hơn (coi là cùng một khoản); ô do hệ thống điền (x_auto) thì luôn chạy theo khoản tài xế
  function fillOrder(o, user) {
    const st = S(), p = {}, b = chihoRec(o), recs = appRecs(o);
    [['lift', 'lift_fee', 'lift_inv'], ['drop', 'drop_fee', 'drop_inv']].forEach(([k, fee, inv]) => {
      const auto = num(o[k + '_auto']), cur = num(o[fee]) || (b ? num(b[k]) : 0), sum = appSum(o, k);
      const want = auto && num(o[fee]) === auto ? sum : Math.max(cur, sum);
      if (want !== num(o[fee])) p[fee] = want || '';
      const mark = want === sum && (auto || !cur) ? sum : num(o[fee]) === auto ? sum : 0; if ((mark || '') !== (o[k + '_auto'] || '')) p[k + '_auto'] = mark || '';
      const no = [...new Set(recs.map(c => c[inv]).filter(Boolean))].join(', ');
      if (no !== (o[inv] || '') && (!o[inv] || o[inv] === o[inv + '_auto'])) { p[inv] = no; p[inv + '_auto'] = no; }
    });
    if (b && !num(o.deposit) && num(b.deposit)) p.deposit = num(b.deposit); // chi hộ nhập tay ở mục Chi hộ: giữ lại trên đơn
    return Object.keys(p).length ? st.update('order', o.id, p, user) : o;
  }
  function linkApp(o, user) {
    const st = S();
    st.all('chi_ho').filter(c => c.cost_request_id && !live(c.order_id) && sameCont(o, c.cont_no, c.date)).forEach(c => { st.update('chi_ho', c.id, { order_id: o.id, customer_id: o.customer_id, invoice_ref: c.invoice_ref || o.invoice_ref || '' }, user); st.update('cost_request', c.cost_request_id, { order_id: o.id, customer_id: o.customer_id }, user); });
    appRecs(o).filter(c => (o.customer_id && c.customer_id !== o.customer_id) || (o.order_no && c.cont_no !== o.order_no)).forEach(c => st.update('chi_ho', c.id, { customer_id: o.customer_id || c.customer_id, cont_no: o.order_no || c.cont_no }, user));
  }
  // Nhập container hàng loạt (Excel / nhập nhanh) mà container đó đã có đơn giao tài xế: gộp vào đơn mới, không để hai đơn
  function absorbQuick(o, user) {
    const st = S(); if (!o || !o.order_no) return 0;
    const qs = st.all('order').filter(q => q.id !== o.id && q.quick && !num(q.freight) && (!q.vehicle_id || !o.vehicle_id || q.vehicle_id === o.vehicle_id) && sameCont(o, q.order_no, dOf(q)));
    qs.forEach(q => {
      const p = {}; ['name', 'driver_note', 'accepted_by', 'accepted_at', 'stuff_place'].forEach(k => { if (q[k] && !o[k]) p[k] = q[k]; }); if (Object.keys(p).length) st.update('order', o.id, p, user);
      ['cost_request', 'chi_ho', 'document'].forEach(c => st.all(c).filter(r => r.order_id === q.id && (c !== 'chi_ho' || r.cost_request_id)).forEach(r => st.update(c, r.id, { order_id: o.id }, user)));
      st.all('route').filter(r => (r.order_ids || []).includes(q.id)).forEach(r => st.update('route', r.id, { order_ids: r.order_ids.map(i => i === q.id ? o.id : i) }, user));
      st.all('chi_ho').filter(r => r.order_id === q.id).forEach(r => st.remove('chi_ho', r.id, user)); st.remove('order', q.id, user);
    });
    return qs.length;
  }
  // Giữ chuyến và đơn khớp nhau (chuyến 1 đơn, chưa xong): đơn có điểm nào thì chuyến theo điểm đó;
  // đơn chưa gán xe / tài xế thì nhận theo chuyến (thiếu xe thì App không cập nhật được trạng thái đơn)
  function syncRoute(r, user) {
    const st = S(); if (!r || r._deleted || ['Hoàn thành', 'Hủy'].includes(r.status)) return;
    const os = (r.order_ids || []).map(i => st.get('order', i)).filter(o => o && !o._deleted);
    os.forEach(o => { if (!o.vehicle_id && r.vehicle_id) st.update('order', o.id, { vehicle_id: r.vehicle_id, driver_id: o.driver_id || r.driver_id || '' }, user); });
    if (os.length !== 1) return; const o = os[0], p = {};
    [['from_location', 'pickup_location'], ['stuff_place', 'stuff_place'], ['to_location', 'drop_location'], ['move_type', 'move_type']].forEach(([a, b]) => { if (o[b] && r[a] !== o[b]) p[a] = o[b]; });
    if (Object.keys(p).length) st.update('route', r.id, p, user);
  }
  // Lưu đơn -> chuyến 1 đơn đi theo: trạng thái chỉ tiến (Đang vận chuyển / Hoàn thành / Hủy), đổi xe khi chuyến chưa chạy
  function syncRoutesOf(o, user) {
    if (!o || o._deleted) return; const st = S();
    st.all('route').filter(r => (r.order_ids || []).includes(o.id)).forEach(r => {
      if (r.order_ids.length === 1 && !['Hoàn thành', 'Hủy'].includes(r.status)) {
        const p = {};
        if (o.status === 'Hoàn thành') Object.assign(p, { status: 'Hoàn thành', drop_date: o.drop_date || U.today() });
        else if (o.status === 'Hủy') p.status = 'Hủy';
        else if (o.status === 'Đang vận chuyển' && r.status === 'Chưa bắt đầu') p.status = 'Đang chạy';
        if (r.status === 'Chưa bắt đầu' && o.vehicle_id && o.vehicle_id !== r.vehicle_id) Object.assign(p, { vehicle_id: o.vehicle_id, driver_id: o.driver_id || (st.get('vehicle', o.vehicle_id) || {}).driver_id || '' });
        syncRoute(r, user); if (!Object.keys(p).length) return;
        const v = r.status === 'Đang chạy' && p.status && st.get('vehicle', r.vehicle_id); st.update('route', r.id, p, user);
        if (v && v.state === 'Xe đang vận chuyển') st.update('vehicle', v.id, { state: 'Xe trống' }, user);
      } else syncRoute(r, user);
    });
  }
  // Tạo chuyến cho đơn (khi tài xế không dùng App)
  function makeTrip(o, user) {
    const st = S(); if (!o || !o.vehicle_id || st.tripOf(o.id)) return null;
    const v = st.get('vehicle', o.vehicle_id) || {}, status = o.status === 'Hoàn thành' ? 'Hoàn thành' : o.status === 'Đang vận chuyển' ? 'Đang chạy' : 'Chưa bắt đầu';
    return st.insert('route', { code: st.nextCode('route', 'CX'), type: o.move_type === 'Rỗng' ? 'Chuyến rỗng' : 'Chuyến có hàng', move_type: o.move_type || '', status, approve: 'Chưa phê duyệt', settle: 'Chưa quyết toán', vehicle_id: o.vehicle_id, driver_id: o.driver_id || v.driver_id || '', order_ids: [o.id], from_location: o.pickup_location || '', stuff_place: o.stuff_place || '', to_location: o.drop_location || '', pickup_date: o.pickup_date || U.today(), drop_date: status === 'Hoàn thành' ? o.drop_date || o.pickup_date || U.today() : '' }, user);
  }
  // Xoá / khôi phục đơn thì chuyến 1 đơn của nó đi theo (chuyến đã quyết toán được giữ lại)
  function dropTrips(o, user) { const st = S(); st.all('route').filter(r => (r.order_ids || []).length === 1 && r.order_ids[0] === o.id && r.settle !== 'Đã quyết toán').forEach(r => { st.update('route', r.id, { del_with: o.id }, user); st.remove('route', r.id, user); });
    // Doanh thu tự ghi và chi hộ nhập trên đơn cũng đi theo (khoản tài xế đã chi thật và khoản khách đã trả thì giữ)
    [['revenue', r => isAuto(r)], ['chi_ho', r => !r.cost_request_id]].forEach(([k, ok]) => st.all(k).filter(r => r.order_id === o.id && ok(r) && !st.paidOf(k, r.id)).forEach(r => { st.update(k, r.id, { del_with: o.id }, user); st.remove(k, r.id, user); })); }
  function backTrips(o, user) { const st = S(); st.trash().filter(x => ['route', 'revenue', 'chi_ho'].includes(x.col) && x.rec.del_with === o.id).forEach(x => { st.restore(x.col, x.rec.id, user); st.update(x.col, x.rec.id, { del_with: '' }, user); }); }
  const orderFor = r => { const o = r.order_id && S().get('order', r.order_id); return o && !o._deleted ? o : S().all('order').find(x => x.status !== 'Hủy' && sameCont(x, r.cont_no, r.date)); };
  // Kế toán duyệt là vào chi hộ + đơn hàng ngay (chi tiền vẫn cần Quản trị viên xác nhận); Quản trị viên từ chối thì tự gỡ.
  // Đề nghị chi phí "Chi hộ khách" đã duyệt -> 1 bản ghi Chi hộ; bỏ duyệt / xoá / đổi sang chi phí xe -> gỡ (trừ khi khách đã trả)
  function syncRequest(r, user) {
    if (!r) return '';
    const st = S(), c = st.all('chi_ho').find(x => x.cost_request_id === r.id);
    const o = orderFor(r), customer = (o && o.customer_id) || r.customer_id || '';
    const redo = id => { const x = id && st.get('order', id); if (x && !x._deleted) syncChiho(fillOrder(x, user), user); };
    if (r._deleted || !st.isChiHo(r) || !['Kế toán đã duyệt', 'Đã duyệt', 'Đã chi'].includes(r.status) || !customer) {
      if (!c || st.paidOf('chi_ho', c.id)) return '';
      st.remove('chi_ho', c.id, user); redo(c.order_id); return 'xoá';
    }
    const amt = num(r.amount), k = r.item === 'Phí nâng' ? 'lift' : r.item === 'Phí hạ' ? 'drop' : 'deposit';
    const v = { date: r.date, customer_id: customer, vehicle_id: r.vehicle_id || '', order_id: o ? o.id : '', cont_no: (o && o.order_no) || r.cont_no || '', kind: r.item || 'Phí khác', lift: 0, drop: 0, deposit: 0, amount: amt, lift_inv: k === 'lift' ? r.inv_no || '' : '', drop_inv: k === 'drop' ? r.inv_no || '' : '', image: r.image || '', note: r.description || '' };
    v[k] = amt;
    if (c) st.update('chi_ho', c.id, v, user);
    else st.insert('chi_ho', Object.assign({ code: st.nextCode('chi_ho', 'CH'), cost_request_id: r.id, invoice_ref: (o && o.invoice_ref) || '' }, v), user);
    if (c && c.order_id && c.order_id !== v.order_id) redo(c.order_id);
    redo(v.order_id); return c ? 'sửa' : 'tạo';
  }

  const isAuto = r => r.auto || /^Cont /.test(r.note || '');
  // Gọi sau khi lưu đơn. Trả về { revenue: 'tạo'|'sửa'|'', chiho: 'tạo'|'sửa'|'xoá'|'' }
  function syncOrder(o, user) {
    const out = { revenue: '', chiho: '' }; if (!o || o._deleted) return out;
    const st = S();
    linkApp(o, user); if (appRecs(o).length) o = fillOrder(st.get('order', o.id), user);
    out.chiho = syncChiho(o, user);
    // Doanh thu cước (chỉ đơn đã hoàn thành, có xe và có cước)
    const base = num(o.freight) + num(o.anchor_fee) + num(o.storage_fee) + num(o.extra_fee);
    const rv = st.all('revenue').find(r => r.order_id === o.id && r.status !== 'Từ chối');
    // Đơn huỷ, quay lại chưa xong hoặc bỏ trống cước: gỡ doanh thu tự ghi (khách đã trả tiền thì giữ lại, hiện ở Kiểm tra thất thoát)
    if (rv && isAuto(rv) && (o.status !== 'Hoàn thành' || !base) && !st.paidOf('revenue', rv.id)) { st.remove('revenue', rv.id, user); out.revenue = 'xoá'; return out; }
    if (o.status === 'Hoàn thành' && base > 0 && o.vehicle_id) {
      const vat = o.vat || '8%', total = base + Math.round(base * rateOf(vat));
      if (!rv) {
        st.insert('revenue', { code: st.nextCode('revenue', 'DT'), date: dOf(o) || U.today(), type: 'Cước vận chuyển', vehicle_id: o.vehicle_id, driver_id: o.driver_id || '', customer_id: o.customer_id, order_id: o.id, amount: base, vat, total, invoice_ref: o.invoice_ref || '', collect: 'Công nợ', status: 'Đã xác nhận', source: 'Web', auto: 1, note: 'Cont ' + (o.order_no || '') }, user);
        out.revenue = 'tạo';
      } else {
        const p = {};
        if (num(rv.amount) !== base || (rv.vat || '') !== vat) Object.assign(p, { amount: base, vat, total });
        if (rv.vehicle_id !== o.vehicle_id) p.vehicle_id = o.vehicle_id;
        if (rv.customer_id !== o.customer_id) p.customer_id = o.customer_id;
        if (dOf(o) && rv.date !== dOf(o)) p.date = dOf(o);
        if (Object.keys(p).length) { st.update('revenue', rv.id, p, user); out.revenue = 'sửa'; }
      }
    }
    return out;
  }

  // Số hóa đơn của bảng kê -> gắn cho doanh thu / chi hộ / đơn chưa có số hóa đơn
  function stampInvoiceNo(inv) {
    const no = String(inv.invoice_no || '').trim(); if (!no) return 0;
    const st = S(); let n = 0; const ids = new Set(ordersOf(inv).map(o => o.id));
    ids.forEach(id => { const o = st.get('order', id); if (o && !o.invoice_ref) { st.update('order', id, { invoice_ref: no }); n++; } });
    ['revenue', 'chi_ho'].forEach(c => st.all(c).forEach(r => { if (ids.has(r.order_id) && !r.invoice_ref) { st.update(c, r.id, { invoice_ref: no }); n++; } }));
    return n;
  }

  global.TMG_BK = { rows, ordersOf, chihoOf, periodText, excel, fileName, syncOrder, syncRequest, mergeApp, absorbQuick, syncRoute, syncRoutesOf, makeTrip, dropTrips, backTrips, orderFor, chihoOfOrder, custDoc, stampInvoiceNo, plateKey, nameKey };
})(window);
