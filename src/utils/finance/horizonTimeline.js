// 만기 사다리 배분과 생활비 타임라인.
//
// 계산식은 백엔드(com.jiphyeonjeon.finance.horizon)에만 있다. 여기는 결과를 받아 두는 곳이다.
// 금리 정책이 바뀌어도 이 파일은 고칠 게 없다.
//
// 쓰는 법: 화면 진입 시 loadHorizonPlan()을 한 번 await 하고, 화면에서는 horizonPlan()을
// 동기로 읽는다. 아직 안 받아온 상태는 0으로 채운 값이 나오므로 렌더링이 깨지지 않는다.

import { reactive } from 'vue'
import { fetchHorizonPlan } from '@/api/horizonApi'

/** 아직 계산 결과가 없을 때 쓰는 빈 값. 서버 응답과 같은 모양이어야 한다. */
const EMPTY = Object.freeze({
  totalFund: 0,
  monthlyNeed: 0,
  leftover: 0,
  segments: Object.freeze([]),
  timeline: Object.freeze({
    fundedMonths: 0,
    spanMonths: 0,
    totalInterest: 0,
    segs: Object.freeze([]),
  }),
})

const cache = reactive(new Map())

function num(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function toRequest(params) {
  return {
    monthlyNeed: num(params?.monthlyNeed),
    totalFund: num(params?.totalFund),
  }
}

function keyOf(request) {
  return `${request.monthlyNeed}|${request.totalFund}`
}

/**
 * 아직 계산하지 않은 조합만 서버에 물어본다.
 * 실패하면 값을 채우지 않고 에러를 그대로 올린다 — 화면이 0원을 진짜 금액처럼 보여주면 안 된다.
 *
 * 관심상품 목록이 바뀌면 같은 금액 조합이어도 답이 달라지므로 resetHorizonPlans()로 비운다.
 */
export async function loadHorizonPlan(params) {
  const request = toRequest(params)
  const key = keyOf(request)
  if (cache.has(key)) return cache.get(key)

  const plan = await fetchHorizonPlan(request)
  cache.set(key, plan)
  return plan
}

/** 계산 결과를 동기로 읽는다. 아직 안 받아왔으면 0으로 채운 값. */
export function horizonPlan(params) {
  return cache.get(keyOf(toRequest(params))) ?? EMPTY
}

/** 관심상품 배분을 저장한 뒤처럼, 서버 쪽 입력이 바뀌었을 때 부른다. */
export function resetHorizonPlans() {
  cache.clear()
}

/** 개월 수 → "N년 M개월" 표기 (horizon/summary 공용). 표시 서식이라 서버가 알 바 아니다. */
export function dur(m) {
  if (m >= 600) return "50년 이상";
  const y = Math.floor(m / 12);
  const mo = m % 12;
  if (y === 0) return `${mo}개월`;
  if (mo === 0) return `${y}년`;
  return `${y}년 ${mo}개월`;
}
