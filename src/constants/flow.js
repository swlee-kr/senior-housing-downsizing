/**
 * 서비스는 설문부터 요약 보고서까지 한 줄기로 이어진다.
 * 마이페이지가 "어디까지 왔는지"를 보여주려면 그 줄기를 한 곳에서 정의해야 한다.
 *
 * key 는 StepIndicator 가 쓰는 값과 같다. 화면 상단 표시와 마이페이지가
 * 서로 다른 순서를 말하면 사용자가 길을 잃는다.
 */
export const SERVICE_FLOW = Object.freeze([
  { key: 'survey', label: '설문조사', to: '/survey' },
  { key: 'recommend', label: '매물 추천', to: '/recommend' },
  { key: 'favorite', label: '매물 선택', to: '/favorite-home' },
  { key: 'finance', label: '금융상품', to: '/recommendation' },
  { key: 'result', label: '요약 보고서', to: '/summary' },
])

export const FLOW_TOTAL = SERVICE_FLOW.length
