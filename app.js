'use strict';
var UI = { tab: 'ban', group: '', q: '', day: '', filter: 'all', period: '', login: null, scan: null, sheetKind: '' };
var $ = function (q, r) { return (r || document).querySelector(q); };
var $$ = function (q, r) { return Array.from((r || document).querySelectorAll(q)); };
var ST_TEN = { ok: 'Đã thu', cho: 'Chờ đối soát', huy: 'Đã huỷ' }, PAY_TEN = { tm: 'Tiền mặt', ck: 'Chuyển khoản', tang: 'Tặng' };

/* ================= Khung chung ================= */
function toast(m, bad) {
  $('#toast').innerHTML = '<div class="' + (bad ? 'loi' : '') + '">' + esc(m) + '</div>';
  clearTimeout(toast.t); toast.t = setTimeout(function () { $('#toast').innerHTML = ''; }, bad ? 5500 : 2200);
}
function sheet(title, html, kind) {
  closeSheet(1);
  UI.sheetKind = kind || '';
  $('#sheets').innerHTML = '<div class="sheet" data-a="nen"><div role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="dau"><h2>' + esc(title) + '</h2><button class="dong" data-a="dong" aria-label="Đóng">' + ico('x') + '</button></div>' + html + '</div></div>';
}
function closeSheet(keep) { stopScan(); $('#sheets').innerHTML = ''; UI.sheetKind = ''; if (!keep) render(); }
function f(label, name, val, extra, hint) {
  return '<label class="f">' + label + (hint ? '<small>' + hint + '</small>' : '') + '<input name="' + name + '" value="' + esc(val) + '" ' + (extra || '') + '>' + (/data-money/.test(extra || '') ? '<small class="xem" aria-live="polite"></small>' : '') + '</label>';
}
function fm(label, name, val, hint, cls) { return f(label, name, val ? num(val) : '', 'inputmode="numeric" autocomplete="off" data-money class="' + (cls || '') + '"', hint); }
function paintNet() {
  var e = $('.net'); if (!e) return;
  e.outerHTML = netHtml(); if (render.old) render.old[0] = '';
}
function netHtml() {
  var n = QUEUE.length, off = !!NET.err || !navigator.onLine;
  var t = FAILED.length ? FAILED.length + ' đơn bị lỗi' : NET.busy ? 'Đang gửi' : off ? (n ? n + ' chờ gửi' : 'Mất mạng') : n ? n + ' chờ gửi' : 'Đã lưu';
  return '<button class="net ' + (FAILED.length || (off && !NET.busy) ? 'off' : '') + '" data-a="net">' + ico(NET.busy ? 'sync' : off || n || FAILED.length ? 'off' : 'ok') + t + '</button>';
}
function onData() {
  if (!S.token) { if (S.user) { closeSheet(1); showLogin(S.user.id); } return; }
  render();
  if (UI.sheetKind === 'chot') A.chot(); else if (UI.sheetKind === 'ket') { var y = $('.sheet>div').scrollTop; ketSheet(); $('.sheet>div').scrollTop = y; }
}
function render() {
  if (!S.token || !S.settings) return;
  var y = scrollY, chips = $('.chips') ? $('.chips').scrollLeft : 0;
  if (!isMgr() && ['ban', 'don', 'toi'].indexOf(UI.tab) < 0) UI.tab = 'ban';
  var tabs = isMgr() ? [['ban', 'Bán'], ['don', 'Đơn'], ['xem', 'Tổng quan'], ['kho', 'Kho'], ['them', 'Thêm']] : [['ban', 'Bán'], ['don', 'Đơn'], ['toi', 'Của tôi']];
  var wait = isMgr() ? orders(null).filter(function (o) { return o.st === 'cho'; }).length : 0;
  var top = VAN.logo + '<div><h1>' + esc(UI.tab === 'ban' ? S.settings.stall : UI.tab === 'toi' ? S.user.name : tabs.find(function (t) { return t[0] === UI.tab; })[1]) + '</h1><p>' + thu(bizDay(), 1) + ' ' + dm(bizDay()) + '</p></div>', main = (S.settings.test ? '<div class="thu">Đang chạy thử. Đơn lúc này không tính vào doanh số thật.</div>' : '') + VIEW[UI.tab](), nav = tabs.map(function (t) {
    return '<button data-a="tab" data-v="' + t[0] + '" class="' + (UI.tab === t[0] ? 'on' : '') + '">' + ico(t[0]) + '<span>' + t[1] + '</span>' + (t[0] === 'don' && wait ? '<span class="dot">' + wait + '</span>' : '') + '</button>';
  }).join('');
  if (!$('#app>main')) { $('#app').innerHTML = '<header></header><main></main><nav></nav>'; render.old = []; }
  // Chỉ vẽ lại phần thay đổi, để lần đồng bộ nền không làm hụt cú chạm của người bán
  [['header', top + netHtml()], ['main', main], ['nav', nav]].forEach(function (x, i) { if (render.old[i] !== x[1]) { $('#app>' + x[0]).innerHTML = x[1]; render.old[i] = x[1]; } });
  if ($('.chips')) $('.chips').scrollLeft = chips;
  var lich = $('.lich'); if (lich && lich.querySelector('.on')) { var on = lich.querySelector('.on'); lich.scrollLeft = on.offsetLeft - lich.clientWidth + on.offsetWidth + 60; }
  scrollTo(0, y);
}
function thu(d, full) { var n = new Date(d + 'T12:00:00').getDay(); return full ? ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'][n] : n ? 'T' + (n + 1) : 'CN'; }
function dayStrip(sel) {
  var d = {}, t = S.settings.test, now = new Date(bizDay() + 'T12:00:00');
  for (var i = 0; i < 7; i++) { var x = new Date(now - i * 864e5); d[x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate())] = [0, 0]; }
  Object.values(ORD).forEach(function (o) { if (!!o.test === t && o.st !== 'huy') (d[o.date] = d[o.date] || [0, 0])[0] = 1; });
  S.donations.forEach(function (h) { if (!!h.test === t) (d[h.date] = d[h.date] || [0, 0])[1] = 1; });
  return '<div class="lich">' + Object.keys(d).sort().map(function (k) { return '<button data-a="ngay" data-v="' + k + '" class="' + (k === sel ? 'on' : '') + '" aria-label="' + thu(k, 1) + ' ' + dm(k) + '">' + thu(k) + '<b>' + Number(k.slice(8)) + '</b><i>' + (d[k][0] ? '<u></u>' : '') + (d[k][1] ? '<u class="h"></u>' : '') + '</i></button>'; }).join('') + '</div>';
}

/* ================= Vào app ================= */
function showConnect(msg) {
  $('#app').innerHTML = VAN.day + '<div class="vao">' + VAN.logo + '<h1>Quầy Thư Pháp</h1><p>Kết nối máy này với Google Sheet của quầy. Chỉ làm một lần.</p>' + (msg ? '<div class="bao do">' + esc(msg) + '</div>' : '') +
    '<form data-f="connect">' + f('Đường link kết nối', 'link', '', 'autocomplete="off" autocapitalize="off" placeholder="https://script.google.com/..."', 'Quản lý dán link ứng dụng web. Người bán dán link mời.') +
    '<div class="hang"><button class="btn">Kết nối</button></div></form><p style="margin:18px 0 10px" class="phu-chu">Có máy quản lý bên cạnh thì quét mã mời cho nhanh.</p><button class="btn phu full" data-a="scanInvite">Quét mã mời</button></div>';
}
async function showLogin(only) {
  $('#app').innerHTML = '<div class="vao"><h1>Quầy Thư Pháp</h1><p>Đang tải danh sách người bán…</p></div>';
  try {
    var r = await call({ a: 'users' });
    UI.login = r.users;
    var list = r.users, note = '';
    if (only && (QUEUE.length || FAILED.length)) { list = list.filter(function (u) { return u.id === only; }); note = '<div class="bao">Máy này còn ' + (QUEUE.length + FAILED.length) + ' thao tác chưa gửi. Hãy đăng nhập lại đúng người để gửi nốt.</div>'; }
    $('#app').innerHTML = VAN.day + '<div class="vao">' + VAN.logo + '<h1>' + esc(r.stall || 'Quầy Thư Pháp') + '</h1><p>Ai đang bán ở máy này?</p>' + note + '<div class="ten">' +
      list.map(function (u) { return '<button class="btn phu" data-a="pickUser" data-v="' + esc(u.id) + '">' + esc(u.name) + '</button>'; }).join('') +
      (list.length ? '' : '<p>Chưa có người dùng. Mở Google Sheet, chọn menu Quầy Thư Pháp, rồi Khởi tạo.</p>') + '</div></div>';
  } catch (e) {
    $('#app').innerHTML = '<div class="vao"><h1>Quầy Thư Pháp</h1><div class="bao do">' + esc(e.message) + '</div><button class="btn full" data-a="retryLogin">Thử lại</button><div class="hang"><button class="btn phu" data-a="changeApi">Đổi link kết nối</button></div></div>';
  }
}

