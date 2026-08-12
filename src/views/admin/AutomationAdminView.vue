<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Activity,
  ArrowRight,
  Boxes,
  BrainCircuit,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Database,
  Landmark,
  LoaderCircle,
  PackagePlus,
  Percent,
  Play,
  RefreshCw,
  Sparkles,
  TerminalSquare,
  UsersRound,
  X,
  XCircle,
} from '@lucide/vue'
import headerLogo from '@/assets/jiphyeonjeon-header-logo.png'
import {
  fetchTaskLogs,
  fetchTasks,
  startTask,
} from '@/api/automationAdminApi'

const actions = [
  { key: 'ingest', label: '데이터 적재', detail: 'MySQL → BigQuery', icon: Database },
  { key: 'bootstrap', label: '추천 환경 초기화', detail: 'View · 모델 테이블', icon: Boxes },
  { key: 'train', label: '모델 학습', detail: '후보 모델 평가', icon: BrainCircuit },
  { key: 'predict', label: '추천 생성', detail: '사용자별 결과 저장', icon: Sparkles },
  { key: 'status', label: '상태 확인', detail: '적재 · 모델 · 추천', icon: Activity },
]
const demoAction = {
  key: 'demo',
  label: '신규 상품 자산군 매칭',
  detail: '상품 조건 · 고객군 적합도 비교',
  icon: PackagePlus,
}
const monitoredStages = [
  { key: 'ingest', label: '데이터 적재', detail: 'MySQL → BigQuery', nextRun: '매일 02:00', icon: Database },
  { key: 'train', label: '모델 학습', detail: '후보 모델 평가 및 적용', nextRun: '매주 일요일 03:00', icon: BrainCircuit },
  { key: 'predict', label: '추천 생성', detail: '사용자별 추천 결과 저장', nextRun: '모델 학습 완료 후', icon: Sparkles },
]
const historyFilters = [
  { key: 'all', label: '전체' },
  { key: 'succeeded', label: '성공' },
  { key: 'failed', label: '실패' },
  { key: 'running', label: '진행 중' },
]

const actionLabels = Object.fromEntries([
  ['full', '전체 자동화'],
  ...actions.map((action) => [action.key, action.label]),
  [demoAction.key, demoAction.label],
])
const stateLabels = {
  idle: '기록 없음',
  queued: '실행 대기',
  running: '실행 중',
  succeeded: '성공',
  failed: '실패',
}

const currentTask = ref(null)
const recentTasks = ref([])
const selectedTaskId = ref(null)
const logText = ref('')
const logOffset = ref(0)
const loading = ref(true)
const starting = ref(false)
const errorMessage = ref('')
const showProductForm = ref(false)
const productFormError = ref('')
const historyFilter = ref('all')
const failureLogSnippet = ref('')
const failureTaskId = ref(null)
const newProduct = ref({
  institutionName: '',
  productName: '',
  productType: 'DEPOSIT',
  safetyLevel: 'LOW',
  subscriptionPeriod: 6,
  interestRate: 3.5,
  maxInterestRate: 4.2,
})
let pollTimer = null

const isBusy = computed(() => ['queued', 'running'].includes(currentTask.value?.state))
const pageState = computed(() => currentTask.value?.state || recentTasks.value[0]?.state || 'idle')
const pageStateLabel = computed(() => pageState.value === 'idle' ? '대기 중' : stateLabels[pageState.value])
const displayTask = computed(() => currentTask.value || recentTasks.value[0] || null)
const statusTitle = computed(() => {
  if (pageState.value === 'running' || pageState.value === 'queued') {
    return `${actionLabels[displayTask.value?.action] || '자동화'} 실행 중`
  }
  if (pageState.value === 'succeeded') return '최근 실행을 완료했어요'
  if (pageState.value === 'failed') return '확인이 필요한 작업이 있어요'
  return '자동화를 실행할 준비가 됐어요'
})
const demoResult = computed(() => recentTasks.value.find(
  (task) => task.action === 'demo' && task.state === 'succeeded' && task.result,
)?.result || null)
const operationalTasks = computed(() => recentTasks.value.filter((task) => task.action !== 'demo'))
const completedOperationalTasks = computed(() => operationalTasks.value.filter(
  (task) => ['succeeded', 'failed'].includes(task.state),
))
const recentSuccessRate = computed(() => {
  if (completedOperationalTasks.value.length === 0) return null
  const succeeded = completedOperationalTasks.value.filter((task) => task.state === 'succeeded').length
  return Math.round((succeeded / completedOperationalTasks.value.length) * 100)
})
const lastCompletedTask = computed(() => completedOperationalTasks.value.find((task) => task.finishedAt) || null)
const latestFailure = computed(() => operationalTasks.value.find((task) => task.state === 'failed') || null)
const filteredTasks = computed(() => {
  if (historyFilter.value === 'all') return recentTasks.value
  if (historyFilter.value === 'running') {
    return recentTasks.value.filter((task) => ['queued', 'running'].includes(task.state))
  }
  return recentTasks.value.filter((task) => task.state === historyFilter.value)
})
const stageRows = computed(() => monitoredStages.map((stage) => {
  const task = [currentTask.value, ...recentTasks.value]
    .filter(Boolean)
    .find((item) => item.action === stage.key)
  return { ...stage, task, state: task?.state || 'idle' }
}))
const targetRecommendation = computed(() => demoResult.value?.recommendations?.find(
  (recommendation) => recommendation.isNewProduct,
) || demoResult.value?.recommendations?.[0] || null)
const segmentPreferenceRate = computed(() => targetRecommendation.value?.segmentPreferenceScore ?? null)
const segmentComparisons = computed(() => demoResult.value?.segmentComparisons || [])

const reasonLabels = {
  RISK_WITHIN_LIMIT: '위험도 기준 충족',
  POPULAR_WITH_USERS: '이용자 선택 이력 반영',
  SIMILAR_USERS_PREFERRED: '유사 사용자 선호',
  LIQUIDITY_FIT: '유동성 조건 적합',
  STABILITY_STRONG: '안정성 우수',
  RETURN_COMPETITIVE: '수익성 경쟁력',
  SEGMENT_PREFERENCE_MATCH: '유사 자산군 선호 반영',
}

function reasonLabel(code) {
  return reasonLabels[code] || code
}

function riskLabel(value) {
  return { VERY_LOW: '매우 낮음', LOW: '낮음', MEDIUM: '중간' }[value] || value
}

function horizonLabel(value) {
  return { SHORT: '단기', MEDIUM: '중기', LONG: '장기' }[value] || value
}

function formatFixed(value, digits = 2) {
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(digits) : '-'
}

function formatDelta(value, digits = 2) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '-'
  return `${number > 0 ? '+' : ''}${number.toFixed(digits)}`
}

function segmentStatusLabel(segment) {
  if (segment.isBestMatch) return '가장 적합'
  if (segment.promoted) return '추천 반영'
  return segment.newProductRank ? '추천 후보' : '반영 제외'
}

function stateIcon(state) {
  if (state === 'succeeded') return CheckCircle2
  if (state === 'failed') return XCircle
  if (state === 'running' || state === 'queued') return LoaderCircle
  return Clock3
}

