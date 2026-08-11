/**
 * 서비스는 설문부터 결과 보기까지 한 줄기로 이어진다.
 * 마이페이지가 "어디까지 왔는지"를 보여주려면 그 줄기를 한 곳에서 정의해야 한다.
 *
 * key·순서·이동 경로는 화면 상단 진행바(StepIndicator)와 같다.
 * 둘이 다른 순서를 말하면 사용자가 길을 잃는다.
 */
export const SERVICE_FLOW = Object.freeze([
  { key: 'survey', label: '설문 조사', to: '/survey' },
  { key: 'recommend', label: '추천 매물', to: '/recommend' },
  { key: 'favorite', label: '관심 매물', to: '/favorite-home' },
  { key: 'finance-recommend', label: '금융상품 추천', to: '/recommendation' },
  { key: 'finance-manage', label: '금융상품 관리', to: '/finance/horizon' },
  { key: 'result', label: '결과 보기', to: '/summary' },
])

export const FLOW_TOTAL = SERVICE_FLOW.length
