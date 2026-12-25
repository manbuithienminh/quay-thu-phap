'use strict';
/* In tem QR: tuỳ chỉnh cỡ, thông tin kèm theo, và tự dàn trang cho ít tốn giấy. Mọi kích thước tính bằng mm */
var TEM_MAC_DINH = { kieu: 'nhap', co: 15, coChung: 50, ten: true, ma: true, gia: true, vitri: 'phai', chu: 1, giay: 'A4', rong: 50, cao: 30, vien: true, chuaIn: true, bo: {}, sl: {}, rieng: {}, riengC: {} };
var GIAY = { A4: [210, 297, 8], A5: [148, 210, 8] };
var TEM_KIEU = [['chung', 'Một mã lớn dùng chung'], ['nhap', 'Theo số lượng nhập'], ['tay', 'Tự nhập số lượng']];

function temOpt() { S.tem = Object.assign({}, TEM_MAC_DINH, S.tem || {}); return S.tem; }
/* Mã hàng ngắn luôn nằm gọn trong lưới 21x21 ô, mức đơn giản nhất của QR. Còn chỗ thì tăng khả năng chịu bẩn, chịu mờ */
function temQr(code) {
  var lv = code.length <= 10 ? 'H' : code.length <= 16 ? 'Q' : 'M', q = qrcode(1, lv), d = '';
  q.addData(code, 'Alphanumeric'); q.make();
  for (var r = 0; r < 21; r++) for (var c = 0; c < 21; c++) if (q.isDark(r, c)) { var n = 1; while (c + n < 21 && q.isDark(r, c + n)) n++; d += 'M' + c + ' ' + r + 'h' + n + 'v1h-' + n + 'z'; c += n - 1; }
  return d;
}
var temCx;
function temWidth(t, size, w) { temCx = temCx || document.createElement('canvas').getContext('2d'); temCx.font = w + ' 100px Onest'; return temCx.measureText(t).width / 100 * size; }
function temWrap(t, size, w, max) {
  var out = [], cur = '';
  t.split(/\s+/).forEach(function (x) { var n = cur ? cur + ' ' + x : x; if (cur && temWidth(n, size, w) > max) { out.push(cur); cur = x; } else cur = n; });
  if (cur) out.push(cur); return out;
}
function temCount(p, o) {
  if (o.bo[p.c]) return 0;
  if (o.kieu === 'chung') return 1;
  if (o.kieu === 'tay') return o.sl[p.c] || 0;
  return Math.max(0, (S.received[p.c] || 0) - (o.chuaIn ? p.printed : 0));
}
function temSize(p, o) { return o.kieu === 'chung' ? o.riengC[p.c] || o.coChung : o.rieng[p.c] || o.co; }
/* Khuôn của một tem: kích thước cả tem và từng dòng chữ */
function temBox(p, o, maxW) {
  var q = temSize(p, o), cell = q / 21, pad = Math.max(1, cell * 2.6), fs = Math.max(1.9, Math.min(8, q * .15)) * o.chu, side = o.vitri === 'phai';
  var gap = Math.max(1.2, cell * 3), room = Math.max(12, side ? Math.min(Math.max(q * 1.5, 22), maxW - q - gap - 2 * pad) : Math.min(Math.max(q, 16), maxW - 2 * pad)), L = [];
  if (o.ten) temWrap(p.n + (p.s ? ' ' + p.s : ''), fs, 600, room).forEach(function (t) { L.push([t, fs, 600]); });
  if (o.ma) L.push([p.c, fs * .92, 500]);
  if (o.gia && p.t !== 'tang' && p.p) L.push([vnd(p.p), fs * 1.15, 800]);
  var tw = L.reduce(function (m, l) { return Math.max(m, temWidth(l[0], l[1], l[2])); }, 0) * 1.03, th = L.reduce(function (s, l) { return s + l[1] * 1.25; }, 0);
  var has = L.length > 0;
  return { p: p, q: q, pad: pad, side: side, gap: gap, L: L, tw: tw, th: th, w: 2 * pad + (side ? q + (has ? gap + tw : 0) : Math.max(q, tw)), h: 2 * pad + (side ? Math.max(q, th) : q + (has ? gap * .8 + th : 0)) };
}
/* Xếp tem theo hàng, tem cao trước. Tem nhỏ được lấp vào chỗ trống còn lại của các hàng trước */
function temPack(items, W, H, g) {
  var pages = [];
  items.forEach(function (b) {
    var put = null;
    for (var i = 0; i < pages.length && !put; i++) {
      var pg = pages[i];
      for (var j = pg.full; j < pg.rows.length && !put; j++) { var r = pg.rows[j]; if (r.x + b.w <= W + .01 && b.h <= r.h + .01) { put = r; } }
      if (!put && pg.y + b.h <= H + .01) { put = { y: pg.y, h: b.h, x: 0, pg: pg }; pg.rows.push(put); pg.y += b.h + g; }
    }
    if (!put) { var n = { rows: [], y: 0, full: 0, it: [] }; pages.push(n); put = { y: 0, h: b.h, x: 0, pg: n }; n.rows.push(put); n.y = b.h + g; }
    put.pg.it.push({ b: b, x: put.x, y: put.y }); put.x += b.w + g;
  });
  return pages;
}
function temPlan() {
  var o = temOpt(), P = o.giay === 'rieng' ? [o.rong, o.cao, 1.5] : GIAY[o.giay], g = o.vien ? 0 : 1.5, items = [], codes = {}, n = 0, big = [];
  function run(W, H) {
    items = []; codes = {}; n = 0; big = [];
    S.products.filter(function (p) { return p.on; }).forEach(function (p) {
      var k = temCount(p, o); if (!k) return;
      var b = temBox(p, o, W); if (b.w > W + .01 || b.h > H + .01) { big.push(p.n + (p.s ? ' ' + p.s : '')); return; }
      codes[p.c] = k; for (var i = 0; i < k && n < 3000; i++, n++) items.push(b);
    });
    items.sort(function (a, b) { return b.h - a.h || b.w - a.w || a.p.c.localeCompare(b.p.c); });
    return { pages: o.giay === 'rieng' ? items.map(function (b) { return { rows: [{ h: H }], it: [{ b: b, x: (W - b.w) / 2, y: (H - b.h) / 2 }] }; }) : temPack(items, W, H, g), codes: codes, n: n, big: big };
  }
  var m = P[2], a = run(P[0] - 2 * m, P[1] - 2 * m), r = a; r.W = P[0]; r.H = P[1];
  // Xoay ngang tờ giấy chỉ khi tiết kiệm được cả trang hoặc tem mới vừa giấy
  if (o.giay !== 'rieng') { var b = run(P[1] - 2 * m, P[0] - 2 * m); if (b.big.length < a.big.length || (b.big.length === a.big.length && b.pages.length < a.pages.length)) { r = b; r.W = P[1]; r.H = P[0]; } }
  r.m = m; r.o = o;
  var last = r.pages[r.pages.length - 1]; r.lastFill = last ? Math.min(100, Math.round(last.rows.reduce(function (s, x) { return s + x.h; }, 0) / (r.H - 2 * m) * 100)) : 0;
  return r;
}
function U(v) { return 'calc(' + v.toFixed(2) + '*var(--u))'; }
function temPages(r, limit, id) {
  var defs = Object.keys(r.codes).map(function (c) { return '<symbol id="' + id + esc(c) + '" viewBox="0 0 21 21"><path d="' + temQr(c) + '"/></symbol>'; }).join('');
  return '<svg width="0" height="0" style="position:absolute" aria-hidden="true">' + defs + '</svg>' + r.pages.slice(0, limit).map(function (pg) {
    return '<div class="trang" style="width:' + U(r.W) + ';height:' + U(r.H - .4) + '">' + pg.it.map(function (t) {
      var b = t.b, qx = b.side ? b.pad : (b.w - b.q) / 2, qy = b.side ? (b.h - b.q) / 2 : b.pad;
      return '<div class="t' + (r.o.vien && r.o.giay !== 'rieng' ? ' v' : '') + '" style="left:' + U(r.m + t.x) + ';top:' + U(r.m + t.y) + ';width:' + U(b.w) + ';height:' + U(b.h) + '"><svg shape-rendering="crispEdges" style="left:' + U(qx) + ';top:' + U(qy) + ';width:' + U(b.q) + ';height:' + U(b.q) + '"><use href="#' + id + esc(b.p.c) + '"/></svg>' +
        (b.L.length ? '<p style="' + (b.side ? 'left:' + U(b.pad + b.q + b.gap) + ';top:' + U((b.h - b.th) / 2) : 'left:0;right:0;text-align:center;top:' + U(b.pad + b.q + b.gap * .8)) + '">' + b.L.map(function (l) { return '<span style="font-size:' + U(l[1]) + ';font-weight:' + l[2] + '">' + esc(l[0]) + '</span>'; }).join('') + '</p>' : '') + '</div>';
    }).join('') + '</div>';
  }).join('');
}
function trangIn(css) { var e = $('#trangin'); if (!e) { e = document.createElement('style'); e.id = 'trangin'; document.head.appendChild(e); } e.textContent = '@page{' + css + '}'; }

