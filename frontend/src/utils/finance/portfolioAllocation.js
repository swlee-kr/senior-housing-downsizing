// 기간 구간 단일 소스.
// 코드·경계값은 백엔드 RecommendationService.PERIOD_META 및
// FinancialProductAccountMapper.xml / FinancialProductStockMapper.xml과 일치시킬 것.
export const PERIOD_OPTIONS = [
  { code: "UNDER_12M", label: "1~11개월", desc: "1년 미만 단기자금", short: "단기", css: "short", maxMonths: 11 },
  { code: "Y1_TO_2", label: "12~23개월", desc: "1년 이상 2년 미만", short: "중기", css: "mid", maxMonths: 23 },
  { code: "Y2_TO_3", label: "24~35개월", desc: "2년 이상 3년 미만", short: "중장기", css: "mid2", maxMonths: 35 },
  { code: "OVER_36M", label: "36개월 이상", desc: "3년 이상 장기자금", short: "장기", css: "long", maxMonths: Infinity },
];

/** 만기 개월 수 → 해당 기간 구간 옵션. 라벨(short)·색(css)·코드(code)를 여기서 꺼내 쓴다. */
export function periodOf(months) {
  const m = months || 0;
  return PERIOD_OPTIONS.find((o) => m <= o.maxMonths) ?? PERIOD_OPTIONS[PERIOD_OPTIONS.length - 1];
}

/**
 * 종목명에서 만기(YYYY-MM)를 뽑는다. 존속기한형 채권 ETF는 만기가 이름에만 있어서
 * (예: "KODEX 26-12 금융채", "KODEX 2028-12 회사채") 필드가 없을 때 이걸로 유추한다.
 * - 연도: 4자리(2028) 우선, 없으면 2자리(26)→20XX
 * - 월: 1~12만 인정 → "국고채10-20년"(잔존기간 범위)의 "20"을 만기로 오인하지 않는다.
 * 매칭 없으면 null(만기형 아님). 정확한 '일'까지는 이름에 없으므로 월 단위까지만.
 */
export function maturityFromName(name) {
  const m = String(name || "").match(/\b(20\d{2}|\d{2})-(0[1-9]|1[0-2]|[1-9])\b/);
  if (!m) return null;
  const year = m[1].length === 2 ? "20" + m[1] : m[1];
  return `${year}-${m[2].padStart(2, "0")}`;
}

// 파킹통장·CMA 버킷은 상품이 아니라 위 표에 없다. 서버가 periodCode "PARK"로 내려준다.
const PARK = { code: "PARK", short: "즉시 인출", css: "park" };

/**
 * 서버가 준 periodCode → 표시 정보(라벨·색).
 *
 * 개월 수로 구간을 다시 판정하지 않는다. 경계값은 백엔드 한 곳에서만 정하고
 * 여기서는 코드를 색·라벨로 옮기기만 한다 — 두 벌이어도 어긋날 수 없다.
 */
export function periodByCode(code) {
  if (code === PARK.code) return PARK;
  return PERIOD_OPTIONS.find((o) => o.code === code) ?? PARK;
}
