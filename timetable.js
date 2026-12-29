// 학번을 넣으면 첫 화면에서 바로 시간표를 보여줍니다.
// 데이터는 시간표 앱스 스크립트(doPost)에서 받아옵니다.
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
    function cellHtml(st,c){
      var col=color(c.subject);
      var room = c.noRoom ? '' : (c.room && c.room !== homeRoom(st)) ? '<a class="room" href="map.html?q='+encodeURIComponent(mapName(c.room))+'">'+esc(c.room)+(/^\d-\d+$/.test(c.room)?' 교실':'')+'</a>'
                        : '<span class="room home">'+esc(homeRoom(st))+' 우리 반</span>';
      return '<div class="cls" style="--c:'+col[0]+';--cb:'+col[1]+'">'+
             '<div class="s">'+esc(c.subject)+'</div>'+
             (c.teacher?'<div class="t">'+esc(c.teacher)+' 선생님</div>':'')+ room +'</div>';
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
    return { week:week, day:day, usedDays:usedDays, usedPeriods:usedPeriods, homeRoom:homeRoom, color:color, todayName:todayName, esc:esc };
  })();

  var $ = function (id) { return document.getElementById(id); };
  var form = $('tt-form');
  if (!form) return;
  var KEY = 'myTimetable';
  var cur = null, mode = window.innerWidth > 820 ? 'week' : 'day', selDay = null, asked = 0;

  function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function save(res) { try { localStorage.setItem(KEY, JSON.stringify(res)); } catch (e) {} }
  function forget() { try { localStorage.removeItem(KEY); } catch (e) {} }

  // 학번이 주소에 남지 않도록 본문(POST)으로 보냄
  function ask(id) {
    var url = $('timetable').href.replace(/\/a\/macros\/[^/]+\/s\//, '/macros/s/').split('?')[0];
    return fetch(url, { method: 'POST', body: JSON.stringify({ id: id }), credentials: 'omit' })
      .then(function (r) { return r.json(); })
      .then(function (res) { if (typeof res.ok !== 'boolean') throw new Error('응답 오류'); return res; });
  }

  function open(res) {
    cur = res;
    var days = TT.usedDays(res.student), td = TT.todayName();
    if (days.indexOf(selDay) < 0) selDay = days.indexOf(td) >= 0 ? td : days[0];
    form.hidden = $('days').hidden = $('tt-hint').hidden = true;
    $('tt-result').hidden = false;
    render();
  }
  function close() {
    cur = null; selDay = null; asked++;
    form.hidden = $('days').hidden = $('tt-hint').hidden = false;
    $('tt-result').hidden = true;
    $('sid').value = '';
    $('sid').focus();
  }

  function render() {
    var st = cur.student, td = TT.todayName();
    $('tt-name').innerHTML = TT.esc(st.name) + ' <small>' + TT.esc(st.classOnly ? '학급 시간표' : st.grade + '학년 ' + st.cls + '반 ' + st.num + '번') + '</small>';
    $('v-day').setAttribute('aria-pressed', mode === 'day');
    $('v-week').setAttribute('aria-pressed', mode === 'week');
    var tabs = $('tt-days');
    tabs.hidden = mode !== 'day';
    tabs.textContent = '';
    TT.usedDays(st).forEach(function (d) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = d + (d === td ? ' (오늘)' : '');
      b.setAttribute('aria-pressed', d === selDay);
      b.onclick = function () { selDay = d; render(); };
      tabs.append(b);
    });
    $('tt-view').innerHTML = mode === 'day' ? TT.day(st, selDay) : TT.week(st);
  }

  function busy(on) {
    $('tt-go').disabled = on;
    $('tt-go').textContent = on ? '찾는 중' : '시간표 보기';
  }

  form.onsubmit = function (e) {
    e.preventDefault();
    var id = $('sid').value.trim(), n = ++asked;
    if (id.length < 5) { $('tt-msg').textContent = '학번 5자리를 입력해 주세요.'; return; }
    $('tt-msg').textContent = '';
    busy(true);
    ask(id).then(function (res) {
      busy(false);
      if (n !== asked) return;
      if (!res.ok) { $('tt-msg').textContent = res.message; return; }
      if ($('keep').checked) save(res); else forget();
      $('sid').blur();
      open(res);
    }, function () {
      // 바로 불러올 수 없으면 예전처럼 시간표 앱으로 이동
      busy(false);
      if (n === asked) location.href = $('timetable').href;
    });
  };
  $('sid').oninput = function () { this.value = this.value.replace(/\D/g, ''); };
  $('keep').onchange = function () { if (!this.checked) forget(); };
  $('v-day').onclick = function () { mode = 'day'; render(); };
  $('v-week').onclick = function () { mode = 'week'; render(); };
  $('tt-other').onclick = close;
  $('tt-image').onclick = function () {
    var st = cur.student, cells = {};
    Object.keys(st.cells).forEach(function (k) {
      var c = st.cells[k], room = c.room || TT.homeRoom(st);
      cells[k] = [{ subject: c.subject, info: [c.teacher, c.noRoom ? '' : room === TT.homeRoom(st) ? '우리 반' : room] }];
    });
    TimetableImage.open({ title: st.name, sub: st.classOnly ? '학급 시간표' : st.grade + '학년 ' + st.cls + '반 ' + st.num + '번', days: TT.usedDays(st),
      periods: TT.usedPeriods(st), cells: cells, color: TT.color, file: '내 시간표' });
  };

  // 기억해 둔 시간표는 바로 보여주고, 바뀐 내용이 있으면 조용히 새로 받아옴
  var saved = load();
  if (saved && saved.ok && saved.student) {
    $('keep').checked = true;
    open(saved);
    var n = ++asked;
    ask(String(saved.student.id)).then(function (res) {
      if (n !== asked || !res.ok) return;
      save(res);
      if (JSON.stringify(res) !== JSON.stringify(cur)) open(res);
    }, function () {});
  }
})();