function extractLogSnippet(text) {
  const lines = String(text || '').trim().split('\n').filter(Boolean)
  return lines.slice(-2).join(' · ').replace(/^error:\s*/i, '').slice(0, 180)
}

async function refreshTasks() {
  try {
    const payload = await fetchTasks()
    currentTask.value = payload.current
    recentTasks.value = payload.recent || []
    const logTask = payload.current || payload.recent?.[0]
    if (logTask) await refreshLogs(logTask.taskId)
    const failedTask = payload.recent?.find((task) => task.state === 'failed')
    if (!failedTask) {
      failureTaskId.value = null
      failureLogSnippet.value = ''
    } else if (failedTask.taskId === selectedTaskId.value) {
      failureTaskId.value = failedTask.taskId
      failureLogSnippet.value = extractLogSnippet(logText.value)
    } else if (failureTaskId.value !== failedTask.taskId) {
      const failureLog = await fetchTaskLogs(failedTask.taskId, 0)
      failureTaskId.value = failedTask.taskId
      failureLogSnippet.value = extractLogSnippet(failureLog.text)
    }
    errorMessage.value = ''
  } catch (error) {
    errorMessage.value = '로컬 자동화 서버에 연결할 수 없습니다.'
  } finally {
    loading.value = false
  }
}

async function refreshLogs(taskId) {
  if (selectedTaskId.value !== taskId) {
    selectedTaskId.value = taskId
    logText.value = ''
    logOffset.value = 0
  }
  const payload = await fetchTaskLogs(taskId, logOffset.value)
  if (payload.text) logText.value += payload.text
  logOffset.value = payload.nextOffset
}

function openProductForm() {
  productFormError.value = ''
  showProductForm.value = true
}

function closeProductForm() {
  if (starting.value) return
  showProductForm.value = false
}

function validateProduct() {
  const product = newProduct.value
  if (!product.institutionName.trim() || !product.productName.trim()) {
    return '금융사와 상품명을 입력해주세요.'
  }
  const period = Number(product.subscriptionPeriod)
  const baseRate = Number(product.interestRate)
  const maxRate = Number(product.maxInterestRate)
  if (!Number.isFinite(period) || period < 1 || period > 11) {
    return '가입 기간은 단기 추천 기준인 1~11개월로 입력해주세요.'
  }
  if (!Number.isFinite(baseRate) || !Number.isFinite(maxRate) || baseRate < 0 || maxRate < 0) {
    return '금리는 0 이상의 숫자로 입력해주세요.'
  }
  if (maxRate < baseRate) return '최고금리는 기본금리보다 낮을 수 없습니다.'
  return ''
}

async function submitProduct() {
  productFormError.value = validateProduct()
  if (productFormError.value) return
  const product = newProduct.value
  const succeeded = await runAction('demo', {
    product: {
      institutionName: product.institutionName.trim(),
      productName: product.productName.trim(),
      productType: product.productType,
      safetyLevel: product.safetyLevel,
      subscriptionPeriod: Number(product.subscriptionPeriod),
      interestRate: Number(product.interestRate),
      maxInterestRate: Number(product.maxInterestRate),
    },
  })
  if (succeeded) showProductForm.value = false
}

async function runAction(action, payload = null) {
  if (isBusy.value || starting.value) return false
  starting.value = true
  errorMessage.value = ''
  try {
    const response = payload ? await startTask(action, payload) : await startTask(action)
    currentTask.value = response.task
    selectedTaskId.value = response.task.taskId
    logText.value = ''
    logOffset.value = 0
    await refreshTasks()
    return true
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '작업을 시작하지 못했습니다.'
    return false
  } finally {
    starting.value = false
  }
}

function formatDate(value) {
  if (!value) return '-'
  return new Intl.DateTimeFormat('ko-KR', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(value))
}

function formatDuration(task) {
  if (!task?.startedAt) return '-'
  const end = task.finishedAt ? new Date(task.finishedAt) : new Date()
  const seconds = Math.max(0, Math.round((end - new Date(task.startedAt)) / 1000))
  if (seconds < 60) return `${seconds}초`
  const minutes = Math.floor(seconds / 60)
  return `${minutes}분 ${seconds % 60}초`
}

async function selectTask(task) {
  await refreshLogs(task.taskId)
}

onMounted(async () => {
  await refreshTasks()
  pollTimer = window.setInterval(refreshTasks, 1500)
})

onBeforeUnmount(() => {
  if (pollTimer) window.clearInterval(pollTimer)
})
</script>

