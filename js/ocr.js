/* TMG Driver - đọc số container, số seal từ ảnh phiếu EIR.
   Chạy ngay trên điện thoại bằng Tesseract (js/vendor/ocr, giấy phép Apache 2.0), không gửi ảnh cho bên thứ ba.
   Chỉ tải khi tài xế chụp phiếu (lần đầu khoảng 7 MB, sau đó máy đã nhớ). */
(function (global) {
  'use strict';
  const DIR = new URL('js/vendor/ocr/', location.href).href;
  // Số kiểm tra (chữ số cuối) theo ISO 6346
  const VAL = (() => { const m = {}; let v = 10; for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') { if (v % 11 === 0) v++; m[c] = v++; } for (let i = 0; i < 10; i++) m[i] = i; return m; })();
  const checkDigit = s => [...s.slice(0, 10)].reduce((t, c, i) => t + VAL[c] * 2 ** i, 0) % 11 % 10;
  const valid = s => /^[A-Z]{3}[UJZ]\d{7}$/.test(s) && checkDigit(s) === +s[10];
  const TO_L = { 0: 'O', 1: 'I', 2: 'Z', 5: 'S', 6: 'G', 8: 'B' }, TO_D = { O: '0', D: '0', Q: '0', I: '1', L: '1', Z: '2', S: '5', G: '6', B: '8' };
  const PREFIX = 'ONEU NYKU MOLU MOAU KKFU TLLU TCNU TCLU TCKU TRHU TRLU TGHU TGBU TEMU TXGU TIIU TNNU BEAU BMOU CAIU CAAU CAJU CARU CRXU DFSU DRYU EGHU EGSU EISU EITU EMCU EGLU FFAU FCIU FSCU FBLU GESU GCXU GAOU GLDU HMMU HDMU HLXU HLBU HAMU HALU HASU HJCU INKU JXLU KOCU KKTU MEDU MSCU MSMU MSDU MRKU MRSU MSKU MAEU MNBU MRTU PCIU PIDU SEKU SEGU SELU SITU SKHU SMCU SUDU TCMU TLXU UACU UETU WHLU WHSU WSCU XINU YMLU YMMU YMTU ZCSU ZIMU ZGLU APHU APZU CMAU CGMU ECMU CSNU CSLU CBHU COSU CCLU OOLU OOCU SZLU'.split(' ');
  const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  // Mọi cách ghép ra 11 ký tự hợp lệ trong 1 dòng chữ (sửa nhầm O/0, I/1, S/5…; số kiểm tra phải đúng)
  function full(text) {
    const out = []; String(text || '').split('\n').forEach(l => { const t = clean(l); for (let i = 0; i + 11 <= t.length; i++) { const p = t.slice(i, i + 11), a = [...p.slice(0, 4)].map(c => TO_L[c] || c).join(''), b = [...p.slice(4)].map(c => TO_D[c] || c).join(''), fix = [...(a + b)].filter((c, k) => c !== p[k]).length; if (fix <= 2 && valid(a + b)) out.push({ no: a + b, fix }); } });
    return out.sort((x, y) => x.fix - y.fix).map(x => x.no);
  }
  // Đọc thiếu chữ đầu (bị viền bảng che): gợi ý mã hãng có số kiểm tra khớp. Chặt tay để không gợi ý bừa từ ngày tháng, số điện thoại:
  // phải là đúng 7 số đứng riêng, và hoặc đọc được ít nhất 2 chữ cuối của mã hãng, hoặc ngay sau là loại cont (40HQ…) và xe từng chở mã đó
  function guess(words, known) {
    const freq = {}; (known || []).map(clean).filter(valid).forEach(n => { const p = n.slice(0, 4); freq[p] = (freq[p] || 0) + 1; });
    const all = [...new Set(Object.keys(freq).concat(PREFIX))], out = new Map(); let digits = '';
    words.forEach((w, i) => {
      const m = /^([A-Z]{0,4})(\d{7})((?:20|22|40|42|45|L5)[A-Z0-9]{0,2})?$/.exec(clean(w)); if (!m || /[-.,:\/]/.test(String(w).replace(/[.,:]+$/, '')) || /^\d(0\d|1[0-2])20[23]\d$/.test(m[2])) return;
      const size = !!m[3] || /^(20|22|40|42|45|L5)[A-Z0-9]{2}$/.test(clean(words[i + 1])), seen = m[1]; if (size || seen.length >= 2) digits = digits || m[2];
      all.forEach(p => { if (!valid(p + m[2])) return; const fit = seen.length >= 2 && p.endsWith(seen); if (fit || (size && !seen && freq[p])) out.set(p + m[2], (fit ? seen.length * 100 : 0) + (freq[p] || 0)); });
    });
    return { list: [...out.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]), digits };
  }
  // Đọc đủ 11 ký tự, đúng mã hãng, nhưng số kiểm tra sai: đổi 1 chữ số hay nhầm (5/6, 3/8, 1/7…) để ra số khớp. Chỉ là gợi ý, tài xế phải chọn
  const MIX = { 0: '8', 1: '7', 2: '7', 3: '8', 5: '6', 6: '58', 7: '12', 8: '3069', 9: '8', 4: '9' };
  function near(words, known) {
    const pre = new Set(PREFIX.concat((known || []).map(clean).filter(valid).map(n => n.slice(0, 4)))), out = [];
    words.forEach(w => { const t = clean(w).slice(0, 11), a = [...t.slice(0, 4)].map(c => TO_L[c] || c).join(''), b = [...t.slice(4)].map(c => TO_D[c] || c).join(''); if (!pre.has(a) || !/^\d{7}$/.test(b) || valid(a + b)) return; [...b].forEach((d, i) => [...(MIX[d] || '')].forEach(x => { const n = a + b.slice(0, i) + x + b.slice(i + 1); if (valid(n)) out.push([n, i === 6 ? 1 : 0, 'SO'.includes(t[4 + i]) ? -1 : 0]); })); });
    return [...new Set(out.sort((x, y) => x[1] + x[2] - y[1] - y[2]).map(x => x[0]))].slice(0, 4);
  }
  function sealOf(text) {
    const L = String(text || '').split('\n').map(l => l.trim()).filter(Boolean), ok = s => /^(?=.*\d{4})[A-Z]{0,5}\d{4,9}[A-Z]{0,3}$/.test(s) && s.length >= 6 && s.length <= 13;
    for (let i = 0; i < L.length; i++) { const m = /seal\s*(?:no\.?)?\s*[:.]?\s*(.*)$/i.exec(L[i]); if (!m) continue; for (const c of [m[1], L[i + 1], L[i + 2]].map(clean)) if (ok(c) && !valid(c)) return c; }
    return '';
  }
  let worker = null, loading = null;
  const script = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Chưa tải được bộ đọc ảnh, cần có mạng ở lần đầu')); document.head.appendChild(s); });
  function ready() {
    if (worker) return Promise.resolve(worker);
    return loading = loading || (async () => { if (!global.Tesseract) await script(DIR + 'tesseract.min.js'); worker = await global.Tesseract.createWorker('eng', 1, { workerPath: DIR + 'worker.min.js', corePath: DIR + 'tesseract-core-simd-lstm.wasm.js', langPath: DIR.replace(/\/$/, ''), workerBlobURL: false }); return worker; })().catch(e => { loading = null; throw e; });
  }
  // Ảnh -> khung xám; kênh đỏ giúp chữ xanh trên giấy hồng / vàng nổi rõ; 'b' chỉ giữ mực xanh (bỏ khung, chữ in sẵn)
  function frame(im, width, channel, turn) {
    const k = width / im.naturalWidth, w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k), c = document.createElement('canvas'); c.width = turn % 180 ? h : w; c.height = turn % 180 ? w : h;
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.translate(c.width / 2, c.height / 2); g.rotate(turn * Math.PI / 180); g.drawImage(im, -w / 2, -h / 2, w, h);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const v = channel === 'b' ? Math.max(0, Math.min(255, 255 - Math.max(0, p[i + 2] - p[i] + 40) * 2.2)) : channel === 'r' ? p[i] : p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; p[i] = p[i + 1] = p[i + 2] = v; } g.putImageData(d, 0, 0); return c;
  }
  const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Không mở được ảnh')); i.src = src; });
  /* Trả về { no, list, seal, strip }: no = số cont đọc trọn và đúng số kiểm tra; list = gợi ý khi đọc thiếu chữ; strip = ảnh cắt vùng số cont để so */
  async function read(src, known, onStep) {
    const im = await load(src); onStep && onStep('Đang tải bộ đọc ảnh…'); const w = await ready(), out = { no: '', list: [], digits: '', seal: '', strip: '' }, steps = [[1600, 'r', '11', 0], [1800, 'b', '11', 0], [2000, 'r', '11', 0], [2000, 'g', '3', 0], [1600, 'r', '11', 90], [1600, 'r', '11', 270]];
    while (steps.length) {
      const [width, ch, psm, turn] = steps.shift();
      onStep && onStep('Đang đọc số cont…'); const cv = frame(im, width, ch, turn); await w.setParameters({ tessedit_pageseg_mode: psm });
      const r = await w.recognize(cv, {}, { text: true, blocks: true }), lines = [], words = []; (r.data.blocks || []).forEach(b => b.paragraphs.forEach(p => p.lines.forEach(l => { lines.push(l); l.words.forEach(x => words.push(x)); })));
      const text = r.data.text, hit = full(text); out.seal = out.seal || sealOf(text);
      const cut = no => { const l = lines.find(x => full(x.text).includes(no)) || words.find(x => clean(x.text).includes(no.slice(4))) || lines.find(x => clean(x.text).includes(no.slice(5, 10))); if (!l) return; const b = l.bbox, H = b.y1 - b.y0, only = !full(l.text).includes(no), x = Math.max(0, b.x0 - (only ? (b.x1 - b.x0) * .9 : H)), y = Math.max(0, b.y0 - H * .7), W = Math.min(cv.width - x, b.x1 - x + H), h = Math.min(cv.height - y, H * 2.4), c = document.createElement('canvas'); c.width = 900; c.height = Math.max(40, Math.round(900 * h / W)); c.getContext('2d').drawImage(cv, x, y, W, h, 0, 0, c.width, c.height); out.strip = c.toDataURL('image/jpeg', .85); };
      if (hit.length) { out.no = hit[0]; out.list = [...new Set(hit)].slice(0, 3); cut(out.no); break; }
      const g = guess(words.map(x => x.text), known), nr = near(words.map(x => x.text), known); if (nr.length) g.list = nr; if ((g.list.length && !out.list.length) || (g.digits && !out.digits)) { out.list = g.list; out.digits = g.digits; cut(g.list[0] || 'XXXX' + g.digits); }
      if (out.list.length) break;
      // Gần như không ra chữ nào: ảnh bị xoay ngang, thử xoay trước cho nhanh
      if (!turn && ch !== 'b' && words.filter(x => x.confidence > 70 && /[A-Za-z]{4}/.test(x.text)).length < 4) steps.sort((a, b) => (b[3] > 0) - (a[3] > 0));
    }
    return out;
  }
  global.TMG_OCR = { read, valid, checkDigit, full, guess, near, sealOf };
})(window);
