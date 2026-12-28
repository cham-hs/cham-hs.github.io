// 선생님 이름을 넣으면 어느 교무실에 계신지 알려줍니다.
// 명단은 이 사이트에 없고, 찾은 선생님의 이름과 장소만 시간표 앱스 스크립트에서 받아옵니다.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var form = $('who-form');
  if (!form) return;
  var asked = 0;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function message(text) { $('who-found').textContent = ''; $('who-found').append(el('p', '', text)); }

  form.onsubmit = function (e) {
    e.preventDefault();
    var name = $('who').value.replace(/\s+/g, '').replace(/(선생님|쌤)$/, ''), n = ++asked, go = $('who-go');
    if (name.length < 2) { message('선생님 이름을 두 글자 이상 적어 주세요.'); return; }
    var url = $('timetable').href.replace(/\/a\/macros\/[^/]+\/s\//, '/macros/s/').split('?')[0];
    go.disabled = true;
    go.textContent = '찾는 중';
    fetch(url, { method: 'POST', body: JSON.stringify({ teacher: name }), credentials: 'omit' })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok || !Array.isArray(res.teachers)) throw new Error(res.message);
        return res.teachers;
      })
      .then(function (list) {
        done();
        if (n !== asked) return;
        if (!list.length) { message('찾지 못했어요. 이름을 다시 확인해 주세요.'); return; }
        $('who-found').textContent = '';
        list.forEach(function (t) {
          var p = el('p', 'who-line');
          var a = el('a', '', '배치도 보기');
          a.href = 'map.html?q=' + encodeURIComponent(t.place);
          p.append(el('b', '', t.name + ' 선생님'), ' ', el('strong', '', t.place + (t.where ? ' (' + t.where + ')' : '')), ' ', a);
          $('who-found').append(p);
        });
        $('who').blur();
      })
      .catch(function () { done(); if (n === asked) message('지금은 찾을 수 없어요. 잠시 뒤 다시 시도해 주세요.'); });
    function done() { go.disabled = false; go.textContent = '찾기'; }
  };
})();
