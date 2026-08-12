import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useRecommendationStore } from '@/stores/recommendation'
import recommendationApi from '@/api/recommendation'
import RecommendationResultView from './RecommendationResultView.vue'

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

vi.mock('@/api/recommendation', () => ({
  default: {
    submit: vi.fn(),
    getLatestPreference: vi.fn(),
    logFavorites: vi.fn(),
  },
}))

vi.mock('@/api/financeApi', () => ({
  fetchFavoriteProducts: vi.fn(() => Promise.resolve([])),
}))

function accountProduct(productType, overrides = {}) {
  return {
    kind: 'account',
    productType,
    category: 'DEPOSIT',
    name: productType,
    institution: '테스트은행',
    safetyLevel: 'VERY_LOW',
    rate: 3.5,
    afterTaxRate: 2.96,
    termMonths: 6,
    recommendReason: '안정적인 추천 상품입니다.',
    comparisonNote: null,
    popular: false,
    similarAssetSelected: false,
    ...overrides,
  }
}

describe('RecommendationResultView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()

    const store = useRecommendationStore()
    store.setFundingAmount(100_000_000)
    store.setRisk('VERY_LOW')
  })

  it('추천 API 서버 오류를 백엔드가 꺼졌다고 단정하지 않는다', async () => {
    recommendationApi.submit.mockRejectedValue({ response: { status: 500 } })

    const wrapper = mount(RecommendationResultView)
    await flushPromises()

    expect(wrapper.get('.state-msg.error').text()).toBe(
      '추천을 불러오지 못했어요. 잠시 후 다시 시도해주세요.',
    )
    expect(wrapper.text()).not.toContain('백엔드(8080)')
  })

  it('첫 유사 자산 상품만 세 번째 카드로 이동하고 배지를 표시한다', async () => {
    recommendationApi.submit.mockResolvedValue({
      periods: [{
        code: 'UNDER_12M',
        label: '1~11개월',
        hint: '예치기간 1~11개월',
        fallback: false,
        products: [
          accountProduct('A', { similarAssetSelected: true }),
          accountProduct('B', { similarAssetSelected: true, popular: true }),
          accountProduct('C'),
        ],
      }],
    })

    const wrapper = mount(RecommendationResultView)
    await flushPromises()

    const cards = wrapper.findAll('.p-card')
    expect(cards.map((card) => card.get('.p-name').text())).toEqual(['B', 'C', 'A'])
    expect(wrapper.findAll('.badge-popular')).toHaveLength(1)
    expect(cards[2].get('.badge-popular').text()).toBe('유사 고객 맞춤 추천')
    expect(cards[2].classes()).toContain('is-similar-asset-popular')
    expect(cards[0].classes()).not.toContain('is-similar-asset-popular')
  })

  it('기존 상품과 신규 상품에 근거가 함께 있으면 신규 상품을 오른쪽 대표 카드로 표시한다', async () => {
    recommendationApi.submit.mockResolvedValue({
      periods: [{
        code: 'UNDER_12M',
        label: '1~11개월',
        hint: '예치기간 1~11개월',
        fallback: false,
        products: [
          accountProduct('EXISTING-EVIDENCE', { similarAssetSelected: true }),
          accountProduct('ADMIN-NEW', { similarAssetSelected: true, name: '새나라 정기예금' }),
          accountProduct('OTHER'),
        ],
      }],
    })

    const wrapper = mount(RecommendationResultView)
    await flushPromises()

    const cards = wrapper.findAll('.p-card')
    expect(cards.map((card) => card.get('.p-name').text())).toEqual([
      'EXISTING-EVIDENCE',
      'OTHER',
      '새나라 정기예금',
    ])
    expect(cards[2].get('.badge-popular').text()).toBe('유사 고객 맞춤 추천')
    expect(cards[2].classes()).toContain('is-similar-asset-popular')
  })
})
