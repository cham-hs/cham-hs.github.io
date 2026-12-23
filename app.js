// 화면을 그리는 코드입니다. 프로그램 추가·수정은 programs.js에서 하세요.
(function () {
  function fill(ul, items) {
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
    document.getElementById('timetable').href = TIMETABLE_URL;
    fill(document.getElementById('more'), STUDENT_PROGRAMS);
  }

  var teacher = document.getElementById('teacher');
  if (teacher) fill(teacher, TEACHER_PROGRAMS);
})();
