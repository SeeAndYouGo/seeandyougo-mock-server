const express = require("express");
const app = express();
app.use(express.json());

// =========================
// KST 유틸 (서버가 UTC여도 KST 기준 계산)
// =========================
function nowKST() {
  // Node에서 timeZone 적용한 "현지 시각 문자열"을 Date로 재파싱
  return new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function yyyymmdd(date) {
  const y = date.getFullYear();
  const m = pad2(date.getMonth() + 1);
  const d = pad2(date.getDate());
  return `${y}${m}${d}`;
}

function yyyymmddhhmmss(date) {
  const y = date.getFullYear();
  const m = pad2(date.getMonth() + 1);
  const d = pad2(date.getDate());
  const hh = pad2(date.getHours());
  const mm = pad2(date.getMinutes());
  const ss = pad2(date.getSeconds());
  return `${y}${m}${d}${hh}${mm}${ss}`;
}

function floorTo5MinKST(date) {
  const d = new Date(date);
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() - (d.getMinutes() % 5));
  return d;
}

function startOfWeekMonday(date) {
  // 월요일 시작(월=1..일=0)
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0=Sun,1=Mon,...6=Sat
  const diff = day === 0 ? -6 : 1 - day; // 일요일이면 -6, 그 외는 월요일로 이동
  d.setDate(d.getDate() + diff);
  return d;
}

function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

function isWeekend(date) {
  const day = date.getDay();
  return day === 0 || day === 6; // Sun or Sat
}

// =========================
// 더미 데이터 템플릿 (메뉴는 고정, 날짜만 변동)
// =========================

// 제2학생회관: 조식(학생식당만), 중식(학생식당+교직원식당)
const HQ2_BREAKFAST_ITEMS = [
  { MENU_KORN_NM: "**천원의 아침 무료배식", MENU_PRC: "" },
  { MENU_KORN_NM: "해물볶음밥", MENU_PRC: "1000" },
  { MENU_KORN_NM: "닭강정(매운소스)", MENU_PRC: "1000" },
  { MENU_KORN_NM: "깍두기", MENU_PRC: "1000" },
  { MENU_KORN_NM: "맑은우동국물", MENU_PRC: "1000" }
];

const HQ2_LUNCH_STUDENT_MAIN = [
  "목살필라프&계란후라이",
  "제육덮밥",
  "치킨마요덮밥",
  "김치볶음밥&계란후라이",
  "카레라이스"
];

const HQ2_LUNCH_STAFF_SET = [
  { MENU_KORN_NM: "생선까스", MENU_PRC: "6000" },
  { MENU_KORN_NM: "순두부찌개", MENU_PRC: "6000" },
  { MENU_KORN_NM: "어묵볶음", MENU_PRC: "6000" },
  { MENU_KORN_NM: "깍두기", MENU_PRC: "6000" },
  { MENU_KORN_NM: "미역줄기볶음", MENU_PRC: "6000" }
];

// 제3학생회관: 중식(학생식당 1000~3000 500단위), 중식(교직원 6000), 석식(교직원 6000)
const HQ3_LUNCH_STUDENT_MENUS = ["비빔밥", "불고기덮밥", "김치찌개", "돈까스", "잔치국수"];
const HQ3_STAFF_LUNCH_SET = ["부대찌개", "닭볶음탕", "소불고기", "제육볶음", "된장찌개"];
const HQ3_STAFF_DINNER_SET = ["오징어볶음", "치킨커틀렛", "동태찌개", "불닭볶음", "카레돈까스"];
const HQ3_STUDENT_PRICES = ["1000", "1500", "2000", "2500", "3000"];

// 제4학생회관: 중식(학생식당 6000)
const HQ4_LUNCH_MENUS = ["돈코츠라멘", "치즈돈까스", "불고기비빔밥", "짬뽕", "마파두부덮밥"];

// 생활과학대학: 중식(학생식당 6000)
const LIFESCI_LUNCH_MENUS = ["순살치킨덮밥", "소고기무국&제육", "비빔국수", "떡갈비정식", "김치나베"];

// 공통 필드
const PAGECNT = "46";

// “요일별로 메뉴 고정”되게 인덱스 결정(요청마다 랜덤 X, 날짜 기반으로 결정)
function indexByDate(date, modulo) {
  // YYYYMMDD를 숫자로 보고 간단 해시
  const key = Number(yyyymmdd(date));
  return key % modulo;
}