/* ---- Màn hình ---- */
function temList() {
  var o = temOpt(), l = S.products.filter(function (p) { return p.on; });
  return l.map(function (p) {
    var n = temCount(p, o), c = esc(p.c), nm = esc(p.n + (p.s ? ' ' + p.s : ''));
    return '<div class="' + (o.bo[p.c] ? 'mo' : '') + '"><input type="checkbox" data-tem="bo" data-p="' + c + '"' + (o.bo[p.c] ? '' : ' checked') + ' aria-label="In tem ' + nm + '"><div class="gt"><b>' + nm + '</b><small>' + c + ', nhập ' + (S.received[p.c] || 0) + ', đã in ' + p.printed + '</small></div>' +
      (o.kieu === 'tay' ? '<label><small>Số tem</small><input class="o" inputmode="numeric" data-tem="sl" data-p="' + c + '" value="' + (o.sl[p.c] || '') + '" placeholder="0"></label>' : '<label><small>Số tem</small><b>' + n + '</b></label>') +
      '<label><small>Cỡ riêng</small><input class="o" inputmode="numeric" data-tem="rieng" data-p="' + c + '" value="' + ((o.kieu === 'chung' ? o.riengC : o.rieng)[p.c] || '') + '" placeholder="' + (o.kieu === 'chung' ? o.coChung : o.co) + '"></label></div>';
  }).join('');
}
function temOpts() {
  var o = temOpt(), key = o.kieu === 'chung' ? 'coChung' : 'co', v = o[key];
  function ck(k, t) { return '<label class="ck"><input type="checkbox" data-tem="' + k + '"' + (o[k] ? ' checked' : '') + '>' + t + '</label>'; }
  function sel(k, t, l) { return '<label class="f">' + t + '<select data-tem="' + k + '">' + l.map(function (x) { return '<option value="' + x[0] + '"' + (String(o[k]) === String(x[0]) ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>'; }
  return '<h3 class="muc-h">Kiểu in</h3><div class="nhanh" style="margin-top:0">' + TEM_KIEU.map(function (k) { return '<button class="chip ' + (o.kieu === k[0] ? 'on' : '') + '" data-a="temKieu" data-v="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div>' +
    '<p class="phu-chu" style="margin-top:8px">' + { chung: 'Mỗi món một mã, để ở quầy. Bán món nào thì quét mã của món đó, không cần dán lên hàng.', nhap: 'Số tem lấy theo phiếu nhập kho.', tay: 'Gõ số tem cho từng món ở danh sách bên dưới.' }[o.kieu] + '</p>' + (o.kieu === 'nhap' ? ck('chuaIn', 'Trừ số tem đã in') : '') +
    '<h3 class="muc-h">Cỡ mã QR</h3><div class="keo"><input type="range" min="8" max="100" data-tem="' + key + '" value="' + v + '" aria-label="Cỡ mã, mm"><label><input class="o" type="number" min="8" max="180" data-tem="' + key + '" value="' + v + '" aria-label="Cỡ mã, mm">mm</label></div><p class="phu-chu" id="temnho"></p>' +
    '<h3 class="muc-h">Thông tin kèm mã</h3><div class="hangck">' + ck('ten', 'Tên hàng') + ck('ma', 'Mã hàng') + ck('gia', 'Giá tiền') + '</div><div class="luoi2">' + sel('vitri', 'Vị trí chữ', [['phai', 'Bên phải mã'], ['duoi', 'Dưới mã']]) + sel('chu', 'Cỡ chữ', [[.8, 'Nhỏ'], [1, 'Vừa'], [1.3, 'Lớn'], [1.7, 'Rất lớn']]) + '</div>' +
    '<h3 class="muc-h">Giấy</h3>' + sel('giay', 'Khổ giấy', [['A4', 'A4'], ['A5', 'A5'], ['rieng', 'Tem cuộn, mỗi nhãn một tem']]) + (o.giay === 'rieng' ? '<div class="luoi2"><label class="f">Nhãn rộng (mm)<input type="number" min="15" max="420" data-tem="rong" value="' + o.rong + '"></label><label class="f">Nhãn cao (mm)<input type="number" min="10" max="420" data-tem="cao" value="' + o.cao + '"></label></div>' : '') + (o.giay === 'rieng' ? '' : ck('vien', 'Kẻ viền để cắt'));
}
function temSheet() {
  if (!S.products.some(function (p) { return p.on; })) { toast('Chưa có sản phẩm để in tem.', 1); return; }
  sheet('In tem QR', '<div class="tem2"><div><div id="temopts">' + temOpts() + '</div><h3 class="muc-h">Chọn món</h3><div class="hang" style="margin:0 0 10px"><button class="btn phu nho" data-a="temAll" data-v="1">Chọn hết</button><button class="btn phu nho" data-a="temAll" data-v="">Bỏ chọn hết</button></div><div class="ds dstem" id="temlist">' + temList() + '</div></div><div class="xemtruoc"><div id="temxem"></div></div></div>', 'tem');
  $('#sheets .sheet').classList.add('rong'); temPaint();
}
function temPaint() {
  var box = $('#temxem'); if (!box) return;
  var r = temPlan(), n = r.n, tn = r.pages.length, small = S.products.some(function (p) { return r.codes[p.c] && temSize(p, r.o) < 10; });
  $('#temnho').textContent = small ? 'Dưới 10mm khó quét hơn. Nên in thử một tờ trước.' : 'Tính theo cạnh phần mã đen. Nên từ 12mm cho đồ nhỏ, 40mm trở lên cho mã dùng chung.';
  box.innerHTML = '<h3 class="muc-h">Xem trước</h3>' + (r.big.length ? '<div class="bao do">Không vừa khổ giấy: ' + esc(r.big.join(', ')) + '. Giảm cỡ mã hoặc đổi khổ giấy.</div>' : '') +
    (n ? '<p><b>' + n + ' tem, ' + tn + (r.o.giay === 'rieng' ? ' nhãn' : ' trang') + '</b>' + (r.W > r.H && r.o.giay !== 'rieng' ? ', giấy nằm ngang' : '') + (r.o.giay !== 'rieng' ? '. Trang cuối dùng ' + r.lastFill + '%.' : '') + '</p><button class="btn full" style="margin:12px 0" data-a="temIn">' + ico('print') + 'Tạo mã và in</button><div id="temxong"></div><div class="giay" style="--u:' + ((box.clientWidth - 2) / r.W).toFixed(4) + 'px">' + temPages(r, 3, 'x-') + '</div>' + (tn > 3 ? '<p class="phu-chu" style="text-align:center">và ' + (tn - 3) + (r.o.giay === 'rieng' ? ' nhãn' : ' trang') + ' nữa</p>' : '') : r.big.length ? '' : '<div class="trong">' + (r.o.kieu === 'nhap' ? 'Không còn tem nào cần in. Nhập kho thêm, bỏ dấu "Trừ số tem đã in", hoặc chuyển sang tự nhập số lượng.' : 'Chọn món và số tem để xem trước.') + '</div>');
}
function temSet(e) {
  var o = temOpt(), k = e.dataset.tem, c = e.dataset.p, v = e.type === 'checkbox' ? e.checked : e.value, i = Math.round(Number(v)) || 0;
  if (k === 'bo') { if (v) delete o.bo[c]; else o.bo[c] = 1; }
  else if (k === 'sl') o.sl[c] = Math.max(0, Math.min(1000, i));
  else if (k === 'rieng') { var m = o.kieu === 'chung' ? o.riengC : o.rieng; if (i >= 8) m[c] = Math.min(180, i); else delete m[c]; }
  else if (k === 'co' || k === 'coChung') { if (i < 8) return; o[k] = Math.min(180, i); $$('#temopts [data-tem="' + k + '"]').forEach(function (x) { if (x !== e) x.value = o[k]; }); $$('#temlist [data-tem=rieng]').forEach(function (x) { x.placeholder = o[k]; }); }
  else if (k === 'rong' || k === 'cao') { if (i < 10) return; o[k] = Math.min(420, i); }
  else if (k === 'chu') o.chu = Number(v);
  else o[k] = v;
  if (k === 'giay') $('#temopts').innerHTML = temOpts();
  if (k === 'bo' || k === 'chuaIn') $('#temlist').innerHTML = temList();
  clearTimeout(temSet.t); temSet.t = setTimeout(function () { temPaint(); save(true).catch(function () {}); }, 120);
}
/* In riêng vài món: nhớ lựa chọn cũ, lần sau mở In tem từ Kho thì trả lại như trước */
function temRieng(so) {
  var o = temOpt(); if (!o.truoc) o.truoc = { bo: o.bo, kieu: o.kieu, sl: Object.assign({}, o.sl) };
  o.bo = {}; S.products.forEach(function (p) { if (!so[p.c]) o.bo[p.c] = 1; }); o.kieu = 'tay'; Object.assign(o.sl, so);
  temSheet(); save(true).catch(function () {});
}
A.labels = function () { var o = temOpt(); if (o.truoc) { Object.assign(o, o.truoc); delete o.truoc; } temSheet(); };
A.temKieu = function (e) { temOpt().kieu = e.dataset.v; $('#temopts').innerHTML = temOpts(); $('#temlist').innerHTML = temList(); temPaint(); save(true); };
A.temAll = function (e) { var o = temOpt(); o.bo = {}; if (!e.dataset.v) S.products.forEach(function (p) { o.bo[p.c] = 1; }); $('#temlist').innerHTML = temList(); temPaint(); save(true); };
A.temMon = function (e) { var o = temOpt(), c = e.dataset.v, x = {}; x[c] = o.sl[c] || 1; temRieng(x); };
A.temIn = async function () {
  await document.fonts.ready;
  var r = temPlan(); if (!r.n) return;
  trangIn('size:' + r.W + 'mm ' + r.H + 'mm;margin:0');
  $('#print').innerHTML = '<div class="giay">' + temPages(r, 1e9, 'p-') + '</div>';
  A.temXong.codes = r.codes; A.temXong.chung = r.o.kieu === 'chung';
  print();
  $('#temxong').innerHTML = '<div class="bao">Trong hộp thoại in, để tỷ lệ <b>100%</b> (Actual size) thì tem mới đúng cỡ.' + (r.o.kieu === 'chung' ? '' : ' In xong thì ghi nhận, lần sau app chỉ in phần còn thiếu.') + '<button class="btn phu full nho" style="margin-top:10px;background:#fff" data-a="temXong">Đã in xong ' + r.n + ' tem</button></div>';
};
A.temXong = async function () {
  var c = A.temXong.codes;
  if (A.temXong.chung) { var o = temOpt(); o.daChung = Object.assign({}, o.daChung, c); await save(true); }
  else await direct('product.printed', { items: Object.keys(c).map(function (k) { return { c: k, q: c[k] }; }) });
  closeSheet(); toast('Đã ghi nhận tem đã in');
};
document.addEventListener('input', function (ev) { if (ev.target.dataset.tem) temSet(ev.target); });