<template>
  <div class="admin-page">
    <header class="admin-header">
      <RouterLink class="brand-link" to="/" aria-label="홀家분 홈">
        <img :src="headerLogo" alt="" />
        <span class="brand-wordmark">홀<span>家분</span></span>
      </RouterLink>
      <div class="header-actions">
        <span class="admin-badge">관리자</span>
        <div class="connection-state" :class="{ 'is-error': errorMessage }">
          <span class="state-dot" />
          {{ errorMessage ? '연결 끊김' : '자동화 연결됨' }}
        </div>
      </div>
    </header>

    <main class="admin-main">
      <section class="page-heading">
        <div>
          <p class="eyebrow">관리자 · 데이터 파이프라인</p>
          <h1>자동화 관리</h1>
        </div>
        <div class="heading-tools">
          <button
            class="product-register-button"
            data-action="demo"
            type="button"
            :disabled="isBusy || starting"
            @click="openProductForm"
          >
            <PackagePlus :size="16" />
            신규 상품 등록
          </button>
          <div class="heading-status">
            <span>상태 {{ pageStateLabel }}</span>
            <button class="icon-button" type="button" title="상태 새로고침" :disabled="loading" @click="refreshTasks">
              <RefreshCw :size="18" :class="{ spin: loading }" />
            </button>
          </div>
        </div>
      </section>

      <div v-if="errorMessage" class="error-banner" role="alert">
        <CircleAlert :size="19" />
        <span>{{ errorMessage }}</span>
      </div>

      <section class="operations-overview" :class="`state-${pageState}`">
        <div class="kpi-grid" aria-label="자동화 핵심 현황">
          <article class="kpi-card" data-kpi>
            <span class="kpi-icon"><component :is="stateIcon(pageState)" :size="20" :class="{ spin: isBusy }" /></span>
            <div>
              <span>전체 상태</span>
              <strong>{{ statusTitle }}</strong>
            </div>
          </article>
          <article class="kpi-card" data-kpi>
            <span class="kpi-icon"><Activity :size="20" /></span>
            <div>
              <span>현재 실행 작업</span>
              <strong data-current-task>{{ currentTask ? actionLabels[currentTask.action] : '실행 중인 작업 없음' }}</strong>
              <small v-if="currentTask">{{ formatDuration(currentTask) }} 경과</small>
            </div>
          </article>
          <article class="kpi-card" data-kpi>
            <span class="kpi-icon"><CheckCircle2 :size="20" /></span>
            <div>
              <span>최근 성공률</span>
              <strong>{{ recentSuccessRate === null ? '기록 없음' : `${recentSuccessRate}%` }}</strong>
              <small>완료 작업 {{ completedOperationalTasks.length }}건 기준</small>
            </div>
          </article>
          <article class="kpi-card" data-kpi>
            <span class="kpi-icon"><Clock3 :size="20" /></span>
            <div>
              <span>마지막 완료</span>
              <strong>{{ lastCompletedTask ? actionLabels[lastCompletedTask.action] : '기록 없음' }}</strong>
              <small>{{ lastCompletedTask ? formatDate(lastCompletedTask.finishedAt) : '완료된 작업이 없습니다' }}</small>
            </div>
          </article>
        </div>

        <section v-if="latestFailure" class="incident-alert" data-alerts role="alert">
          <span class="incident-icon"><CircleAlert :size="20" /></span>
          <div>
            <strong>확인이 필요한 작업</strong>
            <p>{{ actionLabels[latestFailure.action] }} 실패 · {{ failureLogSnippet || `종료 코드 ${latestFailure.exitCode ?? '-'}` }}</p>
          </div>
          <button type="button" @click="selectTask(latestFailure)">로그 보기</button>
        </section>

        <section class="stage-status-panel">
          <div class="operations-heading">
            <div>
              <h2>단계별 작업 현황</h2>
              <p>데이터 적재부터 추천 생성까지 최근 실행 상태를 확인합니다.</p>
            </div>
            <div class="stage-heading-actions">
              <span class="live-chip"><span /> 실시간 갱신</span>
              <button
                class="full-run-button"
                data-action="full"
                type="button"
                :disabled="isBusy || starting"
                @click="runAction('full')"
              >
                <LoaderCircle v-if="starting" :size="16" class="spin" />
                <Play v-else :size="16" fill="currentColor" />
                전체 자동화 실행
              </button>
            </div>
          </div>
          <div class="stage-table" role="table" aria-label="단계별 작업 현황">
            <div class="stage-table-head" role="row">
              <span>작업</span><span>상태</span><span>최근 실행</span><span>소요 시간</span><span>다음 실행</span>
            </div>
            <article v-for="stage in stageRows" :key="stage.key" class="stage-row" data-stage-row role="row">
              <div class="stage-name">
                <span><component :is="stage.icon" :size="18" /></span>
                <div><strong>{{ stage.label }}</strong><small>{{ stage.detail }}</small></div>
              </div>
              <span class="state-chip" :class="`state-${stage.state}`">{{ stateLabels[stage.state] }}</span>
              <time>{{ stage.task ? formatDate(stage.task.startedAt || stage.task.createdAt) : '-' }}</time>
              <span>{{ stage.task ? formatDuration(stage.task) : '-' }}</span>
              <strong class="next-run">{{ stage.nextRun }}</strong>
            </article>
          </div>
        </section>

        <section class="automation-controls">
          <div class="operations-heading compact">
            <div>
              <h2>자동화 실행</h2>
              <p>필요한 단계만 선택해 개별 실행합니다.</p>
            </div>
          </div>
          <div class="control-grid">
            <button
              v-for="action in actions"
              :key="action.key"
              class="control-button"
              :data-action="action.key"
              type="button"
              :disabled="isBusy || starting"
              @click="runAction(action.key)"
            >
              <span><component :is="action.icon" :size="18" /></span>
              <span><strong>{{ action.label }}</strong><small>{{ action.detail }}</small></span>
              <Play :size="14" fill="currentColor" />
            </button>
          </div>
        </section>
      </section>

      <section v-if="demoResult" class="demo-result-section" data-demo-result>
        <div class="demo-result-heading">
          <div>
            <span class="demo-kicker">최근 자산군 매칭 결과</span>
            <h2>자산 고객군별 추천 결과</h2>
          </div>
          <span class="verification-chip"><CheckCircle2 :size="15" /> 추천 반영 완료</span>
        </div>

        <article
          v-if="demoResult.comparison"
          class="comparison-panel"
          :class="{ 'is-promoted': demoResult.comparison.promoted }"
        >
          <div class="comparison-summary">
            <span class="comparison-icon"><Sparkles :size="22" /></span>
            <div>
              <span class="demo-kicker">추천 순위 분석</span>
              <h3>
                {{ demoResult.comparison.promoted
                  ? '기존 1위보다 추천 적합도가 높습니다'
                  : '현재 1위 상품의 추천 우선순위를 유지합니다' }}
              </h3>
              <p>{{ demoResult.segment.assetBand }} 자산 고객군의 위험 선호와 운용 기간, 상품 선택 경향을 함께 비교했습니다.</p>
            </div>
          </div>

          <div class="product-comparison">
            <div class="comparison-product previous-product">
              <span>기존 추천 1위</span>
              <strong>{{ demoResult.comparison.previousWinner.productName }}</strong>
              <small>{{ demoResult.comparison.previousWinner.institutionName }}</small>
              <b>최고 연 {{ formatFixed(demoResult.comparison.previousWinner.maxInterestRate) }}%</b>
            </div>
            <ArrowRight :size="20" />
            <div class="comparison-product new-product">
              <span>새로운 금융상품</span>
              <strong>{{ demoResult.comparison.newProduct.productName }}</strong>
              <small>{{ demoResult.comparison.newProduct.institutionName }}</small>
              <b>최고 연 {{ formatFixed(demoResult.comparison.newProduct.maxInterestRate) }}%</b>
            </div>
          </div>

          <div class="comparison-evidence">
            <div>
              <span>금리 차이</span>
              <strong>{{ formatDelta(demoResult.comparison.rateDelta) }}%p</strong>
            </div>
            <div>
              <span>추천 점수 차이</span>
              <strong>{{ formatDelta(demoResult.comparison.scoreDelta, 4) }}</strong>
            </div>
            <strong class="reason-heading">추천 대상에 포함된 이유</strong>
            <ul>
              <li v-for="reason in demoResult.comparison.reasons" :key="reason">{{ reason }}</li>
            </ul>
          </div>
        </article>

        <section v-if="segmentComparisons.length" class="segment-comparison" data-segment-comparison>
          <div class="segment-comparison-heading">
            <span class="segment-comparison-icon"><UsersRound :size="21" /></span>
            <div>
              <span>추천 영향 범위</span>
              <strong>전체 자산군 비교</strong>
              <p>새 금융상품을 자산 범위별로 각각 평가한 결과입니다.</p>
            </div>
          </div>
          <div class="segment-result-grid">
            <article
              v-for="segment in segmentComparisons"
              :key="segment.assetBand"
              class="segment-result"
              :class="{ 'is-best-match': segment.isBestMatch }"
              data-segment-result
            >
              <div class="segment-result-topline">
                <div>
                  <span>자산 범위</span>
                  <strong>{{ segment.assetBand }}</strong>
                </div>
                <span class="segment-status" :class="{ 'is-best': segment.isBestMatch }">
                  {{ segmentStatusLabel(segment) }}
                </span>
              </div>
              <p class="segment-persona">{{ segment.persona || '분류 정보 없음' }}</p>
              <div class="segment-condition-row">
                <span>{{ riskLabel(segment.safetyLevel) }} 위험</span>
                <span>{{ horizonLabel(segment.horizon) }} 운용</span>
              </div>
              <div class="segment-result-metrics">
                <div>
                  <span>신상품 추천 순위</span>
                  <strong>{{ segment.newProductRank ? `${segment.newProductRank}위` : '순위 외' }}</strong>
                </div>
                <div>
                  <span>상품 유형 선택률</span>
                  <strong>{{ formatFixed(segment.productTypePreferenceRate, 1) }}%</strong>
                </div>
                <div>
                  <span>기존 1위 대비</span>
                  <strong :class="{
                    'is-positive': Number(segment.scoreDelta) > 0,
                    'is-negative': Number(segment.scoreDelta) < 0,
                  }">
                    {{ formatDelta(segment.scoreDelta, 4) }}
                  </strong>
                </div>
                <div>
                  <span>분석 표본</span>
                  <strong>{{ segment.sampleSize }}명</strong>
                </div>
              </div>
            </article>
          </div>
        </section>

        <div class="recommendation-grid">
          <article
            v-for="recommendation in demoResult.recommendations"
            :key="recommendation.rank"
            class="recommendation-card"
            :class="{ 'is-winner': recommendation.rank === 1 }"
          >
            <div class="recommendation-topline">
              <span class="rank-badge">{{ recommendation.rank }}위</span>
              <span v-if="recommendation.isNewProduct" class="new-product-label">신규 상품</span>
              <span v-else-if="recommendation.rank === 1" class="winner-label">가장 많이 선택됨</span>
            </div>
            <div class="recommendation-name">
              <strong>{{ recommendation.productName }}</strong>
              <span>{{ recommendation.institutionName }}</span>
            </div>
            <div v-if="recommendation.isNewProduct" class="history-metric">
              <div>
                <span>해당 자산군 상품 유형 선택률</span>
                <strong>고객군 선호 조건 일치</strong>
              </div>
              <span>{{ recommendation.segmentPreferenceScore?.toFixed(1) || '0.0' }}%</span>
            </div>
            <div v-else class="history-metric">
              <div>
                <span>관련 선택 이력</span>
                <strong>{{ recommendation.historyCount }}회 선택</strong>
              </div>
              <span>{{ recommendation.historyShare.toFixed(1) }}%</span>
            </div>
            <div class="history-bar" aria-hidden="true">
              <span :style="{
                width: `${Math.min(
                  recommendation.isNewProduct
                    ? recommendation.segmentPreferenceScore || 0
                    : recommendation.historyShare,
                  100,
                )}%`,
              }" />
            </div>
            <div class="product-rate-row">
              <span>최고 금리</span>
              <strong>연 {{ formatFixed(recommendation.maxInterestRate) }}%</strong>
            </div>
            <div class="score-row">
              <span>최종 추천 점수</span>
              <strong>{{ recommendation.finalScore.toFixed(4) }}</strong>
            </div>
            <div class="reason-list">
              <span v-for="reason in recommendation.reasonCodes" :key="reason">
                {{ reasonLabel(reason) }}
              </span>
            </div>
          </article>
        </div>
      </section>

      <section class="panel history-section">
        <div class="section-heading compact">
          <div>
            <h2>최근 실행 이력</h2>
            <p>작업을 선택하면 아래 실행 로그에서 상세 내용을 확인할 수 있습니다.</p>
          </div>
          <div class="history-filters" aria-label="실행 이력 필터">
            <button
              v-for="filter in historyFilters"
              :key="filter.key"
              type="button"
              :class="{ active: historyFilter === filter.key }"
              :data-history-filter="filter.key"
              @click="historyFilter = filter.key"
            >{{ filter.label }}</button>
          </div>
        </div>
        <div class="history-list">
          <div v-if="filteredTasks.length === 0" class="empty-history">
            <Clock3 :size="24" />
            <span>조건에 맞는 실행 기록이 없습니다.</span>
          </div>
          <article
            v-for="task in filteredTasks.slice(0, 8)"
            :key="task.taskId"
            class="history-item"
            data-history-item
            :class="{ selected: selectedTaskId === task.taskId }"
            tabindex="0"
            @click="selectTask(task)"
            @keydown.enter="selectTask(task)"
          >
            <span class="history-state-icon" :class="`state-${task.state}`">
              <component :is="stateIcon(task.state)" :size="16" :class="{ spin: ['queued', 'running'].includes(task.state) }" />
            </span>
            <div class="history-copy">
              <strong>{{ actionLabels[task.action] }}</strong>
              <time>{{ formatDate(task.startedAt || task.createdAt) }}</time>
            </div>
            <span class="history-duration">{{ formatDuration(task) }}</span>
            <span class="state-chip" :class="`state-${task.state}`">{{ stateLabels[task.state] }}</span>
          </article>
        </div>
      </section>

      <section class="log-section">
        <div class="log-heading">
          <div>
            <span class="log-icon"><TerminalSquare :size="19" /></span>
            <div>
              <h2>실행 로그</h2>
              <p>선택한 작업의 출력 결과</p>
            </div>
          </div>
          <span v-if="selectedTaskId" class="task-id">TASK {{ selectedTaskId.slice(0, 8) }}</span>
        </div>
        <pre class="log-viewer">{{ logText || '아직 출력된 로그가 없습니다.' }}</pre>
      </section>
    </main>

    <div v-if="showProductForm" class="product-dialog-backdrop" @click.self="closeProductForm">
      <section
        class="product-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-dialog-title"
        data-product-dialog
      >
        <header class="product-dialog-header">
          <div>
            <span class="product-dialog-icon"><PackagePlus :size="22" /></span>
            <div>
              <span class="demo-kicker">금융상품 관리</span>
              <h2 id="product-dialog-title">신규 금융상품 등록</h2>
            </div>
          </div>
          <button class="dialog-close-button" type="button" title="닫기" :disabled="starting" @click="closeProductForm">
            <X :size="20" />
          </button>
        </header>

        <form class="product-form" data-product-form @submit.prevent="submitProduct">
          <div class="product-form-intro">
            <strong>상품 기본 정보</strong>
            <span>등록한 조건을 현재 추천 1위와 바로 비교합니다.</span>
          </div>

          <div class="product-form-grid">
            <label class="form-field">
              <span><Landmark :size="15" /> 금융사</span>
              <input v-model="newProduct.institutionName" name="institutionName" type="text" placeholder="예: 한결은행" autocomplete="organization" />
            </label>
            <label class="form-field">
              <span><PackagePlus :size="15" /> 상품명</span>
              <input v-model="newProduct.productName" name="productName" type="text" placeholder="예: 든든플러스 정기예금" />
            </label>
            <label class="form-field">
              <span>상품 구분</span>
              <select v-model="newProduct.productType" name="productType">
                <option value="DEPOSIT">정기예금</option>
                <option value="SAVINGS">적금</option>
                <option value="CMA">CMA</option>
              </select>
            </label>
            <label class="form-field">
              <span>상품 위험도</span>
              <select v-model="newProduct.safetyLevel" name="safetyLevel">
                <option value="VERY_LOW">매우 낮음</option>
                <option value="LOW">낮음</option>
              </select>
            </label>
            <label class="form-field">
              <span><Clock3 :size="15" /> 가입 기간</span>
              <select v-model="newProduct.subscriptionPeriod" name="subscriptionPeriod">
                <option :value="3">3개월</option>
                <option :value="6">6개월</option>
                <option :value="9">9개월</option>
              </select>
              <small>단기 추천군 기준 1~11개월</small>
            </label>
            <div class="rate-fields">
              <label class="form-field">
                <span><Percent :size="15" /> 기본금리</span>
                <div class="number-input">
                  <input v-model="newProduct.interestRate" name="interestRate" type="number" min="0" max="20" step="0.01" />
                  <b>%</b>
                </div>
              </label>
              <label class="form-field">
                <span><Percent :size="15" /> 최고금리</span>
                <div class="number-input">
                  <input v-model="newProduct.maxInterestRate" name="maxInterestRate" type="number" min="0" max="20" step="0.01" />
                  <b>%</b>
                </div>
              </label>
            </div>
          </div>

          <section class="analysis-target">
            <div class="analysis-target-title">
              <UsersRound :size="19" />
              <div>
                <strong>자산 고객군별 적합도 분석</strong>
                <span>모든 사용자에게 노출하지 않고 조건이 맞는 고객군을 찾습니다.</span>
              </div>
            </div>
            <div class="analysis-target-metrics">
              <div><span>대상 자산군</span><strong>1억~4억원</strong></div>
              <div><span>고객 성향</span><strong>안전 중시형 · 낮은 위험</strong></div>
              <div><span>운용 조건</span><strong>단기 · 현재 1위 비교</strong></div>
            </div>
          </section>

          <p v-if="productFormError" class="product-form-error" role="alert">
            <CircleAlert :size="16" /> {{ productFormError }}
          </p>

          <footer class="product-form-actions">
            <button class="secondary-button" type="button" :disabled="starting" @click="closeProductForm">취소</button>
            <button class="submit-product-button" type="submit" :disabled="starting">
              <LoaderCircle v-if="starting" :size="17" class="spin" />
              <Sparkles v-else :size="17" />
              등록 후 추천 분석
            </button>
          </footer>
        </form>
      </section>
    </div>
  </div>
