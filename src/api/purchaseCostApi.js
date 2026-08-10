import { http } from './http'

/**
 * 새 집을 살 때 드는 세금·수수료를 서버에 계산시킨다.
 * 세율은 백엔드 house/cost 패키지에만 있다. 화면에서 다시 계산하지 않는다.
 *
 * @param {Array<{housePrice: number, houseSize?: number|null, netProceedsAmount?: number}>} items
 * @returns {Promise<Array<object>>} 요청과 같은 순서의 계산 결과
 */
export async function fetchPurchaseCosts(items) {
  if (!items?.length) return []
  const response = await http.post('/api/purchase-costs', items)
  return response.data
}