/* ================= Màn hình Bán ================= */
var VIEW = {};
function groupsInUse() {
  var on = S.products.filter(function (p) { return p.on; }), names = [];
  S.settings.groups.forEach(function (g) { if (on.some(function (p) { return p.g === g[0]; })) names.push(g[0]); });
  on.forEach(function (p) { if (names.indexOf(p.g) < 0) names.push(p.g); });
  return names;
}
function tiles() {
  var m = {}, out = [], q = plain(UI.q).toLowerCase();
  S.products.forEach(function (p) {
    if (!p.on || (UI.group && p.g !== UI.group) || (q && plain(p.n + ' ' + p.s + ' ' + p.c).toLowerCase().indexOf(q) < 0)) return;
    var k = p.g + '|' + p.n; if (!m[k]) out.push(m[k] = []); m[k].push(p);
  });
  var order = groupsInUse();
  return out.sort(function (a, b) { return order.indexOf(a[0].g) - order.indexOf(b[0].g); });
}
function priceRange(l) {
  var a = l.map(function (p) { return p.p; }), lo = Math.min.apply(0, a), hi = Math.max.apply(0, a);
  return l[0].t === 'tang' ? 'Tặng' : !hi ? 'Chưa có giá' : lo === hi ? vnd(lo) : 'Từ ' + vnd(lo);
}
function leftHtml(p) {
  if (!p.track) return '';
  var n = stockOf(p.c); return '<small class="' + (n <= p.low ? 'het' : '') + '">' + (n <= 0 ? 'Hết trên sổ (' + n + ')' : 'Còn ' + n) + '</small>';
}
function gridHtml() {
  var t = tiles();
  return t.length ? '<div class="grid">' + t.map(function (l) {
    var p = l[0], q = S.cart.reduce(function (s, x) { return s + (l.some(function (y) { return y.c === x.c; }) ? x.q : 0); }, 0);
    var img = l.map(function (x) { return x.img; }).filter(Boolean)[0];
    var k = illuKey(p); return '<button class="sp t-' + k + '" data-a="tile" data-v="' + esc(p.c) + '"><span class="hinh">' + (img ? '<img src="' + esc(img) + '" alt="">' : illu(k)) + '<span class="gia">' + priceRange(l) + '</span>' + (p.t === 'tang' ? '<span class="viet">tuỳ hỷ</span>' : '') + '</span><b>' + esc(p.n) + '</b>' +
      (l.length > 1 ? '<small>' + l.length + ' kích thước</small>' : (p.s ? '<small>' + esc(p.s) + '</small>' : '') + leftHtml(p)) + (q ? '<span class="sl">' + q + '</span>' : '') + '</button>';
  }).join('') + '</div>' : '<div class="trong">' + illu('khac') + (S.products.length ? 'Không có món nào khớp.' : isMgr() ? 'Chưa có sản phẩm. Vào Kho để tạo món đầu tiên.<br><button class="btn" data-a="tab" data-v="kho">Mở Kho</button>' : 'Quản lý chưa tạo sản phẩm.') + '</div>';
}
function cartTotal() {
  var sum = 0, gross = 0, n = 0, gift = 0;
  S.cart.forEach(function (l) { sum += l.p * l.q; gross += l.lp * l.q; n += l.q; if (l.t === 'tang') gift += l.q; });
  var disc = Math.min(S.disc, sum); return { sum: sum, gross: gross, n: n, gift: gift, disc: disc, total: sum - disc };
}
VIEW.ban = function () {
  var g = groupsInUse(), c = cartTotal();
  return '<div class="chips"><button class="chip ' + (UI.group ? '' : 'on') + '" data-a="group" data-v="">Tất cả</button>' + g.map(function (x) { return '<button class="chip ' + (UI.group === x ? 'on' : '') + '" data-a="group" data-v="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div>' +
    (S.products.length > 12 ? '<div style="padding:0 16px 12px"><input class="o" type="search" placeholder="Tìm tên hoặc mã" aria-label="Tìm món" data-i="tim" value="' + esc(UI.q) + '"></div>' : '') +
    (S.settings.ket && !ket(bizDay(), S.user.id).co ? '<div class="nhacket"><span>Chưa nhập tiền két đầu ngày</span><button data-a="ketDau">Nhập</button></div>' : '') + '<div id="luoi">' + gridHtml() + '</div>' +
    '<div class="bar"><button class="btn muc quet" data-a="scanSell">' + ico('scan') + 'Quét tem</button>' + (c.n ? '<button class="btn gio" data-a="cart"><span>' + c.n + ' món</span><span>' + (c.total ? vnd(c.total) : 'Tặng') + '</span></button>' : '') + '</div>';
};
function cartChanged() { S.cartId = ''; save(true).catch(function () {}); }
function addToCart(p, n) {
  if (p.t !== 'tang' && !p.p) toast(p.n + ' chưa có giá. Chạm vào giá trong đơn để nhập.', 1);
  var l = S.cart.find(function (x) { return x.c === p.c; });
  if (l) l.q += n || 1; else S.cart.push({ c: p.c, n: p.n, s: p.s, g: p.g, t: p.t, q: n || 1, lp: p.t === 'tang' ? 0 : p.p, p: p.t === 'tang' ? 0 : p.p, lk: p.lk });
  if (p.track && stockOf(p.c) - S.cart.find(function (x) { return x.c === p.c; }).q < 0) toast('Trên sổ đã hết ' + p.n + '. Vẫn bán được, nhớ kiểm lại kho.', 1);
  cartChanged();
}
function newOrderId() { S.seq++; return 'TP' + S.device + ('000' + S.seq).slice(-Math.max(4, String(S.seq).length)); }
function sheetCart() {
  if (!S.cart.length) { closeSheet(); return; }
  var c = cartTotal(), off = c.gross - c.total;
  sheet(S.editing ? 'Sửa đơn ' + S.editing : 'Đơn đang lập', '<div class="ds">' + S.cart.map(function (l, i) {
    return '<div><div class="gt"><b>' + esc(l.n) + '</b>' + (l.s ? ' ' + esc(l.s) : '') + (l.t === 'tang' ? '<small>Tặng, tuỳ hỷ bỏ thùng</small>' : '<br><button class="giasua" data-a="price" data-v="' + i + '">' + vnd(l.p) + '</button>' + (l.p !== l.lp ? '<small>Niêm yết ' + vnd(l.lp) + '</small>' : '')) +
      '</div>' + qtyHtml(l, i, 'qty') + xoaHtml(l, i, 'xoaMon') + '</div>';
  }).join('') + '</div>' +
    (c.sum ? '<div class="hang"><button class="btn phu nho" data-a="disc">' + (c.disc ? 'Giảm ' + vnd(c.disc) : 'Giảm trên tổng đơn') + '</button><button class="btn phu nho" data-a="note">' + (S.cartNote ? 'Sửa ghi chú' : 'Ghi chú') + '</button></div>' : '') +
    (S.cartNote ? '<p class="phu-chu" style="margin-top:8px">' + esc(S.cartNote) + '</p>' : '') +
    '<div class="lieng">' + VAN.treo + '<strong>' + (c.total ? vnd(c.total) : 'Tặng') + '</strong><span>' + (off > 0 ? 'Đã bớt ' + vnd(off) : c.gift ? c.gift + ' liễng tặng' : c.n + ' món') + '</span></div>' +
    (c.total ? '<div class="hang"><button class="btn muc" data-a="cash">Tiền mặt</button><button class="btn" data-a="transfer">Chuyển khoản</button></div>' : '<button class="btn full" data-a="gift">Ghi nhận tặng</button>') +
    '<div class="hang"><button class="btn phu nho" data-a="clearCart">Xoá đơn này</button><button class="btn phu nho" data-a="dong">Chọn thêm món</button></div>', 'cart');
}
async function finish(m, img) {
  if (finish.busy) return; finish.busy = 1;
  try {
    var c = cartTotal(), id = S.cartId || newOrderId(), at = Date.now();
    var ops = [op('order.add', { id: id, at: at, date: S.editing && ORD[S.editing] ? ORD[S.editing].date : bizDay(at), lines: S.cart, disc: c.disc, m: m, note: S.cartNote, test: S.settings.test, from: S.editing })];
    if (S.editing) ops.push(op('order.void', { id: S.editing, why: 'Sửa thành đơn ' + id }));
    if (img) { await billPut(id, img); ops.push(op('bill.add', { id: id })); }
    var old = { cart: S.cart, disc: S.disc, cartNote: S.cartNote, cartId: id, editing: S.editing };
    S.cart = []; S.disc = 0; S.cartNote = ''; S.cartId = ''; S.editing = '';
    try { await enqueue(ops); } catch (e) { Object.assign(S, old); throw e; }
    closeSheet(); toast(c.total ? 'Đã lưu đơn ' + id + ', ' + vnd(c.total) : 'Đã ghi ' + c.gift + ' liễng tặng');
  } finally { finish.busy = 0; }
}

/* ================= Màn hình Đơn ================= */
function dayOptions(sel, all) {
  var d = {}; d[bizDay()] = 1;
  Object.values(ORD).forEach(function (o) { d[o.date] = 1; }); S.donations.concat(S.expenses).forEach(function (o) { d[o.date] = 1; });
  return (all ? '<option value="all"' + (sel === 'all' ? ' selected' : '') + '>Cả mùa ' + esc(S.settings.season) + '</option>' : '') + Object.keys(d).sort().reverse().map(function (x) { return '<option value="' + x + '"' + (x === sel ? ' selected' : '') + '>' + (x === bizDay() ? 'Hôm nay, ' : '') + dm(x) + '</option>'; }).join('');
}
function orderRow(o) {
  var q = QUEUE.some(function (x) { return x.d.id === o.id; });
  return '<button class="' + (o.st === 'huy' ? 'huy' : '') + '" data-a="order" data-v="' + esc(o.id) + '"><span class="gt"><b>' + esc(o.lines.map(function (l) { return l.n + (l.s ? ' ' + l.s : '') + (l.q > 1 ? ' x' + l.q : ''); }).join(', ')) + '</b><small>' + hm(o.at) + ', ' + esc(o.id) + (isMgr() ? ', ' + esc(o.seller) : '') + (q ? ', chờ gửi' : '') + (o.m === 'ck' && o.st !== 'huy' && S.settings.bill ? (o.bill ? ', có bill' : ', chưa có bill') : '') + '</small></span><span class="ph">' + (o.total ? vnd(o.total) : 'Tặng') + '<small class="tt-' + o.st + '">' + (o.st === 'ok' ? PAY_TEN[o.m] : ST_TEN[o.st]) + '</small></span></button>';
}
VIEW.don = function () {
  var day = UI.day || bizDay(), all = orders(UI.filter === 'cho' ? null : day).sort(function (a, b) { return b.at - a.at; });
  var l = all.filter(function (o) { return UI.filter === 'all' || o.st === UI.filter; });
  return '<div class="pad" style="padding-bottom:6px">' + dayStrip(UI.filter === 'cho' ? '' : day) + '</div><div class="chips">' + [['all', 'Tất cả'], ['cho', 'Chờ đối soát, mọi ngày'], ['huy', 'Đã huỷ']].map(function (x) { return '<button class="chip ' + (UI.filter === x[0] ? 'on' : '') + '" data-a="filter" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
    (UI.filter === 'cho' && isMgr() && l.length ? '<div class="pad" style="padding-top:0"><p class="phu-chu">Mở app ngân hàng, tìm mã đơn trong nội dung chuyển khoản, rồi bấm vào đơn để xác nhận.</p></div>' : '') +
    '<div class="pad" style="padding-top:0">' + (l.length ? '<div class="ds">' + l.map(orderRow).join('') + '</div>' : '<div class="trong">Không có đơn nào.</div>') + '</div>';
};
function orderSheet(id) {
  var o = ORD[id]; if (!o) return;
  var mine = o.sid === S.user.id, live = o.st !== 'huy';
  sheet('Đơn ' + o.id, '<p class="phu-chu">' + hm(o.at) + ' ngày ' + dmy(o.date) + ', ' + esc(o.seller) + (o.test ? ', đơn chạy thử' : '') + '</p><div class="ds" style="margin-top:10px">' + o.lines.map(function (l) {
    return '<div><div class="gt"><b>' + esc(l.n) + '</b> ' + esc(l.s) + '<small>' + l.q + ' x ' + (l.t === 'tang' ? 'tặng' : vnd(l.p) + (l.p !== l.lp ? ', niêm yết ' + vnd(l.lp) : '')) + '</small></div><div class="ph">' + (l.t === 'tang' ? '' : vnd(l.p * l.q)) + '</div></div>';
  }).join('') + (o.disc ? '<div><div class="gt">Giảm trên tổng đơn</div><div class="ph">-' + vnd(o.disc) + '</div></div>' : '') + '<div><div class="gt"><b>Thực thu</b><small>' + PAY_TEN[o.m] + '</small></div><div class="ph">' + vnd(o.total) + '<small class="tt-' + o.st + '">' + ST_TEN[o.st] + '</small></div></div></div>' +
    (o.note ? '<p style="margin-top:10px">Ghi chú: ' + esc(o.note) + '</p>' : '') + (o.from ? '<p class="phu-chu">Sửa từ đơn ' + esc(o.from) + '</p>' : '') +
    (o.st === 'huy' ? '<div class="bao do">Đã huỷ' + (o.voidBy ? ' bởi ' + esc(o.voidBy) : '') + ': ' + esc(o.why) + '</div>' : '') +
    (o.bill ? '<button class="btn muc full" style="margin-top:14px" data-a="xemBill" data-v="' + esc(id) + '">Xem ảnh bill</button>' : o.m === 'ck' && live && S.settings.bill ? '<button class="btn muc full" style="margin-top:14px" data-a="chupSau" data-v="' + esc(id) + '">' + ico('cam') + 'Chụp bill bổ sung</button>' : '') +
    (o.st === 'cho' && isMgr() ? '<button class="btn full" style="margin-top:10px" data-a="confirm" data-v="' + esc(id) + '">Tiền đã về tài khoản</button>' : '') +
    (o.st === 'cho' && live ? '<button class="btn phu full" style="margin-top:10px" data-a="reQr" data-v="' + esc(id) + '">Hiện lại mã QR</button>' : '') +
    (live && mine ? '<div class="hang"><button class="btn phu" data-a="editOrder" data-v="' + esc(id) + '">Sửa đơn</button><button class="btn phu" data-a="voidAsk" data-v="' + esc(id) + '">Huỷ đơn</button></div>' : live && isMgr() ? '<div class="hang"><button class="btn phu" data-a="voidAsk" data-v="' + esc(id) + '">Huỷ đơn</button></div>' : '') +
    (isMgr() ? '<div class="hang"><button class="btn phu nho" data-a="flipTest" data-v="' + esc(id) + '">' + (o.test ? 'Chuyển thành đơn thật' : 'Chuyển thành đơn thử') + '</button></div>' : ''));
}

/* ================= Tổng quan ================= */
function box(label, val, sub) { return '<div><small>' + label + '</small><b>' + val + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }
function bars(o, fmt) {
  var l = Object.entries(o).filter(function (x) { return x[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; }), max = l.length ? l[0][1] : 1;
  return l.length ? l.map(function (x) { return '<div class="thanh ' + (x[2] || (x[0] === 'Tuỳ hỷ' ? 'hy' : '')) + '" data-tip="' + esc(x[0] + ': ' + (fmt || vnd)(x[1])) + '"><span>' + esc(x[0]) + '</span><i style="--w:' + (x[1] / max * 100).toFixed(1) + '%">' + (fmt || vnd)(x[1]) + '</i></div>'; }).join('') : '<p class="phu-chu">Chưa có số liệu.</p>';
}
function short(n) { return n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '').replace('.', ',') + 'tr' : Math.round(n / 1e3) + 'k'; }
function cols(list, two) {
  var max = Math.max.apply(0, list.map(function (x) { return x.a + (x.b || 0); })) || 1, few = list.length <= 6;
  return '<div class="cot">' + list.map(function (x) {
    var t = x.a + (x.b || 0);
    return '<button data-tip="' + esc(x.tip) + '" aria-label="' + esc(x.tip) + '">' + (t && (few || t === max) ? '<em>' + short(t) + '</em>' : '') + (two && x.b ? '<u class="hy" style="height:' + (x.b / max * 82) + '%"></u>' : '') + (x.a ? '<u style="height:' + (x.a / max * 82) + '%"></u>' : '') + '</button>';
  }).join('') + '</div><div class="nhan">' + list.map(function (x, i) { return '<span>' + (list.length > 12 && i % 2 ? '' : x.l) + '</span>'; }).join('') + '</div>';
}
VIEW.xem = function () {
  var sel = UI.period || bizDay(), day = sel === 'all' ? null : sel, s = stats(day), tot = s.rev + s.hy;
  var g = Object.assign({}, s.groups); if (s.hy) g['Tuỳ hỷ'] = s.hy;
  var hs = Object.keys(s.hours).map(Number).map(function (h) { return h < S.settings.cutoff ? h + 24 : h; }), hh = [];
  if (hs.length) for (var h = Math.min.apply(0, hs); h <= Math.max.apply(0, hs); h++) hh.push({ l: h % 24, a: s.hours[h % 24] || 0, tip: (h % 24) + ' giờ: ' + vnd(s.hours[h % 24] || 0) });
  var ds = Object.keys(s.days).sort().map(function (d) { var v = s.days[d]; return { l: dm(d), a: v[0], b: v[1], tip: dm(d) + ': bán ' + vnd(v[0]) + ', tuỳ hỷ ' + vnd(v[1]) }; });
  var top = Object.values(s.items).sort(function (a, b) { return b.v - a.v; }).slice(0, 8);
  return '<div class="pad">' + dayStrip(sel) + '<button class="chip ' + (day ? '' : 'on') + '" style="margin-top:10px" data-a="ngay" data-v="all">Cả mùa ' + esc(S.settings.season) + '</button>' +
    '<div class="lieng">' + VAN.treo + '<span class="viet">Tổng thu</span><strong>' + vnd(tot) + '</strong><span>Bán hàng ' + vnd(s.rev) + '</span><span>Tuỳ hỷ ' + (day && !S.donations.some(function (d) { return d.date === day && !!d.test === S.settings.test; }) ? 'chưa nhập' : vnd(s.hy)) + '</span></div>' +
    '<div class="so">' + box('Tiền mặt', vnd(s.tm)) + box('Chuyển khoản', vnd(s.ck), s.cho ? 'Chờ đối soát ' + vnd(s.cho) : '') + box('Liễng tặng', s.gift, s.gift && s.hy ? 'Tuỳ hỷ TB ' + vnd(s.hy / s.gift) : '') + box('Số đơn', s.n) + box('Đã bớt cho khách', vnd(s.off)) + box('Chi phí', vnd(s.chi)) + '</div>' +
    '<p class="phu-chu" style="margin-top:10px">Còn lại sau chi phí: <b>' + vnd(tot - s.chi) + '</b>. Chưa trừ phần của nhà cung cấp.</p>' +
    '<h3 class="muc-h">Theo hình thức</h3><div class="khung">' + bars(g) + '</div>' +
    (!day && ds.length ? '<h3 class="muc-h">Theo ngày</h3><div class="khung">' + cols(ds, 1) + '<div class="chu"><span>Bán hàng</span><span class="hy">Tuỳ hỷ</span></div></div>' : '') +
    (hh.length ? '<h3 class="muc-h">Bán hàng theo giờ</h3><div class="khung">' + cols(hh) + '</div>' : '') +
    '<h3 class="muc-h">Món bán chạy</h3><div class="khung">' + (top.length ? '<table><tr><th>Món</th><th>SL</th><th>Tiền</th></tr>' + top.map(function (i) { return '<tr><td>' + esc(i.n) + '</td><td>' + i.q + '</td><td>' + vnd(i.v) + '</td></tr>'; }).join('') + '</table>' : '<p class="phu-chu">Chưa có số liệu.</p>') + '</div>' +
    '<h3 class="muc-h">Theo người bán</h3><div class="khung">' + bars(s.sellers) + '</div>' +
    '<div class="hang"><button class="btn phu" data-a="report" data-v="' + sel + '">Gửi báo cáo</button></div></div>';
};
function reportText(sel) {
  var day = sel === 'all' ? null : sel, s = stats(day);
  return S.settings.stall + ', ' + (day ? 'ngày ' + dmy(day) : 'cả mùa ' + S.settings.season) + (S.settings.test ? ' (CHẠY THỬ)' : '') + '\nTổng thu: ' + vnd(s.rev + s.hy) + '\nBán hàng: ' + vnd(s.rev) + ' (' + s.n + ' đơn)\n  Tiền mặt: ' + vnd(s.tm) + '\n  Chuyển khoản: ' + vnd(s.ck) + (s.cho ? ' (chờ đối soát ' + vnd(s.cho) + ')' : '') + '\nTuỳ hỷ: ' + vnd(s.hy) + ', ' + s.gift + ' liễng tặng\nChi phí: ' + vnd(s.chi) + '\n\nTheo hình thức:\n' + (Object.entries(s.groups).sort(function (a, b) { return b[1] - a[1]; }).map(function (x) { return '  ' + x[0] + ': ' + vnd(x[1]); }).join('\n') || '  Chưa có');
}

/* ================= Của tôi (người bán) và chốt ngày ================= */
VIEW.toi = function () {
  var d = bizDay(), s = stats(d, S.user.id);
  return '<div class="pad"><div class="lieng">' + VAN.treo + '<span class="viet">Hôm nay bán được</span><strong>' + vnd(s.rev) + '</strong><span>' + s.n + ' đơn</span></div><div class="so">' + box('Tiền mặt', vnd(s.tm)) + box('Chuyển khoản', vnd(s.ck)) + box('Liễng tặng', s.gift) + box('Đã bớt', vnd(s.off)) + '</div>' +
    ketThe(d) + '<button class="btn full" style="margin-top:16px" data-a="chot">Chốt tiền mặt cuối ngày</button><button class="btn phu full" style="margin-top:10px" data-a="logout">Đăng xuất</button></div>';
};
function closing(d, sid) { return S.closings.find(function (c) { return c.date === d && c.sid === sid && !!c.test === S.settings.test; }); }
function diffHtml(n) { return n === 0 ? '<span class="tt-ok">Khớp</span>' : '<span class="tt-huy">' + (n > 0 ? 'Thừa ' : 'Thiếu ') + vnd(Math.abs(n)) + '</span>'; }
function chotHtml(d) {
  var k = ket(d, S.user.id), h = '<label class="f" style="margin-top:0">Ngày<select data-c="chotDay">' + dayOptions(d) + '</select></label>';
  h += '<h3 class="muc-h">Tiền mặt của ' + esc(S.user.name) + '</h3>' + ketBang(k) + (k.chot ? '<div class="bao">Đã chốt: đếm được ' + vnd(k.chot.counted) + '. ' + diffHtml(k.lech) + (k.cu ? '<br>Có đơn hoặc tiền két thay đổi sau khi chốt, nên đếm và chốt lại.' : '') + '</div>' : '') + '<button class="btn full" style="margin-top:12px" data-a="chotForm" data-v="' + d + '">' + (k.chot ? 'Chốt lại' : 'Đếm và chốt') + '</button>';
  if (!isMgr()) return h;
  var hy = S.donations.find(function (x) { return x.date === d && !!x.test === S.settings.test; }), all = stats(d);
  h += '<h3 class="muc-h">Thùng tuỳ hỷ</h3><p>' + (hy ? 'Đã nhập: <b>' + vnd(hy.amount) + '</b>.' : 'Chưa nhập.') + ' Hôm đó tặng ' + all.gift + ' liễng.</p><button class="btn full" style="margin-top:10px" data-a="hyForm" data-v="' + d + '">' + (hy ? 'Sửa số tuỳ hỷ' : 'Nhập tiền đếm được') + '</button>';
  h += '<h3 class="muc-h">Các người bán</h3><div class="ds">' + (S.users.filter(function (u) { var q = ket(d, u.id); return stats(d, u.id).n || q.co || q.moves.length; }).map(function (u) {
    var q = ket(d, u.id); return '<div><div class="gt"><b>' + esc(u.name) + '</b><small>Phải có ' + vnd(q.phai) + ': ' + ketTom(q) + '</small>' + (q.chot ? '<small>Đếm được ' + vnd(q.chot.counted) + (q.cu ? ', có thay đổi sau khi chốt' : '') + '</small>' : '') + '</div><div class="ph">' + (q.chot ? diffHtml(q.lech) : 'Chưa chốt') + '</div></div>';
  }).join('') || '<div>Chưa có ai bán trong ngày này.</div>') + '</div>';
  if (all.choN) h += '<div class="bao">' + all.choN + ' đơn chuyển khoản, ' + vnd(all.cho) + ', chưa đối soát. <button class="giasua" data-a="goCho">Mở danh sách</button></div>';
  return h;
}

/* ================= Tiền két ================= */
function ketTom(k) { return (k.co ? 'đầu ngày ' + vnd(k.dau) : 'chưa nhập đầu ngày') + ', bán ' + vnd(k.tm) + (k.vao ? ', bỏ thêm ' + vnd(k.vao) : '') + (k.ra ? ', rút ra ' + vnd(k.ra) : ''); }
function ketBang(k) {
  return '<table>' + dongTien('Tiền két đầu ngày', k.co ? vnd(k.dau) : 'chưa nhập') + dongTien('Bán tiền mặt', vnd(k.tm)) + (k.vao ? dongTien('Bỏ thêm', vnd(k.vao)) : '') + (k.ra ? dongTien('Rút ra', tru(k.ra)) : '') + dongTien('Trong két phải có', vnd(k.phai), 1) + '</table>';
}
function ketSheet() {
  var d = bizDay(), k = ket(d, S.user.id);
  sheet('Tiền két hôm nay', '<div class="lieng">' + VAN.treo + '<span>Két của ' + esc(S.user.name) + ' phải có</span><strong>' + vnd(k.phai) + '</strong></div>' + ketBang(k) +
    '<button class="btn full" style="margin-top:14px" data-a="ketDau">' + (k.co ? 'Sửa tiền đầu ngày' : 'Nhập tiền đầu ngày') + '</button><div class="hang"><button class="btn phu" data-a="ketMove" data-v="vao">Bỏ thêm</button><button class="btn phu" data-a="ketMove" data-v="ra">Rút ra</button></div>' +
    (k.moves.length ? '<h3 class="muc-h">Đã bỏ thêm, rút ra</h3><div class="ds">' + k.moves.map(function (m) { return '<div><div class="gt"><b>' + (m.kind === 'ra' ? 'Rút ra' : 'Bỏ thêm') + '</b><small>' + esc(m.time) + (m.why ? ', ' + esc(m.why) : '') + '</small></div><div class="ph">' + (m.kind === 'ra' ? '-' : '+') + vnd(m.amount) + '</div><button class="dong" data-a="ketXoa" data-v="' + esc(m.id) + '">Xoá</button></div>'; }).join('') + '</div>' : '') +
    '<p class="phu-chu" style="margin-top:12px">Tiền két chỉ để thối, không tính vào doanh thu, tuỳ hỷ hay phần chia với nhà cung cấp.</p><button class="btn phu full nho" style="margin-top:12px" data-a="chotNay">Đếm và chốt cuối ngày</button>' +
    (isMgr() ? '<h3 class="muc-h">Két của mọi người</h3><div class="ds">' + S.users.filter(function (u) { return u.active; }).map(function (u) { var q = ket(d, u.id); return '<div><div class="gt"><b>' + esc(u.name) + '</b><small>' + ketTom(q) + '</small></div><div class="ph">' + vnd(q.phai) + '</div></div>'; }).join('') + '</div>' : ''), 'ket');
}
function ketThe(d) { if (!S.settings.ket) return ''; var k = ket(d, S.user.id); return '<div class="ds" style="margin-top:14px"><button data-a="ket"><span class="vien t-nep">' + ico('ket') + '</span><span class="gt"><b>Tiền két</b><small>' + ketTom(k) + '</small></span><span class="ph">' + vnd(k.phai) + '</span></button></div>'; }
function ketCo() { if (S.settings.ket) return true; toast('Quản lý cần cập nhật Code.gs, chạy Khởi tạo và triển khai phiên bản mới để dùng tiền két.', 1); return false; }

/* ================= Kho ================= */
VIEW.kho = function () {
  var l = S.products.slice().sort(function (a, b) { return (b.on - a.on) || a.g.localeCompare(b.g, 'vi') || a.c.localeCompare(b.c); }), last = '';
  return '<div class="pad"><div class="hang" style="margin-top:0"><button class="btn" data-a="prodNew">' + ico('plus') + 'Tạo sản phẩm</button><button class="btn muc" data-a="move" data-v="nhap">' + ico('inbox') + 'Nhập kho</button></div><div class="hang"><button class="btn phu nho" data-a="labels">In tem QR</button><button class="btn phu nho" data-a="move" data-v="kiem">Kiểm kho</button><button class="btn phu nho" data-a="move" data-v="tra">Trả NCC</button></div>' +
    (l.length ? l.map(function (p) {
      var h = '', key = p.on ? p.g : 'Đã ngừng bán'; if (key !== last) { h = (last ? '</div>' : '') + '<h3 class="muc-h">' + esc(key) + '</h3><div class="ds">'; last = key; }
      return h + '<button data-a="prodEdit" data-v="' + esc(p.c) + '"><span class="vien t-' + illuKey(p) + '">' + (p.img ? '<img src="' + esc(p.img) + '" alt="">' : illu(illuKey(p))) + '</span><span class="gt"><b>' + esc(p.n) + '</b> ' + esc(p.s) + '<small>' + esc(p.c) + (p.ref ? ', NCC đề xuất ' + vnd(p.ref) : '') + '</small></span><span class="ph">' + (p.t === 'tang' ? 'Tặng' : p.p ? vnd(p.p) : '<span class="tt-huy">Chưa có giá</span>') + leftHtml(p) + '</span></button>';
    }).join('') + '</div>' : '<div class="trong">Tạo sản phẩm trước, sau đó nhập số lượng mang ra chùa.</div>') + '</div>';
};
function check(name, label, on) { return '<label class="ck"><input type="checkbox" name="' + name + '"' + (on ? ' checked' : '') + '>' + label + '</label>'; }
function linkSel(i, p) {
  return '<label class="f">Bán món này thì trừ kèm<small>Ví dụ bộ liễng kèm nẹp trừ thêm 1 nẹp</small><select name="lk' + i + '"><option value="">Không trừ thêm</option>' + S.products.filter(function (x) { return x.track && x.c !== p.c; }).map(function (x) { return '<option value="' + esc(x.c) + '"' + (x.c === p.lk ? ' selected' : '') + '>' + esc(x.n + ' ' + x.s) + '</option>'; }).join('') + '</select></label>';
}
function sizeHtml(i, p, moi) {
  return '<div class="co" data-size="' + i + '">' + f('Kích thước hoặc loại', 's' + i, p.s || '', 'autocomplete="off"', 'Để trống nếu chỉ có một loại') + '<div class="luoi2">' + fm('Giá NCC đề xuất', 'ref' + i, p.ref) + fm('Giá niêm yết', 'p' + i, p.p) + '</div><p class="phu-chu" style="margin-top:6px">Để trống giá niêm yết thì lấy theo giá đề xuất.</p>' + (moi ? f('Số lượng nhập kho', 'sl' + i, '', 'inputmode="numeric" maxlength="5" autocomplete="off" data-slnhap="' + i + '"', 'Để trống nếu chưa có hàng, nhập sau ở mục Nhập kho') : '') + check('track' + i, 'Theo dõi tồn kho', p.track) + f('Báo khi còn', 'low' + i, p.low || '', 'inputmode="numeric"') + linkSel(i, p) + '</div>';
}
function prodForm(p) {
  var isNew = !p, x = p || { t: 'ban', src: 'thay', g: UI.group || S.settings.groups[0][0], on: true };
  sheet(isNew ? 'Tạo sản phẩm' : 'Sửa ' + p.c, '<form data-f="product" data-code="' + esc(isNew ? '' : p.c) + '">' + f('Tên món', 'n', x.n || '', 'required autocomplete="off"') +
    '<label class="f">Nhóm<select name="g">' + S.settings.groups.map(function (g) { return '<option' + (g[0] === x.g ? ' selected' : '') + '>' + esc(g[0]) + '</option>'; }).join('') + '<option value="+">Nhóm mới…</option></select></label><div data-newgroup hidden>' + f('Tên nhóm mới', 'g2', '') + '</div>' +
    '<label class="f">Hình thức<select name="t"><option value="ban">Bán</option><option value="tang"' + (x.t === 'tang' ? ' selected' : '') + '>Tặng, khách tuỳ hỷ bỏ thùng</option></select></label>' +
    '<label class="f">Nguồn hàng<select name="src"><option value="thay">Hàng của nhà cung cấp</option><option value="toi"' + (x.src === 'toi' ? ' selected' : '') + '>Hàng của tôi, không chia</option></select></label>' +
    '<label class="f">Ảnh<small>Chụp hoặc chọn từ máy, không bắt buộc</small><input type="file" accept="image/*" name="img"></label>' + (x.img ? check('noimg', 'Bỏ ảnh hiện tại', false) : '') +
    '<div id="sizes">' + sizeHtml(0, x, isNew) + '</div>' + (isNew ? '<button type="button" class="btn phu full nho" style="margin-top:12px" data-a="addSize">Thêm kích thước</button>' : check('on', 'Đang bán', x.on) + '<button type="button" class="btn phu full nho" style="margin-top:12px" data-a="temMon" data-v="' + esc(p.c) + '">In tem món này</button>' + (S.settings.del ? '<button type="button" class="btn xoahang full nho" style="margin-top:12px" data-a="prodDel" data-v="' + esc(p.c) + '">' + ico('trash') + 'Xoá món này</button>' : '')) +
    '<button class="btn full" style="margin-top:18px">Lưu sản phẩm</button>' + (isNew ? '<button class="btn muc full" style="margin-top:10px" value="tem">' + ico('print') + 'Lưu và tạo tem QR</button>' : '') + '</form>');
}
var MOVE = { nhap: ['Nhập kho', 'Nhập số lượng vừa nhận. Món không nhập thì để trống.', 'Lưu phiếu nhập'], kiem: ['Kiểm kho', 'Đếm hàng thật rồi nhập số còn lại. App tự ghi phần chênh lệch. Món chưa đếm thì để trống.', 'Lưu kiểm kho'], tra: ['Trả hàng cho nhà cung cấp', 'Nhập số lượng trả lại.', 'Lưu phiếu trả'] };
function moveForm(k) {
  if (QUEUE.length && k === 'kiem') toast('Máy này còn đơn chưa gửi. Đợi gửi xong rồi hãy kiểm kho.', 1);
  var l = S.products.filter(function (p) { return p.on && (k === 'nhap' || (k === 'kiem' ? p.track : p.src === 'thay')); });
  if (!l.length) { toast(k === 'nhap' ? 'Tạo sản phẩm trước khi nhập kho.' : 'Chưa có món nào phù hợp.', 1); return; }
  sheet(MOVE[k][0], '<p>' + MOVE[k][1] + '</p><form data-f="move" data-k="' + k + '" data-id="' + uid() + '"><div class="ds" style="margin-top:12px">' + l.map(function (p) {
    return '<div><div class="gt"><b>' + esc(p.n) + '</b> ' + esc(p.s) + '<small>' + esc(p.c) + (p.track ? ', trên sổ ' + stockOf(p.c) : '') + '</small></div>' + (k === 'nhap' ? '<input class="o" style="width:112px" inputmode="numeric" data-money name="r:' + esc(p.c) + '" value="' + (p.ref ? num(p.ref) : '') + '" placeholder="Giá đề xuất" aria-label="Giá đề xuất ' + esc(p.n) + '">' : '') + '<input class="o" style="width:76px;text-align:right" inputmode="numeric" name="q:' + esc(p.c) + '" placeholder="SL" aria-label="Số lượng ' + esc(p.n + ' ' + p.s) + '"></div>';
  }).join('') + '</div>' + f('Ghi chú', 'note', '', 'autocomplete="off"') + '<button class="btn full" style="margin-top:16px">' + MOVE[k][2] + '</button></form>');
}
/* ================= Thêm ================= */
VIEW.them = function () {
  var tint = { ready: 'pt', ket: 'ln', chot: 'nep', expenses: 'ln', settle: 'lieng', users: 'quat', invite: 'bo', settings: 'khac', logout: 'khac' };
  function it(a, t, s) { return '<button data-a="' + a + '"><span class="vien t-' + tint[a] + '">' + ico(a) + '</span><span class="gt"><b>' + t + '</b><small>' + s + '</small></span><svg class="ic next" viewBox="0 0 24 24" aria-hidden="true">' + ICONS.next + '</svg></button>'; }
  return '<div class="pad"><h3 class="muc-h">Mỗi ngày</h3><div class="ds">' + it('ready', 'Kiểm tra trước giờ bán', 'Giá, tồn kho, tem, tài khoản ngân hàng') + it('ket', 'Tiền két', 'Tiền mặt để thối, bỏ thêm, rút ra') + it('chot', 'Chốt cuối ngày', 'Tiền mặt từng người, thùng tuỳ hỷ') + it('expenses', 'Chi phí', 'Giấy, mực, thuê chỗ, ăn uống, đi lại') + '</div>' +
    '<h3 class="muc-h">Cuối mùa</h3><div class="ds">' + it('settle', 'Tổng kết và chia với nhà cung cấp', 'Nhập tỷ lệ, lập phiếu quyết toán') + '</div>' +
    '<h3 class="muc-h">Thiết lập</h3><div class="ds">' + it('users', 'Người bán', S.users.filter(function (u) { return u.active; }).length + ' người đang hoạt động') + it('invite', 'Mời máy khác', 'Hiện mã để người bán quét') + it('settings', 'Cài đặt', 'Ngân hàng, tên quầy, chạy thử, mùa bán') + it('logout', 'Đăng xuất', esc(S.user.name) + ', máy số ' + esc(S.device)) + '</div></div>';
};
function readySheet() {
  var on = S.products.filter(function (p) { return p.on; }), st = S.settings;
  function names(l) { return l.map(function (p) { return p.n + (p.s ? ' ' + p.s : ''); }).slice(0, 6).join(', ') + (l.length > 6 ? ' và ' + (l.length - 6) + ' món khác' : ''); }
  var noP = on.filter(function (p) { return p.t === 'ban' && !p.p; }), noS = on.filter(function (p) { return p.track && stockOf(p.c) <= 0; }), noT = on.filter(function (p) { return p.t === 'ban' && !p.printed && !((S.tem || {}).daChung || {})[p.c]; });
  var L = [[on.length > 0, 'Đã có ' + on.length + ' món đang bán', 'Chưa có sản phẩm nào'], [!noP.length, 'Món nào cũng có giá', 'Chưa có giá: ' + names(noP)], [!noS.length, 'Món theo dõi tồn đều có hàng', 'Chưa nhập kho hoặc đã hết: ' + names(noS)], [!!(st.bankBin && st.bankAcc), 'Đã có tài khoản nhận tiền', 'Chưa nhập tài khoản ngân hàng, chưa dùng được mã chuyển khoản'], [!st.test, 'Đang ghi doanh số thật', 'Đang ở chế độ chạy thử. Vào Cài đặt để tắt trước khi bán'], [!noT.length, 'Đã in tem cho mọi món', 'Chưa in tem: ' + names(noT) + '. Vẫn bán được bằng cách chạm chọn'], [S.users.filter(function (u) { return u.active; }).length > 1, 'Đã thêm người bán', 'Mới có mình bạn, chưa thêm người bán khác'], [!QUEUE.length && !NET.err, 'Máy này đã đồng bộ', 'Máy này chưa đồng bộ xong']];
  sheet('Kiểm tra trước giờ bán', '<div class="ds">' + L.map(function (x) { return '<div><div class="gt">' + esc(x[0] ? x[1] : x[2]) + '</div><div class="ph ' + (x[0] ? 'tt-ok' : 'tt-huy') + '">' + (x[0] ? 'Xong' : 'Cần xem') + '</div></div>'; }).join('') + '</div>');
}
function expenseSheet() {
  var l = S.expenses.slice().sort(function (a, b) { return b.date.localeCompare(a.date); }), t = l.reduce(function (s, e) { return s + e.amount; }, 0);
  var chung = l.reduce(function (q, e) { return q + (e.share ? e.amount : 0); }, 0);
  sheet('Chi phí', '<form data-f="expense" data-id="' + uid() + '"><div class="luoi2"><label class="f">Khoản<select name="cat">' + ['Giấy, mực, bút', 'Thuê chỗ', 'Ăn uống', 'Đi lại', 'Trang trí, bàn ghế', 'In ấn', 'Công người bán', 'Khác'].map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select></label>' + fm('Số tiền', 'amount', 0) + '</div>' + f('Ghi chú', 'note', '', 'autocomplete="off"') + '<label class="f">Tính cho<select name="share"><option value="">Riêng tôi, tôi chịu hết</option><option value="1">Chia với nhà cung cấp, trừ trước khi chia</option></select></label>' + f('Ngày', 'date', bizDay(), 'type="date" required') + '<button class="btn full" style="margin-top:14px">Thêm khoản chi</button></form><h3 class="muc-h">Cả mùa: ' + vnd(t) + '</h3><p class="phu-chu" style="margin-bottom:10px">Chia với NCC ' + vnd(chung) + ', riêng tôi ' + vnd(t - chung) + '. Chạm vào nhãn ở từng khoản để đổi.</p><div class="ds">' + (l.map(function (e) { return '<div><div class="gt"><b>' + esc(e.cat) + '</b><small>' + dm(e.date) + (e.note ? ', ' + esc(e.note) : '') + '</small><button class="nhanchi' + (e.share ? ' co2' : '') + '" data-a="chiDoi" data-v="' + esc(e.id) + '">' + (e.share ? 'Chia với NCC' : 'Riêng tôi') + '</button></div><div class="ph">' + vnd(e.amount) + '</div><button class="dong" data-a="delExpense" data-v="' + esc(e.id) + '">Xoá</button></div>'; }).join('') || '<div>Chưa có khoản nào.</div>') + '</div>');
}
function settleData() { var x = S.settleOpt || (S.settleOpt = { pct: '', basis: 'real', hy: false }); var r = settle(Number(x.pct) || 0, x.hy); r.opt = x; r.pay = x.basis === 'ref' ? r.payRef : r.payReal; r.sau = r.real + r.hy - r.chung - r.pay; r.hyRieng = r.st.hy - r.hy; r.thuc = r.sau + r.mine + r.hyRieng; r.keep = r.thuc - r.rieng; return r; }
function tru(n) { return (n > 0 ? '-' : '') + vnd(n); }
function dongTien(t, v, dam) { return '<tr><td>' + (dam ? '<b>' + t + '</b>' : t) + '</td><td>' + (dam ? '<b>' + v + '</b>' : v) + '</td></tr>'; }
function settleBody() {
  var r = settleData(), x = r.opt, has = x.pct !== '';
  return '<div class="so" style="margin-top:16px">' + box('Hàng của nhà cung cấp, giá bán thật', vnd(r.real), has ? 'Gửi NCC ' + vnd(r.payReal) : '') + box('Tính theo giá đề xuất', vnd(r.ref), has ? 'Gửi NCC ' + vnd(r.payRef) : '') + '</div>' + (r.hy || r.chung ? '<p class="phu-chu" style="margin-top:6px">Cả hai cách đều ' + [r.hy ? 'cộng tuỳ hỷ ' + vnd(r.hy) : '', r.chung ? 'trừ chi phí chia ' + vnd(r.chung) : ''].filter(Boolean).join(', ') + ' trước khi nhân tỷ lệ.</p>' : '') +
    '<div class="lieng">' + VAN.treo + '<span>' + (has ? 'Gửi lại nhà cung cấp ' + esc(String(x.pct).replace('.', ',')) + '%' : 'Nhập tỷ lệ để tính phần của nhà cung cấp') + '</span><strong>' + (has ? vnd(r.pay) : '…') + '</strong></div>' +
    '<h3 class="muc-h">Chia với nhà cung cấp</h3><table>' + dongTien('Bán hàng của nhà cung cấp', vnd(r.real)) + (x.hy ? dongTien('Tuỳ hỷ tính vào phần chia', vnd(r.hy)) : '') + (r.chung ? dongTien('Chi phí chia với nhà cung cấp', tru(r.chung)) : '') + dongTien('Gửi lại nhà cung cấp', has ? tru(r.pay) : 'chưa tính') + dongTien('Còn lại của tôi sau khi chia', has ? vnd(r.sau) : 'chưa tính', 1) + '</table>' +
    '<h3 class="muc-h">Doanh thu thực tế của tôi</h3><table>' + dongTien('Còn lại sau khi chia', has ? vnd(r.sau) : 'chưa tính') + dongTien('Bán hàng của tôi, không chia', vnd(r.mine)) + (x.hy ? '' : dongTien('Tuỳ hỷ, không chia', vnd(r.hyRieng))) + '</table>' +
    '<div class="lieng">' + VAN.treo + '<span>Doanh thu thực tế</span><strong>' + (has ? vnd(r.thuc) : '…') + '</strong></div><table>' + dongTien('Chi phí riêng của tôi', tru(r.rieng)) + dongTien('Thực nhận sau chi phí', has ? vnd(r.keep) : 'chưa tính', 1) + '</table>' +
    (r.st.cho ? '<div class="bao">Còn ' + vnd(r.st.cho) + ' chuyển khoản chưa đối soát. Nên xác nhận hết trước khi chốt với nhà cung cấp.</div>' : '');
}
function settleTable(r) {
  return r.rows.map(function (i) { return [(i.n || i.c) + (i.s ? ' ' + i.s : ''), i.got, i.sold, i.gift, i.inSet || 0, i.back, i.got ? i.got - i.sold - i.gift - (i.inSet || 0) - i.back : '', i.ref, i.real]; });
}
/* Phiếu in gửi nhà cung cấp, cùng phong cách với app */
function homNay() { var d = new Date(); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); }
function phieuHtml(r) {
  var st = S.settings, rows = settleTable(r), x = r.opt, cho = '<i class="cham"></i>';
  var days = orders(null).filter(function (o) { return o.st !== 'huy'; }).map(function (o) { return o.date; }).sort();
  var time = !days.length ? cho : days[0] === days[days.length - 1] ? dmy(days[0]) : dm(days[0]) + ' đến ' + dmy(days[days.length - 1]);
  function o(t, v) { return '<div><small>' + t + '</small><b>' + v + '</b></div>'; }
  return '<div class="phieu"><div class="pdau">' + VAN.logo + '<div><h1>Phiếu quyết toán</h1><p>' + esc(st.stall) + ', ' + esc(st.season) + '</p></div>' + VAN.treo + '</div>' +
    (st.test ? '<p class="pthu">Bản chạy thử, số liệu lấy từ đơn thử</p>' : '') +
    '<div class="ptin">' + o('Địa điểm', st.place ? esc(st.place) : cho) + o('Người phụ trách', st.owner ? esc(st.owner) : cho) + o('Thời gian bán', time) + o('Ngày lập', homNay()) + '</div>' +
    '<h2>Hàng của nhà cung cấp</h2><table><thead><tr>' + SET_HEAD.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + (rows.map(function (y) { return '<tr>' + y.map(function (c, i) { return '<td>' + (i && c !== '' ? num(c) : esc(c)) + '</td>'; }).join('') + '</tr>'; }).join('') || '<tr><td colspan="9" class="prong">Chưa có hàng nào của nhà cung cấp trong mùa này</td></tr>') + '</tbody></table>' +
    (r.chung ? '<h2>Chi phí chia với nhà cung cấp</h2><table class="pchi"><thead><tr><th>Khoản</th><th>Ngày</th><th>Số tiền</th></tr></thead><tbody>' + S.expenses.filter(function (e) { return e.share; }).sort(function (m, n) { return m.date.localeCompare(n.date); }).map(function (e) { return '<tr><td>' + esc(e.cat) + (e.note ? ', ' + esc(e.note) : '') + '</td><td>' + dm(e.date) + '</td><td>' + num(e.amount) + '</td></tr>'; }).join('') + '</tbody></table>' : '') +
    '<div class="pket"><div class="pso">' + o('Tiền bán thật', vnd(r.real)) + o('Tiền theo giá đề xuất', vnd(r.ref)) + (x.hy ? o('Tuỳ hỷ tính vào phần chia', vnd(r.hy)) : '') + (r.chung ? o('Trừ chi phí chia chung', vnd(r.chung)) : '') + '</div><div class="ptong">' + VAN.treo + '<small>Gửi lại nhà cung cấp</small><strong>' + vnd(r.pay) + '</strong><small>' + esc(String(x.pct).replace('.', ',')) + '% trên ' + (x.basis === 'ref' ? 'giá đề xuất' : 'giá bán thật') + (x.hy ? ', gồm cả tuỳ hỷ' : '') + (r.chung ? ', đã trừ chi phí chung' : '') + '</small></div></div>' +
    '<div class="pky"><div><b>Người phụ trách</b><small>Ký, ghi rõ họ tên</small><span>' + esc(st.owner || '') + '</span></div><div><b>Nhà cung cấp</b><small>Ký, ghi rõ họ tên</small><span></span></div></div></div>';
}
var SET_HEAD = ['Món', 'Nhận', 'Bán', 'Tặng', 'Theo bộ', 'Trả lại', 'Còn', 'Tiền theo giá đề xuất', 'Tiền bán thật'];
function settleSheet() {
  var x = settleData().opt;
  sheet('Tổng kết ' + S.settings.season, (S.settings.test ? '<div class="bao do">Đang chạy thử nên số dưới đây là đơn thử.</div>' : '') + '<div class="luoi2"><label class="f">Tỷ lệ gửi NCC (%)<input data-i="pct" inputmode="decimal" value="' + esc(x.pct) + '" placeholder="Ví dụ 40"></label><label class="f">Tính trên<select data-c="basis"><option value="real">Giá bán thật</option><option value="ref"' + (x.basis === 'ref' ? ' selected' : '') + '>Giá đề xuất</option></select></label></div><label class="ck"><input type="checkbox" data-c="hy"' + (x.hy ? ' checked' : '') + '>Tính cả tuỳ hỷ vào phần chia</label><div id="settle">' + settleBody() + '</div><h3 class="muc-h">Hàng của nhà cung cấp</h3><div class="cuon"><table><tr>' + SET_HEAD.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr>' + settleTable(settleData()).map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td>' + (i && c !== '' ? num(c) : esc(c)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div><p class="phu-chu" style="margin-top:8px">Cột Còn chỉ đúng khi đã nhập kho đủ số lượng nhận từ nhà cung cấp.</p><div class="hang"><button class="btn" data-a="settleSave">Lưu vào Google Sheet</button><button class="btn phu" data-a="settlePrint">In phiếu</button></div><div class="ds" style="margin-top:14px"><button data-a="phieuInfo"><span class="gt"><b>Thông tin trên phiếu</b><small>Địa điểm: ' + esc(S.settings.place || 'chưa nhập') + '</small><small>Người phụ trách: ' + esc(S.settings.owner || 'chưa nhập') + '</small></span><svg class="ic next" viewBox="0 0 24 24" aria-hidden="true">' + ICONS.next + '</svg></button></div>');
}
function usersSheet() {
  sheet('Người bán', '<div class="ds">' + S.users.map(function (u) { return '<button data-a="userEdit" data-v="' + esc(u.id) + '"><span class="gt"><b>' + esc(u.name) + '</b><small>' + (u.role === 'ql' ? 'Quản lý' : u.active ? 'Người bán' : 'Đã khoá') + '</small></span></button>'; }).join('') + '</div><button class="btn full" style="margin-top:16px" data-a="userEdit" data-v="">Thêm người bán</button>');
}
function userForm(u) {
  sheet(u ? 'Sửa ' + u.name : 'Thêm người bán', '<form data-f="user" data-id="' + esc(u ? u.id : '') + '">' + f('Tên', 'name', u ? u.name : '', 'required autocomplete="off"') + f(u ? 'PIN mới' : 'PIN', 'pin', '', 'inputmode="numeric" autocomplete="off" maxlength="8"' + (u ? '' : ' required'), (u ? 'Để trống nếu không đổi. ' : '') + (u && u.role === 'ql' ? '6 đến 8 chữ số' : '4 đến 8 chữ số')) + (u && u.role !== 'ql' ? check('active', 'Được đăng nhập', u.active) : '') + '<button class="btn full" style="margin-top:16px">Lưu</button></form>');
}
function settingsSheet() {
  var s = S.settings;
  sheet('Cài đặt', '<form data-f="settings"><h3 class="muc-h">Chế độ</h3>' + check('test', 'Chạy thử, không tính vào doanh số thật', s.test) + (s.bill ? check('billReq', 'Bắt buộc chụp bill khi khách chuyển khoản', s.billReq) : '') + '<h3 class="muc-h">Tài khoản nhận tiền</h3><label class="f">Ngân hàng<select name="bank"><option value="">Chưa chọn</option>' + BANKS.map(function (b) { return '<option value="' + b[0] + '"' + (b[0] === s.bankBin ? ' selected' : '') + '>' + esc(b[1]) + '</option>'; }).join('') + '</select></label>' + f('Số tài khoản', 'acc', s.bankAcc, 'autocomplete="off" autocapitalize="characters"') + f('Tên chủ tài khoản', 'owner', s.bankOwner, 'autocomplete="off"', 'Hiện dưới mã QR để khách kiểm tra') + '<button type="button" class="btn phu full nho" style="margin-top:12px" data-a="testQr">Thử mã 2.000đ với tài khoản đang lưu</button><h3 class="muc-h">Quầy</h3>' + f('Tên quầy', 'stall', s.stall, 'required') + f('Mùa bán', 'season', s.season, 'required', 'Đổi tên khi sang năm mới. Số liệu mùa cũ vẫn nằm trong Sheet') + f('Giờ sang ngày mới', 'cutoff', s.cutoff, 'type="number" min="0" max="8" required', 'Đơn bán sau nửa đêm và trước giờ này tính cho ngày hôm trước, hợp với đêm giao thừa') + '<button class="btn full" style="margin-top:18px">Lưu cài đặt</button></form>');
}

/* ================= Quét QR ================= */
function stopScan() { if (UI.scan) { UI.scan.on = false; if (UI.scan.stream) UI.scan.stream.getTracks().forEach(function (t) { t.stop(); }); UI.scan = null; } }
var AC;
// iPhone chỉ cho phát âm thanh nếu được mở khoá bằng một cú chạm, nên gọi hàm này khi người bán bấm nút
function moLoa() {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    if (AC.state !== 'running') AC.resume();
  } catch (e) {}
}
function tone(hz, at, dur, vol) {
  var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + at; o.type = 'square'; o.frequency.value = hz;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .004); g.gain.setValueAtTime(vol, t + dur - .012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur + .02);
}
// Tít cao, gọn như máy quét siêu thị. Quét sai thì hai tiếng trầm
function beep(bad) {
  moLoa();
  try { if (bad) { tone(330, 0, .13, .3); tone(260, .16, .18, .3); } else tone(2700, 0, .11, .35); } catch (e) {}
  if (navigator.vibrate) navigator.vibrate(bad ? [60, 60, 60] : 40);
}
async function scan(title, foot, onCode) {
  moLoa();
  sheet(title, '<div class="cam"><video playsinline muted autoplay></video></div><p id="scanmsg" style="text-align:center;font-weight:600;padding:14px 0;min-height:52px" aria-live="polite">Đưa mã vào trong khung</p>' + foot, 'scan');
  var me = UI.scan = { on: true }, v = $('.cam video');
  try {
    if (!navigator.mediaDevices) throw 0;
    me.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
  } catch (e) { if ($('#scanmsg')) $('#scanmsg').textContent = 'Không mở được camera. Vào cài đặt trình duyệt, cho phép app dùng camera rồi thử lại.'; return; }
  if (!me.on) { me.stream.getTracks().forEach(function (t) { t.stop(); }); return; }
  v.srcObject = me.stream; v.play().catch(function () {});
  var cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true }), last = '', lastAt = 0, turn = 0;
  (function loop() {
    if (!me.on) return;
    // Đang gõ số lượng thì tạm dừng quét. Gõ xong, tem còn trong khung không bị tính thêm
    var typing = document.activeElement && document.activeElement.dataset.qty !== undefined;
    if (typing) lastAt = Date.now();
    else if (v.readyState >= 2 && v.videoWidth) {
      // Xen kẽ khung rộng và phần giữa phóng gần, để tem nhỏ cũng đọc được
      var side = Math.min(v.videoWidth, v.videoHeight) * (turn++ % 2 ? .45 : 1), z = Math.round(Math.min(560, side)); cv.width = cv.height = z;
      cx.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, z, z);
      var r = jsQR(cx.getImageData(0, 0, z, z).data, z, z, { inversionAttempts: 'dontInvert' }), now = Date.now();
// Một tem chỉ tính một lần cho tới khi rời khỏi khung hình, giữ yên không bị cộng dồn
      if (r && r.data) { var again = r.data === last && now - lastAt < 1200; last = r.data; lastAt = now; if (!again) onCode(r.data); }
    }
    setTimeout(loop, 90);
  })();
}
function setQty(i, v) {
  var l = S.cart[i], n = Math.min(999, parseInt(String(v).replace(/\D/g, ''), 10) || 0); if (!l || n < 1) return false;
  l.q = n; cartChanged(); var p = prod(l.c);
  if (p && p.track && stockOf(l.c) < n) toast('Trên sổ chỉ còn ' + Math.max(0, stockOf(l.c)) + ' ' + l.n + '. Vẫn bán được, nhớ kiểm lại kho.', 1);
  return true;
}
function qtyHtml(l, i, kind) {
  return '<div class="qty"><button data-a="' + kind + '" data-v="' + i + '" data-n="-1" aria-label="Bớt một">−</button><input inputmode="numeric" enterkeyhint="done" maxlength="3" autocomplete="off" data-qty="' + i + '" value="' + l.q + '" aria-label="Số lượng ' + esc(l.n) + '"><button data-a="' + kind + '" data-v="' + i + '" data-n="1" aria-label="Thêm một">+</button></div>';
}
function xoaHtml(l, i, a) { return '<button class="xoa" data-a="' + a + '" data-v="' + i + '" aria-label="Xoá ' + esc(l.n + ' ' + l.s) + ' khỏi đơn">' + ico('trash') + '</button>'; }
function scanFoot() {
  var c = cartTotal(), i = S.cart.findIndex(function (x) { return x.c === UI.vuaQuet; }), l = S.cart[i];
  $('#scanitem').innerHTML = l ? '<div class="ds"><div><div class="gt"><b>' + esc(l.n) + '</b> ' + esc(l.s) + '<small>' + (l.t === 'tang' ? 'Tặng' : vnd(l.p)) + '</small></div>' + qtyHtml(l, i, 'scanQty') + xoaHtml(l, i, 'scanXoa') + '</div></div>' : '';
  scanTotal();
}
function scanTotal() { var c = cartTotal(); $('#scanfoot').innerHTML = '<button class="btn full" data-a="cart">' + (c.n ? 'Xem đơn: ' + c.n + ' món, ' + (c.total ? vnd(c.total) : 'tặng') : 'Xem đơn') + '</button>'; }
function scanSell() {
  UI.vuaQuet = '';
  scan('Quét tem', '<div id="scanitem"></div><div id="scanfoot" style="margin-top:12px"></div>', function (t) {
    var m = $('#scanmsg'), c = t.replace(/^TP:/, ''), p = prod(c);
    if (!p) { beep(1); m.textContent = 'Mã này không phải tem của quầy.'; return; }
    if (!p.on) { beep(1); m.textContent = p.n + ' đã ngừng bán.'; return; }
    beep(); addToCart(p); UI.vuaQuet = c; m.textContent = 'Đã thêm. Nhập số lượng hoặc quét món tiếp theo'; scanFoot();
  });
  scanFoot();
}
function payQr(id, total, foot) {
  var s = S.settings;
  if (!s.bankBin || !s.bankAcc) { sheet('Chuyển khoản', '<div class="bao do">Chưa có tài khoản nhận tiền. ' + (isMgr() ? 'Vào Thêm, Cài đặt để nhập.' : 'Nhờ quản lý nhập trong Cài đặt.') + '</div><button class="btn phu full" data-a="cart">Quay lại đơn</button>'); return; }
  sheet('Khách quét để chuyển khoản', qrSvg(vietQR(s.bankBin, s.bankAcc, total, id)) + '<div style="text-align:center"><b style="font-size:30px">' + vnd(total) + '</b><p>' + esc(s.bankName) + ', ' + esc(s.bankAcc) + '</p><p><b>' + esc(s.bankOwner) + '</b></p><p class="phu-chu">Nội dung: ' + esc(id) + '</p></div>' + foot);
}

/* ================= Hành động ================= */
var A = {
  dong: function () { closeSheet(); },
  nen: function (e, ev) { if (ev.target === e && ['scan', 'cart', 'chot', ''].indexOf(UI.sheetKind) >= 0 && !$('#sheets form')) closeSheet(); },
  tab: function (e) { UI.tab = e.dataset.v; closeSheet(1); render(); scrollTo(0, 0); },
  group: function (e) { UI.group = e.dataset.v; render(); },
  filter: function (e) { UI.filter = e.dataset.v; render(); },
  ngay: function (e) { var v = e.dataset.v; if (UI.tab === 'xem') UI.period = v; else { UI.day = v; if (UI.filter === 'cho') UI.filter = 'all'; } render(); },
  goCho: function () { UI.tab = 'don'; UI.filter = 'cho'; closeSheet(); },
  net: function () {
    sheet('Đồng bộ', '<p>' + (QUEUE.length ? QUEUE.length + ' thao tác đang chờ gửi lên Google Sheet. Chúng đã được lưu trong máy này.' : 'Mọi thứ trên máy này đã được gửi lên Google Sheet.') + '</p>' + (NET.err ? '<div class="bao">' + esc(NET.err) + '</div>' : '') + (S.lastSync ? '<p class="phu-chu">Lần gửi gần nhất: ' + hm(S.lastSync) + '</p>' : '') +
      (FAILED.length ? '<h3 class="muc-h">Không ghi được</h3><div class="ds">' + FAILED.map(function (x, i) { return '<div><div class="gt"><b>' + esc((x.op.d && x.op.d.id) || x.op.t) + '</b><small>' + esc(x.error) + '</small></div><button class="btn phu nho" data-a="retryFail" data-v="' + i + '">Gửi lại</button><button class="dong" data-a="dropFail" data-v="' + i + '">Bỏ</button></div>'; }).join('') + '</div>' : '') +
      '<button class="btn full" style="margin-top:16px" data-a="syncNow">Đồng bộ ngay</button>');
  },
  syncNow: function () { closeSheet(); sync(); },
  retryFail: async function (e) { var x = FAILED.splice(+e.dataset.v, 1)[0]; x.op.id = uid(); await enqueue([x.op]); closeSheet(); },
  dropFail: async function (e) { if (!confirm('Bỏ hẳn thao tác này? Nó sẽ không được ghi vào Sheet.')) return; var x = FAILED.splice(+e.dataset.v, 1)[0]; if (x.op.t === 'order.add') delete ORD[x.op.d.id]; if (x.op.t === 'bill.add') { billDel(x.op.d.id); if (ORD[x.op.d.id]) ORD[x.op.d.id].bill = 0; } await save(); A.net(); },

  scanInvite: function () { scan('Quét mã mời', '', function (t) { var a = parseLink(t); if (!a) { $('#scanmsg').textContent = 'Đây không phải mã mời của app.'; return; } beep(); closeSheet(1); setApi(a); }); },
  retryLogin: function () { showLogin(S.user && S.user.id); },
  changeApi: function () { if (QUEUE.length) { toast('Còn ' + QUEUE.length + ' thao tác chưa gửi nên chưa đổi được.', 1); return; } showConnect(); },
  pickUser: function (e) { var u = UI.login.find(function (x) { return x.id === e.dataset.v; }); sheet(u.name, '<form data-f="login" data-id="' + esc(u.id) + '">' + f('Nhập PIN', 'pin', '', 'type="password" inputmode="numeric" class="pin" maxlength="8" autocomplete="off" required') + '<button class="btn full" style="margin-top:14px">Vào bán</button></form>'); $('#sheets input').focus(); },
  logout: async function () {
    if (QUEUE.length) await sync();
    if (QUEUE.length || FAILED.length) { toast('Còn thao tác chưa gửi lên Sheet. Có mạng rồi hãy đăng xuất.', 1); return; }
    if (!confirm('Đăng xuất khỏi máy này?')) return;
    var keep = { api: S.api, device: S.device, seq: S.seq };
    Object.assign(S, { token: '', user: null, rev: 0, pv: '', settings: null, products: [], stock: {}, received: {}, returned: {}, receipts: [], donations: [], expenses: [], closings: [], tills: [], users: [], cart: [], disc: 0, cartNote: '', cartId: '', editing: '', settleOpt: null }, keep); ORD = {}; UI.tab = 'ban';
    await save(); closeSheet(1); showLogin();
  },

  tile: function (e) {
    var p = prod(e.dataset.v), l = S.products.filter(function (x) { return x.on && x.n === p.n && x.g === p.g; });
    if (l.length === 1) { addToCart(p); render(); return; }
    sheet(p.n, '<div class="ds">' + l.map(function (x) { return '<button data-a="pick" data-v="' + esc(x.c) + '"><span class="gt"><b>' + esc(x.s || 'Mặc định') + '</b>' + leftHtml(x) + '</span><span class="ph">' + priceRange([x]) + '</span></button>'; }).join('') + '</div>');
  },
  pick: function (e) { addToCart(prod(e.dataset.v)); closeSheet(); },
  scanSell: scanSell,
  cart: sheetCart,
  qty: function (e) { var i = +e.dataset.v, l = S.cart[i]; l.q += +e.dataset.n; if (l.q < 1) S.cart.splice(i, 1); cartChanged(); sheetCart(); if (!S.cart.length) { S.disc = 0; S.editing = ''; } },
  xoaMon: function (e) { var l = S.cart.splice(+e.dataset.v, 1)[0]; if (!S.cart.length) { S.disc = 0; S.cartNote = ''; S.editing = ''; } cartChanged(); sheetCart(); toast('Đã xoá ' + l.n + (l.s ? ' ' + l.s : '') + ' khỏi đơn'); },
  scanXoa: function (e) { var l = S.cart.splice(+e.dataset.v, 1)[0]; UI.vuaQuet = ''; cartChanged(); $('#scanmsg').textContent = 'Đã xoá ' + l.n + '. Quét món tiếp theo'; scanFoot(); },
  scanQty: function (e) { var i = +e.dataset.v, l = S.cart[i], n = l.q + +e.dataset.n; if (n < 1) { S.cart.splice(i, 1); UI.vuaQuet = ''; cartChanged(); $('#scanmsg').textContent = 'Đã bỏ ' + l.n + '. Quét món tiếp theo'; } else setQty(i, n); scanFoot(); },
  price: function (e) { var l = S.cart[+e.dataset.v]; sheet('Giá bán ' + l.n, '<form data-f="price" data-i="' + e.dataset.v + '">' + fm('Giá cho một món', 'p', l.p, 'Niêm yết ' + vnd(l.lp) + '. Gõ 50 hiểu là 50.000', 'to') + '<div class="nhanh">' + [5, 10, 20].map(function (x) { return Math.round(l.lp * (100 - x) / 1e5) * 1000; }).concat([l.lp]).filter(function (v, i, a) { return v > 0 && a.indexOf(v) === i; }).map(function (v) { return '<button type="button" class="chip" data-a="fill" data-v="' + v + '">' + vnd(v) + '</button>'; }).join('') + '</div><button class="btn full" style="margin-top:14px">Dùng giá này</button></form>'); var i = $('#sheets input'); i.focus(); i.select(); },
  disc: function () { var c = cartTotal(); sheet('Giảm trên tổng đơn', '<form data-f="disc">' + fm('Số tiền giảm', 'd', c.disc, 'Tạm tính ' + vnd(c.sum) + '. Để trống là không giảm', 'to') + '<button class="btn full" style="margin-top:14px">Áp dụng</button></form>'); $('#sheets input').focus(); },
  note: function () { sheet('Ghi chú đơn', '<form data-f="note">' + f('Ghi chú', 'n', S.cartNote, 'maxlength="200" autocomplete="off"') + '<button class="btn full" style="margin-top:14px">Lưu ghi chú</button></form>'); $('#sheets input').focus(); },
  fill: function (e) { var i = $('#sheets input[data-money]'); i.value = num(e.dataset.v); i.dispatchEvent(new Event('input', { bubbles: true })); },
  clearCart: function () { if (!confirm(S.editing ? 'Thôi không sửa? Đơn cũ giữ nguyên.' : 'Xoá đơn đang lập?')) return; S.cart = []; S.disc = 0; S.cartNote = ''; S.editing = ''; cartChanged(); closeSheet(); },
  gift: function () { return finish('tang'); },
  cash: function () {
    var t = cartTotal().total, o = [t]; [1e4, 2e4, 5e4, 1e5, 2e5, 5e5].forEach(function (b) { var v = Math.ceil(t / b) * b; if (o.indexOf(v) < 0) o.push(v); });
    sheet('Tiền mặt', '<div class="lieng">' + VAN.treo + '<span>Cần thu</span><strong>' + vnd(t) + '</strong></div><form data-f="cash">' + fm('Khách đưa', 'given', 0, 'Để trống nếu khách đưa đủ', 'to') + '<div class="nhanh">' + o.sort(function (a, b) { return a - b; }).slice(0, 6).map(function (v) { return '<button type="button" class="chip" data-a="fill" data-v="' + v + '">' + (v === t ? 'Vừa đủ' : num(v)) + '</button>'; }).join('') + '</div><p id="thoi" style="font-size:22px;font-weight:700;margin:16px 0;text-align:right">Thối lại 0đ</p><button class="btn full">Đã nhận tiền, lưu đơn</button></form><button class="btn phu full nho" style="margin-top:10px" data-a="cart">Quay lại đơn</button>');
  },
  transfer: function () { if (!S.cartId && S.settings.bankAcc) { S.cartId = newOrderId(); save(true).catch(function () {}); } payQr(S.cartId, cartTotal().total, (S.settings.bill ? '<button class="btn full" style="margin-top:14px" data-a="chupBill">' + ico('cam') + 'Khách đã chuyển, chụp bill</button>' + (S.settings.billReq ? '' : '<button class="btn phu full nho" style="margin-top:10px" data-a="paid">Lưu đơn, không chụp</button>') : '<div class="bao">Nhìn màn hình khách báo chuyển thành công rồi mới bấm.</div><button class="btn full" data-a="paid">Khách đã chuyển, lưu đơn</button>') + '<button class="btn phu full nho" style="margin-top:10px" data-a="cart">Quay lại đơn</button>'); },
  paid: function () { return finish('ck'); },
  chupBill: function () { var t = cartTotal().total; chup(S.cartId, t, 'Dùng ảnh, lưu đơn', function (img) { return finish('ck', img); }, 'transfer'); },
  chupSau: function (e) { var o = ORD[e.dataset.v]; chup(o.id, o.total, 'Lưu ảnh bill', async function (img) { await billPut(o.id, img); await enqueue([op('bill.add', { id: o.id })]); closeSheet(); toast('Đã lưu ảnh bill'); }, 'order'); },
  chupAnh: function () {
    var v = $('.cam video'); if (!v || !v.videoWidth) { toast('Camera chưa sẵn sàng, đợi một chút.', 1); return; }
    chupXong(nho(v, v.videoWidth, v.videoHeight));
  },
  chupLai: function () { chupMo(); },
  chupDung: function () { return UI.chup.ok(UI.chup.img); },
  xemBill: async function (e) {
    var o = ORD[e.dataset.v], img = await billGet(o.id);
    if (!img) { sheet('Bill đơn ' + o.id, '<div class="trong">Đang tải ảnh…</div>'); try { img = (await call({ a: 'bill', token: S.token, id: o.id })).img; } catch (x) { closeSheet(); throw x; } }
    if (!/^data:image\/jpeg;base64,/.test(img)) throw new Error('Ảnh bill bị lỗi.');
    sheet('Bill đơn ' + o.id, '<p>Cần khớp: <b>' + vnd(o.total) + '</b>, nội dung <b>' + esc(o.id) + '</b>, lúc ' + hm(o.at) + '</p><img class="bill" src="' + esc(img) + '" alt="Ảnh bill chuyển khoản">' + (o.st === 'cho' && isMgr() ? '<div class="bao">Ảnh có thể làm giả. Xem app ngân hàng thấy tiền về rồi hãy xác nhận.</div><button class="btn full" data-a="confirm" data-v="' + esc(o.id) + '">Tiền đã về tài khoản</button>' : '') + '<button class="btn phu full nho" style="margin-top:10px" data-a="order" data-v="' + esc(o.id) + '">Quay lại đơn</button>');
  },
  testQr: function () { payQr('THU MA QR', 2000, '<div class="bao">Dùng app ngân hàng khác quét thử, kiểm tra đúng tên chủ tài khoản và số tiền.</div>'); },

  order: function (e) { orderSheet(e.dataset.v); },
  reQr: function (e) { var o = ORD[e.dataset.v]; payQr(o.id, o.total, '<button class="btn phu full" data-a="order" data-v="' + esc(o.id) + '">Quay lại đơn</button>'); },
  confirm: async function (e) { await enqueue([op('order.confirm', { id: e.dataset.v })]); closeSheet(); toast('Đã xác nhận tiền về'); },
  flipTest: async function (e) { var o = ORD[e.dataset.v]; if (!confirm(o.test ? 'Tính đơn này vào doanh số thật?' : 'Chuyển thành đơn thử? Đơn sẽ không tính vào doanh số.')) return; await enqueue([op('order.test', { id: o.id, test: !o.test })]); closeSheet(); },
  voidAsk: function (e) { sheet('Huỷ đơn ' + e.dataset.v, '<form data-f="void" data-id="' + esc(e.dataset.v) + '"><label class="f">Lý do<select name="why"><option>Khách đổi ý</option><option>Nhập nhầm</option><option>Khách chưa chuyển tiền</option><option>Hàng lỗi, trả lại</option></select></label><button class="btn full" style="margin-top:14px">Huỷ đơn</button></form>'); },
  editOrder: function (e) {
    var o = ORD[e.dataset.v]; if (S.cart.length && !confirm('Đơn đang lập sẽ bị thay bằng đơn này. Tiếp tục?')) return;
    S.cart = o.lines.map(function (l) { return { c: l.c, n: l.n, s: l.s, g: l.g, t: l.t, q: l.q, lp: l.lp, p: l.p, lk: l.lk }; }); S.disc = o.disc; S.cartNote = o.note || ''; S.editing = o.id; cartChanged(); UI.tab = 'ban'; render(); sheetCart();
  },
  report: async function (e) { var t = reportText(e.dataset.v); if (navigator.share) { try { await navigator.share({ text: t }); return; } catch (x) { if (x.name === 'AbortError') return; } } await navigator.clipboard.writeText(t); toast('Đã sao chép báo cáo, dán vào Zalo là gửi được'); },

  chot: function () { UI.chotDay = UI.chotDay || bizDay(); sheet('Chốt cuối ngày', chotHtml(UI.chotDay), 'chot'); },
  chotForm: function (e) { var d = e.dataset.v, k = ket(d, S.user.id), c = k.chot; sheet('Đếm tiền mặt ' + dm(d), '<form data-f="chot" data-d="' + d + '">' + f('Tiền két đầu ngày', 'float', k.co ? num(k.dau) : S.floats[d] ? num(S.floats[d]) : '', 'inputmode="numeric" autocomplete="off" data-money', 'Tiền mang theo để thối, không tính là doanh thu') + '<div id="ketphai" style="margin-top:14px" data-d="' + d + '">' + ketBang(k) + '</div>' + fm('Tổng tiền mặt đếm được', 'counted', c ? c.counted : 0, 'Đếm hết tiền mặt đang giữ, gồm cả tiền thối', 'to') + f('Ghi chú', 'note', c ? c.note : '', 'autocomplete="off"') + '<button class="btn full" style="margin-top:14px">Chốt</button></form>'); },
  ket: function () { if (ketCo()) ketSheet(); },
  chotNay: function () { UI.chotDay = bizDay(); A.chot(); },
  ketDau: function () { if (!ketCo()) return; var k = ket(bizDay(), S.user.id); sheet('Tiền két đầu ngày', '<form data-f="ketDau">' + f('Tiền mang theo để thối', 'amount', k.co ? num(k.dau) : '', 'inputmode="numeric" autocomplete="off" data-money class="to"', 'Đếm hết tiền lẻ đang giữ của riêng ' + esc(S.user.name) + '. Không mang theo thì gõ 0') + '<button class="btn full" style="margin-top:14px">Lưu tiền két</button></form>'); $('#sheets input').focus(); },
  ketMove: function (e) {
    if (!ketCo()) return; var ra = e.dataset.v === 'ra', l = ra ? ['Nộp cho quản lý', 'Đưa bớt cho người bán khác', 'Chi tiền cho quầy', 'Khác'] : ['Thêm tiền lẻ', 'Nhận từ quản lý', 'Nhận từ người bán khác', 'Khác'];
    sheet(ra ? 'Rút tiền ra khỏi két' : 'Bỏ thêm tiền vào két', '<form data-f="ketMove" data-dir="' + e.dataset.v + '" data-id="' + uid() + '">' + fm('Số tiền', 'amount', 0, '', 'to') + '<label class="f">Lý do<select name="why">' + l.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select></label>' + f('Ghi chú', 'note', '', 'maxlength="80" autocomplete="off"') + (ra ? '<p class="phu-chu" style="margin-top:10px">Nếu rút ra để chi cho quầy, quản lý vẫn cần ghi khoản đó trong Chi phí.</p>' : '') + '<button class="btn full" style="margin-top:14px">' + (ra ? 'Ghi rút ra' : 'Ghi bỏ thêm') + '</button></form><button class="btn phu full nho" style="margin-top:10px" data-a="ket">Quay lại</button>'); $('#sheets input').focus();
  },
  ketXoa: async function (e) { if (!confirm('Xoá dòng này khỏi tiền két?')) return; await enqueue([op('till.del', { id: e.dataset.v })]); ketSheet(); },
  hyForm: function (e) { var d = e.dataset.v, h = S.donations.find(function (x) { return x.date === d && !!x.test === S.settings.test; }); sheet('Thùng tuỳ hỷ ' + dm(d), '<form data-f="hy" data-d="' + d + '">' + fm('Tổng tiền trong thùng', 'amount', h ? h.amount : 0, 'Đếm hết thùng rồi nhập một số tổng', 'to') + f('Ghi chú', 'note', h ? h.note : '', 'autocomplete="off"') + '<button class="btn full" style="margin-top:14px">Lưu số tuỳ hỷ</button></form>'); },

  prodNew: function () { prodForm(null); },
  prodEdit: function (e) { prodForm(prod(e.dataset.v)); },
  prodDel: function (e) {
    var p = prod(e.dataset.v), ten = esc(p.n + (p.s ? ' ' + p.s : '')), nhap = S.received[p.c] || 0;
    var sold = Object.values(ORD).some(function (o) { return !o.test && o.st !== 'huy' && o.lines.some(function (l) { return l.c === p.c || l.lk === p.c; }); });
    if (sold) { sheet('Chưa xoá được', '<p><b>' + ten + '</b> đã có đơn bán thật. Xoá đi thì doanh số và phần chia với nhà cung cấp sẽ sai.</p><p style="margin-top:8px">Ngừng bán thì món này không còn hiện ở màn hình Bán, số liệu cũ vẫn giữ.</p>' + (p.on ? '<button class="btn full" style="margin-top:16px" data-a="prodOff" data-v="' + esc(p.c) + '">Ngừng bán món này</button>' : '')); return; }
    sheet('Xoá ' + p.n + '?', '<p>Xoá hẳn <b>' + ten + '</b>, mã ' + esc(p.c) + '. Không khôi phục được.</p>' + (nhap ? '<div class="bao">Phiếu nhập kho của món này, tổng ' + nhap + ' cái, cũng bị xoá.</div>' : '') + '<button class="btn xoahang dam full" style="margin-top:16px" data-a="prodDelOk" data-v="' + esc(p.c) + '">' + ico('trash') + 'Xoá hẳn</button>' + (p.on ? '<button class="btn phu full nho" style="margin-top:10px" data-a="prodOff" data-v="' + esc(p.c) + '">Chỉ ngừng bán</button>' : '') + '<button class="btn phu full nho" style="margin-top:10px" data-a="prodEdit" data-v="' + esc(p.c) + '">Quay lại</button>');
  },
  prodDelOk: async function (e) { var p = prod(e.dataset.v); if (QUEUE.length) throw new Error('Đợi máy gửi hết đơn rồi hãy xoá.'); await direct('product.del', { c: p.c }); S.cart = S.cart.filter(function (l) { return l.c !== p.c; }); cartChanged(); closeSheet(); toast('Đã xoá ' + p.n); },
  prodOff: async function (e) { var p = prod(e.dataset.v); await direct('product.save', { items: [Object.assign({}, p, { on: false })] }); closeSheet(); toast(p.n + ' đã ngừng bán'); },
  addSize: function () { var n = $$('#sizes [data-size]').length; $('#sizes').insertAdjacentHTML('beforeend', sizeHtml(n, { track: $('[name=track0]').checked }, true)); $('[name=s' + n + ']').focus(); },
  move: function (e) { moveForm(e.dataset.v); },
  ready: readySheet, expenses: expenseSheet, settle: settleSheet, users: usersSheet, settings: settingsSheet,
  chiDoi: async function (e) {
    if (!S.settings.chiChia) { toast('Cần cập nhật Code.gs và triển khai phiên bản mới để dùng phần này.', 1); return; }
    var x = S.expenses.find(function (y) { return y.id === e.dataset.v; }); if (!x) return; var y = $('.sheet>div').scrollTop;
    await enqueue([op('expense.share', { id: x.id, share: !x.share })]); expenseSheet(); $('.sheet>div').scrollTop = y;
  },
  delExpense: async function (e) { if (!confirm('Xoá khoản chi này?')) return; await enqueue([op('expense.del', { id: e.dataset.v })]); expenseSheet(); },
  settleSave: async function () {
    var r = settleData(); if (r.opt.pct === '') { toast('Nhập tỷ lệ trước khi lưu.', 1); return; }
    var rows = [['PHIẾU QUYẾT TOÁN ' + S.settings.season], ['Ngày lập', homNay()], ['Địa điểm', S.settings.place || ''], ['Người phụ trách', S.settings.owner || ''], []].concat([SET_HEAD], settleTable(r), [[], ['Hàng của nhà cung cấp, giá bán thật', r.real], ['Hàng của nhà cung cấp, giá đề xuất', r.ref], ['Tuỳ hỷ tính vào phần chia', r.hy], ['Chi phí chia với nhà cung cấp', r.chung], ['Tỷ lệ gửi nhà cung cấp', String(r.opt.pct).replace('.', ',') + '% trên ' + (r.opt.basis === 'ref' ? 'giá đề xuất' : 'giá bán thật')], ['Gửi lại nhà cung cấp', r.pay], [], ['Còn lại của tôi sau khi chia', r.sau], ['Bán hàng của tôi, không chia', r.mine], ['Tuỳ hỷ không chia', r.hyRieng], ['Doanh thu thực tế', r.thuc], ['Chi phí riêng của tôi', r.rieng], ['Thực nhận sau chi phí', r.keep]]);
    await direct('settle.save', { rows: rows, sum: r.opt.pct + '%, gửi NCC ' + r.pay }); toast('Đã lưu vào trang Quyết toán trong Sheet');
  },
  // Phiếu in gửi nhà cung cấp chỉ gồm phần của nhà cung cấp, không có chi phí và phần còn lại của Mẩn
  settlePrint: function () {
    var r = settleData(); if (r.opt.pct === '') { toast('Nhập tỷ lệ trước khi in.', 1); return; }
    $('#print').innerHTML = phieuHtml(r); trangIn('size:A4;margin:11mm'); print();
  },
  phieuInfo: function () {
    if (!S.settings.phieu) { toast('Cần cập nhật Code.gs và triển khai phiên bản mới để dùng phần này.', 1); return; }
    sheet('Thông tin trên phiếu', '<form data-f="phieu">' + f('Địa điểm bán', 'place', S.settings.place || '', 'maxlength="120" autocomplete="off"', 'Ví dụ tên chùa, địa chỉ quầy') + f('Người phụ trách', 'owner', S.settings.owner || '', 'maxlength="60" autocomplete="off"') + '<button class="btn full" style="margin-top:16px">Lưu thông tin</button></form><button class="btn phu full nho" style="margin-top:10px" data-a="settle">Quay lại</button>');
  },
  userEdit: function (e) { userForm(S.users.find(function (u) { return u.id === e.dataset.v; })); },
  invite: function () { sheet('Mời máy khác', '<p>Trên máy mới: mở app, bấm Quét mã mời, rồi quét mã này. Người bán vẫn cần PIN riêng để vào.</p>' + qrSvg(inviteLink(), 'L') + '<button class="btn phu full" data-a="copyInvite">Sao chép link mời</button><div class="bao">Chỉ gửi link này cho người bán của quầy.</div>'); },
  copyInvite: async function () { await navigator.clipboard.writeText(inviteLink()); toast('Đã sao chép link mời'); },
  update: function () { navigator.serviceWorker.getRegistration().then(function (r) { if (r && r.waiting) r.waiting.postMessage('update'); }); }
};
/* ================= Chụp bill ================= */
function nho(src, w, h) {
  var k = Math.min(1, 1280 / Math.max(w, h)), c = document.createElement('canvas'), d; c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  for (var q = .72; q > .25; q -= .12) { d = c.toDataURL('image/jpeg', q); if (d.length < 240000) break; } return d;
}
function chup(id, total, label, ok, back) { UI.chup = { id: id, total: total, label: label, ok: ok, back: back }; return chupMo(); }
function chupDau() { return '<p style="margin-bottom:10px">Chụp rõ số tiền <b>' + vnd(UI.chup.total) + '</b> và nội dung <b>' + esc(UI.chup.id) + '</b></p>'; }
function chupCuoi() { return '<label class="btn phu full nho" style="margin-top:10px">Chọn ảnh có sẵn<input type="file" accept="image/*" data-c="billFile" hidden></label><button class="btn phu full nho" style="margin-top:10px" data-a="' + UI.chup.back + '" data-v="' + esc(UI.chup.id) + '">Quay lại</button>'; }
async function chupMo() {
  sheet('Chụp bill của khách', chupDau() + '<div class="cam doc"><video playsinline muted autoplay></video></div><button class="btn full" style="margin-top:14px" data-a="chupAnh">' + ico('cam') + 'Chụp</button>' + chupCuoi(), 'chup');
  var me = UI.scan = { on: true }, v = $('.cam video');
  try {
    me.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
  } catch (e) { if (me.on) toast('Không mở được camera. Cho phép app dùng camera, hoặc bấm Chọn ảnh có sẵn.', 1); return; }
  if (!me.on) { me.stream.getTracks().forEach(function (t) { t.stop(); }); return; }
  v.srcObject = me.stream; v.play().catch(function () {});
}
function chupXong(img) {
  UI.chup.img = img;
  sheet('Kiểm tra ảnh bill', chupDau() + '<img class="bill" src="' + esc(img) + '" alt="Ảnh bill vừa chụp"><button class="btn full" style="margin-top:14px" data-a="chupDung">' + UI.chup.label + '</button><button class="btn phu full nho" style="margin-top:10px" data-a="chupLai">Chụp lại</button>', 'chup');
}
async function setApi(a) {
  if (S.api && S.api !== a && (QUEUE.length || FAILED.length)) { toast('Máy này còn thao tác chưa gửi về Sheet cũ.', 1); return; }
  if (S.api !== a) { S.device = ''; S.seq = 0; S.token = ''; S.user = null; }
  S.api = a; await save(true); showLogin();
}
async function shrink(file) {
  var url = URL.createObjectURL(file), im = new Image(); im.src = url;
  try { await im.decode(); } catch (e) { throw new Error('Không đọc được ảnh này. Thử ảnh JPG hoặc PNG.'); }
  var w = 320, h = 200, c = document.createElement('canvas'), k = Math.max(w / im.width, h / im.height); c.width = w; c.height = h;
  c.getContext('2d').drawImage(im, (w - im.width * k) / 2, (h - im.height * k) / 2, im.width * k, im.height * k); URL.revokeObjectURL(url);
  for (var q = .7; q > .1; q -= .12) { var d = c.toDataURL('image/jpeg', q); if (d.length < 18000) return d; } return d;
}

/* ================= Form ================= */
var F = {
  connect: function (d) { var a = parseLink(d.link); if (!a) { toast('Link không đúng. Link ứng dụng web bắt đầu bằng https://script.google.com và kết thúc bằng /exec.', 1); return; } return setApi(a); },
  login: async function (d, e) {
    var r = await call({ a: 'login', id: e.dataset.id, pin: d.pin, device: S.device });
    S.token = r.token; S.user = r.user; S.device = r.device; S.rev = 0; S.pv = ''; await save(true);
    e.querySelector('.btn').textContent = 'Đang tải dữ liệu'; await sync(); closeSheet(1);
    if (S.settings) render(); else { toast(NET.err || 'Chưa tải được dữ liệu.', 1); S.token = ''; }
  },
  price: function (d, e) { S.cart[+e.dataset.i].p = money(d.p); cartChanged(); sheetCart(); },
  disc: function (d) { S.disc = money(d.d); cartChanged(); sheetCart(); },
  note: function (d) { S.cartNote = d.n.trim(); save(true); sheetCart(); },
  cash: function (d) { var g = money(d.given), t = cartTotal().total; if (g && g < t) { toast('Khách đưa thiếu ' + vnd(t - g) + '.', 1); return; } return finish('tm'); },
  void: async function (d, e) { await enqueue([op('order.void', { id: e.dataset.id, why: d.why })]); closeSheet(); toast('Đã huỷ đơn ' + e.dataset.id); },
  chot: async function (d, e) {
    if (d.counted === '') { toast('Nhập số tiền đếm được.', 1); return; }
    var day = e.dataset.d, fl = money(d.float), k = ket(day, S.user.id), ops = [], t = S.settings.test; S.floats[day] = fl;
    if (S.settings.ket && (fl !== k.dau || !k.co)) ops.push(op('till.open', { date: day, amount: fl, test: t }));
    ops.push(op('shift.close', { date: day, float: fl, cash: k.tm, move: k.vao - k.ra, counted: money(d.counted), note: d.note, test: t }));
    await enqueue(ops); A.chot();
  },
  ketDau: async function (d) { if (d.amount === '') { toast('Nhập số tiền, không mang theo thì gõ 0.', 1); return; } await enqueue([op('till.open', { date: bizDay(), amount: money(d.amount), test: S.settings.test })]); ketSheet(); toast('Đã lưu tiền két đầu ngày'); },
  ketMove: async function (d, e) { var a = money(d.amount); if (!a) { toast('Nhập số tiền.', 1); return; } await enqueue([op('till.move', { id: 'KET' + e.dataset.id, date: bizDay(), time: hm(Date.now()), dir: e.dataset.dir, amount: a, why: d.why + (d.note.trim() ? ', ' + d.note.trim() : ''), test: S.settings.test })]); ketSheet(); toast('Đã ghi tiền két'); },
  hy: async function (d, e) { if (d.amount === '') { toast('Nhập số tiền trong thùng.', 1); return; } await enqueue([op('donation.set', { date: e.dataset.d, amount: money(d.amount), note: d.note, test: S.settings.test })]); A.chot(); },
  expense: async function (d, e) { if (d.share && !S.settings.chiChia) { toast('Cần cập nhật Code.gs và triển khai phiên bản mới để dùng phần này.', 1); return; } if (!money(d.amount)) { toast('Nhập số tiền.', 1); return; } await enqueue([op('expense.add', { id: e.dataset.id, date: d.date, cat: d.cat, amount: money(d.amount), note: d.note, share: !!d.share })]); expenseSheet(); toast('Đã thêm khoản chi'); },
  product: async function (d, e, nut) {
    var g = d.g === '+' ? d.g2.trim() : d.g; if (!g) { toast('Nhập tên nhóm mới.', 1); return; }
    var code = e.dataset.code, old = code ? prod(code) : null, file = e.elements.img.files[0], img = file ? await shrink(file) : d.noimg ? '' : old ? old.img : '';
    var items = $$('[data-size]', e).map(function (b, i) { var ref = money(d['ref' + i]); return { c: code, n: d.n, g: g, t: d.t, src: d.src, s: d['s' + i], ref: ref, p: d.t === 'tang' ? 0 : money(d['p' + i]) || ref, track: !!d['track' + i], low: parseInt(d['low' + i], 10) || 0, lk: d['lk' + i], on: code ? !!d.on : true, img: i ? '' : img }; });
    if (code) { await direct('product.save', { items: items }); closeSheet(); toast('Đã lưu ' + d.n); return; }
    var sl = items.map(function (x, i) { var q = String(d['sl' + i] || '').trim(); if (q && !/^\d+$/.test(q)) throw new Error('Số lượng nhập kho phải là số nguyên.'); return +q || 0; });
    var cu = {}; S.products.forEach(function (p) { cu[p.c] = 1; });
    await direct('product.save', { items: items });
    // Máy chủ cấp mã theo đúng thứ tự kích thước, nên ghép số lượng theo thứ tự đó
    var moi = S.products.filter(function (p) { return !cu[p.c] && p.n === d.n.trim() && p.g === g; }), tong = 0, soTem = {};
    var dong = moi.map(function (p, i) { tong += sl[i] || 0; soTem[p.c] = sl[i] || 1; return { c: p.c, q: sl[i] || 0, ref: p.ref }; }).filter(function (l) { return l.q > 0; });
    if (dong.length) {
      try { await direct('stock.move', { id: 'PK' + uid(), kind: 'nhap', date: bizDay(), note: 'Nhập khi tạo sản phẩm', lines: dong }); }
      catch (x) { closeSheet(); throw new Error('Đã tạo ' + d.n + ' nhưng chưa ghi được số lượng. Kiểm tra số tồn trong Kho, nếu thiếu thì vào Nhập kho để nhập. ' + x.message); }
    }
    closeSheet(); toast('Đã lưu ' + d.n + (tong ? ', nhập kho ' + tong : ''));
    if (nut === 'tem' && moi.length) temRieng(soTem);
  },
  move: async function (d, e) {
    var k = e.dataset.k, l = [];
    if (k === 'kiem' && QUEUE.length) { toast('Đợi máy gửi hết đơn rồi hãy lưu kiểm kho.', 1); sync(); return; }
    S.products.forEach(function (p) { var q = d['q:' + p.c]; if (q === undefined || q.trim() === '') return; if (!/^\d+$/.test(q.trim())) throw new Error('Số lượng ' + p.n + ' phải là số nguyên.'); var x = { c: p.c, q: +q }; if (k === 'nhap') x.ref = money(d['r:' + p.c]); if (x.q || k === 'kiem') l.push(x); });
    if (!l.length) { toast('Chưa nhập số lượng nào.', 1); return; }
    await direct('stock.move', { id: 'PK' + e.dataset.id, kind: k, date: bizDay(), note: d.note, lines: l }); closeSheet(); toast('Đã lưu ' + MOVE[k][0].toLowerCase());
  },
  user: async function (d, e) { var u = S.users.find(function (x) { return x.id === e.dataset.id; }); await direct('user.save', { id: e.dataset.id, name: d.name, pin: d.pin, role: 'nb', active: u && u.role !== 'ql' ? !!d.active : true }); usersSheet(); toast('Đã lưu'); },
  settings: async function (d) {
    var b = BANKS.find(function (x) { return x[0] === d.bank; });
    if (!d.test && S.settings.test && !confirm('Tắt chạy thử và bắt đầu ghi doanh số thật?')) return;
    await direct('settings.save', { test: d.test ? '1' : '0', billReq: d.billReq ? '1' : '0', bankBin: d.bank, bankName: b ? b[1] : '', bankAcc: d.acc.replace(/\s/g, ''), bankOwner: d.owner, stall: d.stall, season: d.season, cutoff: d.cutoff }); closeSheet(); toast('Đã lưu cài đặt');
  }
};
F.phieu = async function (d) { await direct('settings.save', { place: d.place, owner: d.owner }); settleSheet(); toast('Đã lưu thông tin phiếu'); };
var C = {
  billFile: async function (e) {
    var f = e.files[0]; if (!f) return; var u = URL.createObjectURL(f), im = new Image(); im.src = u;
    try { await im.decode(); chupXong(nho(im, im.naturalWidth, im.naturalHeight)); } catch (x) { toast('Không đọc được ảnh này. Thử ảnh khác.', 1); } URL.revokeObjectURL(u);
  },
  chotDay: function (e) { UI.chotDay = e.value; A.chot(); },
  basis: function (e) { S.settleOpt.basis = e.value; save(true); $('#settle').innerHTML = settleBody(); },
  hy: function (e) { S.settleOpt.hy = e.checked; save(true); $('#settle').innerHTML = settleBody(); }
};
var I = {
  tim: function (e) { UI.q = e.value; $('#luoi').innerHTML = gridHtml(); },
  pct: function (e) { var v = e.value.replace(',', '.').trim(); S.settleOpt.pct = /^\d{1,3}(\.\d*)?$/.test(v) && Number(v) <= 100 ? v : ''; save(true); $('#settle').innerHTML = settleBody(); }
};
async function run(fn, btn) {
  var ds = btn ? [].concat(btn) : []; ds.forEach(function (b) { b.disabled = true; });
  try { await fn(); } catch (e) { toast(e.message || 'Có lỗi.', 1); if (e.code === 'auth') { S.token = ''; onData(); } }
  ds.forEach(function (b) { b.disabled = false; });
}
document.addEventListener('click', function (ev) {
  var e = ev.target.closest('[data-a]'); if (!e || !A[e.dataset.a]) return;
  run(function () { return A[e.dataset.a](e, ev); }, e.tagName === 'BUTTON' ? e : null);
});
document.addEventListener('submit', function (ev) { ev.preventDefault(); var e = ev.target, d = Object.fromEntries(new FormData(e)), nut = ev.submitter ? ev.submitter.value : ''; run(function () { return F[e.dataset.f](d, e, nut); }, $$('.btn:not([type=button])', e)); });
document.addEventListener('change', function (ev) {
  var e = ev.target;
  if (e.dataset.qty !== undefined && UI.sheetKind === 'cart') { var y = $('.sheet>div').scrollTop; setTimeout(function () { if (UI.sheetKind === 'cart') { sheetCart(); $('.sheet>div').scrollTop = y; } }, 150); }
  if (e.dataset.c && C[e.dataset.c]) C[e.dataset.c](e);
  if (e.name === 'g' && $('[data-newgroup]')) $('[data-newgroup]').hidden = e.value !== '+';
  if (e.dataset.money !== undefined && e.value) { e.value = num(money(e.value)); if (e.nextElementSibling && e.nextElementSibling.className === 'xem') e.nextElementSibling.textContent = ''; }
});
document.addEventListener('focusin', function (ev) { if (ev.target.dataset.qty !== undefined) { ev.target.select(); if ($('#scanmsg')) $('#scanmsg').textContent = 'Đang nhập số lượng, tạm dừng quét'; } });
document.addEventListener('focusout', function (ev) {
  var e = ev.target; if (e.dataset.qty === undefined || !S.cart[+e.dataset.qty]) return;
  e.value = S.cart[+e.dataset.qty].q; // để trống hoặc gõ 0 thì giữ số cũ
  if ($('#scanmsg')) $('#scanmsg').textContent = 'Đưa mã vào trong khung';
});
document.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.dataset.qty !== undefined) ev.target.blur(); });
document.addEventListener('input', function (ev) {
  if (ev.target.dataset.qty !== undefined) { ev.target.value = ev.target.value.replace(/\D/g, ''); if (setQty(+ev.target.dataset.qty, ev.target.value) && $('#scanfoot')) scanTotal(); return; }
  var e = ev.target; if (e.dataset.i && I[e.dataset.i]) I[e.dataset.i](e);
  if (e.dataset.money !== undefined) { var v = e.value.replace(/\D/g, ''); e.value = v ? num(v) : ''; var x = e.nextElementSibling; if (x && x.className === 'xem') x.textContent = v && money(v) !== +v ? 'Hiểu là ' + vnd(money(v)) : ''; }
  // Có nhập số lượng thì bật sẵn theo dõi tồn kho, người dùng vẫn bỏ được
  if (e.dataset.slnhap !== undefined) { e.value = e.value.replace(/\D/g, ''); if (+e.value && !e.dataset.daBat) { e.dataset.daBat = 1; $('[name=track' + e.dataset.slnhap + ']').checked = true; } }
  if (e.name === 'float' && $('#ketphai')) { var kq = ket($('#ketphai').dataset.d, S.user.id), mo = money(e.value); kq.phai += mo - kq.dau; kq.dau = mo; kq.co = true; $('#ketphai').innerHTML = ketBang(kq); }
  if (e.name === 'given') { var g = money(e.value), t = cartTotal().total; $('#thoi').textContent = !g || g >= t ? 'Thối lại ' + vnd(g ? g - t : 0) : 'Còn thiếu ' + vnd(t - g); }
});
function tipAt(ev) { var e = ev.target.closest && ev.target.closest('[data-tip]'), t = $('#tip'); if (!e) { t.style.opacity = 0; return; } t.textContent = e.dataset.tip; t.style.opacity = 1; t.style.left = Math.max(8, Math.min(innerWidth - t.offsetWidth - 8, ev.clientX - t.offsetWidth / 2)) + 'px'; t.style.top = Math.max(8, ev.clientY - t.offsetHeight - 16) + 'px'; }
document.addEventListener('pointermove', tipAt); document.addEventListener('pointerdown', tipAt); document.addEventListener('scroll', function () { $('#tip').style.opacity = 0; }, { passive: true });

