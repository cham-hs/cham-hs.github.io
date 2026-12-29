// '전체교사 시간표' 엑셀을 읽습니다. 행 번호가 아니라 머리글('교사', '월'~'금', '시수', '담임')을 찾아서 읽으므로
// 줄이나 선생님 수가 달라져도 됩니다.
window.TeacherSheet = (function () {
  var DAYS = ['월', '화', '수', '목', '금', '토'];
  function flat(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }

  function parse(rows) {
    var h = -1;
    rows.some(function (r, i) {
      var t = r.map(flat);
      if (t.indexOf('교사') >= 0 && t.indexOf('월') >= 0 && t.indexOf('금') >= 0) { h = i; return true; }
      return false;
    });
    if (h < 0) throw new Error("'교사'와 '월~금'이 적힌 머리글 줄을 찾지 못했어요. 전체 교사 시간표 파일이 맞는지 확인해 주세요.");
    var head = rows[h].map(flat), who = head.indexOf('교사'), total = head.indexOf('시수'), home = head.lastIndexOf('담임');
    var nums = rows[h + 1] || [], slots = {}, day = '';
    for (var c = who + 1; c < (total > who ? total : head.length); c++) {
      if (DAYS.indexOf(head[c]) >= 0) day = head[c];
      var p = parseInt(flat(nums[c]), 10);
      if (day && p) slots[c] = p + '-' + day;
    }
    if (Object.keys(slots).length < 20) throw new Error('요일 아래에 교시 숫자가 있는 줄을 찾지 못했어요.');

    // 이름이 있는 줄이 한 선생님의 시작. '2학년', '3학년'은 선택군 안내 줄이라 건너뜀
    var starts = [];
    for (var i = h + 2; i < rows.length; i++) {
      var n = flat((rows[i] || [])[who]).replace(/\s/g, '');
      if (/^[가-힣]{2,5}(\(.+\))?$/.test(n) && !/학년/.test(n)) starts.push([i, n]);
    }
    if (!starts.length) throw new Error('선생님 이름을 찾지 못했어요.');

    var warn = [], seen = {};
    var list = starts.map(function (s, k) {
      var r = s[0], end = Math.min(k + 1 < starts.length ? starts[k + 1][0] : r + 3, r + 3), cells = {};
      function at(row, col) { return row < end ? flat((rows[row] || [])[col]) : ''; }
      Object.keys(slots).forEach(function (c) {
        var subject = at(r, c), room = at(r + 1, c), place = at(r + 2, c);
        if (!subject) { if (room) warn.push(s[1] + ' ' + slots[c] + ': 교실만 있고 과목이 없어요.'); return; }
        var m = subject.match(/^([A-Z])\s*([가-힣].*)$/), cell = { s: m ? m[2] : subject };
        if (m) cell.g = m[1];
        if (room) cell.r = room;
        if (place) cell.p = place;
        cells[slots[c]] = cell;
      });
      var n = Object.keys(cells).length, want = total > 0 ? parseInt(at(r, total), 10) : NaN;
      if (want === want && want !== n) warn.push(s[1] + ': 시수는 ' + want + '인데 수업은 ' + n + '개예요.');
      if (seen[s[1]]) warn.push(s[1] + ': 같은 이름이 두 번 나와요. 이름 뒤에 (과목)을 붙여 구분해 주세요.');
      seen[s[1]] = true;
      var hr = home > 0 ? at(r, home) : '';
      return { name: s[1], home: /^\d-\d+$/.test(hr) ? hr : '', hours: want === want ? want : n, cells: cells };
    });
    var term = '';
    rows.slice(0, h + 1).forEach(function (r) { r.forEach(function (v) { var m = flat(v).match(/\d{4}학년도\s*\d학기/); if (m && !term) term = m[0]; }); });
    return { term: term, teachers: list, warnings: warn };
  }

  function read(buffer) {
    var book = XLSX.read(new Uint8Array(buffer), { type: 'array' }), err = null;
    for (var i = 0; i < book.SheetNames.length; i++) {
      try {
        return parse(XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[i]], { header: 1, raw: false, defval: '', blankrows: true, range: 0 }));
      } catch (e) { err = err || e; }
    }
    throw err || new Error('빈 파일이에요.');
  }
  return { read: read, parse: parse };
})();
