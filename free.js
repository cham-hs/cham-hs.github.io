// 교직원 화면의 빈 시간 찾기. 암호로 들어온 뒤에만 교사 시간표를 받아 이 화면 안에서 계산합니다.
window.Free = (function () {
  var $ = function (id) { return document.getElementById(id); };
  var DAYS = ['월', '화', '수', '목', '금'], TEACH = /학년부|교무실|생활지도부|특별실/;
  var env, all = null, partial = false, periods = [], mode = 'who', loading = 0;
  var day = '', period = 1, team = [], who = '', slot = '';

  function el(tag, cls, kids) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (kids != null) e.append.apply(e, [].concat(kids));
    return e;
  }
  function button(text, on, click) {
    var b = el('button', '', text);
    b.type = 'button';
    if (on != null) b.setAttribute('aria-pressed', on);
    b.onclick = click;
    return b;
  }
  function base(s) { return String(s).replace(/\s+/g, '').replace(/\(.*\)$/, ''); }
  function lesson(c) { return c.s + (c.g ? ' ' + c.g : '') + (c.r ? ' ' + c.r : ''); }
  function when(k) { var p = k.split('-'); return p[1] + '요일 ' + p[0] + '교시'; }

  function ready(e) { env = e; reset(); }
  function reset() { all = null; loading++; team = []; who = slot = ''; $('f-body').hidden = true; $('f-open').hidden = false; $('f-open').disabled = false; $('f-msg').hidden = true; }

  function say(t) { $('f-msg').textContent = t; $('f-msg').hidden = !t; }
  // 서버가 한 번에 주면 그대로 쓰고, 예전 서버면 자리 배치도의 이름으로 한 명씩 받음
  function get(turn) {
    return env.ask({ action: 'plans' }).then(function (r) {
      if (r.ok && r.plans) { partial = false; return r.plans; }
      partial = true;
      var seen = {}, wait = env.people.filter(function (p) {
        var pl = env.places.filter(function (x) { return x.name === p.place; })[0];
        if (!p.name || p.role === '시설' || !pl || !TEACH.test(pl.tab) || seen[p.name]) return false;
        return seen[p.name] = true;
      }), got = {}, done = 0, fail = 0;
      function one() {
        var p = wait.shift();
        if (!p || turn !== loading) return Promise.resolve();
        return env.ask({ action: 'timetable', name: p.name, home: /^\d-\d+$/.test(p.role) ? p.role : '' }).then(function (t) {
          if (t.ok) got[t.name] = { name: t.name, home: t.home, cells: t.cells };
        }, function (e) { if (!e.message) throw e; fail++; }).then(function () {
          say('시간표를 모으고 있어요. ' + (++done) + '명 확인');
          return one();
        });
      }
      return Promise.all([one(), one(), one(), one(), one()]).then(function () {
        if (fail > 5) throw new Error('일부 선생님 시간표를 받지 못했어요. 잠시 뒤 다시 눌러 주세요.');
        return Object.keys(got).map(function (k) { return got[k]; });
      });
    });
  }
  $('f-open').onclick = function () {
    var b = this, turn = ++loading;
    b.disabled = true;
    say('시간표를 불러오고 있어요.');
    get(turn).then(function (list) {
      if (turn !== loading) return;
      if (!list.length) throw new Error('등록된 교사 시간표가 없어요.');
      all = list.sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });
      var max = 0;
      all.forEach(function (t) { Object.keys(t.cells).forEach(function (k) { max = Math.max(max, parseInt(k, 10)); }); });
      periods = [];
      for (var i = 1; i <= max; i++) periods.push(i);
      var d = new Date().getDay();
      day = DAYS[d - 1] || '월';
      b.hidden = true;
      $('f-body').hidden = false;
      say(partial ? '자리 배치도에 있는 선생님 ' + all.length + '명으로 찾아요. 배치도에 없는 강사 선생님은 빠져 있어요.' : '');
      draw();
    }).catch(function (e) {
      if (turn !== loading) return;
      b.disabled = false;
      say(e.message && !/fetch|\d{3}/i.test(e.message) ? e.message : '시간표를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    });
  };
  Array.prototype.forEach.call($('f-mode').children, function (b) { b.onclick = function () { mode = b.value; draw(); }; });

  // 자리 배치도의 부서
  function place(t) {
    var same = env.people.filter(function (p) { return p.name === t.name; });
    if (!same.length) same = env.people.filter(function (p) { return p.name && base(p.name) === base(t.name) && (!t.home || p.role === t.home || !/^\d-\d+$/.test(p.role)); });
    return same.length === 1 ? same[0].place : '';
  }
  function row(name, kids) { var r = el('div', 'f-row', kids); if (name) r.prepend(el('span', '', name)); return r; }
  // 이름 고르기: 적으면 목록에서 찾아 줌
  function picker(label, pick) {
    var i = el('input'), l = el('datalist');
    l.id = 'f-names';
    all.forEach(function (t) { var o = el('option'); o.value = t.name; l.append(o); });
    i.setAttribute('list', 'f-names'); i.placeholder = label; i.setAttribute('aria-label', label); i.autocomplete = 'off';
    function go() {
      var v = i.value.trim().replace(/\s*(선생님|쌤)$/, ''), hit = all.filter(function (t) { return t.name === v; });
      if (!hit.length && v) hit = all.filter(function (t) { return base(t.name) === base(v); });
      if (hit.length === 1) { pick(hit[0]); return true; }
      return false;
    }
    i.oninput = function () { if (all.some(function (t) { return t.name === i.value; })) go(); };
    i.onkeydown = function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (i.value.trim() && !go()) say('그 이름의 시간표를 찾지 못했어요. 성함이 같은 분은 목록에서 골라 주세요.'); } };
    return [i, l];
  }

  function draw() {
    Array.prototype.forEach.call($('f-mode').children, function (b) { b.setAttribute('aria-pressed', b.value === mode); });
    var form = $('f-form'), out = $('f-out');
    form.textContent = out.textContent = '';
    ({ who: drawWho, meet: drawMeet, swap: drawSwap })[mode](form, out);
  }

  function drawWho(form, out) {
    form.append(row('요일', DAYS.map(function (d) { return button(d, d === day, function () { day = d; draw(); }); })),
      row('교시', periods.map(function (p) { return button(String(p), p === period, function () { period = p; draw(); }); })));
    var k = period + '-' + day, free = all.filter(function (t) { return !t.cells[k]; }), by = {}, order = [];
    env.places.forEach(function (p) { order.push(p.name); });
    free.forEach(function (t) { var p = place(t) || '그 밖'; (by[p] = by[p] || []).push(t); if (order.indexOf(p) < 0) order.push(p); });
    out.append(el('h3', '', when(k) + '에 비는 선생님 ' + free.length + '명'));
    order.forEach(function (p) {
      if (!by[p]) return;
      out.append(el('p', 'note', p), el('div', 'f-list', by[p].map(function (t) {
        // 그날 수업이 몇 시간인지 함께 보여 줌
        var n = periods.filter(function (q) { return t.cells[q + '-' + day]; }).length;
        return el('span', '', [t.name, el('small', '', '이날 ' + n + '시간')]);
      })));
    });
  }

  function drawMeet(form, out) {
    var depts = [];
    all.forEach(function (t) { var p = place(t); if (p && depts.indexOf(p) < 0) depts.push(p); });
    var sel = el('select');
    sel.setAttribute('aria-label', '부서 모두 넣기');
    sel.append(el('option', '', '부서 모두 넣기'));
    sel.firstChild.value = '';
    depts.sort().forEach(function (d) { sel.append(el('option', '', d)); });
    sel.onchange = function () {
      all.forEach(function (t) { if (place(t) === sel.value && team.indexOf(t) < 0) team.push(t); });
      draw();
    };
    form.append(row('', picker('선생님 이름을 넣으세요', function (t) { if (team.indexOf(t) < 0) team.push(t); say(''); draw(); $('f-form').querySelector('input').focus(); }).concat(sel)));
    if (!team.length) { out.append(el('p', 'note', '회의할 선생님을 넣으면 모두 비는 시간을 노란색으로 보여 줘요.')); return; }
    form.append(el('div', 'f-list f-row', team.map(function (t) {
      var b = button(t.name + ' ×', null, function () { team.splice(team.indexOf(t), 1); draw(); });
      b.setAttribute('aria-label', t.name + ' 빼기');
      return b;
    }).concat(button('모두 빼기', null, function () { team = []; draw(); }))));
    var tb = el('table', 'f-grid'), n = 0;
    tb.append(el('tr', '', [el('th', '', '')].concat(DAYS.map(function (d) { return el('th', '', d); }))));
    periods.forEach(function (p) {
      tb.append(el('tr', '', [el('th', '', String(p))].concat(DAYS.map(function (d) {
        var busy = team.filter(function (t) { return t.cells[p + '-' + d]; });
        if (!busy.length) n++;
        var td = el('td', !busy.length ? 'ok' : busy.length === 1 && team.length > 2 ? 'near' : '', !busy.length ? '모두 빔' : busy.length === 1 ? busy[0].name : busy.length + '명 수업');
        td.title = busy.map(function (t) { return t.name; }).join(', ');
        return td;
      }))));
    });
    out.append(el('h3', '', team.length + '명이 모두 비는 시간 ' + n + '개'), tb);
    if (team.length > 2) out.append(el('p', 'note', '연한 노란색은 한 명만 수업이 있는 시간이에요.'));
  }

  // 같은 반을 가르치는 두 선생님이 서로 비는 시간을 맞바꿀 수 있는지 찾음
  function drawSwap(form, out) {
    form.append(row('', picker('수업을 바꿀 선생님', function (t) { who = t.name; slot = ''; say(''); draw(); })));
    var me = all.filter(function (t) { return t.name === who; })[0];
    if (!me) { out.append(el('p', 'note', '선생님을 고르면 바꿀 수업을 고를 수 있어요.')); return; }
    function order(a, b) { return DAYS.indexOf(a.split('-')[1]) - DAYS.indexOf(b.split('-')[1]) || parseInt(a, 10) - parseInt(b, 10); }
    function plain(c) { return c && /^\d-\d+$/.test(c.r || '') && !c.g && !/자율|동아리|진로/.test(c.s); }
    form.append(el('h3', '', me.name + ' 선생님의 바꿀 수업'), el('div', 'f-list', Object.keys(me.cells).sort(order).map(function (k) {
      return button(when(k).replace('요일', '') + ' ' + lesson(me.cells[k]), k === slot, function () { slot = k; draw(); });
    })));
    if (!slot) return;
    var c = me.cells[slot];
    if (plain(c)) {
      var found = [];
      all.forEach(function (t) {
        if (t === me || t.cells[slot]) return;
        Object.keys(t.cells).sort(order).forEach(function (k) {
          var o = t.cells[k];
          if (plain(o) && o.r === c.r && !me.cells[k]) found.push([t, k, o]);
        });
      });
      out.append(el('h3', '', c.r + '반에서 서로 바꿀 수 있는 수업 ' + found.length + '개'));
      if (found.length) out.append(el('ul', 'f-swap', found.map(function (f) {
        return el('li', '', [el('b', '', f[0].name + ' 선생님 ' + when(f[1]) + ' ' + f[2].s), f[2].p ? ' (' + f[2].p + ')' : '',
          el('small', '', when(slot) + '에 ' + f[2].s + ', ' + when(f[1]) + '에 ' + c.s + ' 수업을 하게 돼요.')]);
      })));
      else out.append(el('p', 'note', '한 번에 맞바꿀 수 있는 수업이 없어요. 아래에서 보강할 선생님을 찾아보세요.'));
    } else out.append(el('p', 'note', '여러 반이 함께 듣는 선택과목이나 창체 시간은 맞바꾸기를 찾지 않아요. 보강할 선생님만 보여 줄게요.'));
    var free = all.filter(function (t) { return t !== me && !t.cells[slot]; });
    var same = free.filter(function (t) { return Object.keys(t.cells).some(function (k) { return t.cells[k].s.replace(/[\dA-Z\s]+$/, '') === c.s.replace(/[\dA-Z\s]+$/, ''); }); });
    out.append(el('h3', '', when(slot) + ' 보강할 수 있는 선생님 ' + free.length + '명'));
    if (same.length) out.append(el('p', 'note', '같은 과목'), el('div', 'f-list', same.map(function (t) { return el('span', '', t.name); })));
    out.append(el('p', 'note', same.length ? '다른 과목' : ''), el('div', 'f-list', free.filter(function (t) { return same.indexOf(t) < 0; }).map(function (t) { return el('span', '', t.name); })));
  }

  return { ready: ready, reset: reset };
})();
