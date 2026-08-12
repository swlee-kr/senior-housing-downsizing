// 세율 자체는 백엔드 PurchaseCostCalculatorTest 가 검증한다.
// 여기서는 "언제 서버를 부르고, 언제 안 부르는지"만 본다.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchPurchaseCosts } from '@/api/purchaseCostApi'
import { loadPurchaseSummaries, purchaseSummary, resetPurchaseSummaries } from './purchaseCost'

vi.mock('@/api/purchaseCostApi', () => ({ fetchPurchaseCosts: vi.fn() }))

const home = { housePrice: 380_000_000, houseSize: 59, netProceedsAmount: 500_000_000 }

/** 서버가 내려주는 모양. 금액은 백엔드 테스트와 같은 기준값이다. */
function serverResult(overrides = {}) {
  return {
    buyPrice: 380_000_000,
    purchaseCost: { acquisitionTax: 3_800_000, ruralTax: 0, educationTax: 380_000, totalTax: 4_180_000, acquisitionRate: 0.01, steps: [] },
    brokerage: { baseFee: 1_520_000, vat: 152_000, total: 1_672_000, rate: 0.004, cap: null, steps: [] },
    totalPurchaseAmount: 385_852_000,
    netProceedsAmount: 500_000_000,
    remainingAfterPurchase: 114_148_000,
    ...overrides,
  }
}

describe('purchaseCost', () => {
  beforeEach(() => {
    resetPurchaseSummaries()
    vi.mocked(fetchPurchaseCosts).mockReset()
  })

  it('불러오기 전에는 0으로 채운 값을 준다', () => {
    const summary = purchaseSummary(home)
    expect(summary.totalPurchaseAmount).toBe(0)
    expect(summary.purchaseCost.totalTax).toBe(0)
    expect(summary.brokerage.total).toBe(0)
  })

  it('매물이 없어도 터지지 않는다', () => {
    expect(purchaseSummary(null).remainingAfterPurchase).toBe(0)
  })

  it('불러온 뒤에는 서버가 준 값을 그대로 준다', async () => {
    vi.mocked(fetchPurchaseCosts).mockResolvedValue([serverResult()])

    await loadPurchaseSummaries([home])

    expect(purchaseSummary(home).totalPurchaseAmount).toBe(385_852_000)
    expect(purchaseSummary(home).remainingAfterPurchase).toBe(114_148_000)
  })

  it('가격·면적·실수령액이 같은 매물은 한 번만 물어본다', async () => {
    vi.mocked(fetchPurchaseCosts).mockResolvedValue([serverResult()])

    await loadPurchaseSummaries([home, { ...home }])
    await loadPurchaseSummaries([home])

    expect(fetchPurchaseCosts).toHaveBeenCalledTimes(1)
    expect(fetchPurchaseCosts).toHaveBeenCalledWith([
      { housePrice: 380_000_000, houseSize: 59, netProceedsAmount: 500_000_000 },
    ])
  })

  it('실수령액이 바뀌면 남는 돈이 달라지므로 다시 물어본다', async () => {
    vi.mocked(fetchPurchaseCosts)
      .mockResolvedValueOnce([serverResult()])
      .mockResolvedValueOnce([serverResult({ netProceedsAmount: 100_000_000, remainingAfterPurchase: 0 })])

    await loadPurchaseSummaries([home])
    const poor = { ...home, netProceedsAmount: 100_000_000 }
    await loadPurchaseSummaries([poor])

    expect(fetchPurchaseCosts).toHaveBeenCalledTimes(2)
    expect(purchaseSummary(home).remainingAfterPurchase).toBe(114_148_000)
    expect(purchaseSummary(poor).remainingAfterPurchase).toBe(0)
  })

  it('여러 매물은 한 번에 묶어서 물어보고 순서대로 짝지운다', async () => {
    const other = { housePrice: 750_000_000, houseSize: 100, netProceedsAmount: 500_000_000 }
    vi.mocked(fetchPurchaseCosts).mockResolvedValue([
      serverResult(),
      serverResult({ buyPrice: 750_000_000, totalPurchaseAmount: 772_012_000, remainingAfterPurchase: 0 }),
    ])

    await loadPurchaseSummaries([home, other])

    expect(fetchPurchaseCosts).toHaveBeenCalledTimes(1)
    expect(purchaseSummary(home).buyPrice).toBe(380_000_000)
    expect(purchaseSummary(other).buyPrice).toBe(750_000_000)
  })

  it('전부 이미 받아둔 상태면 서버를 부르지 않는다', async () => {
    vi.mocked(fetchPurchaseCosts).mockResolvedValue([serverResult()])
    await loadPurchaseSummaries([home])
    vi.mocked(fetchPurchaseCosts).mockClear()

    await loadPurchaseSummaries([home])

    expect(fetchPurchaseCosts).not.toHaveBeenCalled()
  })

  it('서버가 실패하면 0원을 진짜 금액처럼 굳히지 않고 에러를 올린다', async () => {
    vi.mocked(fetchPurchaseCosts).mockRejectedValue(new Error('boom'))

    await expect(loadPurchaseSummaries([home])).rejects.toThrow('boom')
    expect(purchaseSummary(home).totalPurchaseAmount).toBe(0)
  })
})