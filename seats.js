// 자리 바꾸기와 모둠 편성. 명렬표 도우미에 저장한 명단을 함께 쓰고, 어디로도 보내지 않습니다.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var ROSTER = 'roster', KEY = 'seat-plans';
  var sets = [], at = 0, kept = false, plans = {}, P, tab = 'seat', tool = 'swap', pick = -1;

  function el(tag, c, kids) {
    var e = document.createElement(tag);
    if (c) e.className = c;
    if (kids != null) e.append.apply(e, [].concat(kids));
    return e;
  }
  function button(text, on, click) { var b = el('button', '', text); b.type = 'button'; if (on != null) b.setAttribute('aria-pressed', on); b.onclick = click; return b; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function store() { return kept ? localStorage : sessionStorage; }

  /* ---------- 명단과 저장 ---------- */
  function load() {
    try {
      var l = localStorage.getItem(ROSTER), d = JSON.parse(l || sessionStorage.getItem(ROSTER));
      kept = !!l;
      sets = (d && Array.isArray(d.sets) ? d.sets : d && d.rows ? [{ name: '명단', rows: d.rows }] : []).filter(function (s) { return s.rows && s.rows.length; });
      at = Math.min(sets.length - 1, Math.max(0, Number(d && d.at) || 0));
      plans = JSON.parse(store().getItem(KEY)) || {};
    } catch (e) {}
    return sets.length;
  }
  function save() {
    // 명단을 지우거나 이름을 바꾸면 그 명단의 자리 기록도 함께 지움
    Object.keys(plans).forEach(function (k) { if (!sets.some(function (s) { return s.name === k; })) delete plans[k]; });
    try { (kept ? sessionStorage : localStorage).removeItem(KEY); store().setItem(KEY, JSON.stringify(plans)); } catch (e) {}
  }
  function rows() { return sets[at].rows; }
  function id(s) { return [s.g, s.c, s.n, s.name].join('|'); }
  function many() { return rows().some(function (s) { return s.c !== rows()[0].c || s.g !== rows()[0].g; }); }
  function num(s) { return (many() && s.c ? s.c + '-' : '') + (s.n || ''); }
  function find(k) { return rows().filter(function (s) { return id(s) === k; })[0]; }

  // P: { cols, pair, rows, seats[학생 또는 ''], off{}, lock{}, front[], apart[[a,b]], last{seats,cols,pair}, teams, flip }
  function open(i) {
    at = i; pick = -1;
    var name = sets[i].name;
    P = plans[name] = plans[name] || { cols: 6, pair: 2, seats: [], off: {}, lock: {}, front: [], apart: [], fresh: true };
    // 명단에서 빠진 학생은 자리와 조건에서도 뺌
    P.seats = P.seats.map(function (k) { return k && find(k) ? k : ''; });
    P.front = P.front.filter(find);
    P.apart = P.apart.filter(function (p) { return find(p[0]) && find(p[1]); });
    if (P.teams) P.teams.list = P.teams.list.map(function (g) { return g.filter(find); });
    size();
    save(); draw();
  }
  // 학생 수에 맞게 줄 수를 맞춤
  function size() {
    var need = rows().length, off = 0, n = 0;
    while (n - off < need || n % P.cols) { if (P.off[n]) off++; n++; if (n > 400) break; }
    n = Math.max(n, P.seats.reduce(function (a, k, i) { return k ? i + 1 : a; }, 0));
    n = Math.ceil(n / P.cols) * P.cols;
    while (P.seats.length < n) P.seats.push('');
    P.seats.length = n;
    Object.keys(P.off).concat(Object.keys(P.lock)).forEach(function (k) { if (k >= n) { delete P.off[k]; delete P.lock[k]; } });
  }

  /* ---------- 뽑기 ---------- */
  function near(a, b) { return Math.abs(Math.floor(a / P.cols) - Math.floor(b / P.cols)) <= 1 && Math.abs(a % P.cols - b % P.cols) <= 1; }
  function mates(seats, cols, pair) {
    var m = {};
    if (pair < 2) return m;
    seats.forEach(function (k, i) {
      var c = i % cols;
      if (k && c + 1 < cols && Math.floor(c / pair) === Math.floor((c + 1) / pair) && seats[i + 1]) m[[k, seats[i + 1]].sort().join('/')] = 1;
    });
    return m;
  }
  // 어긴 조건을 셈. 떨어뜨리기와 앞자리가 가장 무거움
  function cost(seats) {
    var where = {}, bad = { apart: 0, front: 0, mate: 0, seat: 0 };
    seats.forEach(function (k, i) { if (k) where[k] = i; });
    P.apart.forEach(function (p) { if (where[p[0]] != null && where[p[1]] != null && near(where[p[0]], where[p[1]])) bad.apart++; });
    P.front.forEach(function (k) { if (where[k] != null && where[k] >= P.cols * 2) bad.front++; });
    if (P.fresh && P.last) {
      var old = P.last.mates, now = mates(seats, P.cols, P.pair);
      Object.keys(now).forEach(function (k) { if (old[k]) bad.mate++; });
      if (P.last.cols === P.cols) seats.forEach(function (k, i) { if (k && !P.lock[i] && P.last.seats[i] === k) bad.seat++; });
    }
    bad.sum = bad.apart * 1000 + bad.front * 100 + bad.mate * 10 + bad.seat;
    return bad;
  }
  $('mix').onclick = function () {
    var fixed = {}, had = P.seats.some(Boolean);
    size();
    Object.keys(P.lock).forEach(function (i) { if (P.seats[i]) fixed[P.seats[i]] = 1; else delete P.lock[i]; });
    if (had) P.last = { seats: P.seats.slice(), cols: P.cols, mates: mates(P.seats, P.cols, P.pair) };
    var free = [], left = rows().map(id).filter(function (k) { return !fixed[k]; });
    P.seats.forEach(function (k, i) { if (!P.off[i] && !(P.lock[i] && k)) free.push(i); });
    var best = null, score;
    for (var n = 0; n < 60 && (!best || score.sum); n++) {
      var seats = P.seats.map(function (k, i) { return P.lock[i] ? k : ''; });
      // 앞자리 학생을 먼저 앞 두 줄에, 나머지는 앞에서부터 채움
      var use = free.slice(0, left.length), front = shuffle(left.filter(function (k) { return P.front.indexOf(k) >= 0; }));
      var spots = shuffle(use.filter(function (i) { return i < P.cols * 2; })), taken = {};
      front.forEach(function (k) { if (spots.length) { var s = spots.pop(); seats[s] = k; taken[s] = 1; } });
      var rest = shuffle(left.filter(function (k) { return seats.indexOf(k) < 0; }));
      use.forEach(function (i) { if (!taken[i]) seats[i] = rest.pop() || ''; });
      // 두 자리씩 바꿔 보며 어긴 조건을 줄임
      var c = cost(seats);
      for (var t = 0; t < 400 && c.sum; t++) {
        var a = use[Math.floor(Math.random() * use.length)], b = use[Math.floor(Math.random() * use.length)];
        if (a === b) continue;
        var x = seats[a]; seats[a] = seats[b]; seats[b] = x;
        var d = cost(seats);
        if (d.sum <= c.sum) c = d; else { seats[b] = seats[a]; seats[a] = x; }
      }
      if (!best || c.sum < score.sum) { best = seats; score = c; }
    }
    P.seats = best;
    pick = -1;
    save(); draw();
    var miss = [];
    if (score.apart) miss.push('떨어뜨리기 ' + score.apart + '쌍');
    if (score.front) miss.push('앞자리 ' + score.front + '명');
    if (score.mate) miss.push('지난번 짝 ' + score.mate + '쌍');
    if (score.seat) miss.push('지난번 자리 ' + score.seat + '명');
    $('note').textContent = miss.length ? '새로 뽑았어요. 다만 ' + miss.join(', ') + '은 지키지 못했어요. 다시 뽑거나 직접 맞바꿔 주세요.' : '새로 뽑았어요.' + (P.front.length || P.apart.length || (P.fresh && had) ? ' 조건을 모두 지켰어요.' : '');
  };

  /* ---------- 그리기 ---------- */
  function track() { var t = []; for (var i = 0; i < P.cols; i++) { if (i && i % P.pair === 0) t.push('minmax(8px, .28fr)'); t.push('minmax(0, 1fr)'); } return t.join(' '); }
  // 교탁이 위인 모양이 기본. flip 이면 선생님이 보는 방향으로 뒤집음
  function plan(make) {
    var box = el('div', P.flip ? 'flip' : 'up'), g = el('div', 'desks'), R = P.seats.length / P.cols;
    g.style.gridTemplateColumns = track();
    P.seats.forEach(function (k, i) {
      var r = Math.floor(i / P.cols), c = i % P.cols, d = make(k ? find(k) : null, i);
      if (P.flip) { r = R - 1 - r; c = P.cols - 1 - c; }
      var gaps = P.flip ? Math.ceil(P.cols / P.pair) - 1 - Math.floor((P.cols - 1 - c) / P.pair) : Math.floor(c / P.pair);
      d.style.gridRow = r + 1; d.style.gridColumn = c + 1 + gaps;
      g.append(d);
    });
    if (P.flip && P.cols % P.pair) { var t = track().split(/ (?=minmax)/).reverse(); g.style.gridTemplateColumns = t.join(' '); }
    var b = el('div', 'board', '교탁');
    box.append.apply(box, P.flip ? [g, b] : [b, g]);
    return box;
  }
  function still() { return plan(function (s, i) { return el('div', 'desk' + (s ? '' : ' off'), s ? [el('small', '', num(s)), s.name] : ''); }); }

  var HELP = { swap: '두 자리를 차례로 누르면 서로 바뀌어요.', lock: '누르면 노란색으로 고정돼요. 다시 뽑아도 그 학생은 그대로예요.', off: '누르면 그 자리를 비워 둬요. 다시 누르면 풀려요.' };
  function tap(i) {
    $('note').textContent = '';
    if (tool === 'swap') {
      if (P.off[i]) { $('note').textContent = '비워 둔 자리예요. 빈자리를 켜고 누르면 풀 수 있어요.'; return; }
      if (pick < 0) { if (P.seats[i]) pick = i; }
      else {
        var x = P.seats[i], lk = P.lock[i];
        P.seats[i] = P.seats[pick]; P.seats[pick] = x;
        // 고정은 학생을 따라감
        if (P.lock[pick]) P.lock[i] = 1; else delete P.lock[i];
        if (lk) P.lock[pick] = 1; else delete P.lock[pick];
        pick = -1;
      }
    } else if (tool === 'lock') { if (P.lock[i]) delete P.lock[i]; else if (P.seats[i]) P.lock[i] = 1; }
    else if (P.off[i]) { delete P.off[i]; size(); }
    else {
      var k = P.seats[i];
      P.off[i] = 1; delete P.lock[i]; P.seats[i] = '';
      size();
      // 앉아 있던 학생은 가장 앞의 빈 자리로
      if (k) for (var j = 0; j < P.seats.length; j++) if (!P.seats[j] && !P.off[j]) { P.seats[j] = k; break; }
    }
    save(); room();
  }
  function room() {
    Array.prototype.forEach.call($('tool').children, function (b) { b.setAttribute('aria-pressed', b.value === tool); });
    $('help').textContent = HELP[tool];
    var on = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.i : null;
    var m = $('map'), left = m.firstChild ? m.firstChild.scrollLeft : 0;
    m.textContent = '';
    var p = plan(function (s, i) {
      var b = button('', null, function () { tap(i); });
      b.dataset.i = i;
      if (s) b.append(el('small', '', num(s)), s.name);
      b.className = P.off[i] ? 'off' : i === pick ? 'pick' : P.lock[i] ? 'lock' : '';
      b.setAttribute('aria-label', (Math.floor(i / P.cols) + 1) + '줄 ' + (i % P.cols + 1) + '번째 ' + (P.off[i] ? '쓰지 않음' : s ? s.name + (P.lock[i] ? ' 고정' : '') : '빈자리'));
      return b;
    });
    p.classList.add('room-map');
    m.append(p);
    p.scrollLeft = left;
    if (on != null) { var f = m.querySelector('[data-i="' + on + '"]'); if (f) f.focus({ preventScroll: true }); }
    $('print').disabled = $('big').disabled = !P.seats.some(Boolean);
  }
  function options(sel, first, skip) {
    sel.textContent = '';
    var o = el('option', '', first); o.value = ''; sel.append(o);
    rows().forEach(function (s) { if (skip && skip.indexOf(id(s)) >= 0) return; var o = el('option', '', num(s) + ' ' + s.name); o.value = id(s); sel.append(o); });
  }
  function rules() {
    options($('front'), '학생 고르기', P.front);
    options($('a1'), '학생'); options($('a2'), '학생');
    $('fronts').textContent = $('aparts').textContent = '';
    P.front.forEach(function (k, i) { $('fronts').append(button(find(k).name + ' ×', null, function () { P.front.splice(i, 1); save(); rules(); })); });
    P.apart.forEach(function (p, i) { $('aparts').append(button(find(p[0]).name + ' - ' + find(p[1]).name + ' ×', null, function () { P.apart.splice(i, 1); save(); rules(); })); });
  }
  $('front').onchange = function () { if (this.value) { P.front.push(this.value); save(); rules(); } };
  $('a1').onchange = $('a2').onchange = function () {
    var a = $('a1').value, b = $('a2').value;
    if (!a || !b) return;
    if (a !== b && !P.apart.some(function (p) { return p.indexOf(a) >= 0 && p.indexOf(b) >= 0; })) P.apart.push([a, b]);
    save(); rules();
  };
  $('fresh').onchange = function () { P.fresh = this.checked; save(); };
  $('flip').onchange = function () { P.flip = this.checked; save(); room(); };
  Array.prototype.forEach.call($('tool').children, function (b) { b.onclick = function () { tool = b.value; pick = -1; $('note').textContent = ''; room(); }; });
  $('cols').onchange = function () {
    var v = Math.min(10, Math.max(1, parseInt(this.value, 10) || 6));
    this.value = v;
    if (v === P.cols) return;
    // 줄 모양이 바뀌면 앉은 순서대로 다시 채우고 빈자리와 고정은 풂
    var list = P.seats.filter(Boolean);
    P.cols = v; P.off = {}; P.lock = {}; P.seats = list;
    size(); save(); room();
  };
  $('pair').onchange = function () { P.pair = Number(this.value); save(); room(); };

  /* ---------- 모둠 ---------- */
  function names(n) { var l = $('labels').value.split(',').map(function (x) { return x.trim(); }).filter(Boolean), o = []; for (var i = 0; i < n; i++) o.push(l[i] || (i + 1) + '모둠'); return o; }
  $('deal').onclick = function () {
    var all = rows().map(id), v = Math.max(1, parseInt($('num').value, 10) || 1), n = Math.min(all.length, $('by').value === 'n' ? v : Math.ceil(all.length / v));
    var best, bad = 1e9;
    for (var t = 0; t < 400 && bad; t++) {
      var g = [];
      for (var i = 0; i < n; i++) g.push([]);
      shuffle(all).forEach(function (k, i) { g[i % n].push(k); });
      var b = P.apart.filter(function (p) { return g.some(function (x) { return x.indexOf(p[0]) >= 0 && x.indexOf(p[1]) >= 0; }); }).length;
      if (b < bad) { bad = b; best = g; }
    }
    P.teams = { list: best, lead: $('lead').checked };
    save(); teams();
    $('t-note').textContent = all.length + '명을 ' + n + '개로 나눴어요.' + (bad ? ' 떨어뜨리기로 한 ' + bad + '쌍은 같은 모둠이 됐어요. 다시 뽑아 보세요.' : '');
  };
  function groups() {
    var n = names(P.teams.list.length), g = el('div', 'team-g');
    P.teams.list.forEach(function (list, i) {
      g.append(el('div', 'team', [el('h3', '', n[i]), el('ul', '', list.map(function (k, j) { var s = find(k); return el('li', '', [el('small', '', num(s)), s.name, P.teams.lead && !j ? el('em', '', '장') : '']); }))]));
    });
    return g;
  }
  function teams() {
    $('teams').textContent = '';
    var has = P.teams && P.teams.list.length;
    $('t-big').disabled = $('t-print').disabled = !has;
    if (has) $('teams').append(groups());
  }
  $('labels').onchange = function () { var n = this.value.split(',').filter(function (x) { return x.trim(); }).length; if (n && $('by').value === 'n') $('num').value = n; P.labels = this.value; save(); teams(); };

  /* ---------- 크게 보기, 인쇄 ---------- */
  function stage(node) {
    $('show').textContent = '';
    $('show').append(node);
    $('stage').hidden = false;
    document.body.style.overflow = 'hidden';
    $('close').focus();
    if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
  }
  function closeStage() { $('stage').hidden = true; document.body.style.overflow = ''; if (document.fullscreenElement) document.exitFullscreen(); }
  $('close').onclick = closeStage;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('stage').hidden) closeStage(); });
  $('big').onclick = function () { var p = still(); p.style.cssText = 'flex:1;display:flex;flex-direction:column;min-height:0'; stage(p); };
  $('t-big').onclick = function () { stage(groups()); };
  var rule = el('style', '', '@page { size: A4 landscape; margin: 0; }');
  document.head.append(rule);
  function print(title, node) {
    var d = new Date();
    $('paper').textContent = '';
    $('paper').append(el('div', 'sheet-a4', [el('h2', '', [sets[at].name + ' ' + title, el('small', '', d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.')]), node]));
    window.print();
  }
  $('print').onclick = function () { print('자리 배치표', still()); };
  $('t-print').onclick = function () { print($('labels').value.trim() ? '편성표' : '모둠 편성표', groups()); };

  function draw() {
    $('sets').textContent = '';
    sets.forEach(function (s, i) { $('sets').append(button(s.name, i === at, function () { $('note').textContent = $('t-note').textContent = ''; open(i); })); });
    Array.prototype.forEach.call($('tabs').children, function (b) { b.setAttribute('aria-pressed', b.value === tab); });
    $('t-seat').hidden = tab !== 'seat'; $('t-team').hidden = tab !== 'team';
    $('cols').value = P.cols; $('pair').value = P.pair; $('fresh').checked = P.fresh !== false; $('flip').checked = !!P.flip; $('labels').value = P.labels || '';
    rules(); room(); teams();
  }
  Array.prototype.forEach.call($('tabs').children, function (b) { b.onclick = function () { tab = b.value; draw(); }; });
  if (load()) { $('work').hidden = false; open(at); } else $('none').hidden = false;
})();
