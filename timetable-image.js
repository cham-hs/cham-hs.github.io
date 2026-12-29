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

  /* ---------- 색 ---------- */
  // bg 배경, paper 칸 바탕, ink 글자, sub 작은 글자, line 선, head 요일 줄, set 과목 색
  var COLORS = [
    { id: 'cham', name: '충암', bg: '#f3f5fc', paper: '#ffffff', ink: '#171c3f', sub: '#48507a', line: '#dfe3f1', head: '#2438cc',
      set: ['#2438cc', '#c98a00', '#1f7a63', '#b4472a', '#7a4fa3', '#1f7fa0', '#c0396b', '#5e7d1f', '#4b5bb0', '#8a6a3c'] },
    { id: 'cherry', name: '벚꽃', bg: '#fdeaf0', paper: '#fffafb', ink: '#4a1d31', sub: '#7d4a60', line: '#f4cfdb', head: '#d9527f',
      set: ['#e0628c', '#f08a7d', '#b565a7', '#d4487a', '#f2a65a', '#9b6bc2', '#ef7fa6', '#c75b5b', '#8aa35a', '#d98cc0'] },
    { id: 'sea', name: '바다', bg: '#dff1f7', paper: '#fbfeff', ink: '#0d2f45', sub: '#3c6076', line: '#bfdfe9', head: '#0b6e99',
      set: ['#0b7fab', '#19a7a0', '#3f6fd1', '#5cb8e4', '#0f5c7a', '#68c3a3', '#7a8fe0', '#2b93c9', '#e8a94c', '#4f9d94'] },
    { id: 'forest', name: '숲', bg: '#e6eedd', paper: '#fcfdf8', ink: '#22331c', sub: '#51643f', line: '#cddabd', head: '#3f6b35',
      set: ['#4c8a3f', '#a5b83a', '#8a6b3f', '#2f7a5c', '#d29a35', '#6fa36b', '#b5653a', '#54804a', '#7f9f2c', '#3d6f73'] },
    { id: 'sunset', name: '노을', bg: '#ffe0cf', paper: '#fff9f5', ink: '#43203f', sub: '#77506a', line: '#f6c9b6', head: '#a13a6b',
      set: ['#ef6f4f', '#f5a142', '#b1467f', '#74478f', '#e4577a', '#d98236', '#94509e', '#f28d6b', '#c4503c', '#5a4a94'] },
    { id: 'grape', name: '포도', bg: '#ebe4f8', paper: '#fdfbff', ink: '#2d1c4d', sub: '#5f4d82', line: '#d7cbee', head: '#6640b0',
      set: ['#7a52c7', '#b06ad4', '#4f63c9', '#c95fa5', '#5b3b99', '#8f8be0', '#93b04a', '#a04f8d', '#6f7fd6', '#d58bd0'] },
    { id: 'candy', name: '솜사탕', bg: '#fff6d9', paper: '#ffffff', ink: '#38304f', sub: '#655c80', line: '#eee3c4', head: '#ff8fb1',
      set: ['#ff9ebb', '#7cc9f2', '#ffc94d', '#8edba8', '#bda2f5', '#ffa97a', '#6fd6cd', '#f29be0', '#a9d65c', '#8fb0ff'] },
    { id: 'mono', name: '흑백', bg: '#eeeeee', paper: '#ffffff', ink: '#1c1c1c', sub: '#555555', line: '#d2d2d2', head: '#262626',
      set: ['#2e2e2e', '#8c8c8c', '#5a5a5a', '#b3b3b3', '#444444', '#a0a0a0', '#6e6e6e', '#c4c4c4', '#383838', '#7d7d7d'] },
    { id: 'night', name: '밤하늘', dark: true, bg: '#10142e', paper: '#1b2145', ink: '#f2f4ff', sub: '#b9c0e6', line: '#343c6e', head: '#4b56b8',
      set: ['#7aa2ff', '#ffd166', '#ff8fa3', '#66e0c2', '#c49bff', '#ffa66b', '#5fd0ff', '#b8e066', '#ff9be0', '#9fb0d9'] },
    { id: 'board', name: '칠판', dark: true, bg: '#234a3c', paper: '#2b5747', ink: '#f6f5ea', sub: '#c9d9cd', line: '#4c7867', head: '#173529',
      set: ['#ffe27a', '#ff9f9f', '#9fd8ff', '#c5f09a', '#ffc58a', '#e3b8ff', '#f5f3e4', '#8fe6cf', '#ffb3d6', '#d6d06a'] }
  ];
  /* ---------- 디자인 ---------- */
  var CDN = 'https://cdn.jsdelivr.net/npm/';
  var STYLES = [
    { id: 'card', name: '카드' },
    { id: 'block', name: '색 블록' },
    { id: 'sticker', name: '스티커', font: 'Jua', css: '@fontsource/jua@6.0.0/index.css', bold: 400, thin: 400 },
    { id: 'note', name: '손글씨', font: 'Nanum Pen Script', css: '@fontsource/nanum-pen-script@6.0.0/index.css', bold: 400, thin: 400, big: 1.6 },
    { id: 'pixel', name: '픽셀', font: 'Galmuri11 Bold', file: 'galmuri@2.40.3/dist/Galmuri11-Bold.woff2', bold: 400, thin: 400, big: .92 },
    { id: 'simple', name: '심플' }
  ];
  var KEY = 'timetable-image-look', look = { style: 'card', color: 'cham' };
  try { var old = JSON.parse(localStorage.getItem(KEY)); if (old && find(STYLES, old.style) && find(COLORS, old.color)) look = old; } catch (e) {}

  function find(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function mix(a, b, t) {                               // a 에 b 를 t 만큼 섞음
    a = rgb(a); b = rgb(b);
    return '#' + a.map(function (v, i) { return ('0' + Math.round(v + (b[i] - v) * t).toString(16)).slice(-2); }).join('');
  }
  function light(h) {
    var v = rgb(h).map(function (x) { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); });
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2];
  }
  function over(h) { return 1.05 / (light(h) + .05) >= (light(h) + .05) / (light('#1b1b2b') + .05) ? '#ffffff' : '#1b1b2b'; }

  // 과목마다 나온 순서대로 색을 하나씩 줌. 선생님 시간표(base 가 있음)는 분반마다 다르게
  function painter(P) {
    var seen = [], all = [];
    data.periods.forEach(function (q) { data.days.forEach(function (d) { all = all.concat(data.cells[q + '-' + d] || []); }); });
    function key(it) { return it.base ? it.subject : it.subject.replace(/[A-Z]$/, ''); }
    all.forEach(function (it) { if (seen.indexOf(key(it)) < 0) seen.push(key(it)); });
    return function (it) { return P.set[Math.max(0, seen.indexOf(key(it))) % P.set.length]; };
  }

  // o: { w, h, clock, days, periods, bare(제목 없이, 고르기 단추용), style, color }
  function draw(o) {
    var W = o.w, H = o.h, tall = H > W, S = find(STYLES, o.style), P = find(COLORS, o.color), kind = S.id;
    var cv = document.createElement('canvas'), c = cv.getContext('2d');
    cv.width = W; cv.height = H;
    var u = Math.min(W, H) / 100 * (o.bare ? 1.9 : 1), phone = o.bare || H / W > 1.7;   // u: 화면 크기에 맞춘 기준 길이
    var fam = (S.font ? '"' + S.font + '", ' : '') + FONT, big = S.big || 1;
    var ctx = { c: c, u: u, P: P, S: S, phone: phone, paint: painter(P), font: function (w, px) { return (w > 600 ? S.bold || w : S.thin || w) + ' ' + px + 'px ' + fam; } };
    var side = (phone ? 3.4 : 4) * u, days = o.days, periods = o.periods;
    var top = o.bare ? side : o.clock ? H * (phone ? .29 : tall ? .2 : .24) : H * (phone ? .07 : .04);
    var bottom = o.bare ? side : H * (phone ? (o.clock ? .115 : .05) : .05);
    c.textBaseline = 'middle';
    back(ctx, W, H);
    var gy = top;
    if (!o.bare) {
      var ts = (phone ? 5.2 : 3.6) * u * (big > 1 ? 1.15 : 1);
      c.textAlign = 'left'; c.fillStyle = P.ink;
      c.font = ctx.font(800, ts); c.fillText(data.title, side, top + ts * .6);
      var tw = c.measureText(data.title).width;
      c.font = ctx.font(600, ts * .62); c.fillStyle = P.sub;
      c.fillText(data.sub, side + tw + ts * .35, top + ts * .66);
      gy = top + ts * 1.55;
    }
    var gx = side, gw = W - side * 2, gh = H - bottom - gy, n = days.length, m = periods.length;
    var pw = (phone ? 6.2 : 6) * u, hh = (phone ? 6.6 : 5) * u;
    var cw = (gw - pw) / n, ch = Math.min((gh - hh) / m, (phone ? 34 : 24) * u);
    gh = hh + ch * m;
    var hs = (phone ? 3.5 : 2.5) * u * big, ps = (phone ? 3.3 : 2.4) * u * big, hair = Math.max(1, .18 * u);
    c.save();
    // 표 바탕
    if (kind === 'card') {
      round(c, gx, gy, gw, gh, 2.4 * u); c.fillStyle = P.paper; c.fill(); c.clip();
      c.fillStyle = P.head; c.fillRect(gx, gy, gw, hh);
    } else if (kind === 'pixel') {
      var b = .6 * u;
      c.fillStyle = P.dark ? '#05070f' : P.ink;
      c.fillRect(gx + b, gy + b, gw, gh + b);             // 그림자
      c.fillRect(gx - b, gy - b, gw + b * 2, gh + b * 2);
      c.fillStyle = P.paper; c.fillRect(gx, gy, gw, gh);
      c.fillStyle = P.head; c.fillRect(gx, gy, gw, hh);
    }
    // 요일
    c.textAlign = 'center';
    days.forEach(function (d, i) {
      var x = gx + pw + cw * (i + .5), y = gy + hh / 2;
      c.font = ctx.font(700, hs);
      if (kind === 'card' || kind === 'pixel') c.fillStyle = over(P.head);
      else if (kind === 'sticker') {
        round(c, x - hs * .95, y - hs * .78, hs * 1.9, hs * 1.56, hs * .78);
        c.fillStyle = P.head; c.fill(); c.fillStyle = over(P.head);
      } else c.fillStyle = kind === 'simple' ? P.sub : P.ink;
      c.fillText(d, x, y);
    });
    if (kind === 'note') scribble(c, gx, gy + hh, gx + gw, P.ink, .32 * u, 1);
    // 교시와 수업
    periods.forEach(function (q, r) {
      var y = gy + hh + ch * r;
      if (kind === 'simple' || (r && kind === 'card')) { c.fillStyle = P.line; c.fillRect(gx, y, gw, hair); }
      if (r && kind === 'note') scribble(c, gx, y, gx + gw, mix(P.ink, P.bg, .65), .16 * u, r + 2);
      c.textAlign = 'center'; c.fillStyle = P.sub; c.font = ctx.font(700, ps);
      c.fillText(q, gx + pw / 2, y + ch / 2);
      days.forEach(function (d, i) {
        var list = data.cells[q + '-' + d], g = (kind === 'block' ? .3 : kind === 'sticker' ? .75 : .55) * u;
        var x = gx + pw + cw * i + g, yy = y + g, w = cw - g * 2;
        if (!list || !list.length) {
          if (kind === 'block') { c.fillStyle = mix(P.bg, P.ink, .05); c.fillRect(x, yy, w, ch - g * 2); }
          return;
        }
        var h = (ch - g * 2) / list.length;
        list.forEach(function (it, k) { cell(ctx, it, x, yy + h * k, w, h - (k < list.length - 1 ? g : 0)); });
      });
    });
    c.restore();
    return cv;
  }

  // 디자인별 배경 무늬
  function back(t, W, H) {
    var c = t.c, u = t.u, P = t.P, x, y, i;
    c.fillStyle = P.bg; c.fillRect(0, 0, W, H);
    if (t.S.id === 'sticker') {
      c.fillStyle = mix(P.bg, P.dark ? '#ffffff' : P.head, .1);
      for (y = 0, i = 0; y < H + 4 * u; y += 4 * u, i++) for (x = i % 2 ? 4 * u : 0; x < W + 4 * u; x += 8 * u) { c.beginPath(); c.arc(x, y, .75 * u, 0, 7); c.fill(); }
    } else if (t.S.id === 'note' && P.id !== 'board') {
      c.fillStyle = mix(P.bg, P.head, P.dark ? .3 : .13);
      for (y = 5 * u; y < H; y += 5 * u) c.fillRect(0, y, W, Math.max(1, .14 * u));
    } else if (t.S.id === 'pixel') {
      c.fillStyle = mix(P.bg, P.dark ? '#ffffff' : P.head, .06);
      for (y = 0, i = 0; y < H; y += 4 * u, i++) for (x = i % 2 ? 4 * u : 0; x < W; x += 8 * u) c.fillRect(x, y, 4 * u, 4 * u);
    }
  }
  // 손으로 그은 듯한 선
  function scribble(c, x1, y, x2, color, w, seed) {
    c.beginPath(); c.strokeStyle = color; c.lineWidth = Math.max(1, w); c.lineCap = 'round';
    for (var i = 0; i <= 24; i++) c.lineTo(x1 + (x2 - x1) * i / 24, y + Math.sin(i * .9 + seed * 2.3) * w * .8 + Math.sin(i * .37 + seed) * w);
    c.stroke();
  }

  // 받아온 글꼴에는 로마 숫자가 없어서 영문자로 바꿔 씀
  function plain(S, v) { return S.font ? v.replace(/[Ⅰ-Ⅳ]/g, function (x) { return ['I', 'II', 'III', 'IV'][x.charCodeAt(0) - 0x2160]; }) : v; }

  function cell(t, it, x, y, w, h) {
    var c = t.c, u = t.u, P = t.P, kind = t.S.id, phone = t.phone, big = t.S.big || 1;
    var own = P.id === 'cham' && kind === 'card' && !it.base && data.color(it.subject);
    var strong = own ? own[0] : t.paint(it), ink = P.ink, sub = P.sub, center = kind === 'sticker';
    var pad = (phone ? 1.1 : 1.3) * u, bar = kind === 'card' ? .7 * u : 0, b;
    c.save();
    if (kind === 'card') {
      round(c, x, y, w, h, 1.3 * u); c.clip();
      c.fillStyle = own ? own[1] : mix(strong, P.paper, P.dark ? .78 : .84); c.fillRect(x, y, w, h);
      c.fillStyle = strong; c.fillRect(x, y, bar, h);
    } else if (kind === 'block') {
      c.fillStyle = strong; c.fillRect(x, y, w, h);
      ink = sub = over(strong);
    } else if (kind === 'sticker') {
      b = .55 * u;
      c.shadowColor = 'rgba(20,20,45,.22)'; c.shadowBlur = 1.2 * u; c.shadowOffsetY = .4 * u;
      round(c, x, y, w, h, 3 * u); c.fillStyle = '#ffffff'; c.fill();
      c.shadowColor = 'transparent';
      round(c, x + b, y + b, w - b * 2, h - b * 2, 2.5 * u); c.fillStyle = mix(strong, '#ffffff', .55); c.fill();
      ink = '#26233a'; sub = '#45415e';
      pad = 1.2 * u;
    } else if (kind === 'pixel') {
      b = .4 * u;
      c.fillStyle = strong; c.fillRect(x, y, w, h);
      c.fillStyle = mix(strong, P.paper, P.dark ? .78 : .8); c.fillRect(x + b, y + b, w - b * 2, h - b * 2);
      pad = 1 * u;
    } else if (kind === 'simple') {
      c.fillStyle = strong; c.fillRect(x + pad * .4, y + .7 * u, Math.min(4 * u, w * .3), .7 * u);
      y += 1.3 * u; h -= 1.3 * u; pad *= .4;
    } else pad *= .8;

    var inner = w - bar - pad * 2, fs = (phone ? 3.6 : 2.5) * u * big, name = plain(t.S, it.subject), small = fs * .72, floor = 1.3 * u, lines, info, is;
    for (; ; fs *= .94) {
      is = fs * .8;
      c.font = t.font(500, is); info = [];
      var parts = (it.info || []).filter(Boolean).map(function (v) { return v.replace(/\(/, ' ('); }), one = parts.join('  ');
      if (c.measureText(one).width <= inner) info = one ? [one] : [];
      else parts.forEach(function (v) { info = info.concat(wrap(c, v, inner)); });
      c.font = t.font(700, fs); lines = wrap(c, name, inner);
      // 단어가 중간에서 끊기면 글자를 조금 줄여 봄
      if (fs > small && name.split(/[ ·ㆍ・]/).some(function (v) { return c.measureText(v).width > inner; })) continue;
      if ((lines.length <= 3 && lines.length * fs * 1.2 + info.length * is * 1.3 <= h - (kind === 'note' ? .4 * u : pad * 1.4)) || fs < floor) break;
    }
    var ty = kind === 'simple' ? y + pad + .6 * u : y + (h - lines.length * fs * 1.2 - info.length * is * 1.3) / 2;
    var tx = center ? x + w / 2 : x + bar + pad;
    c.textAlign = center ? 'center' : 'left';
    lines.forEach(function (v, i) {
      if (kind === 'note') {                              // 형광펜
        var lw = c.measureText(v).width;
        c.fillStyle = mix(strong, P.bg, P.dark ? .68 : .62);
        c.beginPath(); c.moveTo(tx - .5 * u, ty + fs * .2); c.lineTo(tx + lw + .6 * u, ty + fs * .12);
        c.lineTo(tx + lw + .3 * u, ty + fs * 1.02); c.lineTo(tx - .3 * u, ty + fs * 1.1); c.closePath(); c.fill();
      }
      c.fillStyle = ink; c.fillText(v, tx, ty + fs * .6); ty += fs * 1.2;
    });
    c.fillStyle = sub; c.font = t.font(500, is);
    info.forEach(function (v) { c.fillText(v, tx, ty + is * .65); ty += is * 1.3; });
    c.restore();
  }

  /* ---------- 글꼴: 고른 디자인에 필요한 것만 받아옴 ---------- */
  var sheets = {};
  function fonts(S) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var text = data.title + data.sub + data.days.join('') + '0123456789' + JSON.stringify(data.cells);
    if (!S.font) return Promise.all(['500', '600', '700', '800'].map(function (w) { return document.fonts.load(w + ' 20px "Pretendard Variable"', text); }));
    if (!sheets[S.id]) sheets[S.id] = S.file ?
      new FontFace(S.font, 'url(' + CDN + S.file + ')').load().then(function (f) { document.fonts.add(f); }) :
      new Promise(function (ok, no) { var l = el('link'); l.rel = 'stylesheet'; l.href = CDN + S.css; l.onload = ok; l.onerror = no; document.head.append(l); });
    return sheets[S.id].then(function () { return document.fonts.load(S.bold + ' 20px "' + S.font + '"', text); });
  }
  function late(p, ms) { return Promise.race([p.catch(function () {}), new Promise(function (r) { setTimeout(r, ms); })]); }

  function make() {
    var mine = ++turn, S = find(STYLES, look.style), p = pixels();
    blob = null;
    box.save.disabled = true;
    late(fonts(S), 6000).then(function () {
      if (mine !== turn) return;
      draw({ w: p[0], h: p[1], clock: clock, days: data.days, periods: data.periods, style: look.style, color: look.color }).toBlob(function (b) {
        if (mine !== turn || !b) return;
        blob = b;
        if (link) URL.revokeObjectURL(link);
        link = URL.createObjectURL(b);
        box.img.src = link;
        box.save.disabled = false;
      }, 'image/png');
    });
    press(box.sizes, size); press(box.styles, look.style); press(box.colors, look.color);
  }
  function press(row, value) { Array.prototype.forEach.call(row.children, function (b) { b.setAttribute('aria-pressed', b.value === value); }); }

  // 디자인 단추의 작은 그림. 지금 고른 색과 내 과목으로 그림
  function thumbs() {
    // 수업이 가장 많이 든 두 요일 x 두 교시를 보여줌
    var best = -1, days, periods;
    data.days.forEach(function (d, i) {
      if (i && i > data.days.length - 2) return;
      data.periods.forEach(function (q, k) {
        if (k && k > data.periods.length - 2) return;
        var a = data.days.slice(i, i + 2), b = data.periods.slice(k, k + 2), n = 0;
        a.forEach(function (x) { b.forEach(function (y) { if (data.cells[y + '-' + x]) n++; }); });
        if (n > best) { best = n; days = a; periods = b; }
      });
    });
    STYLES.forEach(function (S, i) {
      var b = box.styles.children[i], shown = data;
      function paint() {
        if (shown !== data) return;
        var cv = draw({ w: 200, h: 168, bare: true, days: days, periods: periods, style: S.id, color: look.color });
        if (b.firstChild.tagName === 'CANVAS') b.firstChild.remove();
        cv.setAttribute('aria-hidden', 'true');
        b.prepend(cv);
      }
      paint();
      fonts(S).then(paint, function () {});
    });
  }
  function pick(style, color) {
    var recolor = color !== look.color;
    look = { style: style, color: color };
    try { localStorage.setItem(KEY, JSON.stringify(look)); } catch (e) {}
    make();
    if (recolor) thumbs();
  }
  // 지금과 다른 디자인, 다른 색으로
  function lucky() {
    function other(list, now) { var l = list.filter(function (x) { return x.id !== now; }); return l[Math.floor(Math.random() * l.length)].id; }
    pick(other(STYLES, look.style), other(COLORS, look.color));
    [box.styles, box.colors].forEach(function (row) {
      var b = row.querySelector('[aria-pressed="true"]');
      if (b) row.scrollLeft = b.offsetLeft - row.offsetLeft - (row.clientWidth - b.offsetWidth) / 2;
    });
  }

  function download() {
    var a = el('a');
    a.href = link;
    a.download = data.file + '.png';
    document.body.append(a);
    a.click();
    a.remove();
    box.note.textContent = '저장이 안 되면 미리보기 그림을 길게 눌러 사진에 저장하세요.';
    box.note.scrollIntoView({ block: 'nearest' });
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
    st.textContent = '.ti{width:min(860px,calc(100% - 24px));max-width:none;max-height:calc(100% - 24px);padding:0;border:0;border-radius:14px;background:#fff;color:#171c3f;font-family:inherit;overflow:hidden}' +
      '.ti[open]{display:flex;flex-direction:column}.ti::backdrop{background:rgba(23,28,63,.55)}.ti h2{margin:0;font-size:18px;font-weight:700}' +
      '.ti-top{display:flex;justify-content:space-between;align-items:center;padding:10px 18px}.ti-body{display:flex;flex-direction:column;min-height:0;flex:1}' +
      '.ti button{min-height:44px;padding:8px 13px;border:1.5px solid #dfe3f1;border-radius:12px;background:#fff;color:inherit;font:inherit;font-size:15px;font-weight:600;cursor:pointer}' +
      '.ti button:focus-visible{outline:3px solid #171c3f;outline-offset:2px}.ti-sizes{display:flex;flex-wrap:wrap;gap:8px}.ti-sizes button[aria-pressed="true"]{background:#171c3f;border-color:#171c3f;color:#fff}' +
      '.ti label{display:flex;align-items:center;gap:8px;margin:12px 0 0;font-size:15px;cursor:pointer}.ti input{width:20px;height:20px;margin:0;accent-color:#2438cc}' +
      '.ti-pic{display:flex;justify-content:center;align-items:center;flex:none;height:30vh;padding:8px;background:#e4e8f5}.ti-pic img{max-width:100%;max-height:100%;border-radius:8px;-webkit-touch-callout:default}' +
      '.ti-set{overflow-y:auto;min-height:0;padding:2px 18px 16px}.ti h3{display:flex;justify-content:space-between;align-items:center;margin:10px 0 6px;font-size:15px;font-weight:700}' +
      '.ti-row{display:flex;gap:8px;overflow-x:auto;margin:0 -18px;padding:4px 18px 6px}.ti-row button{flex:none}.ti-row button[aria-pressed="true"]{border-color:#2438cc;box-shadow:0 0 0 1.5px #2438cc}' +
      '.ti-styles button{width:104px;padding:5px 5px 7px;font-size:14px}.ti-styles canvas{display:block;width:100%;margin-bottom:6px;border-radius:7px}' +
      '.ti-colors button{padding:7px 6px;width:66px;font-size:13px}.ti-colors i{display:flex;height:28px;margin-bottom:5px;border-radius:7px;overflow:hidden}.ti-colors b{flex:1}' +
      '.ti-end{padding:10px 18px 12px;border-top:1px solid #dfe3f1}.ti .ti-save{width:100%;min-height:50px;border-color:#2438cc;background:#2438cc;color:#fff;font-size:17px;font-weight:700}.ti-save:disabled{opacity:.55}.ti p{margin:8px 0 0;font-size:14px;line-height:1.45;color:#596080}' +
      '@media (min-width:700px){.ti-body{flex-direction:row}.ti-pic{width:43%;height:auto}.ti-pic img{max-height:calc(72vh - 20px)}.ti-set{flex:1;min-width:0}' +
      '.ti-row{overflow:visible;margin:0;padding:0;display:grid}.ti-styles{grid-template-columns:repeat(3,1fr)}.ti-colors{grid-template-columns:repeat(5,1fr)}.ti-row button{width:auto}}';
    document.head.append(st);
    box = el('dialog', 'ti');
    box.setAttribute('aria-label', '시간표 이미지 저장');
    var top = el('div', 'ti-top'), body = el('div', 'ti-body'), set = el('div', 'ti-set'), end = el('div', 'ti-end');
    var x = el('button', '', '닫기'), lab = el('label'), chk = el('input'), pic = el('div', 'ti-pic'), luck = el('button', '', '아무거나 골라줘');
    x.type = luck.type = 'button';
    x.onclick = function () { box.close(); };
    luck.onclick = lucky;
    top.append(el('h2', '', '시간표 이미지'), x);
    function row(cls, name) { var r = el('div', cls); r.setAttribute('role', 'group'); r.setAttribute('aria-label', name); return r; }
    box.styles = row('ti-row ti-styles', '디자인');
    STYLES.forEach(function (s) {
      var b = el('button', '', s.name);
      b.type = 'button'; b.value = s.id;
      b.onclick = function () { pick(s.id, look.color); };
      box.styles.append(b);
    });
    box.colors = row('ti-row ti-colors', '색');
    COLORS.forEach(function (p) {
      var b = el('button', '', p.name), chips = el('i');
      [p.bg, p.head, p.set[0], p.set[1], p.set[2]].forEach(function (v) { var k = el('b'); k.style.background = v; chips.append(k); });
      b.type = 'button'; b.value = p.id; b.prepend(chips);
      b.onclick = function () { pick(look.style, p.id); };
      box.colors.append(b);
    });
    box.sizes = row('ti-sizes', '크기');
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
    var h = el('h3', '', '디자인');
    h.append(luck);
    set.append(h, box.styles, el('h3', '', '색'), box.colors, el('h3', '', '크기'), box.sizes, lab);
    body.append(pic, set);
    end.append(box.save);
    set.append(box.note);
    box.append(top, body, end);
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
      thumbs();
    }
  };
})();
