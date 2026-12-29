// 화면을 그리는 코드입니다. 프로그램 추가·수정은 구글 시트에서 하세요.
(function () {
  // 구글 로그인 화면이 안드로이드에서 자주 막혀서, 사이트 안에서 되는 것은 사이트 주소로 바꿈
  function direct(url) {
    var id = TIMETABLE_URL.split('/s/')[1].split('/')[0];
    if (url.indexOf(id) >= 0 && url.indexOf('page=admin') < 0) return 'index.html';
    if (STAFF_URL && url.indexOf(SEAT_ID) >= 0) return 'staff.html';
    return url;
  }
  function fill(ul, items) {
    ul.textContent = '';
    items.forEach(function (p) {
      var li = document.createElement('li');
      var text = document.createElement('div');
      var h = document.createElement('h2');
      h.textContent = p.name;
      var d = document.createElement('p');
      d.textContent = p.desc;
      text.append(h, d);
      var actions = document.createElement('div');
      actions.className = 'actions';
      p.buttons.forEach(function (b, i) {
        var a = document.createElement('a');
        a.className = i === 0 ? 'btn main' : 'btn';
        a.href = direct(b.url);
        a.textContent = b.label;
        a.setAttribute('aria-label', p.name + ' ' + b.label);
        actions.append(a);
      });
      li.append(text, actions);
      ul.append(li);
    });
    ul.hidden = items.length === 0;
  }

  var days = document.getElementById('days');
  if (days) {
    var now = new Date();
    ['월', '화', '수', '목', '금'].forEach(function (name, i) {
      var s = document.createElement('span');
      s.className = 'day';
      s.textContent = name;
      if (now.getDay() === i + 1) {
        s.classList.add('today');
        var date = document.createElement('small');
        date.textContent = (now.getMonth() + 1) + '월 ' + now.getDate() + '일';
        s.append(date);
      }
      days.append(s);
    });
  }

  function show(list) {
    var teacher = document.getElementById('teacher');
    if (teacher) return fill(teacher, list.teacher);
    document.getElementById('timetable').href = list.timetable;
    fill(document.getElementById('more'), list.student);
  }

  var page = document.getElementById('teacher') ? '교사' : '학생';

  // 구글 시트의 표를 화면용 목록으로 바꿈
  // 열 순서: 보이기, 이름, 설명, 버튼1 이름, 버튼1 링크, 버튼2 이름, 버튼2 링크
  // 탭을 나누기 전의 시트는 두 번째 열이 '대상'이라, 그 열로 골라냄
  function parse(table) {
    var old = ((table.cols[1] && table.cols[1].label) || '').trim() === '대상';
    var list = { timetable: TIMETABLE_URL, student: [], teacher: [] };
    var items = page === '교사' ? list.teacher : list.student;
    var named = {};
    table.rows.forEach(function (r) {
      var v = r.c.map(function (c) { return c && c.v != null ? String(c.v).trim() : ''; });
      while (v.length < 8) v.push('');
      named[(old ? v[2] : v[1]) || ''] = 1;
      if (v[0] !== '예') return;
      var target = old ? v.splice(1, 1)[0] : page;
      if (!v[1] || target.split('+').indexOf(page) < 0) return;
      var buttons = [[v[3], v[4]], [v[5], v[6]]].filter(function (b) {
        return /^https:\/\/\S+$/.test(b[1]);
      }).map(function (b) { return { label: b[0] || '열기', url: b[1] }; });
      if (buttons.length) items.push({ name: v[1], desc: v[2], buttons: buttons });
    });
    // 사이트에 들어 있는 프로그램. 시트에 같은 이름을 적으면 시트 내용을 따름 (보이기를 '아니오'로 하면 숨김)
    if (page === '교사') BUILT_IN.forEach(function (p) { if (!named[p.name]) items.push(p); });
    return items.length || !old ? list : null;
  }

  // 1) 지난번에 받아 둔 목록이나 예비 목록을 바로 보여주고
  var KEY = 'programs-' + page;
  var first = { timetable: TIMETABLE_URL, student: STUDENT_PROGRAMS, teacher: TEACHER_PROGRAMS };
  var id = (SHEET_LINK.match(/\/spreadsheets\/d\/([\w-]+)/) || [])[1];
  if (id) {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY));
      if (saved && saved.id === id) first = saved.list;
      localStorage.removeItem('programs');
    } catch (e) {}
  }
  show(first);

  // 2) 시트의 '학생' 또는 '교사' 탭에서 최신 목록을 받아 바꿔 줌
  if (id) {
    window.onPrograms = function (res) {
      if (!res || !res.table) return;
      var list = parse(res.table);
      if (!list) return;
      show(list);
      try { localStorage.setItem(KEY, JSON.stringify({ id: id, list: list })); } catch (e) {}
    };
    var s = document.createElement('script');
    s.src = 'https://docs.google.com/spreadsheets/d/' + id + '/gviz/tq?headers=1&sheet=' + encodeURIComponent(page) +
      '&tqx=out:json;responseHandler:onPrograms&t=' + Date.now();
    document.body.append(s);
  }
})();
