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

  it('shows operational KPIs and stage status instead of the pipeline diagram', async () => {
    const wrapper = mount(AutomationAdminView)
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('자동화 관리')
    expect(wrapper.get('.stage-status-panel [data-action="full"]').text()).toContain('전체 자동화 실행')
    expect(wrapper.get('.stage-status-panel [data-action="full"]').findAll('svg')).toHaveLength(1)
    expect(wrapper.find('.automation-controls [data-action="full"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-action]')).toHaveLength(7)
    expect(wrapper.findAll('[data-kpi]')).toHaveLength(4)
    expect(wrapper.findAll('[data-stage-row]')).toHaveLength(3)
    expect(wrapper.text()).toContain('최근 성공률')
    expect(wrapper.text()).toContain('마지막 완료')
    expect(wrapper.text()).toContain('단계별 작업 현황')
    expect(wrapper.text()).toContain('다음 실행')
    expect(wrapper.findAll('[data-pipeline-node]')).toHaveLength(0)
    expect(wrapper.text()).not.toContain('선택 결과가 다시 이력으로 쌓임')
    expect(wrapper.get('.page-heading [data-action="demo"]').text()).toContain('신규 상품 등록')
    expect(wrapper.find('.demo-launcher').exists()).toBe(false)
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
    expect(wrapper.get('[name="safetyLevel"]').element.value).toBe('VERY_LOW')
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
            persona: '안전 중시형',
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
          segmentComparisons: [
            {
              assetBand: '1억원 미만',
              persona: '유동성 중시형',
              safetyLevel: 'LOW',
              horizon: 'SHORT',
              sampleSize: 12,
              productTypePreferenceRate: 66.7,
              newProductRank: 2,
              scoreDelta: 0.012,
              promoted: false,
              isBestMatch: false,
            },
            {
              assetBand: '1억~4억원',
              persona: '안전 중시형',
              safetyLevel: 'LOW',
              horizon: 'SHORT',
              sampleSize: 12,
              productTypePreferenceRate: 100,
              newProductRank: 1,
              scoreDelta: 0.03,
              promoted: true,
              isBestMatch: true,
            },
            {
              assetBand: '4억원 이상',
              persona: '균형 투자형',
              safetyLevel: 'LOW',
              horizon: 'SHORT',
              sampleSize: 12,
              productTypePreferenceRate: 75,
              newProductRank: 2,
              scoreDelta: 0.018,
              promoted: false,
              isBestMatch: false,
            },
          ],
          recommendations: [{
            rank: 1,
            productName: '든든플러스 정기예금',
            institutionName: '한결은행',
            historyCount: 0,
            historyShare: 66.7,
            finalScore: 0.91,
            isNewProduct: true,
            segmentPreferenceScore: 66.7,
            reasonCodes: ['RISK_WITHIN_LIMIT', 'SEGMENT_PREFERENCE_MATCH'],
          }],
        },
      }],
    })

    const wrapper = mount(AutomationAdminView)
    await flushPromises()

    expect(wrapper.get('[data-segment-comparison]').text()).toContain('전체 자산군 비교')
    expect(wrapper.findAll('[data-segment-result]')).toHaveLength(3)
    expect(wrapper.get('[data-demo-result]').text()).toContain('든든플러스 정기예금')
    expect(wrapper.get('[data-demo-result]').text()).toContain('기존 1위보다 추천 적합도가 높습니다')
    expect(wrapper.get('[data-demo-result]').text()).toContain('1억~4억원')
    expect(wrapper.get('[data-demo-result]').text()).toContain('안전 중시형')
    expect(wrapper.get('[data-demo-result]').text()).toContain('1억원 미만')
    expect(wrapper.get('[data-demo-result]').text()).toContain('4억원 이상')
    expect(wrapper.get('[data-demo-result]').text()).toContain('분석 표본')
    expect(wrapper.get('[data-demo-result]').text()).toContain('상품 유형 선택률')
    expect(wrapper.get('[data-demo-result]').text()).toContain('가장 적합')
    expect(wrapper.get('[data-demo-result]').text()).toContain('추천 대상에 포함된 이유')
    expect(wrapper.get('[data-demo-result]').text()).not.toContain('신규 고객 추천 결과')
    expect(wrapper.get('[data-demo-result]').text()).not.toContain('선택 이력 0건')
    expect(wrapper.find('.score-row').exists()).toBe(false)
    expect(wrapper.get('[data-demo-result]').text()).not.toContain('최종 추천 점수')
    expect(wrapper.get('[data-demo-result]').text()).not.toContain('0.9100')
    wrapper.unmount()
  })

  it('surfaces the latest failed task and filters recent executions', async () => {
    fetchTasks.mockResolvedValue({
      current: null,
      recent: [
        {
          taskId: 'failed-1',
          action: 'ingest',
          state: 'failed',
          startedAt: '2026-08-11T00:00:00+00:00',
          finishedAt: '2026-08-11T00:00:05+00:00',
          exitCode: 1,
        },
        {
          taskId: 'success-1',
          action: 'predict',
          state: 'succeeded',
          startedAt: '2026-08-10T00:00:00+00:00',
          finishedAt: '2026-08-10T00:00:03+00:00',
          exitCode: 0,
        },
      ],
    })
    fetchTaskLogs.mockResolvedValue({
      text: 'error: BigQuery connection failed\n',
      nextOffset: 34,
      complete: true,
    })

    const wrapper = mount(AutomationAdminView)
    await flushPromises()

    expect(wrapper.get('[data-alerts]').text()).toContain('확인이 필요한 작업')
    expect(wrapper.get('[data-alerts]').text()).toContain('BigQuery connection failed')
    await wrapper.get('[data-history-filter="failed"]').trigger('click')
    expect(wrapper.findAll('[data-history-item]')).toHaveLength(1)
    expect(wrapper.get('[data-history-item]').text()).toContain('데이터 적재')
    wrapper.unmount()
  })

  it('clears an older failure alert after a newer task succeeds', async () => {
    fetchTasks.mockResolvedValue({
      current: null,
      recent: [
        {
          taskId: 'success-after-retry',
          action: 'full',
          state: 'succeeded',
          startedAt: '2026-08-12T00:35:37+00:00',
          finishedAt: '2026-08-12T00:40:09+00:00',
          exitCode: 0,
        },
        {
          taskId: 'failed-before-retry',
          action: 'full',
          state: 'failed',
          startedAt: '2026-08-12T00:26:51+00:00',
          finishedAt: '2026-08-12T00:26:56+00:00',
          exitCode: 2,
        },
      ],
    })

    const wrapper = mount(AutomationAdminView)
    await flushPromises()

    expect(wrapper.find('[data-alerts]').exists()).toBe(false)
    wrapper.unmount()
  })
})
