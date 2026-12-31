// 나이스에서 충암고 학사일정을 받아 schedule.json 으로 저장합니다. (깃허브가 매일 자동으로 실행)
// 인증키가 없으면 한 번에 앞의 5건만 주므로, 마지막으로 받은 날짜부터 이어서 다시 부릅니다.
import { readFileSync, writeFileSync } from 'node:fs';

const API = 'https://open.neis.go.kr/hub/SchoolSchedule?Type=json&pIndex=1&pSize=5&ATPT_OFCDC_SC_CODE=B10&SD_SCHUL_CODE=7010248';
const FILE = 'schedule.json';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ymd = (d) => d.toISOString().slice(0, 10).replaceAll('-', '');
const next = (s) => ymd(new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6) + 1)));

async function get(query) {
  for (let n = 1; ; n++) {
    try {
      const r = await fetch(API + query, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      if (j.SchoolSchedule) return { total: j.SchoolSchedule[0].head[0].list_total_count, rows: j.SchoolSchedule[1].row };
      if (j.RESULT?.CODE === 'INFO-200') return { total: 0, rows: [] };
      throw new Error(JSON.stringify(j).slice(0, 200));
    } catch (e) {
      if (n === 4) throw e;
      await wait(3000 * n);
    }
  }
}

// 한국 시각 기준: 지난달 1일부터 다음 학년도 끝까지
const now = new Date(Date.now() + 9 * 3600e3), Y = now.getUTCFullYear(), M = now.getUTCMonth();
const to = `${M < 2 ? Y + 1 : Y + 2}0228`;
let from = ymd(new Date(Date.UTC(Y, M - 1, 1))), rows = [];
while (from <= to) {
  const { total, rows: got } = await get(`&AA_FROM_YMD=${from}&AA_TO_YMD=${to}`);
  if (!got.length) break;
  const last = got.at(-1).AA_YMD;
  if (total <= got.length) { rows.push(...got); break; }
  if (last === got[0].AA_YMD) { rows.push(...got); from = next(last); }     // 하루에 5건이 넘으면 앞의 5건만
  else { rows.push(...got.filter((r) => r.AA_YMD < last)); from = last; }    // 마지막 날은 잘렸을 수 있어 다시 받음
  await wait(150);
}
if (!rows.length) throw new Error('받은 일정이 없음');

// [날짜, 이름, 학년들, 휴일이면 1]
const days = rows.filter((r) => r.EVENT_NM && r.EVENT_NM !== '토요휴업일').map((r) => [
  r.AA_YMD, r.EVENT_NM.trim(),
  [r.ONE_GRADE_EVENT_YN, r.TW_GRADE_EVENT_YN, r.THREE_GRADE_EVENT_YN].map((v, i) => (v === 'Y' ? i + 1 : '')).join(''),
  /휴업|공휴/.test(r.SBTR_DD_SC_NM || '') ? 1 : 0,
]);
let old = null;
try { old = JSON.parse(readFileSync(FILE, 'utf8')); } catch {}
const today = ymd(now);
// 바뀐 것이 없으면 일주일에 한 번만 확인 날짜를 새로 적음
if (old && JSON.stringify(old.days) === JSON.stringify(days) && now.getUTCDay() !== 1) console.log('바뀐 일정 없음', days.length);
else {
  writeFileSync(FILE, `{"checked":"${today}","days":[\n${days.map((d) => JSON.stringify(d)).join(',\n')}\n]}\n`);
  console.log('저장', days.length);
}
