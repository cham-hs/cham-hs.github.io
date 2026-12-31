// 생기부 점검. 내용은 이 화면 안에서만 다루고 저장하거나 보내지 않습니다.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var XLSX_JS = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  // 2026학년도 고등학교 기재요령의 영역별 최대 글자 수
  var KINDS = [['과목별 세부능력 및 특기사항', 500], ['행동특성 및 종합의견', 300], ['자율·자치활동 특기사항', 500], ['동아리활동 특기사항', 500], ['진로활동 특기사항', 500], ['개인별 세부능력 및 특기사항', 500], ['직접 정하기', 0]];

  // no: 쓸 수 없는 것으로 정해진 내용, 나머지는 문맥에 따라 확인할 것
  var RULES = [
    { no: 1, why: '공인어학시험은 어떤 항목에도 쓸 수 없어요.', re: /토익|토플|텝스|아이엘츠|오픽|TOEIC|TOEFL|TEPS|IELTS|OPIc|HSK|JLPT|DELF|DELE|공인\s?어학/gi },
    { no: 1, why: '교외대회 참여와 수상은 쓸 수 없어요.', re: /올림피아드|경시\s?대회|공모전|콩쿠르|전국\s?대회|교외\s?대회/g },
    { why: '대회와 수상은 수상경력 외의 항목에 쓰지 않아요.', re: /수상(?=[하함을 했]|\s|$)|입상|최우수상|우수상|장려상|금상|은상|(?:^|\s)(?:동상|대상)을 (?:받음|수상)|대회/g },
    { no: 1, why: '석차, 등급, 점수처럼 성적을 드러내는 표현이에요.', re: /석차|백분위|표준점수|원점수|전교\s?\d+|\d+\s?등급|(?:반|학급|전교)에서\s?\d+\s?등|상위\s?\d+\s?%|만점/g },
    { why: '점수를 적은 것인지 확인하세요.', re: /\d+(?:\.\d+)?\s?점(?![가-힣]*\s?사이)/g },
    { no: 1, why: '모의고사와 학력평가 성적 관련 내용은 쓸 수 없어요.', re: /모의\s?고사|모의\s?평가|학력\s?평가|수능(?!적)/g },
    { no: 1, why: '자격증은 자격증 항목에만 써요.', re: /자격증|기능사|컴퓨터활용능력|컴활|워드프로세서|한국사\s?능력\s?검정|인증\s?시험/g },
    { no: 1, why: '장학생, 장학금 관련 내용은 쓸 수 없어요.', re: /장학/g },
    { no: 1, why: '사교육을 나타내는 내용은 쓰지 않아요.', re: /(?<![가-힣])학원|과외|사교육|인터넷 강의|인강/g },
    { no: 1, why: '우리 학교를 알 수 있는 이름이에요.', re: /충암/g },
    { no: 1, why: '특정 대학 이름은 쓸 수 없어요.', re: /[가-힣]{2,8}대학교|서울대|연세대|고려대|성균관대|한양대|서강대|이화여대|중앙대|경희대|카이스트|포스텍|KAIST|POSTECH|MIT(?![A-Za-z])|하버드|스탠퍼드|스탠포드/g },
    { why: '부모나 가족의 직업, 지위를 암시하지 않는지 확인하세요.', re: /부모님?|아버지|어머니|아빠|엄마|할아버지|할머니|친척|삼촌|이모(?!티콘)|고모/g },
    { why: '논문, 도서 출간, 특허 관련 사실은 쓸 수 없어요. 자료를 읽은 것인지 확인하세요.', re: /논문|출간|출판|특허|실용신안|상표\s?등록|학회/g },
    { why: '해외 활동 실적은 쓸 수 없어요. 교과 내용으로 다룬 것인지 확인하세요.', re: /어학\s?연수|해외\s?(?:봉사|연수|탐방|체험|여행)|교환\s?학생|유학/g },
    { why: '상호나 서비스 이름은 일반 이름으로 바꾸는 게 안전해요. (예: 생성형 인공지능, 영상 공유 사이트)', re: /챗\s?GPT|ChatGPT|챗지피티|제미나이|Gemini|클로드|Claude|코파일럿|유튜브|YouTube|구글|Google|네이버|카카오톡?|인스타그램|페이스북|틱톡|넷플릭스|캔바|Canva|미리캔버스|패들렛|Padlet|노션|Notion|코랩|Colab|삼성|애플|마이크로소프트|테슬라|아마존|쿠팡|TED|테드/gi },
    { why: '특정 기관, 단체 이름이면 쓸 수 없어요. (교육부와 교육청 및 소속 기관은 가능)', re: /유네스코|UNESCO|유니세프|NASA|나사(?=에서|의)|적십자|[가-힣]{2,8}(?:연구소|연구원|재단|협회|병원|박물관|미술관|진흥원|공단)/g },
    { why: '점검이 필요한 문자예요. 나이스에서 깨질 수 있어요.', re: /[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200B-\u200D\uFEFF\u2028\u2029]|[‘’“”]/gu },
    { why: '빈칸이 두 번 이상 이어져요.', re: / {2,}/g }
  ];

  var items = [], table = null, only = 'all', dirty = false;

  function el(tag, c, kids) {
    var e = document.createElement(tag);
    if (c) e.className = c;
    if (kids != null) e.append.apply(e, [].concat(kids));
    return e;
  }
  function button(text, on, click) { var b = el('button', '', text); b.type = 'button'; if (on != null) b.setAttribute('aria-pressed', on); b.onclick = click; return b; }

  // 나이스 기준: 한글 3, 영문·숫자·빈칸·줄바꿈 1
  function bytes(t) { return new TextEncoder().encode(t).length; }
  function tidy(t) { return String(t).replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/\s+$/, ''); }
  function limit() { return Math.max(0, parseInt($('limit').value, 10) || 0); }

  /* 문장 나누기: 마침표 뒤가 숫자(1.5)면 나누지 않음 */
  function sentences(t) {
    var out = [], re = /[^.!?\n]+(?:\.(?=\d)[^.!?\n]*)*[.!?]*/g, m;
    while ((m = re.exec(t))) { var lead = m[0].match(/^\s*/)[0].length, s = m[0].slice(lead).replace(/\s+$/, ''); if (s) out.push({ s: s, at: m.index + lead }); }
    return out;
  }
  function nounEnd(s) {
    var c = s.replace(/[\s.!?)\]"'」』]+$/, '').slice(-1), k = c.charCodeAt(0) - 0xac00;
    return k >= 0 && k < 11172 ? k % 28 === 16 : true;
  }

  function check(it) {
    var t = it.text, out = [];
    RULES.forEach(function (r) {
      var m, words = {}, at = [];
      r.re.lastIndex = 0;
      while ((m = r.re.exec(t))) { if (!m[0]) { r.re.lastIndex++; continue; } at.push([m.index, m.index + m[0].length]); words[m[0].trim() || '(빈칸)'] = 1; }
      if (at.length) out.push({ no: r.no, why: r.why, words: Object.keys(words), at: at });
    });
    if (it.name && it.name.length > 1 && t.indexOf(it.name) >= 0) out.push({ why: '학생 이름이 들어 있어요.', words: [it.name], at: [[t.indexOf(it.name), t.indexOf(it.name) + it.name.length]] });
    var open = sentences(t).filter(function (s) { return !nounEnd(s.s); });
    if (open.length) out.push({ why: "'~함', '~음'처럼 끝나지 않는 문장이 " + open.length + '개 있어요.', words: [], at: open.map(function (s) { return [s.at + Math.max(0, s.s.length - 5), s.at + s.s.length]; }) });
    // 한 사람 글 안에서 되풀이되는 표현
    var seen = {};
    (t.match(/[가-힣]+(?:을|를) (?:보임|함양함|기름|갖춤|드러냄|보여줌)|(?:이를|그를) 통해|하는 모습|엿볼 수 있/g) || []).forEach(function (w) { seen[w] = (seen[w] || 0) + 1; });
    Object.keys(seen).forEach(function (w) {
      if (seen[w] < 3) return;
      var at = [], i = -1;
      while ((i = t.indexOf(w, i + 1)) >= 0) at.push([i, i + w.length]);
      out.push({ why: '같은 표현이 ' + seen[w] + '번 나와요.', words: [w], at: at });
    });
    return out;
  }

  /* 학생끼리 겹치는 문장: 글자 두 개씩 묶어 비교 */
  function grams(s) { var k = s.replace(/[^가-힣A-Za-z0-9]/g, ''), g = new Set(); for (var i = 0; i < k.length - 1; i++) g.add(k.substr(i, 2)); return g; }
  function twins() {
    var all = [];
    items.forEach(function (it, i) { it.same = []; sentences(it.text).forEach(function (s) { var g = grams(s.s); if (g.size >= 12) all.push({ i: i, s: s, g: g }); }); });
    for (var a = 0; a < all.length; a++) for (var b = a + 1; b < all.length; b++) {
      var x = all[a], y = all[b];
      if (x.i === y.i) continue;
      var small = x.g.size < y.g.size ? x.g : y.g, big = small === x.g ? y.g : x.g;
      if (small.size / big.size < .7) continue;
      var n = 0;
      small.forEach(function (k) { if (big.has(k)) n++; });
      var r = n / (small.size + big.size - n);
      if (r < .7) continue;
      add(items[x.i], x, y.i, r); add(items[y.i], y, x.i, r);
    }
    function add(it, me, other, r) {
      var h = it.same.filter(function (q) { return q.at === me.s.at; })[0];
      if (!h) it.same.push(h = { at: me.s.at, end: me.s.at + me.s.s.length, s: me.s.s, who: [] });
      if (!h.who.some(function (w) { return w[0] === other; })) h.who.push([other, r]);
    }
  }

  /* ---------- 넣기 ---------- */
  // 엑셀에서 복사한 글. 줄바꿈이 든 칸은 따옴표로 묶여 있음
  function tsv(t) {
    var rows = [[]], cell = '', q = false, start = true;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && start) { q = true; start = false; }
      else if (c === '\t') { rows[rows.length - 1].push(cell); cell = ''; start = true; }
      else if (c === '\n') { rows[rows.length - 1].push(cell); rows.push([]); cell = ''; start = true; }
      else { cell += c; start = false; }
    }
    rows[rows.length - 1].push(cell);
    return rows;
  }
  // 글이 가장 긴 열을 내용으로, 나머지를 학생 표시로 씀
  function fromTable(rows) {
    rows = rows.map(function (r) { return r.map(function (v) { return tidy(v == null ? '' : v); }); }).filter(function (r) { return r.some(Boolean); });
    var width = Math.max.apply(null, rows.map(function (r) { return r.length; })), sums = [], k, main = 0, nameAt = -1, head = null;
    for (k = 0; k < width; k++) { sums[k] = rows.reduce(function (a, r) { return a + (r[k] || '').length; }, 0); if (sums[k] > sums[main]) main = k; }
    if (rows.length > 1 && rows[0].every(function (v) { return v.length < 20; }) && rows[0].some(function (v) { return /^(번호|성명|이름|학번|내용|특기사항|세특)/.test(v.replace(/\s/g, '')); })) head = rows.shift();
    if (head) head.forEach(function (v, i) { if (/^(성명|이름|학생명)$/.test(v.replace(/\s/g, ''))) nameAt = i; });
    if (nameAt < 0) for (k = 0; k < width; k++) if (k !== main && rows.length && rows.filter(function (r) { return /^[가-힣]{2,5}$/.test(r[k] || ''); }).length > rows.length * .6) { nameAt = k; break; }
    table = { head: head, main: main, width: width };
    return rows.filter(function (r) { return r[main]; }).map(function (r, i) {
      var tag = r.filter(function (v, j) { return j !== main && v && v.length < 20; }).slice(0, 4).join(' ');
      return { label: tag || (i + 1) + '번째', name: nameAt >= 0 ? r[nameAt] : '', text: r[main], row: r };
    });
  }
  function start(list) {
    items = list;
    if (!items.length) { $('msg').textContent = '점검할 글을 찾지 못했어요.'; return; }
    only = 'all'; dirty = false;
    $('msg').textContent = '';
    $('clear').hidden = false;
    work();
    $('sum').scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  $('run').onclick = function () {
    var t = $('paste').value;
    if (!t.trim()) { $('msg').textContent = '글을 먼저 붙여넣어 주세요.'; return; }
    if (dirty && !confirm('아래에서 고친 내용이 사라져요. 새로 점검할까요?')) return;
    if (t.indexOf('\t') >= 0) start(fromTable(tsv(t.replace(/\r\n?/g, '\n'))));
    else { table = null; start([{ label: '붙여넣은 글', name: '', text: tidy(t), row: null }]); }
  };
  $('file').onchange = function () {
    var f = this.files[0], me = this;
    if (!f) return;
    if (dirty && !confirm('아래에서 고친 내용이 사라져요. 새로 점검할까요?')) { me.value = ''; return; }
    $('msg').textContent = '';
    Promise.all([f.arrayBuffer(), window.XLSX ? 0 : new Promise(function (ok, no) {
      var s = el('script'); s.src = XLSX_JS; s.onload = ok; s.onerror = function () { no(new Error('엑셀 도구를 내려받지 못했어요. 인터넷 연결을 확인해 주세요.')); }; document.head.append(s);
    })]).then(function (v) {
      var book = XLSX.read(new Uint8Array(v[0]), { type: 'array' });
      start(fromTable(XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1, raw: false, defval: '' })));
    }).catch(function (e) { $('msg').textContent = e.message; }).then(function () { me.value = ''; });
  };
  $('clear').onclick = function () {
    if (!confirm('넣은 내용을 모두 지울까요?')) return;
    items = []; dirty = false; $('paste').value = ''; $('list').textContent = ''; $('sum').hidden = true; this.hidden = true;
  };
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- 결과 ---------- */
  function work() {
    items.forEach(function (it) { it.found = check(it); it.bytes = bytes(it.text); });
    twins();
    draw();
  }
  function over(it) { return limit() && it.bytes > limit() * 3; }
  var TYPES = {
    all: ['전체', function () { return true; }],
    over: ['글자 수 넘음', over],
    no: ['쓸 수 없는 내용', function (it) { return it.found.some(function (f) { return f.no; }); }],
    see: ['확인할 표현', function (it) { return it.found.some(function (f) { return !f.no; }); }],
    same: ['겹치는 문장', function (it) { return it.same.length; }]
  };
  function draw() {
    $('sum').hidden = !items.length;
    $('s-title').textContent = items.length + '명 점검 결과';
    if (items.length === 1) $('s-title').textContent = '점검 결과';
    $('filter').textContent = '';
    Object.keys(TYPES).forEach(function (k) {
      var n = items.filter(TYPES[k][1]).length;
      if (k === 'all' || n) $('filter').append(button(TYPES[k][0] + ' ' + n, only === k, function () { only = k; draw(); }));
      else if (only === k) only = 'all';
    });
    $('list').textContent = '';
    items.forEach(function (it) { if (TYPES[only][1](it)) $('list').append(card(it)); });
  }
  function paint(it) {
    // 겹치는 표시가 있으면 '쓸 수 없는 내용'을 가장 앞에 둠
    var level = new Array(it.text.length).fill('');
    it.same.forEach(function (s) { for (var i = s.at; i < s.end; i++) level[i] = 'same'; });
    [0, 1].forEach(function (no) { it.found.forEach(function (f) { if (!!f.no === !!no) f.at.forEach(function (r) { for (var i = r[0]; i < r[1]; i++) level[i] = no ? 'no' : 'see'; }); }); });
    var p = el('p', 'view'), i = 0;
    while (i < it.text.length) { var j = i; while (j < it.text.length && level[j] === level[i]) j++; var s = it.text.slice(i, j); p.append(level[i] ? el('mark', level[i], s) : s); i = j; }
    return p;
  }
  function card(it) {
    var box = el('section', 'sheet'), L = limit(), max = L * 3, bad = over(it);
    var count = el('span', bad ? 'over' : '', it.text.length + '자, ' + it.bytes + (max ? '/' + max : '') + '바이트' + (bad ? ' (' + (it.bytes - max) + '바이트 넘음)' : max ? ' (한글 ' + Math.floor((max - it.bytes) / 3) + '자 남음)' : ''));
    box.append(el('div', 'one-h', [el('h3', '', it.label), count]));
    if (max) { var b = el('i', bad ? 'over' : ''); b.style.width = Math.min(100, it.bytes / max * 100) + '%'; box.append(el('div', 'bar', b)); }
    box.append(paint(it));
    var ul = el('ul', 'why');
    it.found.slice().sort(function (a, b) { return (b.no || 0) - (a.no || 0); }).forEach(function (f) { ul.append(el('li', f.no ? 'no' : '', [f.words.length ? el('b', '', f.words.join(', ') + ' ') : '', f.why])); });
    it.same.forEach(function (s) {
      var w = s.who.slice().sort(function (a, b) { return b[1] - a[1]; }), more = w.length > 5 ? ' 외 ' + (w.length - 5) + '명' : '';
      ul.append(el('li', 'same', [el('b', '', '"' + (s.s.length > 28 ? s.s.slice(0, 28) + '…' : s.s) + '" '), w.slice(0, 5).map(function (x) { return items[x[0]].label + '(' + Math.round(x[1] * 100) + '%)'; }).join(', ') + more + '와 겹쳐요.']));
    });
    box.append(ul.children.length ? ul : el('p', 'fine', '걸린 표현이 없어요.'));
    var edit = button('고치기', null, function () {
      var t = el('textarea'), done = button('다시 점검', null, function () { var v = tidy(t.value); if (v !== it.text) { it.text = v; dirty = true; } work(); }), live = el('p', 'hint');
      t.rows = Math.max(6, Math.ceil(it.text.length / 45)); t.value = it.text; t.setAttribute('aria-label', it.label + ' 내용');
      function tell() { var n = bytes(tidy(t.value)); live.textContent = tidy(t.value).length + '자, ' + n + (max ? '/' + max : '') + '바이트' + (max && n > max ? ' (' + (n - max) + '바이트 넘음)' : ''); }
      t.oninput = tell; tell();
      done.className = 'r-main';
      row.replaceWith(el('div', '', [t, live, el('div', 'r-row', [done, button('취소', null, draw)])]));
      t.focus();
    });
    var row = el('div', 'r-row', [edit, button('글 복사', null, function () {
      var me = this;
      navigator.clipboard.writeText(it.text).then(function () { me.textContent = '복사했어요'; setTimeout(function () { me.textContent = '글 복사'; }, 1500); }, function () { me.textContent = '복사하지 못했어요'; });
    })]);
    box.append(row);
    return box;
  }

  KINDS.forEach(function (k) { var o = el('option', '', k[0]); o.value = k[1]; $('kind').append(o); });
  $('limit').value = 500;
  $('kind').onchange = function () { if (this.selectedIndex < KINDS.length - 1) $('limit').value = KINDS[this.selectedIndex][1]; else $('limit').focus(); if (items.length) draw(); };
  $('limit').oninput = function () { if (KINDS[$('kind').selectedIndex][1] !== limit()) $('kind').selectedIndex = KINDS.length - 1; if (items.length) draw(); };

  $('excel').onclick = function () {
    var go = window.XLSX ? Promise.resolve() : new Promise(function (ok, no) { var s = el('script'); s.src = XLSX_JS; s.onload = ok; s.onerror = no; document.head.append(s); });
    go.then(function () {
      var w = table ? table.width : 1, head = [];
      for (var i = 0; i < w; i++) head.push(table && table.head && table.head[i] || (table && i === table.main || !table ? '내용' : ''));
      var out = [head.concat(['글자 수', '바이트', '쓸 수 없는 내용', '확인할 표현', '겹치는 학생'])];
      items.forEach(function (it) {
        var r = [];
        for (var i = 0; i < w; i++) r.push(it.row ? i === table.main ? it.text : it.row[i] || '' : it.text);
        function words(no) { return it.found.filter(function (f) { return !!f.no === no; }).map(function (f) { return f.words.join(', ') || f.why; }).join(' / '); }
        var who = {};
        it.same.forEach(function (s) { s.who.forEach(function (x) { who[items[x[0]].label] = 1; }); });
        out.push(r.concat([it.text.length, it.bytes, words(true), words(false), Object.keys(who).join(', ')]));
      });
      var ws = XLSX.utils.aoa_to_sheet(out), book = XLSX.utils.book_new();
      ws['!cols'] = out[0].map(function (h, i) { return { wch: table ? i === table.main ? 80 : i < w ? 10 : 22 : i ? 22 : 80 }; });
      XLSX.utils.book_append_sheet(book, ws, '점검');
      XLSX.writeFile(book, '생기부_점검.xlsx');
      dirty = false;
    }).catch(function () { alert('엑셀을 만들지 못했어요. 인터넷 연결을 확인해 주세요.'); });
  };
})();
