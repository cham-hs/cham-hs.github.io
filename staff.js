// 교직원 자리와 시간표. 이름과 내선번호는 여기에 없고, 암호가 맞을 때만 앱스 스크립트에서 받아옵니다.
(function () {
  var TT = (function(){
    var PALETTE = [
      ['#1f6f5c','#e6f2ed'],['#2f5fa7','#e8eef9'],['#b4572a','#fbede5'],['#7a4fa3','#f1eaf7'],
      ['#a1414f','#f8e8ea'],['#3d7a2a','#ebf4e5'],['#9a7412','#faf3df'],['#226d86','#e4f2f6'],
      ['#6b5a46','#f2eee8'],['#c0396b','#fbe7ef'],['#4b5bb0','#eaecf8'],['#5e7d1f','#eff5e0']
    ];
    var FIXED = { '자율':['#6b7280','#f1f2f4'], '동아리':['#6b7280','#f1f2f4'], '진로':['#6b7280','#f1f2f4'] };
    function color(subject){
      if (FIXED[subject]) return FIXED[subject];
      var base = subject.replace(/[AB]$/,'').replace(/\s/g,'');
      var h=0; for (var i=0;i<base.length;i++) h=(h*31+base.charCodeAt(i))>>>0;
      return PALETTE[h % PALETTE.length];
    }
    function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
    // 수업이 있는 요일/교시만 남기기
    function usedDays(st){ return st.days.filter(function(d){ return st.periods.some(function(p){return st.cells[p+'-'+d];}); }); }
    function usedPeriods(st){
      var max=0; st.periods.forEach(function(p){ st.days.forEach(function(d){ if(st.cells[p+'-'+d] && p>max) max=p; }); });
      return st.periods.filter(function(p){ return p<=max; });
    }
    function homeRoom(st){ return st.grade+'-'+st.cls; }
    // 배치도에서 찾을 이름: 컴퓨터실(본관) → 컴퓨터실, 꿈담미술실 → 미술실
    function mapName(v){ return v.replace(/\(.*\)$/,'').replace(/^(공용강의실)\d$/,'$1').replace(/^꿈담(?!강연장)/,''); }
    function subject(c){ return c.s + (c.g ? ' ' + c.g : ''); }
    // 배치도에서 찾을 이름: 컴퓨터실(본관) → 컴퓨터실, 공용강의실1(별) → 공용강의실, 꿈담미술실 → 미술실
    function mapName(v){ return v.replace(/\(.*\)$/,'').replace(/^(공용강의실)\d$/,'$1').replace(/^꿈담(?!강연장)/,''); }
    function badge(v){
      return /위탁/.test(v) ? '<span class="room home">'+esc(v)+'</span>'
        : '<a class="room" target="_blank" rel="noopener" href="map.html?from=t&q='+encodeURIComponent(mapName(v))+'">'+esc(v)+(/^\d-\d+$/.test(v)?' 교실':'')+'</a>';
    }
    function cellHtml(st,c){
      var col=color(c.s);
      return '<div class="cls" style="--c:'+col[0]+';--cb:'+col[1]+'"><div class="s">'+esc(subject(c))+'</div>'+
        (c.p&&c.r?'<div class="t">'+esc(c.r)+'</div>':'')+(c.p||c.r?badge(c.p||c.r):'')+'</div>';
    }
    function todayName(){ return ['일','월','화','수','목','금','토'][new Date().getDay()]; }
    function week(st){
      var days=usedDays(st), pers=usedPeriods(st), td=todayName();
      var h='<div class="tt-scroll"><table class="tt"><thead><tr><th class="per"></th>';
      days.forEach(function(d){ h+='<th class="'+(d===td?'today':'')+'">'+esc(d)+(d===td?' · 오늘':'')+'</th>'; });
      h+='</tr></thead><tbody>';
      pers.forEach(function(p){
        h+='<tr><th class="per">'+p+'교시</th>';
        days.forEach(function(d){ var c=st.cells[p+'-'+d]; h+='<td class="'+(d===td?'today':'')+'">'+(c?cellHtml(st,c):'')+'</td>'; });
        h+='</tr>';
      });
      return h+'</tbody></table></div>';
    }
    function day(st,d){
      var pers=usedPeriods(st), h='<div class="day-list">', any=false;
      pers.forEach(function(p){
        var c=st.cells[p+'-'+d];
        if(!c){ return; }
        any=true;
        h+='<div class="day-item"><div class="p">'+p+'<small>교시</small></div>'+cellHtml(st,c)+'</div>';
      });
      if(!any) h+='<div class="day-item empty"><div class="cls" style="--c:#999">수업이 없습니다.</div></div>';
      return h+'</div>';
    }
    return { subject:subject, week:week, day:day, usedDays:usedDays, usedPeriods:usedPeriods, homeRoom:homeRoom, color:color, todayName:todayName, esc:esc };
  })();

  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'staffPass', held = '', people = [], places = [], tabs = [], now = 0;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  // 암호는 저장하지 않고, 서버가 준 출입증만 저장함. 기억하기를 켜지 않으면 창을 닫을 때 지워짐
  function pass() { try { return sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || ''; } catch (e) { return held; } }
  function keepPass(v, long) {
    held = v;
    try {
      sessionStorage.removeItem(KEY); localStorage.removeItem(KEY);
      if (v) (long ? localStorage : sessionStorage).setItem(KEY, v);
    } catch (e) {}
  }
  function ask(q) {
    return fetch(STAFF_URL, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(q) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function lock(message) {
    $('wait').hidden = $('main').hidden = true;
    $('out').hidden = true;
    $('lock').hidden = false;
    $('lock-msg').textContent = message || '';
  }
  function plain(s) { return String(s).toLowerCase().replace(/\s+/g, ''); }

  function start(code) {
    var b = $('lock-form').querySelector('button');
    b.disabled = true;
    b.textContent = code ? '확인 중' : '들어가기';
    ask(code ? { action: 'seats', code: code } : { action: 'seats', pass: pass() }).then(function (res) {
      if (!res.ok) {
        if (res.needCode && !code) keepPass('');
        return lock(res.message || '');
      }
      if (code) keepPass(res.pass, $('keep').checked);
      $('code').value = '';
      $('wait').hidden = $('lock').hidden = true;
      $('main').hidden = $('out').hidden = false;
      build(res);
    }).catch(function () {
      if (code) return lock('연결하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
      $('wait').hidden = false;
      $('wait').textContent = '자리 배치도를 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.';
    }).then(function () { b.disabled = false; b.textContent = '들어가기'; });
  }

  function build(res) {
    people = res.seats.map(function (r) {
      return { place: r[0].trim(), row: r[1].trim(), col: r[2].trim(), name: r[3].trim(), role: r[4].trim(), ext: r[5].trim() };
    });
    tabs = [];
    places = res.places.map(function (r) { return { name: r[0].trim(), tab: r[1].trim() || r[0].trim(), where: r[2].trim(), note: r[3].trim() }; });
    // 장소 탭에 없는 곳이 자리 탭에 있으면 그대로 추가
    people.forEach(function (p) {
      if (!places.some(function (x) { return x.name === p.place; })) places.push({ name: p.place, tab: p.place, where: '', note: '' });
    });
    places.forEach(function (p) { if (tabs.indexOf(p.tab) < 0) tabs.push(p.tab); });
    $('tabs').textContent = '';
    tabs.forEach(function (t, i) {
      var b = el('button', '', t);
      b.type = 'button';
      b.onclick = function () { $('found').textContent = ''; draw(i); };
      $('tabs').append(b);
    });
    draw(0);
    if (res.plan) nowText(res.plan.term, res.plan.count);
    $('upload').hidden = !res.plan;
    if (mine()) table(mine(), '', function () {});
    Free.ready({ people: people, places: places, ask: function (q) { q.pass = pass(); return ask(q).then(function (r) { if (r.needCode) { keepPass(''); lock('시간이 지나 암호를 다시 확인해야 해요.'); throw new Error(''); } return r; }); } });
  }

  function placeOf(p) { return places.filter(function (x) { return x.name === p.place; })[0]; }
  function range(s) { var m = s.match(/^(\d+)\s*(?:[-~]\s*(\d+))?$/); return m ? [Number(m[1]), Number(m[2] || m[1])] : null; }

  function draw(i, target) {
    now = i;
    Array.prototype.forEach.call($('tabs').children, function (b, k) { b.setAttribute('aria-pressed', k === i); });
    var view = $('view'), mark = null;
    view.textContent = '';
    places.filter(function (x) { return x.tab === tabs[i]; }).forEach(function (pl) {
      var mine = people.filter(function (p) { return p.place === pl.name; });
      var box = el('section', 'card place'), h = el('h2', '', pl.name);
      if (pl.where) h.append(el('small', '', pl.where));
      box.append(h);
      if (pl.note) box.append(el('p', 'note', pl.note));
      var seated = mine.filter(function (p) { return range(p.row) && range(p.col); });
      var listed = mine.filter(function (p) { return seated.indexOf(p) < 0 && p.name; });
      if (seated.length) {
        var maxR = 0, maxC = 0, useR = {}, useC = {};
        seated.forEach(function (p) {
          var r = range(p.row), c = range(p.col);
          maxR = Math.max(maxR, r[1]); maxC = Math.max(maxC, c[1]);
          if (p.role !== '시설') useR[r[0]] = 1;
          for (var k = c[0]; k <= c[1]; k++) useC[k] = 1;
        });
        var g = el('div', 'grid'), cols = [], rows = [], n = 0, k;
        for (k = 1; k <= maxC; k++) { cols.push(useC[k] ? 'minmax(76px, 1fr)' : '18px'); if (useC[k]) n++; }
        for (k = 1; k <= maxR; k++) rows.push(useR[k] ? 'minmax(78px, auto)' : '18px');
        g.style.gridTemplateColumns = cols.join(' ');
        g.style.gridTemplateRows = rows.join(' ');
        seated.forEach(function (p) {
          var r = range(p.row), c = range(p.col), e;
          if (p.role === '시설') e = el('div', 'thing', p.name);
          else {
            e = el(p.name ? 'button' : 'div', 'seat' + (p.name ? '' : ' empty'));
            e.append(el('i', '', p.ext));
            if (p.name) {
              e.type = 'button';
              e.append(el('strong', '', p.name), el('em', '', p.role));
              e.onclick = function () { say([p], p); };
            }
          }
          e.style.gridArea = r[0] + ' / ' + c[0] + ' / ' + (r[1] + 1) + ' / ' + (c[1] + 1);
          if (p === target) { e.classList.add('on'); mark = e; }
          g.append(e);
        });
        var sc = el('div', 'scroll');
        sc.append(g);
        box.append(sc);
      }
      if (listed.length) {
        var ul = el('ul', 'rows');
        listed.forEach(function (p) {
          var li = el('li'), b = el('button');
          b.type = 'button';
          b.append(el('strong', '', p.name), el('em', '', p.role), el('span', '', p.ext));
          b.onclick = function () { say([p], p); };
          if (p === target) { b.classList.add('on'); mark = b; }
          li.append(b);
          ul.append(li);
        });
        box.append(ul);
      }
      view.append(box);
    });
    if (mark) {
      var s = mark.closest('.scroll');
      if (s) s.scrollLeft = mark.offsetLeft - s.offsetLeft + mark.offsetWidth / 2 - s.clientWidth / 2;
    }
  }

  function label(p) { return p.name + ' (' + p.place + ')'; }

  function say(hits, p) {
    var out = $('found'), pl = placeOf(p);
    out.textContent = '';
    if (hits.length > 1) {
      out.append(el('p', 'msg', hits.length + '건이 있어요. 누르면 자리가 표시돼요.'));
      var box = el('div', 'picks');
      hits.forEach(function (h) {
        var b = el('button', '', label(h));
        b.type = 'button';
        b.setAttribute('aria-pressed', h === p);
        b.onclick = function () { say(hits, h); };
        box.append(b);
      });
      out.append(box);
    }
    var d = el('div', 'hit'), dl = el('dl');
    d.append(el('b', '', p.name), ' ', el('span', '', /^\d-\d+$/.test(p.role) ? p.role + ' 담임' : p.role));
    function item(cls, t, v) { var x = el('div', cls); x.append(el('dt', '', t), el('dd', '', v)); dl.append(x); }
    item('where', '자리', p.place + (pl.where ? ' (' + pl.where + ')' : ''));
    if (p.ext) item('', /^070/.test(p.ext) ? '전화' : '내선', p.ext);
    d.append(dl);
    if (TEACHING.test(pl.tab)) d.append(seeButton(p.name, /^\d-\d+$/.test(p.role) ? p.role : ''));
    out.append(d);
    if (!cur || cur.asked !== p.name) closeTable();
    draw(tabs.indexOf(pl.tab), p);
  }

  /* ---------- 교사 시간표 ---------- */
  var TEACHING = /학년부|교무실|생활지도부|특별실/;
  var MINE = 'myTeacher', cur = null, mode = window.innerWidth > 820 ? 'week' : 'day', selDay = null, asked = 0;

  function mine(v) {
    try {
      if (v === undefined) return localStorage.getItem(MINE) || '';
      if (v) localStorage.setItem(MINE, v); else localStorage.removeItem(MINE);
    } catch (e) { return ''; }
  }

  function seeButton(name, home) {
    var b = el('button', 'see', '시간표 보기');
    b.type = 'button';
    b.onclick = function () {
      b.disabled = true;
      b.textContent = '불러오는 중';
      table(name, home, function (message) {
        b.disabled = false;
        b.textContent = '시간표 보기';
        if (message) { if (b.nextSibling) b.nextSibling.remove(); b.after(el('p', 'msg', message)); }
      });
    };
    return b;
  }

  function table(name, home, done) {
    var n = ++asked;
    ask({ action: 'timetable', name: name, home: home, pass: pass() }).then(function (res) {
      if (n !== asked) return;
      if (res.needCode) { keepPass(''); return lock('시간이 지나 암호를 다시 확인해야 해요.'); }
      done(res.ok ? '' : res.message || '시간표를 볼 수 없어요. 새로고침해 주세요.');
      if (!res.ok) return;
      cur = { asked: name, name: res.name, home: res.home, hours: res.hours,
        st: { days: ['월', '화', '수', '목', '금', '토'], periods: [1, 2, 3, 4, 5, 6, 7, 8, 9], cells: res.cells } };
      $('tt-note').textContent = res.term + ' 시간표예요. 교실 이름을 누르면 위치가 나와요.';
      $('mine').checked = mine() === res.name;
      var days = TT.usedDays(cur.st), td = TT.todayName();
      selDay = days.indexOf(td) >= 0 ? td : days[0];
      $('tt').hidden = false;
      render();
    }).catch(function () {
      if (n === asked) done('시간표를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    });
  }

  function closeTable() { cur = null; asked++; $('tt').hidden = true; }

  function render() {
    var st = cur.st, td = TT.todayName();
    $('tt-name').textContent = cur.name + ' 선생님 ';
    $('tt-name').append(el('small', '', (cur.home ? cur.home + ' 담임, ' : '') + '주 ' + cur.hours + '시간'));
    $('v-day').setAttribute('aria-pressed', mode === 'day');
    $('v-week').setAttribute('aria-pressed', mode === 'week');
    $('tt-days').hidden = mode !== 'day';
    $('tt-days').textContent = '';
    TT.usedDays(st).forEach(function (d) {
      var b = el('button', '', d + (d === td ? ' (오늘)' : ''));
      b.type = 'button';
      b.setAttribute('aria-pressed', d === selDay);
      b.onclick = function () { selDay = d; render(); };
      $('tt-days').append(b);
    });
    $('tt-view').innerHTML = mode === 'day' ? TT.day(st, selDay) : TT.week(st);
  }

  $('v-day').onclick = function () { mode = 'day'; render(); };
  $('v-week').onclick = function () { mode = 'week'; render(); };
  $('tt-close').onclick = closeTable;
  $('mine').onchange = function () { mine(this.checked ? cur.name : ''); };
  $('tt-image').onclick = function () {
    var st = cur.st, cells = {};
    Object.keys(st.cells).forEach(function (k) {
      var c = st.cells[k];
      cells[k] = [{ subject: TT.subject(c), base: c.s, info: [c.r, c.p] }];
    });
    TimetableImage.open({ title: cur.name, sub: '선생님 시간표', days: TT.usedDays(st), periods: TT.usedPeriods(st), cells: cells, color: TT.color, file: cur.name + ' 시간표' });
  };

  /* ---------- 엑셀 올리기 (관리 암호로 들어온 선생님에게만 보임) ---------- */
  var plan = null;
  function nowText(term, count) {
    $('up-now').textContent = count ? '지금 등록된 시간표: ' + term + ', 선생님 ' + count + '명' : '아직 등록된 교사 시간표가 없어요. 전체교사 시간표 엑셀을 골라 주세요.';
  }
  function loadExcel() {
    if (window.XLSX) return Promise.resolve();
    return new Promise(function (ok, no) {
      var x = document.createElement('script');
      x.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      x.onload = ok;
      x.onerror = function () { no(new Error('엑셀을 읽는 도구를 내려받지 못했어요. 인터넷 연결을 확인해 주세요.')); };
      document.head.append(x);
    });
  }
  $('up-file').onchange = function () {
    var file = this.files[0];
    plan = null;
    $('up-save').hidden = true;
    $('up-warn').textContent = '';
    if (!file) return;
    $('up-msg').textContent = '엑셀을 읽고 있어요.';
    Promise.all([file.arrayBuffer(), loadExcel()]).then(function (v) {
      plan = TeacherSheet.read(v[0]);
      var n = plan.teachers.reduce(function (a, t) { return a + Object.keys(t.cells).length; }, 0);
      $('up-msg').textContent = (plan.term || '학기 표시 없음') + ', 선생님 ' + plan.teachers.length + '명, 수업 ' + n + '개를 읽었어요.' +
        (plan.warnings.length ? ' 아래 내용을 확인해 주세요.' : ' 시수도 모두 맞아요.');
      plan.warnings.slice(0, 20).forEach(function (w) { $('up-warn').append(el('li', '', w)); });
      $('up-save').hidden = false;
    }).catch(function (e) { $('up-msg').textContent = e.message; });
  };
  $('up-save').onclick = function () {
    var b = this;
    b.disabled = true;
    $('up-msg').textContent = '저장하고 있어요.';
    ask({ action: 'save', term: plan.term, teachers: plan.teachers, pass: pass() }).then(function (r) {
      if (!r.ok) throw new Error(r.message || '암호로 다시 들어와 주세요.');
      b.hidden = true;
      $('up-file').value = '';
      $('up-warn').textContent = '';
      Free.reset();
      $('up-msg').textContent = '바뀌었어요. 이제 이름을 검색하면 새 시간표가 나와요.';
      nowText(r.term, r.count);
      closeTable();
    }).catch(function (e) { $('up-msg').textContent = '저장하지 못했어요. ' + e.message; })
      .then(function () { b.disabled = false; });
  };
  function search(text) {
    var q = plain(text).replace(/(선생님|쌤|담임)$/, '');
    if (!q) { $('found').textContent = ''; draw(now); return; }
    // "2학년 9반", "2-9반"을 모두 2-9로 읽음
    var m = q.match(/^([1-3])(?:학년|-)(\d{1,2})(?:반)?$/);
    if (m) q = m[1] + '-' + Number(m[2]);
    var g = q.match(/^([1-3])학년부?장$/) || q.match(/^([1-3])학년부?학년부장$/);
    var all = people.filter(function (p) { return p.name && p.role !== '시설'; });
    var hits = g ? all.filter(function (p) { return p.place === g[1] + '학년부' && p.role === '학년부장'; }) : m ? all.filter(function (p) { return plain(p.role) === q; }) : all.filter(function (p) {
      return [p.name, p.role, p.ext, p.place].some(function (v) { return plain(v).indexOf(q) >= 0; });
    });
    var exact = hits.filter(function (p) { return plain(p.name) === q || plain(p.role) === q; });
    if (exact.length) hits = exact;
    if (hits.length) return say(hits, hits[0]);
    $('found').textContent = '';
    $('found').append(el('p', 'msg', '자리에서 찾지 못했어요. 이름의 일부나 2-9처럼 담임 반, 내선번호로 찾아보세요.'));
    // 자리 배치도에 없는 선생님(강사 등)도 시간표는 볼 수 있게 함
    if (/^[가-힣()]{2,}$/.test(q)) $('found').append(seeButton(q, ''));
    closeTable();
    draw(now);
  }

  $('find').onsubmit = function (e) { e.preventDefault(); $('q').blur(); search($('q').value); };
  $('lock-form').onsubmit = function (e) { e.preventDefault(); $('lock-msg').textContent = ''; start($('code').value.trim()); };
  $('out').onclick = function () { keepPass(''); mine(''); location.reload(); };
  if (pass()) start(); else lock();
})();
