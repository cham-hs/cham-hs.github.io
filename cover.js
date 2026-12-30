// 문서 표지 도우미. 고른 표지에 필요한 칸만 보여 주고, 적는 대로 미리보기를 그립니다.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'cover', SCHOOL = '충암고등학교';
  var now = new Date(), Y = now.getMonth() < 2 ? now.getFullYear() - 1 : now.getFullYear();
  var today = now.getFullYear() + '. ' + (now.getMonth() + 1) + '. ' + now.getDate() + '.';

  // 입력 칸. h: 반쪽 너비, area: 여러 줄, pick: 고르기, check: 켜고 끄기
  var F = {
    year: { t: '학년도', v: String(Y), h: 1 }, term: { t: '학기', v: now.getMonth() >= 2 && now.getMonth() < 7 ? '1학기' : '2학기', h: 1, pick: ['1학기', '2학기', ''] },
    grade: { t: '학년', v: '', h: 1, ph: '2' }, cls: { t: '반', v: '', h: 1, ph: '9', note: '여러 반: 1-13 또는 1, 3, 5' },
    head: { t: '문서 이름', v: '수행평가' }, subjects: { t: '과목', v: '', ph: '통합과학1', note: '쉼표로 나누면 과목마다 한 장씩 나와요.' },
    two: { t: '한 장에 2개씩', v: false, check: 1 },
    doc: { t: '가정통신문 이름', v: '', ph: '수학여행 참가 동의서' }, teacher: { t: '선생님 이름', v: '', h: 1 }, dept: { t: '제출 부서', v: '', h: 1, ph: '2학년부' },
    date: { t: '날짜', v: today, h: 1 }, total: { t: '배부 인원', v: '', h: 1 }, done: { t: '회수 인원', v: '', h: 1 },
    left: { t: '미제출 번호', v: '', ph: '3번, 11번' }, memo: { t: '비고', v: '' },
    subject: { t: '과목', v: '', h: 1, ph: '정보' }, area: { t: '평가 영역', v: '', h: 1, ph: '코딩 테스트' }, day: { t: '평가일', v: '', h: 1 }, point: { t: '배점', v: '', h: 1, ph: '20점' },
    all: { t: '재적 인원', v: '', h: 1 }, took: { t: '응시 인원', v: '', h: 1 }, absent: { t: '미응시', v: '', ph: '11번 (병결)' },
    items: { t: '묶음 순서', v: '평가 계획 및 채점 기준표 / 1\n점수 일람표 / 1\n학생 결과물 (번호순)', area: 4, note: '한 줄에 하나씩, 부수는 / 뒤에 적어요.' },
    what: { t: '문서 이름', v: '수행평가' }, people: { t: '인원', v: '', h: 1, ph: '28' },
    title: { t: '제목', v: '', area: 2, ph: '서울희망교실\n운영 보고서' }, sub: { t: '작은 제목', v: '' }, by: { t: '작성자', v: '', h: 1 },
    spines: { t: '파일 이름', v: '상담 기록\n가정통신문\n수행평가\n학급 운영', area: 5, note: '한 줄에 하나씩' }, width: { t: '옆면 너비 (mm)', v: '35', h: 1 },
    label: { t: '봉투 이름', v: '2학기 정기시험 답안지' }, sat: { t: '응시', v: '', h: 1 }, miss: { t: '결시', v: '', h: 1 },
    sign: { t: '결재란 넣기', v: false, check: 1 }, signs: { t: '결재란 이름', v: '담당, 부장, 교감', when: 'sign', note: '쉼표로 나눠요.' }
  };
  var many = '인원 칸을 비워 두면 인쇄한 뒤 손으로 적을 수 있어요.';
  var KINDS = [
    { id: 'high', name: '묶음 표지 (큰)', about: '수행평가 묶음 위에 붙이는 학교 양식이에요.', f: ['year', 'term', 'head', 'grade', 'cls', 'subjects'], wide: 1 },
    { id: 'low', name: '묶음 표지 (낮은)', about: '수행평가 묶음 위에 붙이는 학교 양식이에요.', f: ['year', 'term', 'head', 'grade', 'cls', 'subjects', 'two'], wide: 1 },
    { id: 'letter', name: '가정통신문 회수', about: '동의서나 신청서를 모아 제출할 때 써요. ' + many, f: ['year', 'term', 'doc', 'grade', 'cls', 'teacher', 'dept', 'date', 'total', 'done', 'left', 'memo', 'sign', 'signs'] },
    { id: 'task', name: '수행평가 제출', about: '결과물을 모아 최종 제출할 때 써요. ' + many, f: ['year', 'term', 'subject', 'area', 'grade', 'cls', 'teacher', 'day', 'point', 'all', 'took', 'absent', 'items', 'sign', 'signs'] },
    { id: 'divide', name: '반별 구분지', about: '여러 반 자료 사이에 끼워요.', f: ['year', 'what', 'grade', 'cls', 'subject', 'people', 'teacher'] },
    { id: 'report', name: '보고서', about: '계획서나 운영 보고서 앞에 써요.', f: ['year', 'title', 'sub', 'date', 'by', 'sign', 'signs'] },
    { id: 'spine', name: '파일 옆면', about: '잘라서 파일 옆면에 붙여요.', f: ['year', 'width', 'spines'] },
    { id: 'label', name: '봉투 라벨', about: 'A4 한 장에 네 개씩 나와요. 잘라서 봉투에 붙여요.', f: ['label', 'grade', 'cls', 'subject', 'sat', 'miss'] }
  ];
  var val = {}, kind = 'high', later;
  Object.keys(F).forEach(function (k) { val[k] = F[k].v; });

  function el(tag, c, kids) {
    var e = document.createElement(tag);
    if (c) e.className = c;
    if (kids != null) e.append.apply(e, [].concat(kids));
    return e;
  }
  // 반마다 다른 값. 여러 반을 한꺼번에 뽑을 때 한 반의 값이 모든 반에 찍히지 않게 비워 둠
  var EACH = ['total', 'done', 'left', 'all', 'took', 'absent', 'people', 'sat', 'miss'], several = false;
  function v(k) { return several && EACH.indexOf(k) >= 0 ? '' : String(val[k]).trim(); }
  function split(t) { return t.split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
  function lines(k) { return String(val[k]).split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }
  function find(id) { return KINDS.filter(function (x) { return x.id === id; })[0]; }

  // '1-3, 5' → 1, 2, 3, 5. 숫자가 아니면 적은 글 그대로 한 장
  function classes() {
    var t = v('cls').replace(/반/g, function (m, i, s) { return /^\s*[\d\s,~-]*$/.test(s.replace(/반/g, '')) ? '' : m; });
    if (!t) return [''];
    if (!/^[\d\s,~-]+$/.test(t)) return [t];
    var out = [];
    split(t).forEach(function (p) {
      var m = p.match(/^(\d+)\s*[-~]\s*(\d+)$/);
      if (!m) return out.push(p);
      for (var i = Number(m[1]); i <= Number(m[2]) && out.length < 40; i++) out.push(String(i));
    });
    return out.length ? out : [''];
  }
  function grade() { return v('grade').replace(/학년$/, ''); }
  function full(c) { return ((grade() ? grade() + '학년 ' : '') + (/^\d+$/.test(c) ? c + '반' : c)).trim(); }
  function dash(c) { return /^\d+$/.test(c) ? (grade() ? grade() + '-' : '') + c : c || (grade() ? grade() + '학년' : ''); }
  function year() { return v('year') ? v('year').replace(/학년도$/, '') + '학년도' : ''; }
  function unit(k) { var t = v(k); return /^\d+$/.test(t) ? t + '명' : t; }
  function join(list, by) { return list.filter(Boolean).join(by == null ? ' ' : by); }
  function one(c, t) { return el('div', 'one ' + c, t); }

  // rows: [[머리, 값, 머리, 값], ...]. 두 칸짜리 줄은 끝까지 넓힘
  function table(rows, c) {
    var t = el('table', c), g = el('colgroup');
    [18, 32, 18, 32].forEach(function (w) { var k = el('col'); k.style.width = w + '%'; g.append(k); });
    t.append(g);
    rows.forEach(function (r) {
      t.append(el('tr', '', r.map(function (x, i) { var d = el(i % 2 ? 'td' : 'th', '', x); if (r.length === 2 && i) d.colSpan = 3; return d; })));
    });
    return t;
  }
  function signs() {
    var n = val.sign ? split(v('signs')) : [];
    return n.length ? [el('table', 'ok', [el('tr', '', n.map(function (x) { return el('th', '', x); })), el('tr', '', n.map(function () { return el('td'); }))])] : [];
  }
  function person() { return v('teacher') + (v('teacher') ? ' ' : '') + '(인)'; }
  function chunk(a, n) { var o = []; for (var i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; }

  var DRAW = {
    high: function (cs) { return pack(cs, 'high'); },
    low: function (cs) { return pack(cs, 'low'); },
    letter: function (cs) {
      return cs.map(function (c) {
        var a = v('total'), b = v('done'), rest = /^\d+$/.test(a) && /^\d+$/.test(b) ? String(a - b) : '';
        var num = el('table', 'num', [el('tr', '', ['배부', '회수', '미회수'].map(function (x) { return el('th', '', x); })), el('tr', '', [a, b, rest].map(function (x) { return el('td', '', x); }))]);
        return el('div', 'paper c', signs().concat([one('yr', join([year(), v('term')])), el('h3', 'one', '가정통신문 회수 결과'), el('h4', '', v('doc')),
          table([['학년 반', full(c), '담임', person()], ['제출 부서', v('dept'), '제출일', v('date')]]), num, table([['미제출 번호', v('left')], ['비고', v('memo')]], 'tall'), el('div', 'sch', SCHOOL)]));
      });
    },
    task: function (cs) {
      return cs.map(function (c) {
        var t = el('table', '', [el('tr', '', ['순서', '자료', '부수', '확인'].map(function (x, i) { var d = el('th', '', x); d.style.width = [14, 54, 16, 16][i] + '%'; return d; }))].concat(lines('items').map(function (l, i) {
          var p = l.match(/^(.*?)\s*\/\s*([^/]*)$/) || [0, l, ''];
          return el('tr', '', [String(i + 1), p[1], p[2], '□'].map(function (x) { return el('td', '', x); }));
        })));
        return el('div', 'paper c', signs().concat([one('yr', join([year(), v('term')])), el('h3', 'one', '수행평가 결과물'), el('h4', '', join([v('subject'), v('area')], ' / ')),
          table([['학년 반', full(c), '담당 교사', person()], ['평가일', v('day'), '배점', v('point')], ['재적', unit('all'), '응시', unit('took')], ['미응시', v('absent')]]), t, el('div', 'sch', SCHOOL)]));
      });
    },
    divide: function (cs) {
      return cs.map(function (c) {
        return el('div', 'paper c div', [one('yr', join([join([year(), v('what')]), v('subject')], ' / ')), el('div', 'big', dash(c)), el('div', 'n', unit('people')), el('hr'), one('w', v('teacher') ? '담당 ' + v('teacher') : '')]);
      });
    },
    report: function () {
      var h = el('h3', '', lines('title').map(function (l) { return one('', l); }));
      return [el('div', 'paper c rep', signs().concat([one('yr', year()), h, el('div', 'sub', v('sub')), el('hr'), el('div', 'date', v('date')), el('div', 'by', v('by')), el('div', 'sch', SCHOOL)]))];
    },
    spine: function () {
      var w = Math.min(90, Math.max(12, Number(v('width')) || 35));
      return chunk(lines('spines'), Math.floor(190 / w)).map(function (list) {
        return el('div', 'paper spine', list.map(function (n) {
          var b = el('b', '', n), s = el('div', 'sp', [el('i', '', v('year')), b, el('u', '', ['충암', el('br'), '고등학교'])]);
          s.style.width = w + 'mm';
          // 1pt = 0.353mm. 너비의 60%와 길이 215mm 중 작은 쪽에 맞춤
          b.style.fontSize = Math.min(w * .6, 215 / (n.length * 1.06), 24) / .353 + 'pt';
          return s;
        }));
      });
    },
    label: function (cs) {
      function gap(k, u) { return v(k) ? unit(k) : '\u00a0\u00a0\u00a0\u00a0\u00a0' + u; }
      return chunk(cs, 4).map(function (list) {
        return el('div', 'paper lab', list.map(function (c) {
          return el('div', 'lb', [one('t', v('label')), el('b', 'one', dash(c)), one('t2', v('subject') ? '과목 ' + v('subject') : ''), one('t2', '응시 ' + gap('sat', '명') + '\u2003결시 ' + gap('miss', '명')), one('t2', '감독\u2003\u2003\u2003(인)\u2003확인\u2003\u2003\u2003(인)')]);
        }));
      });
    }
  };
  // 학교 양식: A4 가로, 왼쪽 34mm 위 35mm 에 229.3mm 너비의 네모 칸
  function pack(cs, size) {
    var list = [], subs = split(v('subjects'));
    (subs.length ? subs : ['']).forEach(function (s) { cs.forEach(function (c) { list.push([s, c]); }); });
    var two = size === 'low' && val.two;
    return chunk(list, two ? 2 : 1).map(function (p) {
      return el('div', 'paper wide pack', p.map(function (x, i) {
        var b = el('div', 'box ' + size, [one('a', join([year(), v('head')])), one('b', join([full(x[1]), v('term')])), one('b', x[0])]);
        b.style.top = (two ? 14 + i * 95 : 35) + 'mm';
        return b;
      }));
    });
  }

  // 한 줄로 넣을 글이 넘치면 글자를 줄임
  function shrink(box) {
    Array.prototype.forEach.call(box.querySelectorAll('.one, .big'), function (e) {
      var size = parseFloat(getComputedStyle(e).fontSize), n = 0;
      while (e.scrollWidth > e.clientWidth + 1 && n++ < 40) e.style.fontSize = (size *= .95) + 'px';
    });
  }
  function scale(w, max, tall) {
    var p = w.firstChild, z = Math.min(1, max / p.offsetWidth, (tall || 1e9) / p.offsetHeight);
    p.style.transform = 'scale(' + z + ')';
    w.style.width = p.offsetWidth * z + (tall ? 0 : 2) + 'px';
    w.style.height = p.offsetHeight * z + (tall ? 0 : 2) + 'px';
  }

  var pageRule = el('style');
  document.head.append(pageRule);
  function draw() {
    var K = find(kind), box = $('papers'), cs = classes(), list;
    several = cs.length > 1;
    list = DRAW[kind](cs);
    box.textContent = '';
    list.forEach(function (p) { box.append(el('div', 'wrap', p)); });
    shrink(box);
    fit();
    pageRule.textContent = '@page { size: A4 ' + (K.wide ? 'landscape' : 'portrait') + '; margin: 0; }';
    $('count').textContent = list.length > 1 ? '모두 ' + list.length + '장이 나와요.' + (several && K.f.some(function (k) { return EACH.indexOf(k) >= 0 && String(val[k]).trim(); }) ? ' 인원과 번호는 반마다 달라서 빈칸으로 뒀어요.' : '') : list.length ? '한 장이 나와요.' : '넣은 내용이 없어요.';
    $('go').disabled = !list.length;
    clearTimeout(later);
    later = setTimeout(minis, 250);
    save();
  }
  function fit() { Array.prototype.forEach.call($('papers').children, function (w) { scale(w, $('papers').clientWidth - 2); }); }
  window.addEventListener('resize', fit);

  // 작은 그림에는 빈칸 대신 보기 글을 넣어 모양이 보이게 함
  function minis() {
    var real = val;
    val = {};
    Object.keys(real).forEach(function (k) { val[k] = real[k] === '' && F[k].ph ? F[k].ph : real[k]; });
    KINDS.forEach(function (K, i) {
      var m = $('kinds').children[i].firstChild, p = DRAW[K.id](classes().slice(0, 4))[0];
      m.textContent = '';
      if (!p) return;
      var w = el('div', '', p);
      m.append(w);
      shrink(w);
      scale(w, m.clientWidth - 10, 106);
    });
    val = real;
  }

  function choose(id) {
    kind = id;
    var K = find(id), box = $('fields');
    Array.prototype.forEach.call($('kinds').children, function (b) { b.setAttribute('aria-pressed', b.value === id); });
    $('kind').textContent = K.name;
    $('about').textContent = K.about;
    box.textContent = '';
    K.f.forEach(function (k) {
      var f = F[k], i, l;
      if (f.when && !val[f.when]) return;
      if (f.check) {
        i = el('input'); i.type = 'checkbox'; i.checked = !!val[k];
        i.onchange = function () { val[k] = i.checked; if (k === 'sign') choose(id); else draw(); };
        l = el('label', 'keep', [i, ' ' + f.t]);
      } else {
        i = el(f.area ? 'textarea' : f.pick ? 'select' : 'input');
        if (f.area) i.rows = f.area;
        else if (f.pick) f.pick.forEach(function (o) { var x = el('option', '', o || '넣지 않음'); x.value = o; i.append(x); });
        else { i.type = 'text'; i.autocomplete = 'off'; }
        if (f.ph) i.placeholder = f.ph;
        i.value = val[k];
        i.oninput = function () { val[k] = i.value; draw(); };
        l = el('label', 'r-f' + (f.h ? ' half' : ''), [f.t, i]);
        if (f.note) l.append(el('small', '', f.note));
      }
      i.id = 'f-' + k;
      box.append(l);
    });
    draw();
  }

  // 기억하기를 켜지 않으면 이 창을 닫을 때 지워짐
  function save() {
    var keep = $('keep').checked;
    try {
      (keep ? sessionStorage : localStorage).removeItem(KEY);
      (keep ? localStorage : sessionStorage).setItem(KEY, JSON.stringify({ kind: kind, val: val }));
    } catch (e) {}
  }
  function load() {
    try {
      var kept = localStorage.getItem(KEY), d = JSON.parse(kept || sessionStorage.getItem(KEY));
      $('keep').checked = !!kept;
      if (d && find(d.kind)) { kind = d.kind; Object.keys(F).forEach(function (k) { if (d.val && typeof d.val[k] === typeof val[k]) val[k] = d.val[k]; }); val.date = today; }
      // 명렬표 도우미의 체크 결과에서 넘어온 경우
      var from = JSON.parse(sessionStorage.getItem('cover-from'));
      sessionStorage.removeItem('cover-from');
      if (from) { kind = 'letter'; ['doc', 'grade', 'cls', 'total', 'done', 'left'].forEach(function (k) { val[k] = String(from[k] || ''); }); }
    } catch (e) {}
  }
  $('keep').onchange = save;
  $('go').onclick = function () { window.print(); };
  $('reset').onclick = function () {
    if (!confirm('적은 내용을 모두 지우고 처음 상태로 돌릴까요?')) return;
    Object.keys(F).forEach(function (k) { val[k] = F[k].v; });
    choose(kind);
  };

  KINDS.forEach(function (K) {
    var m = el('span', 'c-mini'), b = el('button', '', [m, K.name]);
    b.type = 'button'; b.value = K.id;
    m.setAttribute('aria-hidden', 'true');
    b.onclick = function () { choose(K.id); };
    $('kinds').append(b);
  });
  load();
  choose(kind);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
})();