// =========================
// FoodInfo RESULT 생성
// =========================
function buildFoodInfoResultForWeek(requestKstDate) {
  const monday = startOfWeekMonday(requestKstDate);

  // 월~일 7일 중 주말 제외(=월~금만)
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(monday, i);
    if (!isWeekend(d)) days.push(d);
  }

  const result = [];

  for (const d of days) {
    const ymd = yyyymmdd(d);

    // ---- 제2학생회관 ----
    const cafe2 = "제2학생회관(인재개발원)(Headquarters of Career Services)";

    // 조식 - 학생식당(고정 아이템)
    for (const item of HQ2_BREAKFAST_ITEMS) {
      result.push({
        PAGECNT,
        MENU_KORN_NM: item.MENU_KORN_NM,
        CAFE_DIV_NM: cafe2,
        CAFE_DTL_DIV_NM: "학생식당",
        FOOM_DIV_NM: "조식",
        MENU_PRC: item.MENU_PRC,
        FOOM_YMD: ymd
      });
    }

    // 중식 - 학생식당(메인 1개, 가격 4500 고정)
    const idx2Lunch = indexByDate(d, HQ2_LUNCH_STUDENT_MAIN.length);
    result.push({
      PAGECNT,
      MENU_KORN_NM: HQ2_LUNCH_STUDENT_MAIN[idx2Lunch],
      CAFE_DIV_NM: cafe2,
      CAFE_DTL_DIV_NM: "학생식당",
      FOOM_DIV_NM: "중식",
      MENU_PRC: "4500",
      FOOM_YMD: ymd
    });

    // 중식 - 교직원식당(세트 고정)
    for (const item of HQ2_LUNCH_STAFF_SET) {
      result.push({
        PAGECNT,
        MENU_KORN_NM: item.MENU_KORN_NM,
        CAFE_DIV_NM: cafe2,
        CAFE_DTL_DIV_NM: "교직원식당",
        FOOM_DIV_NM: "중식",
        MENU_PRC: item.MENU_PRC,
        FOOM_YMD: ymd
      });
    }

    // ---- 제3학생회관 ----
    const cafe3 = "제3학생회관";

    // 중식 - 학생식당(가격 1000~3000 500단위, 날짜 기반으로 고정 선택)
    const idx3 = indexByDate(d, HQ3_LUNCH_STUDENT_MENUS.length);
    const priceIdx3 = indexByDate(d, HQ3_STUDENT_PRICES.length);
    result.push({
      PAGECNT,
      MENU_KORN_NM: HQ3_LUNCH_STUDENT_MENUS[idx3],
      CAFE_DIV_NM: cafe3,
      CAFE_DTL_DIV_NM: "학생식당",
      FOOM_DIV_NM: "중식",
      MENU_PRC: HQ3_STUDENT_PRICES[priceIdx3],
      FOOM_YMD: ymd
    });

    // 중식 - 교직원식당(6000)
    result.push({
      PAGECNT,
      MENU_KORN_NM: HQ3_STAFF_LUNCH_SET[idx3],
      CAFE_DIV_NM: cafe3,
      CAFE_DTL_DIV_NM: "교직원식당",
      FOOM_DIV_NM: "중식",
      MENU_PRC: "6000",
      FOOM_YMD: ymd
    });

    // 석식 - 교직원식당(6000)
    result.push({
      PAGECNT,
      MENU_KORN_NM: HQ3_STAFF_DINNER_SET[idx3],
      CAFE_DIV_NM: cafe3,
      CAFE_DTL_DIV_NM: "교직원식당",
      FOOM_DIV_NM: "석식",
      MENU_PRC: "6000",
      FOOM_YMD: ymd
    });

    // ---- 제4학생회관 ----
    const cafe4 = "제4학생회관";
    const idx4 = indexByDate(d, HQ4_LUNCH_MENUS.length);
    result.push({
      PAGECNT,
      MENU_KORN_NM: HQ4_LUNCH_MENUS[idx4],
      CAFE_DIV_NM: cafe4,
      CAFE_DTL_DIV_NM: "학생식당",
      FOOM_DIV_NM: "중식",
      MENU_PRC: "6000",
      FOOM_YMD: ymd
    });

    // ---- 생활과학대학 ----
    const cafeLife = "생활과학대학";
    const idxLife = indexByDate(d, LIFESCI_LUNCH_MENUS.length);
    result.push({
      PAGECNT,
      MENU_KORN_NM: LIFESCI_LUNCH_MENUS[idxLife],
      CAFE_DIV_NM: cafeLife,
      CAFE_DTL_DIV_NM: "학생식당",
      FOOM_DIV_NM: "중식",
      MENU_PRC: "6000",
      FOOM_YMD: ymd
    });
  }

  return result;
}

// =========================
// 라우트
// =========================

// 헬스체크
app.get("/", (req, res) => res.status(200).send("ok"));

// 1) WifiAllInfo
app.post("/svc/offcam/pub/WifiAllInfo", (req, res) => {
  const kst = nowKST();
  const floored = floorTo5MinKST(kst);
  const crtDt = yyyymmddhhmmss(floored); // 예: 20260228140500 (초=00)

  // 템플릿 복사 + CRT_DT만 치환
  const result = WIFI_TEMPLATE_RESULT.map((row) => ({
    ...row,
    CRT_DT: crtDt
  }));

  res.json({
    OutBlock: [{ MSG: "success (2564)", PostMsg: "" }],
    RESULT: result
  });
});

