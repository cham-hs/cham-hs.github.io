// 학사일정. 깃허브가 매일 새벽 나이스에서 받아 둔 schedule.json 을 읽습니다.
(function () {
  var card = document.getElementById('events'), full = document.getElementById('month');
  if (!card && !full) return;
  var KEY = 'event-grade', grade = '', DAY = 86400000;
  try { grade = localStorage.getItem(KEY) || ''; } catch (e) {}
  if (!/^[123]$/.test(grade)) grade = '';

  function el(tag, cls, kids) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (kids != null) e.append.apply(e, [].concat(kids));
    return e;
  }
  function date(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6)); }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()); }
  function gap(a, b) { return Math.round((b - a) / DAY); }
  function short(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일(' + '일월화수목금토'[d.getDay()] + ')'; }
  var now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // 같은 이름이 이어지면(주말과 공휴일은 건너뜀) 하나로 묶음
  function merge(days) {
    var list = [], open = {};
    days.forEach(function (d) {
      var k = d[1] + '|' + d[2], t = date(d[0]), e = open[k];
      if (e && gap(e.to, t) <= 4) { e.to = t; return; }
      e = { name: d[1], grades: d[2], rest: d[3], from: t, to: t };
      open[k] = e;
      list.push(e);
    });
    return list;
  }
  function mine(e) { return !grade || !e.grades || (e.grades || '').indexOf(grade) >= 0; }
  function tag(e) { return e.grades && e.grades.length < 3 && !/\d\s*(,|\)|학년)/.test(e.name) ? e.grades.split('').join(', ') + '학년' : ''; }
  function span(e) { return short(e.from) + (e.to > e.from ? ' ~ ' + short(e.to) : ''); }
  function left(e) {
    var n = gap(today, e.from);
    return n > 0 ? 'D-' + n : e.to > e.from && today < e.to ? '진행 중' : gap(today, e.to) === 0 && e.to > e.from ? '오늘까지' : '오늘';
  }
  function line(e) {
    var n = gap(today, e.from), t = tag(e);
    return el('li', n <= 0 ? 'on' : '', [el('b', 'dd', left(e)), el('span', 'ev', [e.name, t ? el('small', '', t) : '']), el('span', 'when', span(e))]);
  }
  function grades(redraw) {
    var s = el('div', 'seg ev-grade');
    s.setAttribute('role', 'group');
    s.setAttribute('aria-label', '학년 고르기');
    [['', '전체'], ['1', '1학년'], ['2', '2학년'], ['3', '3학년']].forEach(function (g) {
      var b = el('button', '', g[1]);
      b.type = 'button';
      b.setAttribute('aria-pressed', grade === g[0]);
      b.onclick = function () {
        grade = g[0];
        try { localStorage.setItem(KEY, grade); } catch (e) {}
        Array.prototype.forEach.call(s.children, function (x) { x.setAttribute('aria-pressed', x === b); });
        redraw();
      };
      s.append(b);
    });
    return s;
  }

  function drawCard(all) {
    var a = el('a', '', '달력 보기'), ul = el('ul', 'ev-list'), msg = el('p', 'meal-msg');
    a.href = 'calendar.html' + (document.getElementById('teacher') ? '?from=t' : '');
    function draw() {
      ul.textContent = '';
      // 지금 진행 중인 것과 앞으로 올 것. 시험은 멀어도 하나는 꼭 보여 줌
      var next = all.filter(function (e) { return e.to >= today && mine(e); }), show = next.slice(0, 5);
      var test = next.filter(function (e) { return /시험|고사|평가|수능|수학능력/.test(e.name); })[0];
      if (test && show.indexOf(test) < 0) show[show.length - 1] = test;
      show.forEach(function (e) { ul.append(line(e)); });
      msg.textContent = next.length ? '' : '등록된 일정이 아직 없어요. 새 학년도 일정은 학교에서 나이스에 올리면 나와요.';
    }
    card.append(el('div', 'find-head', [el('h2', '', '학사일정'), a]), grades(draw), ul, msg);
    draw();
  }

  function drawMonth(all, checked) {
    var first = new Date(today.getFullYear(), today.getMonth(), 1), title = el('span', 'meal-date'), grid = el('div', 'cal'), ul = el('ul', 'ev-list');
    var prev = el('button', '', '‹'), next = el('button', '', '›');
    prev.type = next.type = 'button';
    prev.setAttribute('aria-label', '지난달'); next.setAttribute('aria-label', '다음 달');
    var lo = all[0].from, hi = all[all.length - 1].to;
    function draw() {
      var y = first.getFullYear(), m = first.getMonth(), end = new Date(y, m + 1, 0);
      title.textContent = y + '년 ' + (m + 1) + '월';
      title.classList.toggle('today', y === today.getFullYear() && m === today.getMonth());
      prev.disabled = first <= lo; next.disabled = end >= hi;
      var list = all.filter(function (e) { return mine(e) && e.from <= end && e.to >= first; });
      grid.textContent = '';
      '일월화수목금토'.split('').forEach(function (d) { grid.append(el('b', '', d)); });
      for (var i = 0; i < first.getDay(); i++) grid.append(el('i'));
      for (var n = 1; n <= end.getDate(); n++) {
        var d = new Date(y, m, n), here = list.filter(function (e) { return e.from <= d && e.to >= d; });
        var off = d.getDay() === 0 || here.some(function (e) { return e.rest; });
        var c = el('div', (off ? 'off' : '') + (+d === +today ? ' now' : ''), el('span', '', String(n)));
        here.forEach(function (e) {
          // 이어지는 일정은 시작하는 날과 매주 첫 칸에만 이름을 적음
          var head = +d === +e.from || d.getDay() === 0 || n === 1;
          var s = el('em', e.rest ? 'rest' : '', head ? e.name : '\u00a0');
          s.title = e.name;
          c.append(s);
        });
        grid.append(c);
      }
      for (var x = end.getDay(); x < 6; x++) grid.append(el('i'));
      ul.textContent = '';
      list.forEach(function (e) {
        var li = line(e);
        if (e.to < today) { li.firstChild.textContent = '지남'; li.className = 'past'; }
        ul.append(li);
      });
      if (!list.length) ul.append(el('li', 'none', '이 달에는 등록된 일정이 없어요.'));
    }
    prev.onclick = function () { first = new Date(first.getFullYear(), first.getMonth() - 1, 1); draw(); };
    next.onclick = function () { first = new Date(first.getFullYear(), first.getMonth() + 1, 1); draw(); };
    full.append(el('div', 'meal-head', [grades(draw), el('div', 'meal-nav', [prev, title, next])]), grid, ul,
      el('p', 'hint', '나이스에 올라온 일정이에요. ' + short(date(checked)) + '에 확인했고 매일 새벽 새로 받아요. 토요휴업일은 뺐어요.'));
    draw();
  }

  fetch('schedule.json?d=' + ymd(today)).then(function (r) {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }).then(function (j) {
    var all = merge(j.days);
    if (card) drawCard(all); else drawMonth(all, j.checked);
  }).catch(function () {
    var a = el('a', '', '학교 홈페이지');
    a.href = 'https://cham.sen.hs.kr/';
    (card || full).append(el('h2', '', card ? '학사일정' : ''), el('p', 'meal-msg', ['일정을 불러오지 못했어요. 잠시 뒤 새로고침하거나 ', a, '에서 확인하세요.']));
  });
})();