/* Nút quay lại của Android: đóng bảng đang mở thay vì thoát app */
addEventListener('popstate', function () { if ($('#sheets').children.length) { closeSheet(!S.token); history.pushState(1, ''); } else if (UI.tab !== 'ban' && S.token) { UI.tab = 'ban'; render(); history.pushState(1, ''); } else history.back(); });

(async function () {
  try { await loadAll(); } catch (e) { $('#app').innerHTML = '<div class="vao"><h1>Quầy Thư Pháp</h1><div class="bao do">Trình duyệt không cho lưu dữ liệu. Tắt chế độ ẩn danh rồi mở lại.</div></div>'; return; }
  var link = location.hash.indexOf('#k=') === 0 ? parseLink(location.href) : '';
  if (location.hash) history.replaceState(null, '', location.pathname);
  history.pushState(1, '');
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  if (link && link !== S.api && (!S.api || confirm('Chuyển máy này sang quầy khác theo link vừa mở?'))) await setApi(link);
  else if (!S.api) showConnect();
  else if (!S.token) showLogin(S.user && S.user.id);
  else { render(); sync(); }
  addEventListener('online', sync); addEventListener('offline', paintNet);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) sync(); });
  setInterval(function () { if (!document.hidden) sync(); }, 45000);
  if ('serviceWorker' in navigator) {
    var had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (had) location.reload(); });
    navigator.serviceWorker.register('sw.js').then(function (r) {
      function ask() { if (r.waiting && navigator.serviceWorker.controller) sheet('Có bản mới', '<p>App đã tải xong bản cập nhật. Đơn đang lập vẫn được giữ.</p><button class="btn full" style="margin-top:14px" data-a="update">Cập nhật ngay</button>'); }
      ask(); r.addEventListener('updatefound', function () { var w = r.installing; w.addEventListener('statechange', function () { if (w.state === 'installed') ask(); }); });
    }).catch(function () {});
  }
})();
