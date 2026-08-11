import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AutomationAdminView from './AutomationAdminView.vue'
import {
  fetchTaskLogs,
  fetchTasks,
  startTask,
} from '@/api/automationAdminApi'

vi.mock('@/api/automationAdminApi', () => ({
  fetchTasks: vi.fn(),
  startTask: vi.fn(),
  fetchTaskLogs: vi.fn(),
}))

describe('AutomationAdminView', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    fetchTasks.mockResolvedValue({ current: null, recent: [] })
    fetchTaskLogs.mockResolvedValue({ text: '', nextOffset: 0, complete: true })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.clearAllMocks()
  })

  it('shows the full flow and individual fixed actions', async () => {
    const wrapper = mount(AutomationAdminView)
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('자동화 관리')
    expect(wrapper.get('[data-action="full"]').text()).toContain('전체 자동화 실행')
    expect(wrapper.get('[data-action="full"]').findAll('svg')).toHaveLength(1)
    expect(wrapper.findAll('[data-action]')).toHaveLength(7)
    expect(wrapper.text()).toContain('데이터 적재')
    expect(wrapper.text()).toContain('모델 학습')
    expect(wrapper.text()).toContain('추천 생성')
    expect(wrapper.findAll('[data-pipeline-node]')).toHaveLength(6)
    expect(wrapper.text()).toContain('설문 · 관심 · 선택')
    expect(wrapper.text()).toContain('BigQuery 분석 저장소')
    expect(wrapper.text()).toContain('Spring 추천 API')
    expect(wrapper.text()).toContain('선택 결과가 다시 이력으로 쌓임')
    expect(wrapper.text()).toContain('신규 금융상품 추천 검증')
    expect(wrapper.text()).not.toContain('가상 상품')
    wrapper.unmount()
  })

  it('disables execution controls while a task is running', async () => {
    fetchTasks.mockResolvedValue({
      current: {
        taskId: 'task-1',
        action: 'train',
        state: 'running',
        startedAt: '2026-08-11T00:00:00+00:00',
      },
      recent: [],
    })

    const wrapper = mount(AutomationAdminView)
    await flushPromises()

    expect(wrapper.findAll('[data-action]').every((button) => button.attributes('disabled') !== undefined))
      .toBe(true)
    expect(wrapper.get('[data-current-task]').text()).toContain('모델 학습')
    wrapper.unmount()
  })

  it('starts the selected action and refreshes task state', async () => {
    startTask.mockResolvedValue({
      task: { taskId: 'task-2', action: 'predict', state: 'queued' },
    })
    const wrapper = mount(AutomationAdminView)
    await flushPromises()

    await wrapper.get('[data-action="predict"]').trigger('click')
    await flushPromises()

    expect(startTask).toHaveBeenCalledWith('predict')
    expect(fetchTasks).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('opens the new product form and submits its conditions for recommendation analysis', async () => {
    startTask.mockResolvedValue({
      task: { taskId: 'task-product', action: 'demo', state: 'queued' },
    })
    const wrapper = mount(AutomationAdminView)
    await flushPromises()

    await wrapper.get('[data-action="demo"]').trigger('click')

    expect(wrapper.get('[data-product-dialog]').text()).toContain('신규 금융상품 등록')
    await wrapper.get('[name="institutionName"]').setValue('한결은행')
    await wrapper.get('[name="productName"]').setValue('든든플러스 정기예금')
    await wrapper.get('[name="productType"]').setValue('DEPOSIT')
    await wrapper.get('[name="safetyLevel"]').setValue('LOW')
    await wrapper.get('[name="subscriptionPeriod"]').setValue('6')
    await wrapper.get('[name="interestRate"]').setValue('3.7')
    await wrapper.get('[name="maxInterestRate"]').setValue('4.5')
    await wrapper.get('[data-product-form]').trigger('submit')
    await flushPromises()

    expect(startTask).toHaveBeenCalledWith('demo', {
      product: {
        institutionName: '한결은행',
        productName: '든든플러스 정기예금',
        productType: 'DEPOSIT',
        safetyLevel: 'LOW',
        subscriptionPeriod: 6,
        interestRate: 3.7,
        maxInterestRate: 4.5,
      },
    })
    wrapper.unmount()
  })

  it('shows the cold-start demo recommendation result visually', async () => {
    fetchTasks.mockResolvedValue({
      current: null,
      recent: [{
        taskId: 'demo-1',
        action: 'demo',
        state: 'succeeded',
        result: {
          user: {
            userId: 900000,
            choiceHistoryCount: 0,
            safetyLevel: 'LOW',
            horizon: 'SHORT',
          },
          scenario: { totalHistoryCount: 12 },
          segment: {
            assetBand: '1억~4억원',
            preference: '낮은 위험 · 단기',
            sampleSize: 12,
          },
          comparison: {
            promoted: true,
            rateDelta: 0.7,
            scoreDelta: 0.03,
            previousWinner: { productName: '홀家분 안심 정기예금' },
            newProduct: { productName: '든든플러스 정기예금', rank: 1 },
            reasons: [
              '최고 금리가 기존 1위보다 0.70%p 높음',
              '비슷한 자산군이 선호한 상품 유형과 일치',
            ],
          },
          recommendations: [{
            rank: 1,
            productName: '든든플러스 정기예금',
            institutionName: '한결은행',
            historyCount: 0,
            historyShare: 66.7,
            finalScore: 0.91,
            isNewProduct: true,
            reasonCodes: ['RISK_WITHIN_LIMIT', 'SEGMENT_PREFERENCE_MATCH'],
          }],
        },
      }],
    })

    const wrapper = mount(AutomationAdminView)
    await flushPromises()

    expect(wrapper.get('[data-demo-result]').text()).toContain('선택 이력 0건')
    expect(wrapper.get('[data-demo-result]').text()).toContain('든든플러스 정기예금')
    expect(wrapper.get('[data-demo-result]').text()).toContain('기존 1위보다 추천 적합도가 높습니다')
    expect(wrapper.get('[data-demo-result]').text()).toContain('1억~4억원')
    expect(wrapper.get('[data-demo-result]').text()).toContain('유사 자산군 선호 반영')
    expect(wrapper.get('[data-demo-result]').text()).toContain('분석 반영 이력')
    expect(wrapper.get('[data-demo-result]').text()).not.toContain('가상 이력')
    wrapper.unmount()
  })
})
