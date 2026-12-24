// 나이스 교육정보 개방 포털에서 충암고 급식을 불러옵니다.
// 하루치씩 부르면 인증키가 없어도 되므로, 이 파일에 인증키를 적지 마세요. (누구나 볼 수 있습니다)
(function () {
  var box = document.getElementById('meal');
  if (!box) return;

  var API = 'https://open.neis.go.kr/hub/mealServiceDietInfo?Type=json&ATPT_OFCDC_SC_CODE=B10&SD_SCHUL_CODE=7010248&MLSV_YMD=';
  var SCHOOL_PAGE = 'https://cham.sen.hs.kr/74939/subMenu.do';
  var ALLERGY = ['난류', '우유', '메밀', '땅콩', '대두', '밀', '고등어', '게', '새우', '돼지고기', '복숭아', '토마토',
    '아황산류', '호두', '닭고기', '쇠고기', '오징어', '조개류(굴, 전복, 홍합 포함)', '잣'];
  var cache = {};

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()); }
  // 주말은 건너뛰고 하루씩 이동
  function move(d, step) {
    var n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + step);
    while (n.getDay() === 0 || n.getDay() === 6) n.setDate(n.getDate() + step);
    return n;
  }

  var day = new Date();
  if (day.getDay() === 0 || day.getDay() === 6) day = move(day, 1);

  var head = el('div', 'meal-head');
  var nav = el('div', 'meal-nav');
  var prev = el('button', '', '‹'), next = el('button', '', '›'), date = el('span', 'meal-date');
  prev.type = next.type = 'button';
  prev.setAttribute('aria-label', '전날 급식');
  next.setAttribute('aria-label', '다음 날 급식');
  nav.append(prev, date, next);
  head.append(el('h2', '', '급식'), nav);
  var body = el('div', 'meal-body');
  body.setAttribute('aria-live', 'polite');
  var info = el('details', 'meal-info');
  info.append(el('summary', '', '알레르기 번호 보기'),
    el('p', '', ALLERGY.map(function (n, i) { return (i + 1) + ' ' + n; }).join(', ')));
  box.append(head, body, info);

  function load(d) {
    var key = ymd(d);
    if (!cache[key]) {
      cache[key] = fetch(API + key).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }).then(function (j) {
        if (j.mealServiceDietInfo) return j.mealServiceDietInfo[1].row;
        if (j.RESULT && j.RESULT.CODE === 'INFO-200') return [];
        throw new Error('응답 오류');
      });
      cache[key].catch(function () { delete cache[key]; });
    }
    return cache[key];
  }

  function draw(rows) {
    body.textContent = '';
    info.hidden = !rows.length;
    if (!rows.length) { body.append(el('p', 'meal-msg', '등록된 급식이 없는 날이에요.')); return; }
    rows.forEach(function (r) {
      var kcal = parseFloat(r.CAL_INFO);
      body.append(el('p', 'meal-kind', r.MMEAL_SC_NM + (kcal ? ' ' + Math.round(kcal) + 'kcal' : '')));
      var ul = el('ul', 'meal-list');
      String(r.DDISH_NM || '').split(/<br\s*\/?>/i).forEach(function (line) {
        var m = line.trim().match(/^(.*?)\s*(?:\(([\d.\s]+)\))?$/);
        var name = m[1].replace(/^\*+/, '').replace(/[.!\s]+$/, '');
        if (!name) return;
        var li = el('li', '', name);
        if (m[2]) li.append(' ', el('small', '', m[2].trim().replace(/\.$/, '').split('.').join(', ')));
        ul.append(li);
      });
      body.append(ul);
    });
  }

  function show() {
    var now = day, today = ymd(now) === ymd(new Date());
    date.textContent = (now.getMonth() + 1) + '월 ' + now.getDate() + '일 ' + '일월화수목금토'[now.getDay()] + '요일';
    date.classList.toggle('today', today);
    body.textContent = '';
    info.hidden = true;
    body.append(el('p', 'meal-msg', '급식을 불러오고 있어요.'));
    load(now).then(function (rows) { if (now === day) draw(rows); }, function () {
      if (now !== day) return;
      body.textContent = '';
      var p = el('p', 'meal-msg', '급식을 불러오지 못했어요. 잠시 뒤 새로고침하거나 ');
      var a = el('a', '', '학교 홈페이지 급식');
      a.href = SCHOOL_PAGE;
      p.append(a, '에서 확인하세요.');
      body.append(p);
    });
  }

  prev.onclick = function () { day = move(day, -1); show(); };
  next.onclick = function () { day = move(day, 1); show(); };
  show();
})();
