// 새 집을 살 때 드는 세금·수수료.
//
// 계산식은 백엔드(com.jiphyeonjeon.house.cost)에만 있다. 여기는 결과를 받아 두는 곳이다.
// 세율이 바뀌어도 이 파일은 고칠 게 없다.
//
// 쓰는 법: 매물을 불러온 뒤 loadPurchaseSummaries(homes)를 한 번 await 하고,
// 화면에서는 purchaseSummary(home)를 동기로 읽는다. 아직 안 받아온 매물은
// 0으로 채운 값이 나오므로 렌더링이 깨지지 않는다.

import { reactive } from 'vue'
import { fetchPurchaseCosts } from '@/api/purchaseCostApi'

/** 아직 계산 결과가 없을 때 쓰는 빈 값. 서버 응답과 같은 모양이어야 한다. */
const EMPTY = Object.freeze({
  buyPrice: 0,
  purchaseCost: Object.freeze({
    acquisitionTax: 0,
    ruralTax: 0,
    educationTax: 0,
    totalTax: 0,
    acquisitionRate: 0,
    steps: [],
  }),
  brokerage: Object.freeze({
    baseFee: 0,
    vat: 0,
    total: 0,
    rate: 0,
    cap: null,
    steps: [],
  }),
  totalPurchaseAmount: 0,
  netProceedsAmount: 0,
  remainingAfterPurchase: 0,
})

const cache = reactive(new Map())

function num(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/** 매물을 서버가 이해하는 요청 한 건으로 바꾼다. 값이 하나라도 다르면 다시 계산해야 한다. */
function toRequest(home) {
  return {
    housePrice: num(home?.housePrice),
    houseSize: home?.houseSize == null ? null : num(home.houseSize),
    netProceedsAmount: num(home?.netProceedsAmount),
  }
}

function keyOf(request) {
  return `${request.housePrice}|${request.houseSize ?? ''}|${request.netProceedsAmount}`
}

/**
 * 아직 계산하지 않은 매물만 골라 한 번에 서버에 물어본다.
 * 실패하면 값을 채우지 않고 에러를 그대로 올린다 — 화면이 0원을 진짜 금액처럼 보여주면 안 된다.
 */
export async function loadPurchaseSummaries(homes) {
  const list = (Array.isArray(homes) ? homes : [homes]).filter(Boolean)
  const pending = new Map()
  for (const home of list) {
    const request = toRequest(home)
    const key = keyOf(request)
    if (!cache.has(key) && !pending.has(key)) pending.set(key, request)
  }
  if (pending.size === 0) return

  const keys = [...pending.keys()]
  const results = await fetchPurchaseCosts([...pending.values()])
  results.forEach((result, index) => cache.set(keys[index], result))
}

/** 계산 결과를 동기로 읽는다. 아직 안 받아왔으면 0으로 채운 값. */
export function purchaseSummary(home) {
  if (!home) return EMPTY
  return cache.get(keyOf(toRequest(home))) ?? EMPTY
}

/** 테스트에서 쓴다. 화면 코드에서는 부를 일이 없다. */
export function resetPurchaseSummaries() {
  cache.clear()
}