// 프로그램 목록은 구글 시트에서 관리합니다. 시트를 고치면 사이트에 자동으로 반영됩니다.
// 아래 따옴표 안에 구글 시트 주소를 통째로 붙여넣으세요. (이 파일은 이때 한 번만 고치면 됩니다)
const SHEET_LINK = 'https://docs.google.com/spreadsheets/d/1beymBNzhsG57uj71NBuq2Wc1CVydN85CmxeRe85JOjk/edit?gid=49409946#gid=49409946';


// ---------------------------------------------------------------
// 아래는 시트를 못 불러올 때 대신 보여주는 예비 목록입니다. 평소에는 고칠 필요가 없습니다.
// 누구나 볼 수 있는 파일입니다. 비밀번호, 인증키, 학생 정보는 절대 적지 마세요.

const TIMETABLE_URL = 'https://script.google.com/a/macros/cham.sen.hs.kr/s/AKfycbzB0QNhmjdtSzfQo8WS9qfkTPyvGWJeFjxAqhB2INNzNj8R2El9e30veUz2VT-pzJ3A/exec';
// 교직원 자리와 시간표(staff.html)가 자료를 받아오는 주소. 암호 접속용으로 따로 만든 배포의 /exec 주소입니다.
const STAFF_URL = 'https://script.google.com/macros/s/AKfycbyGCeL_zh2-nYNp7vdsW_qTtruH_xlNcUfb4iXrXZmaRAH367S1mrb11_Jw2Q7lR8jh/exec';
// 위 주소가 있으면, 목록에 적힌 자리 찾기(구글 로그인) 링크를 암호로 여는 staff.html 로 바꿔 줍니다.
const SEAT_ID = 'AKfycbzGB-TM-vP6kKsW0VhZrWXtzT4tIoOIht1kyiyL9UO2JkCTgdMTV-6Mz_iGLR8stYc';
const EXAM_URL = 'https://script.google.com/a/macros/cham.sen.hs.kr/s/AKfycbw4kHC-YucujjdSBSvbSS8YgerUOl_ol438Lrsbbdz70fgS1WJrZ3LQ5INqUGxyWM0/exec';

// 출결도우미: 학생 정보가 없는 원본 시트의 주소를 쓰고, 끝은 edit이 아니라 copy로 적습니다.
// 비워 두면('') 교사용 페이지에서 사라집니다.
const ATTENDANCE_COPY_URL = 'https://docs.google.com/spreadsheets/d/1Tsgw2zHo44CeH_8_buYC0F7zztcM5kG-q7ZQqe5UgE8/copy';

// 학생 페이지의 시간표 아래에 더 보여줄 프로그램 (지금은 없음)
const STUDENT_PROGRAMS = [
];

// 교사용 페이지에 보여줄 프로그램
const TEACHER_PROGRAMS = [
  {
    name: '학력평가 안내판',
    desc: '교실 전자칠판에 시험 시간표와 응시 인원을 띄웁니다.',
    buttons: [
      { label: '안내판 열기', url: EXAM_URL },
    ],
  },
  {
    name: '학생별 시간표',
    desc: '학번으로 학생 시간표를 찾습니다. 시간표 PDF는 관리 화면에서 올립니다.',
    buttons: [
      { label: '시간표 찾기', url: TIMETABLE_URL },
      { label: '시간표 관리', url: TIMETABLE_URL + '?page=admin' },
    ],
  },
];

// 시트에 적지 않아도 교사용 페이지에 나오는, 이 사이트에 들어 있는 프로그램
const BUILT_IN = [
  {
    name: '명렬표 도우미',
    desc: '우리 반 명단으로 체크, 날짜, 서명, 메모 명렬표를 인쇄하고 화면에서 제출을 확인합니다.',
    buttons: [{ label: '열기', url: 'roster.html' }],
  },
  {
    name: '문서 표지 도우미',
    desc: '수행평가 묶음, 가정통신문 회수, 반별 구분지, 보고서, 파일·봉투 라벨 표지를 골라 바로 인쇄합니다.',
    buttons: [{ label: '열기', url: 'cover.html' }],
  },
  {
    name: '자리 바꾸기',
    desc: '저장한 명단으로 자리와 모둠, 당번을 뽑아 전자칠판에 띄우거나 인쇄합니다.',
    buttons: [{ label: '열기', url: 'seats.html' }],
  },
  {
    name: '생기부 점검',
    desc: '글자 수와 바이트, 쓰면 안 되는 표현, 학생끼리 겹치는 문장을 찾아 줍니다.',
    buttons: [{ label: '열기', url: 'record.html' }],
  },
];
BUILT_IN.forEach((p) => TEACHER_PROGRAMS.push(p));

if (ATTENDANCE_COPY_URL) {
  TEACHER_PROGRAMS.push({
    name: '출결도우미',
    desc: '월별 출결상황표와 결석계를 출력합니다. 내 드라이브에 사본을 만들어 쓰세요.',
    buttons: [{ label: '내 사본 만들기', url: ATTENDANCE_COPY_URL }],
  });
}
