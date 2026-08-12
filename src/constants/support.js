/** 고객센터 콘텐츠. 아직 API 가 없어 화면에 담아 둔다. 생기면 여기만 걷어내면 된다. */

export const NOTICES = Object.freeze([
  { required: true, title: '서비스 이용약관 및 개인정보 처리방침 개정 안내', date: '2026.07.20' },
  { required: true, title: '7월 22일(수) 새벽 서버 점검 안내 (02:00~04:00)', date: '2026.07.18' },
  { required: false, title: '현재주택분석보고서 PDF 다운로드 기능이 추가되었습니다', date: '2026.07.15' },
  { required: false, title: '추천 매물 안전도 평가 방법이 일부 개선되었습니다', date: '2026.07.09' },
  { required: false, title: '금융상품 추천 서비스 오픈 안내', date: '2026.06.30' },
  { required: false, title: '추석 연휴 고객센터 운영시간 안내', date: '2026.06.20' },
])

export const FAQS = Object.freeze([
  {
    group: '이용 안내',
    items: [
      {
        q: '작은 둥지는 이용 요금이 있나요?',
        a: '현재 주택 평가, 추천 매물 조회, 금융상품 추천까지 모든 기본 기능은 무료로 이용하실 수 있습니다.',
      },
      {
        q: '회원가입 시 나이를 왜 입력하나요?',
        a: '주택 추천 시 시니어 생활 편의 항목에 가중치를 반영하기 위해 사용되며, 추천 로직 외에는 사용되지 않습니다.',
      },
    ],
  },
  {
    group: '주택 평가',
    items: [
      {
        q: '현재 주택 평가는 어떤 기준으로 이루어지나요?',
        a: '안전점수(시설·재난)와 편리점수(의료·교통·생활 인프라) 두 가지 기준으로 평가됩니다.',
      },
      {
        q: '매도 후 실수령액은 어떻게 계산되나요?',
        a: '실거래가에서 대출 잔액, 중개보수·세금 등 비용을 차감하여 산출합니다.',
      },
    ],
  },
  {
    group: '금융상품 추천',
    items: [
      {
        q: '금융상품 추천은 투자를 권유하는 건가요?',
        a: '아닙니다. 조건에 맞는 상품 정보를 참고용으로 안내해 드리며, 특정 상품을 권유하지 않습니다.',
      },
    ],
  },
  {
    group: '계정 관리',
    items: [
      {
        q: '회원탈퇴 시 정보는 바로 삭제되나요?',
        a: '탈퇴 신청 후 30일의 유예기간을 거쳐 삭제되며, 그 전에는 복구를 요청하실 수 있습니다.',
      },
    ],
  },
])

export const POLICIES = Object.freeze([
  { title: '서비스 이용약관', date: '2026.07.01', note: '이전 개정이력 2건', current: true },
  { title: '개인정보 처리방침', date: '2026.07.01', note: '이전 개정이력 4건', current: false },
  { title: '위치기반서비스 이용약관', date: '2026.05.12', note: '', current: false },
  { title: '마케팅 정보 수신 동의 (선택)', date: '2026.05.12', note: '', current: false },
  { title: '오픈소스 라이선스 고지', date: '2026.03.20', note: '', current: false },
])

export const WITHDRAW_REASONS = Object.freeze([
  '더 이상 서비스를 이용하지 않아요',
  '원하는 매물 정보를 찾지 못했어요',
  '사용 방법이 어려워요',
  '기타',
])

/** 마이페이지 왼쪽 메뉴. 회원 탈퇴는 구분선 아래 따로 둔다. */
export const MYPAGE_MENU = Object.freeze([
  { key: 'account', label: '계정 정보' },
  { key: 'survey', label: '내 설문' },
  { key: 'report', label: '내 보고서함' },
  { key: 'support', label: '고객센터' },
])
