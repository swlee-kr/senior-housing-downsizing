import { http } from './http'

/**
 * 만기 사다리 배분과 생활비 타임라인을 서버에 계산시킨다.
 * 어떤 상품에 배분할지는 서버가 로그인한 사용자의 관심상품에서 읽으므로 금액 둘만 보낸다.
 *
 * @param {{ monthlyNeed: number, totalFund: number }} params
 * @returns {Promise<object>} { totalFund, monthlyNeed, leftover, segments, timeline }
 */
export async function fetchHorizonPlan({ monthlyNeed, totalFund }) {
  const response = await http.post('/api/finance/horizon', { monthlyNeed, totalFund })
  return response.data
}