// 2) FoodInfo
app.post("/svc/offcam/pub/FoodInfo", (req, res) => {
  // AUTH_KEY, page는 무시(검사 안 함 / page 1~3 상관없이 동일)
  const kst = nowKST();
  const result = buildFoodInfoResultForWeek(kst);

  res.json({
    OutBlock: [{ MSG: "success (2564)", PostMsg: "" }],
    RESULT: result
  });
});

// Render는 PORT 환경변수로 내려줌
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`listening on ${PORT}`));


// =========================
// Connection 데이터 템플릿 (인원수는 고정, 날짜와 시간만 변동)
// =========================
const WIFI_TEMPLATE_RESULT =  [
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 5
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 5
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 5
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  2F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  4F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  4F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  4F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  4F",
            "CLIENT": 3
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  4F",
            "CLIENT": 6
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  4F",
            "CLIENT": 6
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  4F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  4F",
            "CLIENT": 3
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  4F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  4F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  4F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  5F",
            "CLIENT": 6
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  5F",
            "CLIENT": 4
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  5F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  5F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  5F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  5F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  5F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  5F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  6F",
            "CLIENT": 12
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대  6F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 1F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 1F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 1F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 1F",
            "CLIENT": 8
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 1F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 1F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 1F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 1F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 1F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 3F",
            "CLIENT": 6
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 3F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 3F",
            "CLIENT": 5
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 3F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 3F",
            "CLIENT": 3
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 3F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 3F",
            "CLIENT": 4
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 3F",
            "CLIENT": 4
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 3F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 7F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 7F",
            "CLIENT": 5
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 7F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 생활과학대학 > 생활과학대 7F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_1F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_1F",
            "CLIENT": 9
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_1F",
            "CLIENT": 17
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_1F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_1F",
            "CLIENT": 8
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_1F",
            "CLIENT": 12
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_1F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_2F",
            "CLIENT": 12
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_2F",
            "CLIENT": 10
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_2F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_2F",
            "CLIENT": 4
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_2F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_2F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_2F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_2F",
            "CLIENT": 8
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_2F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_2F",
            "CLIENT": 3
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_2F",
            "CLIENT": 3
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_2F",
            "CLIENT": 9
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_2F",
            "CLIENT": 14
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_2F",
            "CLIENT": 7
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_3F",
            "CLIENT": 7
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_3F",
            "CLIENT": 4
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_3F",
            "CLIENT": 3
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_3F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_B1F",
            "CLIENT": 22
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제1학생회관 > Je1_Hak_B1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 1F",
            "CLIENT": 12
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 1F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 1F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 2F",
            "CLIENT": 8
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 2F",
            "CLIENT": 4
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 2F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 2F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 2F",
            "CLIENT": 4
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 2F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 2F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 2F",
            "CLIENT": 6
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 2F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 2F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 2F",
            "CLIENT": 10
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 2F",
            "CLIENT": 4
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 2F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 2F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 3F",
            "CLIENT": 7
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 3F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 3F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 3F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 3F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제2학생회관 > 제2학 3F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제3학생회관 > Je3_Hak_1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제3학생회관 > Je3_Hak_1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제3학생회관 > Je3_Hak_1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제3학생회관 > Je3_Hak_1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제3학생회관 > Je3_Hak_1F",
            "CLIENT": 3
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제3학생회관 > Je3_Hak_1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제3학생회관 > Je3_Hak_1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제3학생회관 > Je3_Hak_1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제3학생회관 > Je3_Hak_2F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제3학생회관 > Je3_Hak_2F",
            "CLIENT": 3
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제3학생회관 > Je3_Hak_3F",
            "CLIENT": 11
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제3학생회관 > Je3_Hak_3F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제3학생회관 > Je3_Hak_3F",
            "CLIENT": 5
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제3학생회관 > Je3_Hak_B1F",
            "CLIENT": 9
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관1F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관1F",
            "CLIENT": 2
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관1F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관1F",
            "CLIENT": 4
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관1F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관2F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관2F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관2F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관2F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관2F",
            "CLIENT": 4
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관2F",
            "CLIENT": 3
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관2F",
            "CLIENT": 1
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관3F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관3F",
            "CLIENT": 4
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관3F",
            "CLIENT": 0
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관3F",
            "CLIENT": 3
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관3F",
            "CLIENT": 3
        },
        {
            "CRT_DT": "20251117170016",
            "LOCATION": "Chungnam National University > 제4학생회관 > 제4학생회관3F",
            "CLIENT": 2
        }
    ];