</template>

<style scoped>
.admin-page {
  min-height: 100vh;
  background: #f7f7f4;
  color: #1f2937;
  font-family: "Pretendard", "Noto Sans KR", -apple-system, sans-serif;
  letter-spacing: 0;
}

.admin-header {
  position: sticky;
  z-index: 20;
  top: 0;
  min-height: 76px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 12px clamp(20px, 5vw, 72px);
  border-bottom: 1px solid #e8e5de;
  background: rgba(255, 255, 255, 0.98);
}

.brand-link,
.header-actions,
.connection-state,
.log-heading > div {
  display: flex;
  align-items: center;
}

.brand-link { gap: 8px; color: #222; text-decoration: none; }
.brand-link img { width: 40px; height: 40px; object-fit: contain; }
.brand-wordmark { display: inline-flex; font-size: 18px; font-weight: 900; }
.brand-wordmark span { color: #ffcc00; }
.header-actions { gap: 12px; }
.admin-badge { padding: 5px 9px; border-radius: 7px; background: #f3f1ec; color: #60584c; font-size: 12px; font-weight: 800; }
.connection-state { gap: 8px; color: #377a50; font-size: 13px; font-weight: 700; }
.connection-state.is-error { color: #b43b35; }
.state-dot { width: 8px; height: 8px; border-radius: 50%; background: #35a961; box-shadow: 0 0 0 4px #e9f7ed; }
.is-error .state-dot { background: #dc4d46; box-shadow: 0 0 0 4px #fff0ee; }

.admin-main { width: min(1120px, calc(100% - 40px)); margin: 0 auto; padding: 40px 0 64px; }
.page-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 20px; }
.eyebrow { margin: 0 0 8px; color: #8c5a1b; font-size: 13px; font-weight: 800; }
.page-heading h1 { margin: 0; font-size: 30px; font-weight: 900; }
.heading-tools { display: flex; align-items: center; gap: 14px; }
.heading-status { display: flex; align-items: center; gap: 10px; color: #6b7280; font-size: 13px; font-weight: 700; }
.product-register-button { height: 40px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 0 14px; border: 1px solid #34312c; border-radius: 9px; background: #34312c; color: #fff; font-size: 12px; font-weight: 900; }
.product-register-button:hover:not(:disabled) { border-color: #4a4640; background: #4a4640; }
.icon-button { width: 40px; height: 40px; display: grid; place-items: center; border: 1px solid #e5e7eb; border-radius: 10px; background: #fff; color: #60584c; }
.icon-button:hover:not(:disabled) { background: #fefce8; border-color: #fde68a; }

.error-banner { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; padding: 13px 16px; border: 1px solid #fecaca; border-radius: 12px; background: #fff5f4; color: #a6332e; font-size: 13px; font-weight: 700; }
.operations-overview { display: grid; gap: 18px; }
.kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.kpi-card { min-width: 0; min-height: 112px; display: flex; align-items: flex-start; gap: 13px; padding: 18px; border: 1px solid #e8e5de; border-radius: 12px; background: #fff; box-shadow: 0 3px 14px rgba(0, 0, 0, 0.04); }
.kpi-icon { width: 38px; height: 38px; display: grid; flex: 0 0 auto; place-items: center; border-radius: 9px; background: #f6f4ef; color: #766b58; }
.state-succeeded .kpi-card:first-child .kpi-icon { background: #e9f7ed; color: #287d49; }
.state-failed .kpi-card:first-child .kpi-icon { background: #fdecea; color: #b43b35; }
.state-running .kpi-card:first-child .kpi-icon, .state-queued .kpi-card:first-child .kpi-icon { background: #fff5d8; color: #916600; }
.kpi-card > div { min-width: 0; display: grid; gap: 4px; }
.kpi-card span { color: #8c867c; font-size: 11px; font-weight: 800; }
.kpi-card strong { overflow: hidden; color: #292722; font-size: 16px; font-weight: 900; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }
.kpi-card:first-child strong { white-space: normal; }
.kpi-card small { overflow: hidden; color: #a09a90; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }

.incident-alert { display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; align-items: center; gap: 13px; padding: 14px 16px; border: 1px solid #efb4ae; border-radius: 10px; background: #fff6f4; }
.incident-icon { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 9px; background: #fde4e0; color: #b43b35; }
.incident-alert > div { min-width: 0; display: grid; gap: 4px; }
.incident-alert strong { color: #8f2e29; font-size: 13px; }
.incident-alert p { overflow: hidden; margin: 0; color: #7a504d; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.incident-alert button { height: 34px; padding: 0 13px; border: 1px solid #dc938d; border-radius: 8px; background: #fff; color: #9b3731; font-size: 11px; font-weight: 900; }

.stage-status-panel, .automation-controls { overflow: hidden; border: 1px solid #e8e5de; border-radius: 14px; background: #fff; box-shadow: 0 3px 14px rgba(0, 0, 0, 0.04); }
.operations-heading { min-height: 74px; display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 16px 20px; border-bottom: 1px solid #efede7; }
.operations-heading.compact { min-height: 68px; }
.operations-heading h2 { margin: 0; color: #292722; font-size: 16px; font-weight: 900; }
.operations-heading p { margin: 4px 0 0; color: #99938a; font-size: 11px; }
.stage-heading-actions { display: flex; align-items: center; gap: 10px; }
.live-chip { display: inline-flex; align-items: center; gap: 7px; padding: 6px 9px; border-radius: 7px; background: #edf7f0; color: #377a50; font-size: 10px; font-weight: 900; }
.live-chip > span { width: 7px; height: 7px; border-radius: 50%; background: #35a961; }
.stage-table-head, .stage-row { display: grid; grid-template-columns: minmax(220px, 1.6fr) 88px 150px 100px 150px; align-items: center; gap: 12px; padding: 0 20px; }
.stage-table-head { min-height: 38px; border-bottom: 1px solid #efede7; background: #faf9f6; color: #9a958b; font-size: 10px; font-weight: 800; }
.stage-row { min-height: 72px; border-bottom: 1px solid #f0eee8; }
.stage-row:last-child { border-bottom: 0; }
.stage-name { min-width: 0; display: flex; align-items: center; gap: 11px; }
.stage-name > span { width: 36px; height: 36px; display: grid; flex: 0 0 auto; place-items: center; border: 1px solid #e2ded6; border-radius: 9px; background: #f6f4ef; color: #686258; }
.stage-name > div { min-width: 0; display: grid; gap: 3px; }
.stage-name strong { color: #292722; font-size: 13px; }
.stage-name small, .stage-row time, .stage-row > span { overflow: hidden; color: #8f897f; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.stage-row .state-chip { justify-self: start; }
.next-run { color: #5e584f; font-size: 11px; font-weight: 800; }

.full-run-button { height: 36px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 0 13px; border: 1px solid #34312c; border-radius: 8px; background: #34312c; color: #fff; font-size: 11px; font-weight: 900; }
.full-run-button:hover:not(:disabled) { border-color: #4a4640; background: #4a4640; }
.control-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; padding: 16px; }
.control-button { min-width: 0; min-height: 72px; display: grid; grid-template-columns: 34px minmax(0, 1fr) 14px; align-items: center; gap: 9px; padding: 11px; border: 1px solid #e7e3db; border-radius: 10px; background: #fff; color: #625c51; text-align: left; }
.control-button:hover:not(:disabled) { border-color: #b8c9bd; background: #fbfdfb; }
.control-button > span:first-child { width: 34px; height: 34px; display: grid; place-items: center; border: 1px solid #e2ded6; border-radius: 8px; background: #f6f4ef; color: #686258; }
.control-button > span:nth-child(2) { min-width: 0; display: grid; gap: 3px; }
.control-button strong, .control-button small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.control-button strong { color: #36322c; font-size: 11px; }
.control-button small { color: #a09a90; font-size: 9px; }

.demo-kicker { display: block; margin-bottom: 4px; color: #567360; font-size: 11px; font-weight: 900; }
.demo-result-heading h2 { margin: 0; color: #292722; font-size: 17px; font-weight: 900; }

.demo-result-section { margin-top: 28px; }
.demo-result-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; margin-bottom: 14px; padding: 0 2px; }
.verification-chip { display: inline-flex; align-items: center; gap: 6px; padding: 6px 9px; border-radius: 8px; background: #e9f7ed; color: #287d49; font-size: 11px; font-weight: 900; }
.comparison-panel { display: grid; grid-template-columns: minmax(250px, 1.2fr) minmax(310px, 1fr) minmax(250px, .9fr); align-items: center; gap: 24px; margin-bottom: 14px; padding: 22px 24px; border: 1px solid #e8e5de; border-radius: 14px; background: #fff; }
.comparison-panel.is-promoted { border-color: #cdd9d0; background: #fff; box-shadow: inset 4px 0 0 #6e9278, 0 5px 18px rgba(45, 75, 55, 0.06); }
.comparison-summary { min-width: 0; display: flex; align-items: flex-start; gap: 13px; }
.comparison-icon { width: 42px; height: 42px; display: grid; flex: 0 0 auto; place-items: center; border: 1px solid #d8e5dc; border-radius: 10px; background: #edf5ef; color: #477456; }
.comparison-summary h3 { margin: 0; color: #292722; font-size: 17px; font-weight: 900; line-height: 1.35; }
.comparison-summary p { margin: 6px 0 0; color: #817b70; font-size: 11px; line-height: 1.55; }
.product-comparison { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) 24px minmax(0, 1fr); align-items: center; gap: 9px; }
.product-comparison > svg { color: #8a867e; }
.comparison-product { min-width: 0; display: grid; gap: 4px; padding: 13px; border: 1px solid #ece9e1; border-radius: 10px; background: #fff; }
.comparison-product > span { color: #9ca3af; font-size: 10px; font-weight: 800; }
.comparison-product strong, .comparison-product small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.comparison-product strong { color: #292722; font-size: 13px; }
.comparison-product small { color: #8d887f; font-size: 10px; }
.comparison-product b { margin-top: 3px; color: #645d50; font-size: 11px; }
.comparison-product.new-product { border-color: #9db8a5; background: #fbfdfb; }
.comparison-product.new-product > span, .comparison-product.new-product b { color: #3f7551; }
.comparison-evidence { min-width: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.comparison-evidence > div { display: grid; gap: 3px; padding: 9px 10px; border-radius: 8px; background: #f7f6f2; }
.comparison-evidence span { color: #8d887f; font-size: 9px; font-weight: 800; }
.comparison-evidence strong { color: #3f7551; font-size: 13px; }
.comparison-evidence .reason-heading { grid-column: 1 / -1; margin-top: 4px; color: #625d54; font-size: 10px; }
.comparison-evidence ul { grid-column: 1 / -1; display: grid; gap: 5px; margin: 4px 0 0; padding: 0; list-style: none; }
.comparison-evidence li { position: relative; padding-left: 12px; color: #625d54; font-size: 10px; line-height: 1.4; }
.comparison-evidence li::before { position: absolute; top: 5px; left: 1px; width: 5px; height: 5px; border-radius: 50%; background: #6e9278; content: ''; }
.segment-comparison { overflow: hidden; margin-bottom: 14px; border: 1px solid #e5e1d8; border-radius: 14px; background: #fff; }
.segment-comparison-heading { display: flex; align-items: center; gap: 13px; padding: 16px 20px; border-bottom: 1px solid #ece9e1; background: #faf9f6; }
.segment-comparison-heading > div { min-width: 0; display: grid; gap: 3px; }
.segment-comparison-icon { width: 42px; height: 42px; display: grid; flex: 0 0 auto; place-items: center; border: 1px solid #ded9cf; border-radius: 10px; background: #f5f3ee; color: #665f54; }
.segment-comparison-heading span, .segment-result-topline span, .segment-result-metrics span { color: #959087; font-size: 10px; font-weight: 800; }
.segment-comparison-heading strong { color: #292722; font-size: 15px; }
.segment-comparison-heading p { margin: 0; color: #837e75; font-size: 10px; }
.segment-result-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.segment-result { min-width: 0; padding: 17px 18px 18px; border-right: 1px solid #ece9e1; background: #fff; }
.segment-result:last-child { border-right: 0; }
.segment-result.is-best-match { background: #fbfdfb; box-shadow: inset 0 3px 0 #6e9278; }
.segment-result-topline { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.segment-result-topline > div { min-width: 0; display: grid; gap: 4px; }
.segment-result-topline strong { overflow: hidden; color: #292722; font-size: 16px; text-overflow: ellipsis; white-space: nowrap; }
.segment-status { flex: 0 0 auto; padding: 5px 7px; border-radius: 6px; background: #f3f1ec; color: #6d675d !important; }
.segment-status.is-best { background: #e9f4ec; color: #3f7551 !important; }
.segment-persona { margin: 8px 0 0; color: #5f5a51; font-size: 11px; font-weight: 800; }
.segment-condition-row { display: flex; gap: 6px; margin-top: 8px; }
.segment-condition-row span { padding: 4px 6px; border-radius: 5px; background: #f6f4ef; color: #777168; font-size: 9px; font-weight: 800; }
.segment-result-metrics { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 16px; margin-top: 16px; padding-top: 14px; border-top: 1px solid #efede7; }
.segment-result-metrics > div { min-width: 0; display: grid; gap: 4px; }
.segment-result-metrics strong { overflow: hidden; color: #292722; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.segment-result-metrics strong.is-positive { color: #3f7551; }
.segment-result-metrics strong.is-negative { color: #a95d55; }
.recommendation-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.recommendation-card { min-width: 0; padding: 18px; border: 1px solid #e8e5de; border-radius: 14px; background: #fff; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04); }
.recommendation-card.is-winner { border-color: #9db8a5; box-shadow: inset 3px 0 0 #6e9278, 0 6px 20px rgba(45, 75, 55, 0.08); }
.recommendation-topline, .history-metric, .score-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.rank-badge { display: inline-flex; min-width: 34px; height: 26px; align-items: center; justify-content: center; border-radius: 7px; background: #f3f1ec; color: #60584c; font-size: 11px; font-weight: 900; }
.is-winner .rank-badge { background: #496a54; color: #fff; }
.winner-label, .new-product-label { color: #477456; font-size: 10px; font-weight: 900; }
.new-product-label { padding: 5px 7px; border-radius: 6px; background: #edf5ef; }
.recommendation-name { min-height: 58px; display: grid; align-content: start; gap: 4px; margin-top: 15px; }
.recommendation-name strong { overflow: hidden; color: #292722; font-size: 15px; text-overflow: ellipsis; white-space: nowrap; }
.recommendation-name span { overflow: hidden; color: #9ca3af; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.history-metric { align-items: flex-end; margin-top: 12px; }
.history-metric > div { display: grid; gap: 3px; }
.history-metric span, .score-row span { color: #9ca3af; font-size: 10px; font-weight: 700; }
.history-metric strong { color: #292722; font-size: 13px; }
.history-metric > span { color: #477456; font-size: 12px; font-weight: 900; }
.history-bar { height: 7px; overflow: hidden; margin-top: 9px; border-radius: 4px; background: #f1efe9; }
.history-bar span { height: 100%; display: block; border-radius: inherit; background: #6e9278; }
.product-rate-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 13px; }
.product-rate-row span { color: #9ca3af; font-size: 10px; font-weight: 700; }
.product-rate-row strong { color: #3f7551; font-size: 13px; }
.score-row { margin-top: 14px; padding-top: 12px; border-top: 1px solid #f0eee8; }
.score-row strong { color: #292722; font: 700 12px ui-monospace, SFMono-Regular, Menlo, monospace; }
.reason-list { min-height: 49px; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 5px; margin-top: 12px; }
.reason-list span { padding: 5px 7px; border-radius: 6px; background: #f7f6f2; color: #6f695d; font-size: 9px; font-weight: 800; }

.panel { min-width: 0; overflow: hidden; border: 1px solid #ece9e1; border-radius: 16px; background: #fff; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05); }
.history-section { margin-top: 20px; }
.section-heading { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 18px 20px; }
.section-heading h2, .log-heading h2 { margin: 0; font-size: 17px; font-weight: 900; }
.section-heading p, .log-heading p { margin: 4px 0 0; color: #9ca3af; font-size: 12px; }
.history-list { border-top: 1px solid #f0eee8; }
.history-filters { display: flex; align-items: center; gap: 5px; }
.history-filters button { height: 30px; padding: 0 10px; border: 1px solid #e5e1d8; border-radius: 7px; background: #fff; color: #777168; font-size: 10px; font-weight: 800; }
.history-filters button.active { border-color: #d8b11b; background: #fff8dc; color: #7b5800; }
.history-item { min-height: 64px; display: flex; align-items: center; gap: 10px; padding: 10px 16px; border-bottom: 1px solid #f0eee8; cursor: pointer; }
.history-item:hover, .history-item.selected { background: #fffdf6; }
.history-item:last-child { border-bottom: 0; }
.history-state-icon { width: 32px; height: 32px; display: grid; flex: 0 0 auto; place-items: center; border-radius: 50%; background: #f3f4f6; color: #6b7280; }
.history-state-icon.state-succeeded { background: #e9f7ed; color: #287d49; }
.history-state-icon.state-failed { background: #fdecea; color: #b43b35; }
.history-state-icon.state-running, .history-state-icon.state-queued { background: #fff5d8; color: #916600; }
.history-copy { min-width: 0; display: grid; flex: 1; gap: 2px; }
.history-copy strong { overflow: hidden; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.history-copy time { color: #9ca3af; font-size: 11px; }
.history-duration { min-width: 72px; color: #8f897f; font-size: 11px; text-align: right; }
.state-chip { display: inline-flex; min-width: 48px; justify-content: center; padding: 4px 7px; border-radius: 7px; background: #f3f4f6; color: #65635c; font-size: 11px; font-weight: 800; }
.state-chip.state-succeeded { background: #e9f7ed; color: #287d49; }
.state-chip.state-failed { background: #fdecea; color: #b43b35; }
.state-chip.state-running, .state-chip.state-queued { background: #fff5d8; color: #916600; }
.empty-history { min-height: 190px; display: grid; place-items: center; align-content: center; gap: 8px; color: #9ca3af; font-size: 13px; }

.log-section { min-width: 0; overflow: hidden; margin-top: 20px; border: 1px solid #ece9e1; border-radius: 16px; background: #fff; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05); }
.log-heading { min-height: 70px; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 20px; border-bottom: 1px solid #ece9e1; }
.log-heading > div { gap: 12px; }
.log-icon { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 11px; background: #f3f1ec; color: #60584c; }
.task-id { color: #9ca3af; font: 11px ui-monospace, SFMono-Regular, Menlo, monospace; }
.log-viewer { height: 300px; overflow: auto; margin: 0; padding: 18px 20px; background: #1f2937; color: #d7e1d1; font: 12px/1.7 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; white-space: pre-wrap; word-break: break-word; }

.product-dialog-backdrop { position: fixed; z-index: 100; inset: 0; display: grid; place-items: center; padding: 20px; background: rgba(35, 32, 25, 0.48); }
.product-dialog { width: min(760px, 100%); max-height: calc(100vh - 40px); overflow: auto; border: 1px solid #ded9ce; border-radius: 14px; background: #fff; box-shadow: 0 24px 70px rgba(26, 24, 20, 0.24); }
.product-dialog-header { min-height: 86px; display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 18px 22px; border-bottom: 1px solid #ece9e1; }
.product-dialog-header > div { display: flex; align-items: center; gap: 13px; }
.product-dialog-header h2 { margin: 0; color: #292722; font-size: 20px; font-weight: 900; }
.product-dialog-icon { width: 44px; height: 44px; display: grid; flex: 0 0 auto; place-items: center; border: 1px solid #ded9cf; border-radius: 9px; background: #f5f3ee; color: #665f54; }
.dialog-close-button { width: 38px; height: 38px; display: grid; flex: 0 0 auto; place-items: center; border: 1px solid #e5e1d8; border-radius: 8px; background: #fff; color: #716b60; }
.dialog-close-button:hover:not(:disabled) { background: #f7f6f2; color: #292722; }
.product-form { padding: 22px; }
.product-form-intro { display: flex; align-items: baseline; justify-content: space-between; gap: 18px; margin-bottom: 16px; }
.product-form-intro strong { color: #292722; font-size: 14px; }
.product-form-intro span { color: #918b80; font-size: 11px; }
.product-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.form-field { min-width: 0; display: grid; align-content: start; gap: 7px; color: #4f4a41; font-size: 12px; font-weight: 800; }
.form-field > span { display: flex; align-items: center; gap: 6px; }
.form-field input, .form-field select { width: 100%; height: 44px; padding: 0 12px; border: 1px solid #dcd7cd; border-radius: 8px; outline: 0; background: #fff; color: #292722; font: inherit; font-size: 13px; }
.form-field input:focus, .form-field select:focus { border-color: #d6ab00; box-shadow: 0 0 0 3px rgba(255, 204, 0, 0.16); }
.form-field input::placeholder { color: #b3afa7; font-weight: 500; }
.form-field small { color: #9a958b; font-size: 10px; font-weight: 500; }
.rate-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.number-input { position: relative; }
.number-input input { padding-right: 32px; }
.number-input b { position: absolute; top: 50%; right: 12px; color: #8d887f; font-size: 12px; transform: translateY(-50%); }
.analysis-target { margin-top: 20px; overflow: hidden; border: 1px solid #dce5de; border-radius: 10px; background: #fbfdfb; }
.analysis-target-title { display: flex; align-items: center; gap: 10px; padding: 14px 16px; border-bottom: 1px solid #e1e9e3; color: #477456; }
.analysis-target-title > div { display: grid; gap: 3px; }
.analysis-target-title strong { color: #3f3a31; font-size: 13px; }
.analysis-target-title span { color: #8e887c; font-size: 10px; }
.analysis-target-metrics { display: grid; grid-template-columns: repeat(3, 1fr); }
.analysis-target-metrics > div { display: grid; gap: 4px; padding: 13px 16px; border-right: 1px solid #e1e9e3; }
.analysis-target-metrics > div:last-child { border-right: 0; }
.analysis-target-metrics span { color: #9a958b; font-size: 10px; font-weight: 700; }
.analysis-target-metrics strong { color: #4b463d; font-size: 12px; }
.product-form-error { display: flex; align-items: center; gap: 7px; margin: 14px 0 0; color: #b43b35; font-size: 11px; font-weight: 800; }
.product-form-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 22px; padding-top: 18px; border-top: 1px solid #ece9e1; }
.secondary-button, .submit-product-button { height: 42px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 0 18px; border-radius: 8px; font-size: 12px; font-weight: 900; }
.secondary-button { border: 1px solid #ddd8ce; background: #fff; color: #676158; }
.submit-product-button { min-width: 164px; border: 1px solid #34312c; background: #34312c; color: #fff; }
.submit-product-button:hover:not(:disabled) { border-color: #4a4640; background: #4a4640; }
.spin { animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

@media (max-width: 820px) {
  .admin-header { min-height: 68px; padding-inline: 16px; }
  .brand-link img { width: 36px; height: 36px; }
  .brand-wordmark { font-size: 16px; }
  .admin-badge { display: none; }
  .connection-state { font-size: 12px; }
  .admin-main { width: min(100% - 28px, 1120px); padding: 26px 0 44px; }
  .page-heading { align-items: flex-start; }
  .heading-tools { gap: 8px; }
  .heading-status { gap: 0; }
  .heading-status > span { display: none; }
  .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .stage-table { overflow-x: auto; }
  .stage-table-head, .stage-row { min-width: 820px; }
  .control-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .control-button:last-child { grid-column: 1 / -1; }
  .comparison-panel { grid-template-columns: 1fr; }
  .segment-result-grid { grid-template-columns: 1fr; }
  .segment-result { border-right: 0; border-bottom: 1px solid #ece9e1; }
  .segment-result:last-child { border-bottom: 0; }
  .recommendation-grid { grid-template-columns: 1fr; }
  .recommendation-name { min-height: 0; }
  .log-viewer { height: 260px; }
}

@media (max-width: 520px) {
  .connection-state { font-size: 0; }
  .connection-state .state-dot { margin-right: 2px; }
  .page-heading h1 { font-size: 26px; }
  .kpi-grid { grid-template-columns: 1fr; }
  .kpi-card { min-height: 94px; }
  .incident-alert { grid-template-columns: 36px minmax(0, 1fr); }
  .incident-alert button { grid-column: 1 / -1; width: 100%; }
  .operations-heading, .section-heading { align-items: stretch; flex-direction: column; }
  .stage-heading-actions { width: 100%; justify-content: space-between; }
  .full-run-button { flex: 1; height: 40px; }
  .control-grid { grid-template-columns: 1fr; }
  .control-button:last-child { grid-column: auto; }
  .history-filters { flex-wrap: wrap; }
  .history-duration { display: none; }
  .product-register-button { padding-inline: 11px; }
  .product-dialog-backdrop { align-items: end; padding: 0; }
  .product-dialog { max-height: calc(100vh - 16px); border-radius: 14px 14px 0 0; }
  .product-dialog-header { padding: 16px; }
  .product-dialog-header h2 { font-size: 18px; }
  .product-form { padding: 18px 16px; }
  .product-form-intro { display: grid; gap: 4px; }
  .product-form-grid, .rate-fields { grid-template-columns: 1fr; }
  .analysis-target-metrics { grid-template-columns: 1fr; }
  .analysis-target-metrics > div { border-right: 0; border-bottom: 1px solid #eee6cc; }
  .analysis-target-metrics > div:last-child { border-bottom: 0; }
  .product-comparison { grid-template-columns: 1fr; }
  .product-comparison > svg { justify-self: center; transform: rotate(90deg); }
  .product-form-actions { display: grid; grid-template-columns: 1fr 1.5fr; }
  .demo-result-heading { align-items: flex-start; }
  .verification-chip { flex: 0 0 auto; }
  .segment-comparison-heading { align-items: flex-start; padding: 15px; }
  .segment-comparison-heading p { line-height: 1.45; }
  .segment-result { padding: 16px; }
  .log-heading p { display: none; }
}
</style>
