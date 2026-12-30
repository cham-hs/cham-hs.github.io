// 명렬표 도우미. 명단은 이 기기 안에서만 다루고 어디로도 보내지 않습니다.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'roster', XLSX_JS = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
    EXCEL_JS = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
  // 학교 명렬표 양식의 칸 너비 (학년, 반, 번호, 성명, 비고)
  var FORM = [7.2, 7.2, 7.2, 14.2, 28.6];
  var FORMS = [
    { id: 'basic', name: '기본', desc: '학교 양식 그대로' },
    { id: 'check', name: '체크', desc: '회수, 준비물 확인' },
    { id: 'date', name: '날짜', desc: '한 달 조회, 점검' },
    { id: 'sign', name: '서명', desc: '배부, 이수 확인' },
    { id: 'memo', name: '메모', desc: '상담, 관찰 기록' },
    { id: 'done', name: '체크 결과', desc: '화면에서 체크한 내용' }
  ];
  var rows = [], cls = '', form = 'basic', lists = [], cur = 0, tab = 'print', picks = [];

  function el(tag, c, text) {
    var e = document.createElement(tag);
    if (c) e.className = c;
    if (text != null) e.textContent = text;
    return e;
  }
  function button(text, on, click) {
    var b = el('button', '', text);
    b.type = 'button';
    if (on != null) b.setAttribute('aria-pressed', on);
    b.onclick = click;
    return b;
  }
  function script(src, name) {
    if (window[name]) return Promise.resolve();
    return new Promise(function (ok, no) {
      var s = el('script');
      s.src = src; s.onload = ok;
      s.onerror = function () { s.remove(); no(new Error('엑셀 도구를 내려받지 못했어요. 인터넷 연결을 확인해 주세요.')); };
      document.head.append(s);
    });
  }

  /* ---------- 명단 읽기 ---------- */
  function clean(v) { return String(v == null ? '' : v).replace(/[\s\u00a0]+/g, ' ').trim(); }
  function digits(v) { var m = clean(v).match(/\d+/); return m ? String(Number(m[0])) : ''; }
  function split(id) { return /^\d{5}$/.test(id) ? [id[0], String(Number(id.slice(1, 3))), String(Number(id.slice(3)))] : null; }

  // 칸으로 나뉜 표에서 학년, 반, 번호, 이름을 찾음. 머리글이 없으면 이름 앞의 숫자로 짐작함
  function read(table) {
    var head = -1, at = {};
    table.slice(0, 15).some(function (r, i) {
      var t = r.map(function (v) { return clean(v).replace(/\s/g, ''); }), n = -1;
      t.forEach(function (v, k) { if (n < 0 && /^(성명|이름|학생명|학생이름|학생성명)$/.test(v)) n = k; });
      if (n < 0) return false;
      head = i;
      at = { name: n, no: t.indexOf('번호'), grade: t.indexOf('학년'), cls: t.indexOf('반'), id: t.indexOf('학번') };
      return true;
    });
    var out = [], g = '', c = '';
    table.slice(head + 1).forEach(function (r) {
      var s = { g: '', c: '', n: '', name: '' }, id;
      r = r.map(clean);
      if (head >= 0) {
        s.name = r[at.name] || '';
        // 합쳐진 칸처럼 비어 있으면 윗줄의 학년과 반을 이어 씀
        if (at.grade >= 0) s.g = g = digits(r[at.grade]) || g;
        if (at.cls >= 0) s.c = c = digits(r[at.cls]) || c;
        if (at.no >= 0) s.n = digits(r[at.no]);
        id = at.id >= 0 && split(digits(r[at.id]));
      } else {
        if (r.filter(Boolean).length === 1) {
          var m = r.filter(Boolean)[0].match(/^((?:\d+[\s.,번)-]*)*)(.*)$/);
          r = (m[1].match(/\d+/g) || []).concat(m[2]);
        }
        var k = 0, nums = [];
        while (k < r.length && (r[k] === '' || /^\d+\s*(학년|반|번)?\.?$/.test(r[k]))) { if (r[k]) nums.push(digits(r[k])); k++; }
        s.name = r[k] || '';
        id = nums.length === 1 && split(nums[0]);
        if (nums.length) s.n = nums[nums.length - 1];
        if (nums.length > 1) s.c = nums[nums.length - 2];
        if (nums.length > 2) s.g = nums[nums.length - 3];
      }
      if (id) { s.g = id[0]; s.c = id[1]; s.n = id[2]; }
      if (s.name && /[^\d\W]|[가-힣]/.test(s.name)) out.push(s);
    });
    // 번호가 하나도 없으면 순서대로 붙임
    if (out.length && !out.some(function (s) { return s.n; })) out.forEach(function (s, i) { s.n = String(i + 1); });
    return out;
  }
  function fromText(t) {
    return read(t.split(/\r?\n/).filter(function (l) { return l.trim(); }).map(function (l) { return l.split('\t'); }));
  }
  function toText(list) {
    var full = list.some(function (s) { return s.g || s.c; });
    return list.map(function (s) { return (full ? [s.g, s.c, s.n, s.name] : [s.n, s.name]).join('\t'); }).join('\n');
  }
  function key(s) { return (s.g || '') + '-' + (s.c || ''); }
  // cls 는 '학년-반' 하나이거나, '+'(여러 반을 한 표에 모음), '*'(반별로 나눠 인쇄)
  function label(k) { if (k === '+') return classes().length + '개 반'; var p = k.split('-'); return (p[0] ? p[0] + '학년 ' : '') + (p[1] ? p[1] + '반' : '') || '명단'; }
  function classes() { var a = []; rows.forEach(function (s) { if (a.indexOf(key(s)) < 0) a.push(key(s)); }); return a; }
  function group(k) { return k === '+' ? rows : rows.filter(function (s) { return key(s) === k; }); }

  /* ---------- 명단 여러 개 ---------- */
  // sets 의 한 칸: { name, rows, cls, lists, cur }. 지금 쓰는 명단(at)은 위의 변수에 풀어 두고 save 에서 되담음
  var sets = [], at = -1, editing = -1, stored = true;
  function open(i) {
    var d = sets[i];
    at = i; rows = d.rows; cls = d.cls; lists = d.lists; cur = d.cur; picks = [];
    if (tab === 'check' && cls === '*') cls = '+';
  }
  // 겹치는 이름이면 뒤에 번호를 붙임
  function unique(name, except) {
    var n = name, k = 2;
    while (sets.some(function (d, i) { return i !== except && d.name === n; })) n = name + ' (' + k++ + ')';
    return n;
  }
  function make(name, list) {
    rows = list;
    var all = classes();
    // 반마다 몇 명씩이면 선택과목 명단으로 보고 처음부터 한 표에 모음
    return { name: unique(clean(name) || (all.length > 1 ? all.length + '개 반' : label(all[0])), -1), rows: list, cls: all.length < 2 ? all[0] : list.length / all.length < 15 ? '+' : all[0], lists: [], cur: 0 };
  }

  $('file').onchange = function () {
    var files = Array.prototype.slice.call(this.files), me = this;
    if (!files.length) return;
    $('msg').textContent = '';
    Promise.all([script(XLSX_JS, 'XLSX')].concat(files.map(function (f) { return f.arrayBuffer(); }))).then(function (v) {
      var found = [];
      files.forEach(function (f, i) {
        var book = XLSX.read(new Uint8Array(v[i + 1]), { type: 'array' }), base = f.name.replace(/\.[^.]*$/, '').replace(/_/g, ' ');
        if (/양식/.test(base)) base = '';
        var parts = book.SheetNames.map(function (n) { return { name: n, rows: read(XLSX.utils.sheet_to_json(book.Sheets[n], { header: 1, raw: false, defval: '' })) }; }).filter(function (p) { return p.rows.length; });
        if (!parts.length) throw new Error((files.length > 1 ? f.name + ': ' : '') + '이름이 적힌 줄을 찾지 못했어요. 성명 칸에 이름을 채웠는지 확인해 주세요.');
        if (editing < 0 && parts.length > 1 && confirm(f.name + '에 명단이 든 시트가 ' + parts.length + '개 있어요.\n시트마다 따로 저장할까요? 취소를 누르면 하나로 합쳐요.')) found = found.concat(parts);
        else found.push({ name: base, rows: parts.reduce(function (a, p) { return a.concat(p.rows); }, []) });
      });
      if (found.length === 1) {
        $('text').value = toText(found[0].rows);
        if (!clean($('name').value)) $('name').value = found[0].name;
        return apply();
      }
      var first = sets.length;
      found.forEach(function (p) { sets.push(make(p.name, p.rows)); });
      open(first);
      save(); show();
    }).catch(function (e) { $('msg').textContent = e.message; }).then(function () { me.value = ''; });
  };

  function apply() {
    var list = fromText($('text').value), name = clean($('name').value);
    if (!list.length) { $('msg').textContent = '이름을 찾지 못했어요. 번호와 이름을 한 줄에 한 명씩 넣어 주세요.'; return; }
    if (editing < 0) {
      sets.push(make(name, list));
      open(sets.length - 1);
    } else {
      // 고칠 때는 체크 기록을 그대로 두고 명단만 바꿈
      var old = sets[editing], fresh = make(name || old.name, list);
      old.name = unique(name || old.name, editing);
      old.rows = list;
      if (!(classes().length > 1 && (old.cls === '+' || old.cls === '*')) && classes().indexOf(old.cls) < 0) old.cls = fresh.cls;
      open(editing);
    }
    save();
    show();
  }
  function input(i) {
    editing = i;
    $('in-title').textContent = i < 0 ? '명단 넣기' : '명단 고치기';
    $('name').value = i < 0 ? '' : sets[i].name;
    $('text').value = i < 0 ? '' : toText(sets[i].rows);
    $('file').multiple = i < 0;
    $('in-load').hidden = i >= 0;
    $('msg').textContent = '';
    $('input').hidden = false; $('cancel').hidden = !sets.length; $('work').hidden = true;
  }
  $('use').onclick = apply;
  $('cancel').onclick = function () { open(at); show(); };
  $('edit').onclick = function () { input(at); };
  $('wipe').onclick = function () {
    if (!confirm("'" + sets[at].name + "' 명단과 체크 기록을 이 기기에서 지울까요?")) return;
    sets.splice(at, 1);
    if (!sets.length) {
      try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {}
      at = -1;
      return input(-1);
    }
    open(Math.max(0, at - 1));
    save(); show();
  };

  // 기억하기를 켜지 않으면 이 창을 닫을 때 지워짐
  function save() {
    if (at >= 0) { sets[at].cls = cls; sets[at].cur = cur; }
    if (!sets.length) return;
    var keep = $('keep').checked;
    try {
      (keep ? localStorage : sessionStorage).setItem(KEY, JSON.stringify({ sets: sets, at: at }));
      (keep ? sessionStorage : localStorage).removeItem(KEY);
      stored = true;
    } catch (e) { stored = false; }
  }
  function load() {
    try {
      var kept = localStorage.getItem(KEY), d = JSON.parse(kept || sessionStorage.getItem(KEY));
      $('keep').checked = !!kept;
      // 명단을 하나만 저장하던 때의 기록
      if (d && d.rows && d.rows.length) d = { sets: [{ rows: d.rows, cls: d.cls, lists: d.lists || [], cur: d.cur || 0 }], at: 0 };
      d = tidy(d);
      if (d.length) { sets = d; open(Math.min(sets.length - 1, Math.max(0, tidy.at))); return true; }
    } catch (e) {}
    return false;
  }
  // 저장된 것이나 가져온 파일에서 쓸 수 있는 명단만 골라냄
  function tidy(d) {
    tidy.at = Number(d && d.at) || 0;
    return (d && Array.isArray(d.sets) ? d.sets : []).map(function (x) {
      var r = (Array.isArray(x.rows) ? x.rows : []).filter(function (s) { return s && s.name; }).map(function (s) { return { g: String(s.g || ''), c: String(s.c || ''), n: String(s.n || ''), name: String(s.name) }; });
      if (!r.length) return null;
      var m = make(x.name || '', r), all = classes();
      m.name = clean(x.name) || (all.length > 1 ? all.length + '개 반' : label(all[0]));
      if (all.indexOf(x.cls) >= 0 || (all.length > 1 && (x.cls === '+' || x.cls === '*'))) m.cls = x.cls;
      m.lists = (Array.isArray(x.lists) ? x.lists : []).filter(function (l) { return l && l.name; }).map(function (l) { return { name: String(l.name), done: l.done && typeof l.done === 'object' ? l.done : {} }; });
      m.cur = Math.min(Math.max(0, m.lists.length - 1), Math.max(0, Number(x.cur) || 0));
      return m;
    }).filter(Boolean);
  }
  $('keep').onchange = function () {
    if (!this.checked && sets.length && !confirm('기억하기를 끄면 저장된 명단 ' + sets.length + '개와 체크 기록이 창을 닫을 때 모두 지워져요. 끌까요?')) { this.checked = true; return; }
    save();
  };
  // 다른 창에서 바꾼 내용을 이 창이 덮어쓰지 않도록 다시 읽음
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY || !e.newValue || !$('keep').checked || !$('input').hidden) return;
    var name = at >= 0 ? sets[at].name : '';
    if (!load()) return;
    sets.some(function (d, i) { if (d.name === name) { open(i); return true; } return false; });
    show();
  });

  /* 다른 기기로 옮기기 */
  $('export').onclick = function () {
    if (!confirm('저장 파일에는 학생 이름이 들어 있어요. 다른 사람에게 보내지 말고, 옮긴 뒤에는 지워 주세요.')) return;
    var d = new Date(), a = el('a'), u = URL.createObjectURL(new Blob([JSON.stringify({ kind: 'cham-roster', sets: sets, at: at })], { type: 'application/json' }));
    a.href = u;
    a.download = '명렬표_저장_' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + '.json';
    document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 10000);
  };
  $('load').onchange = function () {
    var f = this.files[0], me = this;
    if (!f) return;
    f.text().then(function (t) {
      var d;
      try { d = JSON.parse(t); } catch (e) {}
      var got = d && d.kind === 'cham-roster' ? tidy(d) : [];
      if (!got.length) throw new Error('명렬표 도우미에서 저장한 파일이 아니에요.');
      var same = got.filter(function (g) { return sets.some(function (s) { return s.name === g.name; }); });
      var swap = same.length && confirm('이름이 같은 명단이 ' + same.length + '개 있어요. 가져온 것으로 바꿀까요?\n취소를 누르면 따로 추가해요.');
      var to = -1;
      got.forEach(function (g) {
        var i = -1;
        sets.forEach(function (s, k) { if (s.name === g.name) i = k; });
        if (i >= 0 && swap) sets[i] = g;
        else { g.name = unique(g.name, -1); i = sets.push(g) - 1; }
        if (to < 0) to = i;
      });
      open(to);
      save(); show();
    }).catch(function (e) { $('msg').textContent = e.message; }).then(function () { me.value = ''; });
  };

  function show() {
    $('input').hidden = true; $('work').hidden = false;
    var all = classes();
    $('who').textContent = all.length > 1 ? all.length + '개 반, ' + rows.length + '명' : label(all[0]) + ' ' + rows.length + '명';
    $('kept').textContent = !stored ? '이 기기에 저장하지 못했어요. 창을 닫으면 지워져요.' : $('keep').checked ? '이 기기에 저장돼 있어요.' : '창을 닫으면 모든 명단이 지워져요. 명단 고치기에서 기억하기를 켤 수 있어요.';
    $('sets').textContent = '';
    sets.forEach(function (d, i) { $('sets').append(button(d.name, i === at, function () { save(); open(i); save(); show(); })); });
    var add = button('+ 새 명단', null, function () { save(); input(-1); });
    add.className = 'r-new';
    $('sets').append(add);
    $('classes').textContent = '';
    if (all.length > 1) ['+'].concat(tab === 'print' ? ['*'] : [], all).forEach(function (k) {
      $('classes').append(button(k === '+' ? '한 표에 모으기' : k === '*' ? '반별로 나누기' : label(k), k === cls, function () { cls = k; save(); show(); }));
    });
    $('print').hidden = tab !== 'print'; $('check').hidden = tab !== 'check';
    $('t-print').setAttribute('aria-pressed', tab === 'print');
    $('t-check').setAttribute('aria-pressed', tab === 'check');
    if (tab === 'print') preview(); else board();
  }
  $('t-print').onclick = function () { tab = 'print'; show(); };
  $('t-check').onclick = function () { tab = 'check'; if (cls === '*') cls = '+'; show(); };

  /* ---------- 인쇄용 명렬표 ---------- */
  function names(v) { return v.split(',').map(clean).filter(Boolean); }
  function mask(n) { return $('mask').checked && n.length > 1 ? n[0] + (n.length > 2 ? n.slice(1, -1).replace(/./g, '*') + n.slice(-1) : '*') : n; }

  // 이름 뒤에 붙는 칸들. w 는 칸 너비 비율
  function extras() {
    if (form === 'check') {
      var c = names($('cols').value);
      return (c.length ? c : ['확인']).map(function (n) { return { t: n, w: 1 }; }).concat({ t: '비고', w: 1.4 });
    }
    if (form === 'date') {
      var m = $('month').value.split('-').map(Number), off = names($('off').value).map(digits), out = [];
      for (var d = 1, end = m[0] ? new Date(m[0], m[1], 0).getDate() : 0; d <= end; d++) {
        var w = new Date(m[0], m[1] - 1, d).getDay();
        if (w && w < 6 && off.indexOf(String(d)) < 0) out.push({ t: d + '\n' + '일월화수목금토'[w], w: 1 });
      }
      return out.concat({ t: '비고', w: 2 });
    }
    if (form === 'done') return picks.map(function (L) { return { t: L.name, w: 1, list: L }; }).concat({ t: '비고', w: 1.4 });
    if (form === 'sign') return [{ t: '서명', w: 2 }, { t: '비고', w: 1.6 }];
    if (form === 'memo') { var k = names($('memos').value); return (k.length ? k : ['내용']).map(function (n) { return { t: n, w: k.length > 1 && /^(날짜|일시|시간|확인|점수)$/.test(n) ? .3 : 1 }; }); }
    return [{ t: '비고', w: 1 }];
  }

  // 화면과 엑셀이 함께 쓰는 표: 칸 이름, 너비(mm), 줄
  function table(k) {
    var all = group(k), list = all, more = extras(), wide = more.length > 12, W = wide ? 271 : 182, i;
    // 체크 결과에서 '안 낸 학생만'을 고르면 고른 것 중 하나라도 안 낸 학생만 남김
    if (form === 'done' && $('only').checked) list = all.filter(function (s) { return picks.some(function (L) { return !L.done[sid(s)]; }); });
    var base = [], body = list.map(function () { return []; });
    [['학년', 'g'], ['반', 'c'], ['번호', 'n'], ['성명', 'name']].forEach(function (b, j) {
      if (j < 2 && !all.some(function (s) { return s[b[1]]; })) return;
      base.push({ t: b[0], w: form === 'basic' ? FORM[j] : [10, 9, 11, 23][j], n: j === 3 });
      list.forEach(function (s, r) { body[r].push(j === 3 ? mask(s.name) : s[b[1]]); });
    });
    var used = base.reduce(function (a, b) { return a + b.w; }, 0);
    if (form === 'basic') {
      var sumw = used + FORM[4];
      base.forEach(function (b) { b.w = b.w / sumw * W; });
      more[0].w = FORM[4] / sumw * W;
    } else {
      var sum = more.reduce(function (a, b) { return a + b.w; }, 0);
      more.forEach(function (b) { b.w = b.w / sum * (W - used); });
    }
    for (i = Math.min(20, Math.max(0, Number($('extra').value) || 0)); i--;) body.push(base.map(function () { return ''; }));
    body.forEach(function (r, i) { more.forEach(function (m) { r.push(m.list && list[i] && m.list.done[sid(list[i])] ? '○' : ''); }); });
    var title = clean($('title').value);
    if (form === 'done') {
      body.push(base.map(function (b) { return b.n ? '낸 학생' : ''; }).concat(more.map(function (m) {
        return m.list ? all.filter(function (s) { return m.list.done[sid(s)]; }).length + '/' + all.length : '';
      })));
      title = title || (picks.length === 1 ? picks[0].name + ' ' : '') + '제출 확인';
    }
    return { cols: base.concat(more), rows: body, wide: wide, small: more.length > 7, title: title, who: k === '+' ? sets[at].name : label(k) === '명단' ? '' : label(k), n: list.length };
  }

  function sheets(t) {
    var room = (t.wide ? 187 : 270) - 12, hh = t.small ? 10 : 8.5, least = t.wide ? 5 : 6;
    var per = Math.floor((room - hh) / least), pages = Math.ceil(t.rows.length / per) || 1, out = [];
    per = Math.ceil(t.rows.length / pages);
    var h = Math.min(form === 'memo' || form === 'sign' ? 14 : 9, (room - hh) / per);
    for (var p = 0; p < pages; p++) {
      var paper = el('div', 'paper' + (t.wide ? ' wide' : '')), head = el('div', 'p-head'), tb = el('table', t.small ? 's' : ''), cg = el('colgroup'), th = el('thead'), tr = el('tr'), body = el('tbody');
      head.append(el('b', '', t.title || '명렬표'), el('span', '', t.who + (t.who ? ' ' : '') + t.n + '명' + (pages > 1 ? ' (' + (p + 1) + '/' + pages + ')' : '')));
      t.cols.forEach(function (c) {
        var g = el('col'), x = el('th');
        g.style.width = c.w + 'mm';
        c.t.split('\n').forEach(function (v, i) { if (i) x.append(el('br')); x.append(v); });
        cg.append(g); tr.append(x);
      });
      tr.style.height = hh + 'mm';
      th.append(tr);
      t.rows.slice(p * per, (p + 1) * per).forEach(function (r) {
        var l = el('tr');
        l.style.height = h + 'mm';
        r.forEach(function (v, i) {
          var d = el('td', t.cols[i].n ? 'n' : '', v);
          if (t.cols[i].n && v.length > 5) d.style.fontSize = Math.max(6, 50 / v.length) + 'pt';
          l.append(d);
        });
        body.append(l);
      });
      tb.append(cg, th, body);
      paper.append(head, tb);
      out.push(paper);
    }
    return out;
  }

  var pageRule = el('style');
  document.head.append(pageRule);

  function preview() {
    $('forms').textContent = '';
    picks = picks.filter(function (L) { return lists.indexOf(L) >= 0; });
    if (!picks.length && lists.length) picks = [lists[cur] || lists[0]];
    if (form === 'done' && !lists.length) form = 'basic';
    $('picks').textContent = '';
    lists.forEach(function (L) {
      var on = picks.indexOf(L) >= 0;
      $('picks').append(button(L.name, on, function () {
        if (on && picks.length === 1) return;
        picks = lists.filter(function (x) { return x === L ? !on : picks.indexOf(x) >= 0; });
        preview();
      }));
    });
    FORMS.forEach(function (f) {
      if (f.id === 'done' && !lists.length) return;
      var b = button(f.name, f.id === form, function () { form = f.id; preview(); });
      b.append(el('small', '', f.desc));
      $('forms').append(b);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-for]'), function (d) { d.hidden = d.dataset.for !== form; });
    var box = $('papers'), wide = false;
    box.textContent = '';
    (cls === '*' ? classes() : [cls]).forEach(function (k) {
      var t = table(k);
      wide = t.wide;
      sheets(t).forEach(function (p) { var w = el('div', 'wrap'); w.append(p); box.append(w); });
    });
    pageRule.textContent = '@page { size: A4 ' + (wide ? 'landscape' : 'portrait') + '; margin: 0; }';
    fit();
  }
  function fit() {
    var full = $('papers').clientWidth;
    if (!full) return;
    Array.prototype.forEach.call($('papers').children, function (w) {
      var p = w.firstChild, z = Math.min(1, (full - 2) / p.offsetWidth);
      p.style.transform = 'scale(' + z + ')';
      w.style.width = p.offsetWidth * z + 2 + 'px';
      w.style.height = p.offsetHeight * z + 2 + 'px';
    });
  }
  window.addEventListener('resize', fit);
  ['title', 'cols', 'month', 'off', 'memos', 'extra'].forEach(function (id) { $(id).oninput = preview; });
  $('mask').onchange = $('only').onchange = preview;
  $('go').onclick = function () { window.print(); };

  /* ---------- 엑셀 ---------- */
  function send(book, name) {
    return book.xlsx.writeBuffer().then(function (b) {
      var a = el('a'), u = URL.createObjectURL(new Blob([b], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      a.href = u;
      a.download = name.replace(/[\\/:*?"<>|]/g, ' ') + '.xlsx';
      document.body.append(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 10000);
    });
  }
  // 학교 양식과 같은 모양: 맑은 고딕 11, 회색 머리글, 가는 테두리
  function fill(ws, cols, body, widths, title) {
    var line = { style: 'thin' }, edge = { top: line, left: line, bottom: line, right: line };
    if (title) {
      ws.addRow([title]);
      ws.getRow(1).font = { name: '맑은 고딕', size: 14, bold: true };
      ws.getRow(1).height = 26;
    }
    [cols].concat(body).forEach(function (r, i) {
      var row = ws.addRow(r.map(function (v) { return i && /^\d+$/.test(v) ? Number(v) : v; }));
      row.height = i ? 20 : cols.some(function (c) { return c.indexOf('\n') > 0; }) ? 32 : 20;
      r.forEach(function (v, k) {
        var c = row.getCell(k + 1);
        c.font = { name: '맑은 고딕', size: 11 };
        c.border = edge;
        c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        if (!i) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDDDDDD' } };
      });
    });
    widths.forEach(function (w, i) { ws.getColumn(i + 1).width = w; });
  }
  function page(wide, n) { return { pageSetup: { paperSize: 9, orientation: wide ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: n > 45 ? 0 : 1, horizontalCentered: true } }; }
  function busy(b, msg, work) {
    b.disabled = true;
    msg.textContent = '';
    script(EXCEL_JS, 'ExcelJS').then(work).catch(function (e) { msg.textContent = e.message || '엑셀을 만들지 못했어요.'; }).then(function () { b.disabled = false; });
  }
  $('excel').onclick = function () {
    busy(this, $('msg2'), function () {
      var book = new ExcelJS.Workbook(), t;
      (cls === '*' ? classes() : [cls]).forEach(function (k) {
        t = table(k);
        var scale = form === 'basic' ? 64.4 / (t.wide ? 271 : 182) : .55;
        fill(book.addWorksheet((k === '+' ? sets[at].name : label(k)).replace(/[\\/:*?\[\]']/g, ' ').slice(0, 31), page(t.wide, t.rows.length)), t.cols.map(function (c) { return c.t; }), t.rows, t.cols.map(function (c) { return Math.max(3.6, c.w * scale); }), t.title);
      });
      return send(book, (t.title || '명렬표') + (cls === '*' || !t.who ? '' : ' ' + t.who));
    });
  };
  $('blank').onclick = function () {
    busy(this, $('msg'), function () {
      var book = new ExcelJS.Workbook(), body = [];
      for (var i = 0; i < 30; i++) body.push(['', '', '', '', '']);
      fill(book.addWorksheet('명렬표', page(false, 30)), ['학년', '반', '번호', '성명', '비고'], body, FORM, '');
      return send(book, '학생명렬표_양식');
    });
  };

  /* ---------- 화면에서 체크 ---------- */
  // 여러 반을 모아 볼 때는 번호 앞에 반도 붙임
  function who(s) {
    var many = cls === '+' && rows.some(function (x) { return x.g !== rows[0].g; });
    return (cls === '+' ? (many && s.g ? s.g + '학년 ' : '') + (s.c ? s.c + '반 ' : '') : '') + s.n + '번';
  }
  function sid(s) { return key(s) + '-' + s.n + '-' + s.name; }
  function board() {
    var box = $('lists'), L = lists[cur];
    box.textContent = '';
    lists.forEach(function (x, i) { box.append(button(x.name, i === cur, function () { cur = i; save(); board(); })); });
    $('every-row').hidden = sets.length < 2;
    $('board').hidden = !L;
    if (!L) return;
    var list = group(cls), left = list.filter(function (s) { return !L.done[sid(s)]; });
    $('b-name').textContent = L.name;
    $('b-count').textContent = list.length + '명 중 ' + (list.length - left.length) + '명 냈어요';
    $('b-left').textContent = left.length ? left.map(function (s) { return who(s) + ' ' + s.name; }).join(', ') : '모두 냈어요.';
    $('copy').disabled = $('copyno').disabled = !left.length;
    $('b-msg').textContent = '';
    // 같은 이름의 체크가 다른 명단에도 있으면 명단별로 몇 명 냈는지 보여 줌
    var all = $('b-all'), twins = [];
    all.textContent = '';
    sets.forEach(function (d, i) { d.lists.some(function (x, k) { if (x.name !== L.name) return false; twins.push([d, i, k, x]); return true; }); });
    if (twins.length > 1) twins.forEach(function (t) {
      var n = t[0].rows.filter(function (s) { return t[3].done[sid(s)]; }).length;
      var b = button(t[0].name, t[1] === at, function () { save(); open(t[1]); cur = t[2]; save(); show(); });
      b.append(el('small', '', n + '/' + t[0].rows.length));
      all.append(b);
    });
    var g = $('grid'), focus = document.activeElement && document.activeElement.parentNode === g ? Array.prototype.indexOf.call(g.children, document.activeElement) : -1;
    g.textContent = '';
    list.forEach(function (s) {
      var b = button('', !!L.done[sid(s)], function () {
        if (L.done[sid(s)]) delete L.done[sid(s)]; else L.done[sid(s)] = 1;
        save(); board();
      });
      b.append(el('small', '', who(s)), s.name);
      g.append(b);
    });
    if (focus >= 0 && g.children[focus]) g.children[focus].focus({ preventScroll: true });
  }
  $('add').onsubmit = function (e) {
    e.preventDefault();
    var n = clean($('new').value);
    if (!n) return $('new').focus();
    var every = sets.length > 1 && $('every').checked;
    // 같은 이름이 이미 있으면 새로 만들지 않고 그 체크를 엶
    sets.forEach(function (d, i) {
      if ((every || i === at) && !d.lists.some(function (x) { return x.name === n; })) d.lists.push({ name: n, done: {} });
    });
    lists.forEach(function (x, i) { if (x.name === n) cur = i; });
    $('new').value = '';
    $('new').blur();
    save(); board();
  };
  function copy(withName) {
    var L = lists[cur], left = group(cls).filter(function (s) { return !L.done[sid(s)]; });
    var t = '[' + L.name + '] 미제출 ' + left.length + '명\n' + left.map(function (s) { return who(s) + (withName ? ' ' + s.name : ''); }).join(', ');
    function old() {
      var a = el('textarea');
      a.value = t; document.body.append(a); a.select();
      var ok = document.execCommand('copy');
      a.remove();
      if (!ok) throw new Error();
    }
    (navigator.clipboard ? navigator.clipboard.writeText(t).catch(old) : new Promise(function (r) { old(); r(); }))
      .then(function () { $('b-msg').textContent = '복사했어요. 톡방에 붙여넣으세요.'; }, function () { $('b-msg').textContent = '복사하지 못했어요. 위 글을 길게 눌러 복사해 주세요.'; });
  }
  $('paper').onclick = function () {
    form = 'done'; picks = [lists[cur]]; tab = 'print';
    $('title').value = '';
    show();
    $('opts').scrollIntoView({ block: 'start' });
  };
  // 표지에는 인원과 번호만 넘기고 이름은 넘기지 않음
  $('cover').onclick = function () {
    var L = lists[cur], all = group(cls), left = all.filter(function (s) { return !L.done[sid(s)]; }), p = key(all[0]).split('-');
    var same = all.every(function (s) { return s.g === all[0].g; });
    try {
      sessionStorage.setItem('cover-from', JSON.stringify({ doc: L.name, grade: same && !(cls === '+' && /학년/.test(sets[at].name)) ? p[0] : '', cls: cls === '+' ? sets[at].name : p[1], total: String(all.length), done: String(all.length - left.length), left: left.map(who).join(', ') || '없음' }));
    } catch (e) {}
    location.href = 'cover.html';
  };
  $('copy').onclick = function () { copy(true); };
  $('copyno').onclick = function () { copy(false); };
  $('clear').onclick = function () {
    if (!confirm('지금 보이는 학생의 체크를 모두 풀까요?')) return;
    group(cls).forEach(function (s) { delete lists[cur].done[sid(s)]; });
    save(); board();
  };
  $('drop').onclick = function () {
    if (!confirm("'" + lists[cur].name + "' 체크를 지울까요?")) return;
    lists.splice(cur, 1);
    cur = Math.max(0, cur - 1);
    save(); board();
  };

  var now = new Date();
  $('month').value = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2);
  $('cols').value = '1차, 2차, 3차';
  $('memos').value = '날짜, 내용';
  if (load()) show();
})();
