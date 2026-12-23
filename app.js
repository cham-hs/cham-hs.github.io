// 화면을 그리는 코드입니다. 프로그램 추가·수정은 구글 시트에서 하세요.
(function () {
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
        a.href = b.url;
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

  // 구글 시트의 표를 화면용 목록으로 바꿈
  // 열 순서: 보이기, 대상, 이름, 설명, 버튼1 이름, 버튼1 링크, 버튼2 이름, 버튼2 링크
  function parse(table) {
    var list = { timetable: TIMETABLE_URL, student: [], teacher: [] };
    var used = 0;
    table.rows.forEach(function (r) {
      var v = [];
      for (var i = 0; i < 8; i++) {
        var c = r.c[i];
        v.push(c && c.v != null ? String(c.v).trim() : '');
      }
      if (v[0] !== '예') return;
      var buttons = [[v[4], v[5]], [v[6], v[7]]].filter(function (b) {
        return /^https:\/\/\S+$/.test(b[1]);
      }).map(function (b) { return { label: b[0] || '열기', url: b[1] }; });
      if (!buttons.length) return;
      if (v[1] === '학생 첫 화면 시간표') { list.timetable = buttons[0].url; used++; return; }
      if (!v[2]) return;
      var item = { name: v[2], desc: v[3], buttons: buttons };
      if (v[1] === '학생' || v[1] === '학생+교사') { list.student.push(item); used++; }
      if (v[1] === '교사' || v[1] === '학생+교사') { list.teacher.push(item); used++; }
    });
    return used ? list : null;
  }

  // 1) 지난번에 받아 둔 목록이나 예비 목록을 바로 보여주고
  var first = { timetable: TIMETABLE_URL, student: STUDENT_PROGRAMS, teacher: TEACHER_PROGRAMS };
  var id = (SHEET_LINK.match(/\/spreadsheets\/d\/([\w-]+)/) || [])[1];
  if (id) {
    try {
      var saved = JSON.parse(localStorage.getItem('programs'));
      if (saved && saved.id === id) first = saved.list;
    } catch (e) {}
  }
  show(first);

  // 2) 시트에서 최신 목록을 받아 바꿔 줌
  if (id) {
    window.onPrograms = function (res) {
      if (!res || !res.table) return;
      var list = parse(res.table);
      if (!list) return;
      show(list);
      try { localStorage.setItem('programs', JSON.stringify({ id: id, list: list })); } catch (e) {}
    };
    var s = document.createElement('script');
    s.src = 'https://docs.google.com/spreadsheets/d/' + id +
      '/gviz/tq?headers=1&tqx=out:json;responseHandler:onPrograms&t=' + Date.now();
    document.body.append(s);
  }
})();
