// 시간표를 휴대폰이나 패드 화면 크기의 그림으로 만들어 저장합니다.
// TimetableImage.open({ title, sub, days, periods, cells: { '1-월': [{ subject, info }] }, color, file })
window.TimetableImage = (function () {
  var SIZES = [
    { id: 'device', name: '이 기기' },
    { id: 'phone', name: '휴대폰', w: 1170, h: 2532 },
    { id: 'pad', name: '패드 세로', w: 1640, h: 2360 },
    { id: 'wide', name: '패드 가로', w: 2360, h: 1640 }
  ];
  var FONT = '"Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  var touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  var box = null, data = null, size = touch ? 'device' : 'phone', clock = true, blob = null, link = '', turn = 0;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function pixels() {
    var s = SIZES.filter(function (x) { return x.id === size; })[0];
    if (s.w) return [s.w, s.h];
    var r = Math.min(3, window.devicePixelRatio || 1);
    var a = Math.min(screen.width, screen.height) * r, b = Math.max(screen.width, screen.height) * r;
    return (window.innerWidth > window.innerHeight ? [b, a] : [a, b]).map(Math.round);
  }

  function round(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  // 띄어쓰기에서 먼저 나누고, 그래도 넘치면 글자 단위로 나눔
  function wrap(c, text, width) {
    var lines = [], line = '';
    text.replace(/[·ㆍ・]/g, '·\u0001').split(/[ \u0001]/).forEach(function (word) {
      var next = line ? line + (/·$/.test(line) ? '' : ' ') + word : word;
      if (c.measureText(next).width <= width) { line = next; return; }
      if (line) lines.push(line);
      line = '';
      word.split('').forEach(function (ch) {
        if (line && c.measureText(line + ch).width > width) { lines.push(line); line = ''; }
        line += ch;
      });
    });
    if (line) lines.push(line);
    return lines;
  }

  function draw() {
    var p = pixels(), W = p[0], H = p[1], tall = H > W;
    var cv = document.createElement('canvas'), c = cv.getContext('2d');
    cv.width = W; cv.height = H;
    c.fillStyle = '#f3f5fc'; c.fillRect(0, 0, W, H);
    var u = Math.min(W, H) / 100;                       // 화면 크기에 맞춘 기준 길이
    var phone = H / W > 1.7, side = phone ? 3.4 * u : 4 * u;
    var top = clock ? H * (phone ? .29 : tall ? .2 : .24) : H * (phone ? .07 : .04);
    var bottom = H * (phone ? (clock ? .115 : .05) : .05);
    c.textBaseline = 'middle';
    // 이름
    var ts = (phone ? 5.2 : 3.6) * u;
    c.textAlign = 'left'; c.fillStyle = '#171c3f';
    c.font = '800 ' + ts + 'px ' + FONT; c.fillText(data.title, side, top + ts * .6);
    var tw = c.measureText(data.title).width;
    c.font = '600 ' + ts * .62 + 'px ' + FONT; c.fillStyle = '#596080';
    c.fillText(data.sub, side + tw + ts * .35, top + ts * .66);
    // 표
    var gx = side, gy = top + ts * 1.55, gw = W - side * 2, gh = H - bottom - gy;
    var n = data.days.length, m = data.periods.length;
    var pw = (phone ? 6.2 : 6) * u, hh = (phone ? 6.6 : 5) * u;
    var cw = (gw - pw) / n, ch = Math.min((gh - hh) / m, (phone ? 34 : 24) * u);
    gh = hh + ch * m;
    c.save();
    round(c, gx, gy, gw, gh, 2.4 * u); c.fillStyle = '#ffffff'; c.fill(); c.clip();
    c.fillStyle = '#2438cc'; c.fillRect(gx, gy, gw, hh);
    c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.font = '700 ' + (phone ? 3.5 : 2.5) * u + 'px ' + FONT;
    data.days.forEach(function (d, i) { c.fillText(d, gx + pw + cw * (i + .5), gy + hh / 2); });
    data.periods.forEach(function (q, r) {
      var y = gy + hh + ch * r;
      if (r) { c.fillStyle = '#dfe3f1'; c.fillRect(gx, y, gw, Math.max(1, .18 * u)); }
      c.textAlign = 'center'; c.fillStyle = '#596080'; c.font = '700 ' + (phone ? 3.3 : 2.4) * u + 'px ' + FONT;
      c.fillText(q, gx + pw / 2, y + ch / 2);
      data.days.forEach(function (d, i) {
        var list = data.cells[q + '-' + d];
        if (!list || !list.length) return;
        var g = .55 * u, x = gx + pw + cw * i + g, yy = y + g, w = cw - g * 2, h = (ch - g * 2) / list.length;
        list.forEach(function (it, k) { cell(c, it, x, yy + h * k, w, h - (k < list.length - 1 ? g : 0), u, phone); });
      });
    });
    c.restore();
    return cv;
  }

  function cell(c, it, x, y, w, h, u, phone) {
    var col = data.color(it.base || it.subject), pad = (phone ? 1.1 : 1.3) * u, bar = .7 * u, inner = w - bar - pad * 2;
    c.save();
    round(c, x, y, w, h, 1.3 * u); c.clip();
    c.fillStyle = col[1]; c.fillRect(x, y, w, h);
    c.fillStyle = col[0]; c.fillRect(x, y, bar, h);
    var fs = (phone ? 3.6 : 2.5) * u, small = fs * .72, lines, info, is;
    for (; ; fs *= .94) {
      is = fs * .8;
      c.font = '700 ' + fs + 'px ' + FONT; lines = wrap(c, it.subject, inner);
      c.font = '500 ' + is + 'px ' + FONT; info = [];
      var parts = (it.info || []).filter(Boolean).map(function (t) { return t.replace(/\(/, ' ('); }), one = parts.join('  ');
      if (c.measureText(one).width <= inner) info = one ? [one] : [];
      else parts.forEach(function (t) { info = info.concat(wrap(c, t, inner)); });
      // 단어가 중간에서 끊기면 글자를 조금 줄여 봄
      c.font = '700 ' + fs + 'px ' + FONT;
      var cut = fs > small && it.subject.split(/[ ·ㆍ・]/).some(function (t) { return c.measureText(t).width > inner; });
      if (cut) continue;
      if ((lines.length <= 3 && lines.length * fs * 1.2 + info.length * is * 1.3 <= h - pad * 1.4) || fs < 1.3 * u) break;
    }
    var ty = y + (h - lines.length * fs * 1.2 - info.length * is * 1.3) / 2;
    c.textAlign = 'left';
    c.fillStyle = '#171c3f'; c.font = '700 ' + fs + 'px ' + FONT;
    lines.forEach(function (t) { c.fillText(t, x + bar + pad, ty + fs * .6); ty += fs * 1.2; });
    c.fillStyle = '#48507a'; c.font = '500 ' + is + 'px ' + FONT;
    info.forEach(function (t) { c.fillText(t, x + bar + pad, ty + is * .65); ty += is * 1.3; });
    c.restore();
  }

  function make() {
    var mine = ++turn;
    blob = null;
    box.save.disabled = true;
    var ready = document.fonts && document.fonts.load ?
      Promise.all(['500', '600', '700', '800'].map(function (w) { return document.fonts.load(w + ' 20px "Pretendard Variable"', data.title + data.sub + JSON.stringify(data.cells)); })) : Promise.resolve();
    Promise.race([ready.catch(function () {}), new Promise(function (r) { setTimeout(r, 2500); })]).then(function () {
      if (mine !== turn) return;
      draw().toBlob(function (b) {
        if (mine !== turn || !b) return;
        blob = b;
        if (link) URL.revokeObjectURL(link);
        link = URL.createObjectURL(b);
        box.img.src = link;
        box.save.disabled = false;
      }, 'image/png');
    });
    Array.prototype.forEach.call(box.sizes.children, function (b) { b.setAttribute('aria-pressed', b.value === size); });
  }

  function download() {
    var a = el('a');
    a.href = link;
    a.download = data.file + '.png';
    document.body.append(a);
    a.click();
    a.remove();
    box.note.textContent = '저장이 안 되면 위 그림을 길게 눌러 사진에 저장하세요.';
  }
  function save() {
    if (!blob) return;
    var file = window.File ? new File([blob], data.file + '.png', { type: 'image/png' }) : null;
    if (touch && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).catch(function (e) { if (e.name !== 'AbortError') download(); });
    } else download();
  }

  function build() {
    var st = el('style');
    st.textContent = '.ti{width:min(460px,calc(100% - 28px));max-height:calc(100% - 28px);padding:18px;border:0;border-radius:14px;background:#fff;color:#171c3f;font-family:inherit}' +
      '.ti::backdrop{background:rgba(23,28,63,.55)}.ti h2{margin:0;font-size:18px;font-weight:700}.ti-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}' +
      '.ti button{min-height:44px;padding:8px 13px;border:1.5px solid #dfe3f1;border-radius:12px;background:#fff;color:inherit;font:inherit;font-size:15px;font-weight:600;cursor:pointer}' +
      '.ti button:focus-visible{outline:3px solid #171c3f;outline-offset:2px}.ti-sizes{display:flex;flex-wrap:wrap;gap:8px}.ti-sizes button[aria-pressed="true"]{background:#171c3f;border-color:#171c3f;color:#fff}' +
      '.ti label{display:flex;align-items:center;gap:8px;margin:12px 0;font-size:15px;cursor:pointer}.ti input{width:20px;height:20px;margin:0;accent-color:#2438cc}' +
      '.ti-pic{display:flex;justify-content:center;padding:12px;border-radius:12px;background:#e4e8f5}.ti-pic img{max-width:100%;max-height:46vh;border-radius:8px;-webkit-touch-callout:default}' +
      '.ti .ti-save{width:100%;margin-top:12px;min-height:50px;border-color:#2438cc;background:#2438cc;color:#fff;font-size:17px;font-weight:700}.ti-save:disabled{opacity:.55}.ti p{margin:10px 0 0;font-size:14px;line-height:1.5;color:#596080}';
    document.head.append(st);
    box = el('dialog', 'ti');
    box.setAttribute('aria-label', '시간표 이미지 저장');
    var top = el('div', 'ti-top'), x = el('button', '', '닫기'), lab = el('label'), chk = el('input'), pic = el('div', 'ti-pic');
    x.type = 'button';
    x.onclick = function () { box.close(); };
    top.append(el('h2', '', '시간표 이미지'), x);
    box.sizes = el('div', 'ti-sizes');
    SIZES.forEach(function (s) {
      if (s.id === 'device' && !touch) return;
      var b = el('button', '', s.name);
      b.type = 'button'; b.value = s.id;
      b.onclick = function () { size = s.id; make(); };
      box.sizes.append(b);
    });
    chk.type = 'checkbox'; chk.checked = clock;
    chk.onchange = function () { clock = chk.checked; make(); };
    lab.append(chk, '잠금 화면 시계 자리 비우기');
    box.img = el('img'); box.img.alt = '시간표 미리보기';
    pic.append(box.img);
    box.save = el('button', 'ti-save', '이미지 저장'); box.save.type = 'button'; box.save.onclick = save;
    box.note = el('p');
    box.append(top, box.sizes, lab, pic, box.save, box.note);
    box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
    document.body.append(box);
  }

  return {
    open: function (d) {
      data = d;
      if (!box) build();
      box.note.textContent = touch ? '공유 창이 나오면 "이미지 저장"을 누르세요. 그림을 길게 눌러 저장해도 돼요.' : '컴퓨터에서는 다운로드 폴더에 저장돼요.';
      box.showModal();
      make();
    }
  };
})();
