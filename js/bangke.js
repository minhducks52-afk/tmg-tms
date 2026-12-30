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
      const is45 = /45/.test(o.cont_size || ''), big = is45 || /40/.test(o.cont_size || '');
      return {
        no: i + 1, id: o.id, cont: o.order_no || '', booking: o.booking || '', plate, date: dOf(o), s20: o.cont_size && !big ? 1 : 0, s40: (big && !is45) || !o.cont_size ? 1 : 0, s45: is45 ? 1 : 0, seal: o.seal_no || '', move: o.move_type || '', empty: isEmptyRun(o),
        pick, place: o.stuff_place || '', drop, freight, anchor, storage, extra, base, vat, total: base + vat, note: '',
        desc: `Cước vận chuyển tuyến: lấy ${o.move_type === 'Rỗng' ? 'rỗng ' : ''}tại: ${pick}${o.stuff_place ? ', đóng/rút hàng tại: ' + o.stuff_place : ''}, hạ tại: ${drop}, số cont ${o.order_no || ''}, biển kiểm soát: ${plate}`,
        ch
      };
    });
    const sum = k => list.reduce((s, r) => s + (typeof k === 'function' ? k(r) : r[k]), 0);
    const t = { n20: sum('s20'), n40: sum('s40'), n45: sum('s45'), freight: sum('freight'), anchor: sum('anchor'), storage: sum('storage'), extra: sum('extra'), vat: sum('vat'), total: sum('total'),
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

  /* ---------- Khuôn bảng kê gửi khách (theo mẫu Excel TMG đang dùng) ----------
     pages(inv): danh sách trang, Excel và bản xem / in đều dựng từ đây nên luôn giống nhau.
     Tách riêng tiền cước (BK) và chi hộ (CH); cont trả rỗng / lấy rỗng nằm ở cặp trang riêng, không có cột nơi đóng hàng. */
  const isEmptyRun = o => o.move_type === 'Rỗng' || /trả rỗng|lấy rỗng/i.test(o.stuff_place || '');
  function pages(inv) {
    const set = S().settings(), cust = S().get('customer', inv.customer_id) || {}, all = rows(inv), pct = Math.round(all.rate * 100), per = periodText(inv, all.list);
    const co = set.company || 'CÔNG TY TNHH TMG LOGISTICS', short = String(cust.short_name || '').trim().toUpperCase(), ref = String(cust.bk_ref || '').trim(), out = [];
    const head = { name: set.company_en || co, lines: [set.address, set.email, set.phone ? 'Phone: ' + set.phone : ''], to: ['KÍNH GỬI: ' + String(cust.inv_name || cust.name || '').toUpperCase(), 'Địa chỉ: ' + (cust.address || ''), 'MST: ' + (cust.tax_code || '')] };
    [['', all.list.filter(r => !r.empty)], ['RỖNG', all.list.filter(r => r.empty)]].forEach(([tag, list]) => {
      if (!list.length) return;
      const sum = k => list.reduce((s, r) => s + num(r[k]), 0), any = k => list.some(r => r[k]), name = t => (short ? [tag, short.slice(0, 20), t] : [t === 'BK' ? 'BẢNG KÊ' : 'CHI HỘ', tag]).filter(Boolean).join(' ');
      const lead = seal => [{ k: 'no', h: 'Số', w: 6.8, t: 'int' }, { k: 'cont', h: 'Số Container', w: 21.6 }, { k: 'booking', h: 'Booking', w: 24 }].concat(seal ? [{ k: 'seal', h: 'Seal', w: 15.3 }] : [], [{ k: 'plate', h: 'Số xe', w: 16.4 }, { k: 'date', h: 'Ngày vận chuyển', w: 14.8, t: 'date' }],
        [['20', 's20'], ['40', 's40']].concat(any('s45') ? [['45', 's45']] : []).map(([h, k]) => ({ k, h, g: 'CONT', w: 7.4, t: 'int', sum: 1 })),
        [{ k: 'pick', h: 'CẢNG NÂNG\n(Pick up)', g: 'Tuyến đường', w: tag ? 30.3 : 22 }], tag ? [] : [{ k: 'place', h: list.some(r => r.move === 'Nhập') ? 'Địa điểm đóng/ rút hàng' : 'Địa điểm đóng hàng', g: 'Tuyến đường', w: 32 }], [{ k: 'drop', h: 'Cảng Hạ\n(Drop-off)', g: 'Tuyến đường', w: tag ? 30.3 : 34 }]);
      out.push({ type: 'bk', name: name('BK'), title: 'BẢNG KÊ CƯỚC VẬN CHUYỂN ' + per, ref: ref && [ref, 'HDS', inv.invoice_no].filter(Boolean).join(' '), head, rows: list.map((r, i) => Object.assign({}, r, { no: i + 1 })), desc: r => r.desc,
        cols: lead(false).concat([{ k: 'freight', h: 'Cước Vận Chuyển\n( Chưa VAT )', w: 17.8, t: 'money', sum: 1, f: 'hW', add: 1 }], any('anchor') ? [{ k: 'anchor', h: 'Neo cont', w: 14, t: 'money', sum: 1, f: 'hR', add: 1 }] : [], any('storage') ? [{ k: 'storage', h: 'Lưu bãi', w: 14, t: 'money', sum: 1, f: 'hW', add: 1 }] : [], any('extra') ? [{ k: 'extra', h: 'Phí phát sinh', w: 14, t: 'money', sum: 1, f: 'hW', add: 1 }] : [],
          [{ k: 'vat', h: `Thuế VAT\n( ${pct}%)`, w: 14, t: 'money', sum: 1, f: 'hW', vat: all.rate }, { k: 'total', h: 'Tổng tiền XHĐ\nTotal Amount', w: 19.2, t: 'money', sum: 1, f: 'hWi', tot: 1 }, { k: 'note', h: 'Ghi chú', w: 14, t: 'left', f: 'hKi' }]),
        label: 'Tổng phí xuất HĐ cần TT:', total: sum('total'), pay: ['- Đơn vị thụ hưởng: ' + co].concat(set.bank ? ['- Số tài khoản: ' + set.bank] : []), sign: co });
      const chl = list.filter(r => r.ch.total > 0).map((r, i) => Object.assign({}, r, { no: i + 1, lift: r.ch.lift, liftInv: r.ch.liftInv, dropFee: r.ch.drop, dropInv: r.ch.dropInv, dep: r.ch.dep, total: r.ch.total, note: r.ch.note || '' }));
      if (!chl.length) return;
      const acc = String(set.chiho_bank || set.bank || ''), cut = /^(.*?)\s+(tại\s.+)$/i.exec(acc), P = 'Phí Chi Hộ\nĐã bao gồm VAT', fee = (k, h) => ({ k, h, g: P, w: 15.2, t: 'money', sum: 1, add: 1 }), invc = k => ({ k, h: 'SỐ HĐ', g: P, w: 13, f: 'sR' });
      out.push({ type: 'ch', name: name('CH'), title: 'BẢNG CHI HỘ VẬN CHUYỂN ' + per, ref: ref && ref + ' CHHDS', head, rows: chl, desc: r => r.desc.replace('Cước vận chuyển tuyến', 'Chi hộ nâng/hạ tuyến'),
        cols: lead(!tag).concat([fee('lift', 'PHÍ NÂNG'), invc('liftInv'), fee('dropFee', 'PHÍ HẠ'), invc('dropInv')], chl.some(r => r.dep) ? [fee('dep', 'CƯỢC / KHÁC')] : [], [{ k: 'total', h: 'Tổng tiền XHĐ\nTotal Amount', w: 19.2, t: 'money', sum: 1, f: 'hWi', tot: 1 }, { k: 'note', h: 'Ghi chú', w: 16, t: 'left', f: 'hWi' }]),
        label: 'Tổng phí chi hộ cần TT:', total: chl.reduce((s, r) => s + r.total, 0), pay: [set.chiho_payee ? '- Tên người thụ hưởng: ' + set.chiho_payee : '- Đơn vị thụ hưởng: ' + co].concat(acc ? ['- Số tài khoản: ' + (cut ? cut[1] : acc)] : [], cut ? [cut[2]] : []), sign: co });
    });
    return out;
  }

  function excel(inv) {
    const X = global.TMG_XLSX, set = S().settings(), A = X.colName, H = 13, first = H + 3;
    return X.build(pages(inv).map(p => {
      const sh = X.Sheet(p.name), C = p.cols, L = C.length - 1, bk = p.type === 'bk', q = bk ? 'g_' : 'n_', b = bk ? '' : 'b';
      const im = X.imageFrom(set.logo, 118); if (im) sh.image = Object.assign(im, { col: 0, row: 0, dx: 12, dy: 2 });
      sh.merge(2, 1, 11, 1, p.head.name, 'coN' + b); p.head.lines.forEach((t, i) => { if (t) sh.merge(2, 2 + i, 11, 2 + i, t, i === 1 ? 'coL' : 'coS' + b); });
      sh.merge(0, 6, L, 6, p.title, 'bkTitle').merge(0, 7, L, 7, p.ref || '', 'bkRef'); p.head.to.forEach((t, i) => sh.merge(1, 9 + i, 8, 9 + i, t, 'bkTo'));
      for (let c = 0; c <= L; c++) {
        const x = C[c], big = x.f || (bk ? 'h' : 'hW');
        if (!x.g) { sh.merge(c, H, c, H + 2, x.h, q + big); continue; }
        if (!c || C[c - 1].g !== x.g) { let e = c; while (e < L && C[e + 1].g === x.g) e++; sh.merge(c, H, e, x.g === 'CONT' ? H + 1 : H, x.g, q + (x.g === 'Tuyến đường' ? 'hR' : bk ? 'h' : 'hW')); }
        if (x.g === 'CONT') sh.set(c, H + 2, x.h, q + (bk ? 's' : 'sW')); else sh.merge(c, H + 1, c, H + 2, x.h, q + (x.f || (x.g === 'Tuyến đường' ? (bk ? 'h' : 'hW') : 'sW')));
      }
      const ST = { int: 'bInt', date: 'bDate', money: 'bMoney', left: 'bLeft' }, adds = C.map((x, c) => x.add ? c : -1).filter(c => c >= 0), vc = C.findIndex(x => x.vat != null), last = first + p.rows.length - 1, tr = last + 1;
      p.rows.forEach((r, i) => {
        const n = first + i; sh.height(n, 29.55);
        C.forEach((x, c) => { const v = r[x.k], sumF = adds.map(k => A(k) + n).join('+'); sh.set(c, n, x.t === 'date' ? (X.serial(v) ?? '') : v || '', ST[x.t] || 'bTxt', x.vat != null ? `ROUND((${sumF})*${x.vat},0)` : x.tot ? sumF + (vc >= 0 ? '+' + A(vc) + n : '') : ''); });
        sh.set(L + 2, n, p.desc(r), 'nowrap');
      });
      sh.set(L + 2, H + 2, 'Diễn giải xuất hóa đơn (ngoài vùng in)', 'bold');
      const c0 = C.findIndex(x => x.sum); sh.merge(0, tr, c0 - 1, tr, 'TỔNG CỘNG', 'bTotL').height(tr, 29.55);
      C.forEach((x, c) => { if (c >= c0) sh.set(c, tr, x.sum ? p.rows.reduce((s, r) => s + num(r[x.k]), 0) : '', !x.sum ? 'bTotE' : x.t === 'int' ? 'bTotI' : x.tot ? 'bTotX' : 'bTotM', x.sum ? `SUM(${A(c)}${first}:${A(c)}${last})` : ''); });
      let r = tr + 2; const y = bk ? 'payB' : 'payBy';
      sh.merge(0, r, 1, r, p.label, 'payI').set(2, r, p.total, 'payX', A(C.findIndex(x => x.tot)) + tr).merge(3, r, 5, r, '(Đã gồm thuế GTGT)', 'payI').height(r, 21); r++;
      sh.set(0, r++, 'Đề nghị quý công ty thanh toán cho công ty chúng tôi số tiền nêu trên bằng chuyển khoản.', 'payT');
      p.pay.forEach((t, i) => sh.height(r, 21).merge(0, r, bk ? 6 : 4, r++, t, !bk && i === 2 ? 'payIy' : y));
      r++; sh.merge(1, r, 4, r, p.sign, 'sign').merge(Math.max(7, L - 4), r, L, r, 'KHÁCH HÀNG', 'sign').height(r, 21);
      sh.printArea = 'A1:' + A(L) + (r + 7); // chừa chỗ ký tên, đóng dấu
      sh.cols = C.map(x => x.w).concat([3, 60]); [1, 2, 3, 4].forEach(n => sh.height(n, 18)); sh.height(5, 22).height(6, 33).height(7, 18).height(H, 36.75).height(H + 1, 21).height(H + 2, 21);
      return sh;
    }));
  }

  // Bản xem trước / in / lưu PDF: cùng khuôn với file Excel
  const PAPER_CSS = `.bkp{font-family:"Times New Roman",Tinos,serif;color:#000;background:#fff;padding:14px;min-width:980px;font-size:12px;line-height:1.3}.bkp+.bkp{margin-top:18px;border-top:2px dashed #cbd5e1}.bkp .co{display:flex;gap:16px;align-items:flex-start;font:italic 13px Arial,sans-serif;min-height:74px}.bkp .co img{height:92px}.bkp.ch .co{color:#2e75b6}.bkp .co u{color:#0563c1}.bkp h2{font:bold 22px Arial,sans-serif;text-align:center;margin:4px 0 2px}.bkp .rf{text-align:center;min-height:16px}.bkp .to{margin:8px 0 10px 24px}.bkp table{width:100%;border-collapse:collapse;font-size:12px;line-height:1.3}.bkp th,.bkp td{border:1px solid #000;padding:5px 4px;text-align:center;white-space:pre-line}.bkp th{background:#a9d08e;font-size:12px}.bkp.ch th{background:#8497b0;color:#fff}.bkp th.hW,.bkp th.hWi,.bkp th.sW{color:#fff}.bkp th.hWi,.bkp th.hKi{font-style:italic}.bkp th.hR,.bkp th.sR,.bkp .tl{color:#c00000}.bkp .m{text-align:right;white-space:nowrap}.bkp td.l{text-align:left}.bkp tfoot td{font-weight:bold}.bkp .x{color:#f00}.bkp .pay{margin-top:12px;font-size:14px}.bkp .pay i{font-weight:bold}.bkp .pb{font-weight:bold;padding:1px 0}.bkp.ch .pb{background:#fff2cc;max-width:480px}.bkp .sg{display:flex;justify-content:space-between;font-weight:bold;font-size:15px;margin:18px 90px 90px}@media print{.bkp{padding:0 3px;min-width:0}.bkp table{font-size:11px}.bkp th{font-size:10.5px}.bkp thead{display:table-header-group}.bkp tr,.bkp .pay,.bkp .sg{break-inside:avoid}.bkp .sg{margin-bottom:60px}.bkp+.bkp{margin:0;border:0;break-before:page}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}`;
  function html(inv) {
    const e = U.esc, m = v => num(v) ? U.money(v) : '', logo = S().settings().logo, big = p => p.type === 'bk' ? 'h' : 'hW';
    return `<style>${PAPER_CSS}</style>` + pages(inv).map(p => {
      const C = p.cols, bk = p.type === 'bk', r1 = [], r2 = [], r3 = [];
      C.forEach((x, c) => {
        if (!x.g) return r1.push(`<th rowspan="3" class="${x.f || big(p)}">${e(x.h)}</th>`);
        if (!c || C[c - 1].g !== x.g) { const n = C.filter(y => y.g === x.g).length; r1.push(`<th colspan="${n}" rowspan="${x.g === 'CONT' ? 2 : 1}" class="${x.g === 'Tuyến đường' ? 'hR' : big(p)}">${e(x.g)}</th>`); }
        if (x.g === 'CONT') r3.push(`<th class="${bk ? 's' : 'sW'}">${x.h}</th>`); else r2.push(`<th rowspan="2" class="${x.f || big(p)}">${e(x.h)}</th>`);
      });
      const cell = (x, v) => x.t === 'money' ? `<td class="m">${m(v)}</td>` : x.t === 'date' ? `<td>${U.date(v)}</td>` : `<td class="${x.t === 'left' ? 'l' : ''}"${['plate', 'cont'].includes(x.k) ? ' style="white-space:nowrap"' : ''}>${e(v || '')}</td>`, c0 = C.findIndex(x => x.sum), tot = x => p.rows.reduce((s, r) => s + num(r[x.k]), 0);
      return `<div class="bkp ${p.type}"><div class="co">${logo ? `<img src="${e(logo)}" alt="">` : ''}<div><b>${e(p.head.name)}</b>${p.head.lines.map((t, i) => t ? `<br>${i === 1 ? `<u>${e(t)}</u>` : e(t)}` : '').join('')}</div></div><h2>${e(p.title)}</h2><div class="rf">${e(p.ref || '')}</div><div class="to">${p.head.to.map(e).join('<br>')}</div>
      <table><thead><tr>${r1.join('')}</tr><tr>${r2.join('')}</tr><tr>${r3.join('')}</tr></thead><tbody>${p.rows.map(r => `<tr>${C.map(x => cell(x, r[x.k])).join('')}</tr>`).join('')}</tbody><tfoot><tr><td class="tl" colspan="${c0}">TỔNG CỘNG</td>${C.slice(c0).map(x => !x.sum ? '<td></td>' : x.t === 'int' ? `<td>${tot(x) || ''}</td>` : `<td class="m ${x.tot ? 'x' : ''}">${m(tot(x))}</td>`).join('')}</tr></tfoot></table>
      <div class="pay"><i>${e(p.label)} <span class="x">${U.money(p.total)}</span> (Đã gồm thuế GTGT)</i><br>Đề nghị quý công ty thanh toán cho công ty chúng tôi số tiền nêu trên bằng chuyển khoản.${p.pay.map(t => `<div class="pb">${e(t)}</div>`).join('')}</div><div class="sg"><span>${e(p.sign)}</span><span>KHÁCH HÀNG</span></div></div>`;
    }).join('');
  }
  function fileName(inv) {
    const cr = S().get('customer', inv.customer_id) || {}, cust = cr.short_name || cr.name || 'khach';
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
    // Đang chờ tài xế bấm nhận mà văn phòng tự lập chuyến: coi như đã nhận, không để đơn treo ở "Chờ tài xế xác nhận"
    if (o.status === 'Chờ tài xế xác nhận') st.update('order', o.id, { status: 'Chờ nhận hàng', driver_id: o.driver_id || v.driver_id || '' }, user);
    return st.insert('route', { code: st.nextCode('route', 'CX'), type: o.move_type === 'Rỗng' ? 'Chuyến rỗng' : 'Chuyến có hàng', move_type: o.move_type || '', status, approve: 'Chưa phê duyệt', settle: 'Chưa quyết toán', vehicle_id: o.vehicle_id, driver_id: o.driver_id || v.driver_id || '', order_ids: [o.id], from_location: o.pickup_location || '', stuff_place: o.stuff_place || '', to_location: o.drop_location || '', pickup_date: o.pickup_date || U.today(), drop_date: status === 'Hoàn thành' ? o.drop_date || o.pickup_date || U.today() : '' }, user);
  }
  // Xoá / khôi phục đơn thì chuyến 1 đơn của nó đi theo (chuyến đã quyết toán được giữ lại)
  function dropTrips(o, user) { const st = S(); st.all('route').filter(r => (r.order_ids || []).length === 1 && r.order_ids[0] === o.id && r.settle !== 'Đã quyết toán').forEach(r => { st.update('route', r.id, { del_with: o.id }, user); st.remove('route', r.id, user);
      // Xoá đơn đang chạy thì trả xe về "Xe trống"
      const v = r.status === 'Đang chạy' && st.get('vehicle', r.vehicle_id); if (v && v.state === 'Xe đang vận chuyển' && !st.all('route').some(x => x.vehicle_id === v.id && x.status === 'Đang chạy')) st.update('vehicle', v.id, { state: 'Xe trống' }, user); });
    // Doanh thu tự ghi và chi hộ nhập trên đơn cũng đi theo (khoản tài xế đã chi thật và khoản khách đã trả thì giữ)
    if (!(st.isOps && st.isOps())) [['revenue', r => isAuto(r)], ['chi_ho', r => !r.cost_request_id]].forEach(([k, ok]) => st.all(k).filter(r => r.order_id === o.id && ok(r) && !st.paidOf(k, r.id)).forEach(r => { st.update(k, r.id, { del_with: o.id }, user); st.remove(k, r.id, user); })); }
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
        const rid = 'rv_' + o.id; // mã cố định theo đơn: hai máy cùng ghi thì vẫn chỉ có một
        st.insert('revenue', { id: st.get('revenue', rid) ? U.uid() : rid, code: st.nextCode('revenue', 'DT'), date: dOf(o) || U.today(), type: 'Cước vận chuyển', vehicle_id: o.vehicle_id, driver_id: o.driver_id || '', customer_id: o.customer_id, order_id: o.id, amount: base, vat, total, invoice_ref: o.invoice_ref || '', collect: 'Công nợ', status: 'Đã xác nhận', source: 'Web', auto: 1, note: 'Cont ' + (o.order_no || '') }, user);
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

  // Tài xế / điều vận bấm hoàn thành đơn đã có cước sẵn: máy kế toán, quản trị viên tự ghi doanh thu. Doanh thu đã bị xoá tay thì không ghi lại
  function catchUp() {
    const st = S(), has = new Set(st.all('revenue').concat(st.trash().filter(x => x.col === 'revenue').map(x => x.rec)).map(r => r.order_id));
    const l = st.all('order').filter(o => o.status === 'Hoàn thành' && o.vehicle_id && !has.has(o.id) && num(o.freight) + num(o.anchor_fee) + num(o.storage_fee) + num(o.extra_fee) > 0);
    l.forEach(o => syncOrder(o)); return l.length;
  }

  // Số hóa đơn của bảng kê -> gắn cho doanh thu / chi hộ / đơn chưa có số hóa đơn
  function stampInvoiceNo(inv) {
    const no = String(inv.invoice_no || '').trim(); if (!no) return 0;
    const st = S(); let n = 0; const ids = new Set(ordersOf(inv).map(o => o.id));
    ids.forEach(id => { const o = st.get('order', id); if (o && !o.invoice_ref) { st.update('order', id, { invoice_ref: no }); n++; } });
    ['revenue', 'chi_ho'].forEach(c => st.all(c).forEach(r => { if (ids.has(r.order_id) && !r.invoice_ref) { st.update(c, r.id, { invoice_ref: no }); n++; } }));
    return n;
  }

  global.TMG_BK = { rows, pages, html, ordersOf, chihoOf, periodText, excel, fileName, syncOrder, catchUp, syncRequest, mergeApp, absorbQuick, syncRoute, syncRoutesOf, makeTrip, dropTrips, backTrips, orderFor, chihoOfOrder, custDoc, stampInvoiceNo, plateKey, nameKey };
})(window);
