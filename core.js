'use strict';
/* Lưu trữ, đồng bộ, VietQR. Phần giao diện nằm ở app.js */
var S = { api: '', token: '', user: null, device: '', seq: 0, rev: 0, pv: '', settings: null, products: [], stock: {}, received: {}, returned: {}, receipts: [], donations: [], expenses: [], closings: [], tills: [], users: [], cart: [], disc: 0, cartNote: '', cartId: '', editing: '', floats: {}, lastSync: 0 };
var ORD = {}, QUEUE = [], FAILED = [];
var NET = { busy: false, err: '', again: false };

/* ---- IndexedDB ---- */
var DB;
function openDb() {
  return new Promise(function (ok, no) {
    var r = indexedDB.open('quay-thu-phap', 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
    r.onsuccess = function () { DB = r.result; ok(); };
    r.onerror = function () { no(r.error); };
  });
}
async function loadAll() {
  await openDb();
  var st = DB.transaction('kv').objectStore('kv');
  function g(k) { return new Promise(function (ok, no) { var r = st.get(k); r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; }); }
  var a = await Promise.all([g('S'), g('ORD'), g('QUEUE'), g('FAILED')]);
  if (a[0]) Object.assign(S, a[0]);
  ORD = a[1] || {}; QUEUE = a[2] || []; FAILED = a[3] || [];
}
function save(onlyCore) {
  return new Promise(function (ok, no) {
    var t = DB.transaction('kv', 'readwrite', { durability: 'strict' }), st = t.objectStore('kv');
    st.put(S, 'S');
    if (!onlyCore) { st.put(ORD, 'ORD'); st.put(QUEUE, 'QUEUE'); st.put(FAILED, 'FAILED'); }
    t.oncomplete = function () { ok(); }; t.onerror = t.onabort = function () { no(t.error || new Error('Không lưu được vào máy.')); };
  });
}

// Ảnh bill để riêng, không gộp vào hàng chờ, để lưu đơn vẫn nhanh khi mất mạng lâu
function kv(mode, fn) {
  return new Promise(function (ok, no) { var t = DB.transaction('kv', mode), r = fn(t.objectStore('kv')); t.oncomplete = function () { ok(r && r.result); }; t.onerror = t.onabort = function () { no(new Error('Máy không lưu được ảnh. Kiểm tra bộ nhớ điện thoại.')); }; });
}
function billPut(id, img) { return kv('readwrite', function (s) { return s.put(img, 'bill:' + id); }); }
function billGet(id) { return kv('readonly', function (s) { return s.get('bill:' + id); }); }
function billDel(id) { return kv('readwrite', function (s) { return s.delete('bill:' + id); }).catch(function () {}); }

/* ---- Tiện ích ---- */
function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function num(n) { return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function vnd(n) { return num(n) + 'đ'; }
// Gõ tắt theo nghìn: 50 là 50.000, 1850 là 1.850.000. Số đã tròn nghìn thì giữ nguyên
function money(s) { var v = parseInt(String(s).replace(/\D/g, ''), 10) || 0; return v > 0 && v < 10000 && v % 1000 ? v * 1000 : v; }
function uid() { return Date.now().toString(36) + '-' + Array.from(crypto.getRandomValues(new Uint8Array(5)), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
function pad(n) { return (n < 10 ? '0' : '') + n; }
// Đơn sau nửa đêm (đêm giao thừa) vẫn tính cho ngày hôm trước, tới giờ "sang ngày mới"
function bizDay(ms) {
  var c = S.settings ? S.settings.cutoff : 0, d = new Date((ms || Date.now()) - c * 36e5);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
function dm(s) { var p = s.split('-'); return p[2] + '/' + p[1]; }
function dmy(s) { return dm(s) + '/' + s.slice(0, 4); }
function hm(ms) { var d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function isMgr() { return S.user && S.user.role === 'ql'; }
function prod(c) { return S.products.find(function (p) { return p.c === c; }); }
function plain(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D'); }

/* ---- VietQR (chuẩn EMVCo của NAPAS) ---- */
function tlv(id, v) { return id + pad(v.length) + v; }
function crc16(s) {
  var c = 0xFFFF;
  for (var i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (var j = 0; j < 8; j++) c = c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1; c &= 0xFFFF; }
  return ('000' + c.toString(16).toUpperCase()).slice(-4);
}
function vietQR(bin, acc, amount, memo) {
  var s = tlv('00', '01') + tlv('01', '12') +
    tlv('38', tlv('00', 'A000000727') + tlv('01', tlv('00', bin) + tlv('01', acc)) + tlv('02', 'QRIBFTTA')) +
    tlv('53', '704') + tlv('54', String(amount)) + tlv('58', 'VN') + tlv('62', tlv('08', memo)) + '6304';
  return s + crc16(s);
}
function qrSvg(text, level) {
  var q = qrcode(0, level || 'M'); q.addData(text); q.make();
  var n = q.getModuleCount(), d = '';
  for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + c + ' ' + r + 'h1v1h-1z';
  return '<svg class="qr" viewBox="-3 -3 ' + (n + 6) + ' ' + (n + 6) + '" shape-rendering="crispEdges" role="img" aria-label="Mã QR"><path fill="#fff" d="M-3-3h' + (n + 6) + 'v' + (n + 6) + 'h-' + (n + 6) + 'z"/><path d="' + d + '"/></svg>';
}

/* ---- Kết nối ---- */
var API_RE = /^(https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec|http:\/\/localhost:\d+\/exec)$/;
function parseLink(s) {
  s = String(s || '').trim();
  var m = s.match(/#k=([\w%.:\/-]+)$/);
  if (m) s = decodeURIComponent(m[1]);
  return API_RE.test(s) ? s : '';
}
function inviteLink() { return location.origin + location.pathname.replace(/index\.html$/, '') + '#k=' + encodeURIComponent(S.api); }
async function call(body, api) {
  var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 45000), r;
  try {
    r = await fetch(api || S.api, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl.signal, redirect: 'follow' });
  } catch (e) { var x = new Error('Không có mạng hoặc Google không phản hồi.'); x.net = 1; throw x; }
  finally { clearTimeout(t); }
  var j;
  try { j = await r.json(); } catch (e) { var y = new Error('Google trả về dữ liệu lạ. Kiểm tra lại bước triển khai: quyền truy cập phải là "Bất kỳ ai".'); y.net = 1; throw y; }
  if (!j.ok) { var z = new Error(j.error || 'Có lỗi.'); z.code = j.code; throw z; }
  return j;
}
function op(t, d) { return { id: uid(), t: t, d: d }; }

// Áp thao tác lên dữ liệu trong máy để màn hình đổi ngay, kể cả khi mất mạng
function applyLocal(o) {
  var d = o.d;
  if (o.t === 'order.add') { if (!ORD[d.id]) ORD[d.id] = localOrder(d); }
  else if (o.t === 'order.void' && ORD[d.id]) { ORD[d.id].st = 'huy'; ORD[d.id].why = d.why; }
  else if (o.t === 'order.confirm' && ORD[d.id] && ORD[d.id].st === 'cho') ORD[d.id].st = 'ok';
  else if (o.t === 'order.test' && ORD[d.id]) ORD[d.id].test = d.test;
  else if (o.t === 'bill.add') { if (ORD[d.id]) ORD[d.id].bill = 1; }
  else if (o.t === 'shift.close') {
    var k = d.date + '_' + S.user.id + (d.test ? '_thu' : '');
    S.closings = S.closings.filter(function (c) { return c.key !== k; }).concat([{ key: k, date: d.date, sid: S.user.id, seller: S.user.name, float: d.float, cash: d.cash, counted: d.counted, diff: d.counted - d.float - d.cash, note: d.note, test: d.test, move: d.move || 0 }]);
  } else if (o.t === 'till.open') {
    var kd = d.date + '_' + S.user.id + (d.test ? '_thu' : '');
    S.tills = S.tills.filter(function (x) { return x.id !== kd; }).concat([{ id: kd, date: d.date, time: hm(Date.now()), sid: S.user.id, seller: S.user.name, kind: 'dau', amount: d.amount, why: '', test: d.test }]);
  } else if (o.t === 'till.move') {
    if (!S.tills.some(function (x) { return x.id === d.id; })) S.tills.push({ id: d.id, date: d.date, time: d.time, sid: S.user.id, seller: S.user.name, kind: d.dir, amount: d.amount, why: d.why, test: d.test });
  } else if (o.t === 'till.del') S.tills = S.tills.filter(function (x) { return x.id !== d.id; });
  else if (o.t === 'donation.set') {
    var h = d.date + (d.test ? '_thu' : '');
    S.donations = S.donations.filter(function (c) { return c.key !== h; }).concat([{ key: h, date: d.date, amount: d.amount, note: d.note, test: d.test }]);
  } else if (o.t === 'expense.add') { if (!S.expenses.some(function (e) { return e.id === d.id; })) S.expenses.push(d); }
  else if (o.t === 'expense.share') S.expenses.forEach(function (e) { if (e.id === d.id) e.share = d.share; });
  else if (o.t === 'expense.del') S.expenses = S.expenses.filter(function (e) { return e.id !== d.id; });
}
function localOrder(d) {
  var o = JSON.parse(JSON.stringify(d)), gross = 0, sum = 0; o.gifts = 0; o.count = 0;
  o.lines.forEach(function (l) { var p = prod(l.c) || {}; l.r = p.ref || 0; l.src = p.src || 'thay'; gross += l.lp * l.q; sum += l.p * l.q; o.count += l.q; if (l.t === 'tang') o.gifts += l.q; });
  o.disc = Math.min(d.disc || 0, sum); o.total = sum - o.disc; o.gross = gross; o.off = gross - o.total;
  var left = o.disc, paid = o.lines.filter(function (l) { return l.p > 0; });
  o.lines.forEach(function (l) { l.net = l.p * l.q; });
  paid.forEach(function (l, i) { var part = i === paid.length - 1 ? left : Math.min(left, Math.floor(o.disc * l.p * l.q / sum)); l.net -= part; left -= part; });
  o.m = o.total === 0 ? 'tang' : d.m; o.st = o.m === 'ck' ? 'cho' : 'ok'; o.sid = S.user.id; o.seller = S.user.name;
  return o;
}
async function enqueue(ops) {
  var bak = QUEUE.slice();
  ops.forEach(function (o) { QUEUE.push(o); applyLocal(o); });
  try { await save(); } catch (e) { QUEUE = bak; ops.forEach(function (o) { if (o.t === 'order.add') delete ORD[o.d.id]; }); throw new Error('Máy không lưu được, đơn CHƯA ghi. Kiểm tra bộ nhớ điện thoại rồi thử lại.'); }
  sync();
}
function applyPull(r) {
  var seasonChanged = S.settings && S.settings.season !== r.settings.season;
  S.settings = r.settings; S.user = r.user; S.stock = r.stock; S.closings = r.closings; S.tills = r.tills || [];
  if (r.products) S.products = r.products;
  S.pv = r.pv;
  if (r.full || seasonChanged) ORD = {};
  (r.orders || []).forEach(function (o) { ORD[o.id] = o; });
  S.rev = seasonChanged && !r.full ? 0 : r.rev;
  if (seasonChanged && !r.full) NET.again = true;
  if (r.donations) { S.donations = r.donations; S.expenses = r.expenses; S.users = r.users; S.received = r.received; S.returned = r.returned; S.receipts = r.receipts; }
  QUEUE.forEach(applyLocal);
  S.lastSync = Date.now(); NET.err = '';
}
function takeResults(r, sent) {
  r.results.forEach(function (x) {
    var o = sent.find(function (y) { return y.id === x.id; });
    QUEUE = QUEUE.filter(function (y) { return y.id !== x.id; });
    if (x.ok && o && o.t === 'bill.add') billDel(o.d.id);
    if (!x.ok && o) { FAILED.push({ op: o, error: x.error, at: Date.now() }); }
  });
}
async function sync() {
  if (!S.token) return;
  if (NET.busy) { NET.again = true; return; }
  NET.busy = true; NET.again = false; paintNet();
  try {
    var sent = [], pics = 0, body = [];
    for (var i = 0; i < QUEUE.length && sent.length < 25; i++) {
      var o = QUEUE[i]; if (o.t === 'bill.add' && ++pics > 2) break;
      sent.push(o); body.push(o.t === 'bill.add' ? { id: o.id, t: o.t, d: { id: o.d.id, img: await billGet(o.d.id) } } : o);
    }
    var r = await call({ a: 'sync', token: S.token, device: S.device, ops: body, since: S.rev, pv: S.pv });
    takeResults(r, sent); applyPull(r); await save();
    if (QUEUE.length) NET.again = true;
  } catch (e) {
    NET.err = e.message; NET.again = false;
    if (e.code === 'auth') { S.token = ''; await save(true); }
  }
  NET.busy = false;
  onData();
  if (NET.again) sync();
}
// Việc quản lý cần có mạng và báo kết quả ngay
async function direct(t, d) {
  while (NET.busy) await new Promise(function (ok) { setTimeout(ok, 150); });
  NET.busy = true; paintNet();
  try {
    var o = op(t, d), r = await call({ a: 'sync', token: S.token, device: S.device, ops: [o], since: S.rev, pv: S.pv });
    var x = r.results[0];
    applyPull(r); await save();
    if (!x.ok) throw new Error(x.error);
  } finally { NET.busy = false; paintNet(); }
  if (NET.again || QUEUE.length) sync();
}

/* ---- Tính toán ---- */
// Két của một người trong ngày: phải có = đầu ngày + bán tiền mặt + bỏ thêm - rút ra
function ket(d, sid) {
  var l = S.tills.filter(function (x) { return x.date === d && x.sid === sid && !!x.test === S.settings.test; }), dau = l.find(function (x) { return x.kind === 'dau'; });
  var c = S.closings.find(function (x) { return x.date === d && x.sid === sid && !!x.test === S.settings.test; }), r = { co: !!(dau || c), dau: dau ? dau.amount : c ? c.float : 0, vao: 0, ra: 0, tm: stats(d, sid).tm, moves: l.filter(function (x) { return x.kind !== 'dau'; }), chot: c };
  r.moves.forEach(function (x) { r[x.kind] += x.amount; });
  r.phai = r.dau + r.tm + r.vao - r.ra; r.lech = c ? c.counted - r.phai : 0;
  r.cu = !!c && c.float + c.cash + (c.move || 0) !== r.phai; return r;
}
function stockOf(c) {
  var n = S.stock[c] || 0;
  var added = {};
  QUEUE.forEach(function (o) {
    if (o.t !== 'order.add' && o.t !== 'order.void') return;
    var d = o.t === 'order.add' ? o.d : ORD[o.d.id]; if (!d || d.test) return;
    if (o.t === 'order.add') added[d.id] = 1;
    var sign = o.t === 'order.add' ? -1 : 1;
    d.lines.forEach(function (l) { if (l.c === c) n += sign * l.q; if (l.lk === c) n += sign * l.q; });
  });
  return n;
}
function orders(date, test) {
  if (test === undefined) test = S.settings.test;
  return Object.values(ORD).filter(function (o) { return !!o.test === test && (!date || o.date === date); });
}
function stats(date, sid) {
  var t = S.settings.test, r = { n: 0, rev: 0, tm: 0, ck: 0, cho: 0, choN: 0, off: 0, gift: 0, hy: 0, chi: 0, groups: {}, items: {}, sellers: {}, hours: {}, days: {} };
  function add(o, k, v) { o[k] = (o[k] || 0) + v; }
  orders(date).forEach(function (o) {
    if (o.st === 'huy' || (sid && o.sid !== sid)) return;
    r.n++; r.rev += o.total; r.off += o.off; r.gift += o.gifts;
    if (o.m === 'tm') r.tm += o.total; if (o.m === 'ck') r.ck += o.total;
    if (o.st === 'cho') { r.cho += o.total; r.choN++; }
    add(r.sellers, o.seller, o.total); add(r.hours, new Date(o.at).getHours(), o.total);
    (r.days[o.date] = r.days[o.date] || [0, 0])[0] += o.total;
    o.lines.forEach(function (l) {
      if (l.t === 'tang') return;
      add(r.groups, l.g, l.net);
      var i = r.items[l.c] || (r.items[l.c] = { n: l.n + (l.s ? ' ' + l.s : ''), q: 0, v: 0 }); i.q += l.q; i.v += l.net;
    });
  });
  if (!sid) {
    S.donations.forEach(function (d) { if (!!d.test === t && (!date || d.date === date)) { r.hy += d.amount; (r.days[d.date] = r.days[d.date] || [0, 0])[1] += d.amount; } });
    S.expenses.forEach(function (e) { if (!date || e.date === date) r.chi += e.amount; });
  }
  return r;
}
function settle(pct, withHy) {
  var by = {};
  function row(c, l) { var p = prod(c) || l || {}; return by[c] || (by[c] = { c: c, n: p.n, s: p.s, src: p.src, got: 0, back: 0, sold: 0, gift: 0, real: 0, ref: 0 }); }
  S.products.forEach(function (p) { if (p.src === 'thay' && (S.received[p.c] || S.returned[p.c])) { var r = row(p.c); r.got = S.received[p.c] || 0; r.back = S.returned[p.c] || 0; } });
  var real = 0, ref = 0, mine = 0;
  orders(null).forEach(function (o) {
    if (o.st === 'huy') return;
    o.lines.forEach(function (l) {
      if (l.src === 'toi') { mine += l.net; return; }
      var r = row(l.c, l);
      if (l.t === 'tang') r.gift += l.q; else { r.sold += l.q; r.real += l.net; r.ref += l.r * l.q; real += l.net; ref += l.r * l.q; }
      if (l.lk) { var k = prod(l.lk); if (k && k.src === 'thay') row(l.lk).inSet = (row(l.lk).inSet || 0) + l.q; }
    });
  });
  var s = stats(null), hy = withHy ? s.hy : 0;
  // Chi phí chia với nhà cung cấp được trừ trước khi nhân tỷ lệ
  var chung = S.expenses.reduce(function (t, e) { return t + (e.share ? e.amount : 0); }, 0);
  function phan(goc) { return Math.max(0, Math.round((goc + hy - chung) * pct / 100)); }
  return { rows: Object.values(by), real: real, ref: ref, mine: mine, hy: hy, st: s, chung: chung, rieng: s.chi - chung, payReal: phan(real), payRef: phan(ref) };
}
