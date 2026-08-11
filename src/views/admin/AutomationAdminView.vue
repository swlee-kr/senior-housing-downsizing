<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Activity,
  ArrowRight,
  BarChart3,
  Boxes,
  BrainCircuit,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Cloud,
  Database,
  Landmark,
  LoaderCircle,
  Monitor,
  PackagePlus,
  Percent,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
  UserRound,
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
  label: '신규 금융상품 추천 검증',
  detail: '신규 상품 · 신규 고객 추천',
  icon: PackagePlus,
}
const pipelineNodes = [
  {
    key: 'behavior',
    step: '01',
    title: '서비스 이용',
    detail: '설문 · 관심 · 선택',
    caption: '사용자의 조건과 취향이 만들어짐',
    transfer: '실시간 저장',
    icon: UserRound,
  },
  {
    key: 'mysql',
    step: '02',
    title: 'MySQL 이력 DB',
    detail: '설문·매물·금융상품 이력',
    caption: '분석할 원본 데이터가 누적됨',
    transfer: '매일 02:00',
    icon: Database,
  },
  {
    key: 'bigquery',
    step: '03',
    title: 'BigQuery 분석 저장소',
    detail: '정합성 검사 · 분석 View',
    caption: '분석하기 좋은 형태로 정리됨',
    transfer: '분석·학습',
    icon: Cloud,
  },
  {
    key: 'analysis',
    step: '04',
    title: '분석과 추천 계산',
    detail: 'Looker Studio · 추천 모델',
    caption: '인기·유사 사용자·상품 조건을 계산',
    transfer: '위험도 검증',
    icon: BarChart3,
  },
  {
    key: 'api',
    step: '05',
    title: '추천 결과 제공',
    detail: 'Spring 추천 API',
    caption: '검증된 추천 결과를 서비스가 조회',
    transfer: '화면 반영',
    icon: Server,
  },
  {
    key: 'service',
    step: '06',
    title: '사용자 서비스',
    detail: '맞춤 금융상품 추천',
    caption: '사용자에게 추천 순위와 이유를 표시',
    icon: Monitor,
  },
]

const actionLabels = Object.fromEntries([
  ['full', '전체 자동화'],
  ...actions.map((action) => [action.key, action.label]),
  [demoAction.key, demoAction.label],
])
const stateLabels = {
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

function stateIcon(state) {
  if (state === 'succeeded') return CheckCircle2
  if (state === 'failed') return XCircle
  if (state === 'running' || state === 'queued') return LoaderCircle
  return Clock3
}

async function refreshTasks() {
  try {
    const payload = await fetchTasks()
    currentTask.value = payload.current
    recentTasks.value = payload.recent || []
    const logTask = payload.current || payload.recent?.[0]
    if (logTask) await refreshLogs(logTask.taskId)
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
        <div class="heading-status">
          <span>상태 {{ pageStateLabel }}</span>
          <button class="icon-button" type="button" title="상태 새로고침" :disabled="loading" @click="refreshTasks">
            <RefreshCw :size="18" :class="{ spin: loading }" />
          </button>
        </div>
      </section>

      <div v-if="errorMessage" class="error-banner" role="alert">
        <CircleAlert :size="19" />
        <span>{{ errorMessage }}</span>
      </div>

      <section class="pipeline-card" :class="`state-${pageState}`">
        <div class="pipeline-summary">
          <div class="status-summary">
            <div class="status-icon">
              <component :is="stateIcon(pageState)" :size="27" :class="{ spin: isBusy }" />
            </div>
            <div>
              <span class="summary-label">현재 상태</span>
              <h2>{{ statusTitle }}</h2>
            </div>
          </div>
          <div v-if="displayTask" data-current-task class="current-task">
            <span>{{ actionLabels[displayTask.action] }}</span>
            <time>{{ formatDate(displayTask.startedAt || displayTask.createdAt) }}</time>
          </div>
          <div v-else class="current-task is-empty">아직 실행 기록이 없어요</div>
        </div>

        <div class="pipeline-visual" aria-label="추천 데이터 순환 구조">
          <div class="pipeline-track">
            <template v-for="(node, index) in pipelineNodes" :key="node.key">
              <article class="pipeline-node" data-pipeline-node>
                <div class="pipeline-node-topline">
                  <span class="pipeline-node-step">{{ node.step }}</span>
                  <span class="pipeline-node-icon"><component :is="node.icon" :size="21" /></span>
                </div>
                <strong>{{ node.title }}</strong>
                <span class="pipeline-node-detail">{{ node.detail }}</span>
                <p>{{ node.caption }}</p>
              </article>
              <div v-if="index < pipelineNodes.length - 1" class="pipeline-connector">
                <span>{{ node.transfer }}</span>
                <ArrowRight :size="20" />
              </div>
            </template>
          </div>

          <div class="feedback-loop">
            <RotateCcw :size="18" />
            <div>
              <strong>선택 결과가 다시 이력으로 쌓임</strong>
              <span>다음 적재와 추천에 반영되어 사용 이력이 많아질수록 추천 근거가 좋아집니다.</span>
            </div>
          </div>

          <div class="service-impact-row" aria-label="서비스에 미치는 영향">
            <div><BarChart3 :size="17" /><span><strong>관리자</strong> 인기 상품과 사용자 경향 확인</span></div>
            <div><ShieldCheck :size="17" /><span><strong>추천 시스템</strong> 위험도와 기간을 지킨 추천 생성</span></div>
            <div><Sparkles :size="17" /><span><strong>사용자</strong> 이력이 없어도 인기 상품부터 확인</span></div>
          </div>
        </div>

        <button
          class="primary-action"
          data-action="full"
          type="button"
          :disabled="isBusy || starting"
          @click="runAction('full')"
        >
          <LoaderCircle v-if="starting" :size="19" class="spin" />
          <Play v-else :size="19" fill="currentColor" />
          전체 자동화 실행
        </button>
      </section>

      <section class="demo-launcher">
        <div class="demo-launcher-copy">
          <span class="demo-launcher-icon"><PackagePlus :size="22" /></span>
          <div>
            <span class="demo-kicker">신규 상품 반영</span>
            <h2>{{ demoAction.label }}</h2>
            <p>새로 등록된 상품이 기존 선택 이력을 기준으로 신규 고객에게 어떻게 추천되는지 확인합니다.</p>
          </div>
        </div>
        <button
          class="demo-run-button"
          data-action="demo"
          type="button"
          :disabled="isBusy || starting"
          @click="openProductForm"
        >
          <PackagePlus :size="17" />
          신규 상품 등록
        </button>
      </section>

      <section v-if="demoResult" class="demo-result-section" data-demo-result>
        <div class="demo-result-heading">
          <div>
            <span class="demo-kicker">최근 상품 반영 결과</span>
            <h2>신규 고객 추천 결과</h2>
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
              <p>{{ demoResult.segment.assetBand }} 유사 고객군의 선택 경향과 상품 조건을 함께 비교했습니다.</p>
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
            <ul>
              <li v-for="reason in demoResult.comparison.reasons" :key="reason">{{ reason }}</li>
            </ul>
          </div>
        </article>

        <div class="demo-context">
          <div>
            <span>고객 구분</span>
            <strong>신규 고객</strong>
          </div>
          <div>
            <span>상품 선택 이력</span>
            <strong class="accent-value">선택 이력 {{ demoResult.user.choiceHistoryCount }}건</strong>
          </div>
          <div>
            <span>허용 위험도</span>
            <strong>{{ riskLabel(demoResult.user.safetyLevel) }}</strong>
          </div>
          <div>
            <span>추천 기간</span>
            <strong>{{ horizonLabel(demoResult.user.horizon) }}</strong>
          </div>
          <div>
            <span>비슷한 자산군</span>
            <strong>{{ demoResult.segment?.assetBand || '-' }}</strong>
          </div>
          <div>
            <span>분석 반영 이력</span>
            <strong>{{ demoResult.segment?.sampleSize || demoResult.scenario.totalHistoryCount }}건</strong>
          </div>
        </div>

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
                <span>유사 자산군 선호 반영</span>
                <strong>상품 유형 선호 일치</strong>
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

      <div class="workspace-grid">
        <section class="panel action-section">
          <div class="section-heading">
            <div>
              <h2>단계별 실행</h2>
              <p>필요한 작업만 따로 실행</p>
            </div>
          </div>
          <div class="action-list">
            <article v-for="action in actions" :key="action.key" class="action-item">
              <div class="action-info">
                <span class="action-icon"><component :is="action.icon" :size="20" /></span>
                <div>
                  <strong>{{ action.label }}</strong>
                  <span>{{ action.detail }}</span>
                </div>
              </div>
              <button
                class="run-button"
                :data-action="action.key"
                type="button"
                :title="`${action.label} 실행`"
                :disabled="isBusy || starting"
                @click="runAction(action.key)"
              >
                <Play :size="15" fill="currentColor" />
                실행
              </button>
            </article>
          </div>
        </section>

        <section class="panel history-section">
          <div class="section-heading compact">
            <div>
              <h2>최근 실행</h2>
              <p>현재 세션의 작업 기록</p>
            </div>
          </div>
          <div class="history-list">
            <div v-if="recentTasks.length === 0" class="empty-history">
              <Clock3 :size="24" />
              <span>실행 기록 없음</span>
            </div>
            <article v-for="task in recentTasks.slice(0, 6)" :key="task.taskId" class="history-item">
              <span class="history-state-icon" :class="`state-${task.state}`">
                <component :is="stateIcon(task.state)" :size="16" :class="{ spin: ['queued', 'running'].includes(task.state) }" />
              </span>
              <div class="history-copy">
                <strong>{{ actionLabels[task.action] }}</strong>
                <time>{{ formatDate(task.startedAt || task.createdAt) }}</time>
              </div>
              <span class="state-chip" :class="`state-${task.state}`">{{ stateLabels[task.state] }}</span>
            </article>
          </div>
        </section>
      </div>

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
                <strong>추천 분석 대상</strong>
                <span>비슷한 자산을 가진 고객의 실제 선택 경향을 반영합니다.</span>
              </div>
            </div>
            <div class="analysis-target-metrics">
              <div><span>투자 가능 금액</span><strong>1억~4억원</strong></div>
              <div><span>선호 조건</span><strong>낮은 위험 · 단기</strong></div>
              <div><span>비교 기준</span><strong>현재 추천 1위</strong></div>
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
.status-summary,
.action-info,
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
.heading-status { display: flex; align-items: center; gap: 10px; color: #6b7280; font-size: 13px; font-weight: 700; }
.icon-button { width: 40px; height: 40px; display: grid; place-items: center; border: 1px solid #e5e7eb; border-radius: 10px; background: #fff; color: #60584c; }
.icon-button:hover:not(:disabled) { background: #fefce8; border-color: #fde68a; }

.error-banner { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; padding: 13px 16px; border: 1px solid #fecaca; border-radius: 12px; background: #fff5f4; color: #a6332e; font-size: 13px; font-weight: 700; }
.pipeline-card { padding: 28px; border: 1px solid #ece9e1; border-radius: 18px; background: #fff; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06); }
.pipeline-summary { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.status-summary { gap: 14px; }
.status-icon { width: 54px; height: 54px; display: grid; place-items: center; border-radius: 50%; background: #fdf3d2; color: #8c5a1b; }
.state-succeeded .status-icon { background: #e9f7ed; color: #2d7a44; }
.state-failed .status-icon { background: #fdecea; color: #c0442e; }
.summary-label { display: block; margin-bottom: 3px; color: #9ca3af; font-size: 12px; font-weight: 700; }
.status-summary h2 { margin: 0; font-size: 21px; font-weight: 900; }
.current-task { display: grid; justify-items: end; gap: 4px; color: #374151; font-size: 13px; font-weight: 800; }
.current-task time { color: #9ca3af; font-size: 12px; font-weight: 500; }
.current-task.is-empty { color: #9ca3af; font-weight: 600; }

.pipeline-visual { margin: 28px 0; padding: 22px 20px 18px; border-radius: 14px; background: #fafaf8; }
.pipeline-track { display: grid; grid-template-columns: minmax(0, 1fr) 74px minmax(0, 1fr) 74px minmax(0, 1fr); grid-template-rows: auto 56px auto; align-items: stretch; }
.pipeline-node { min-width: 0; display: grid; grid-template-columns: 48px minmax(0, 1fr); grid-template-rows: auto auto 1fr; column-gap: 13px; padding: 18px; border-bottom: 2px solid #eadcae; background: #fff; }
.pipeline-node:nth-child(1) { grid-column: 1; grid-row: 1; }
.pipeline-node:nth-child(3) { grid-column: 3; grid-row: 1; }
.pipeline-node:nth-child(5) { grid-column: 5; grid-row: 1; }
.pipeline-node:nth-child(7) { grid-column: 5; grid-row: 3; }
.pipeline-node:nth-child(9) { grid-column: 3; grid-row: 3; }
.pipeline-node:nth-child(11) { grid-column: 1; grid-row: 3; }
.pipeline-node-topline { grid-row: 1 / 4; display: grid; align-content: start; justify-items: center; gap: 7px; }
.pipeline-node-step { color: #aaa295; font: 700 11px ui-monospace, SFMono-Regular, Menlo, monospace; }
.pipeline-node-icon { width: 44px; height: 44px; display: grid; place-items: center; border: 1px solid #efd98c; border-radius: 11px; background: #fff8dc; color: #8c5a1b; }
.pipeline-node > strong { align-self: end; overflow: hidden; color: #292722; font-size: 15px; font-weight: 900; text-overflow: ellipsis; white-space: nowrap; }
.pipeline-node-detail { margin-top: 4px; color: #625d54; font-size: 12px; font-weight: 800; line-height: 1.45; }
.pipeline-node p { margin: 5px 0 0; color: #918b80; font-size: 11px; line-height: 1.45; }
.pipeline-connector { display: grid; place-content: center; justify-items: center; gap: 5px; color: #b18a22; }
.pipeline-connector:nth-child(2) { grid-column: 2; grid-row: 1; }
.pipeline-connector:nth-child(4) { grid-column: 4; grid-row: 1; }
.pipeline-connector:nth-child(6) { grid-column: 5; grid-row: 2; }
.pipeline-connector:nth-child(8) { grid-column: 4; grid-row: 3; }
.pipeline-connector:nth-child(10) { grid-column: 2; grid-row: 3; }
.pipeline-connector:nth-child(6) svg { transform: rotate(90deg); }
.pipeline-connector:nth-child(8) svg, .pipeline-connector:nth-child(10) svg { transform: rotate(180deg); }
.pipeline-connector span { color: #8f897e; font-size: 11px; font-weight: 800; text-align: center; white-space: nowrap; }
.feedback-loop { display: flex; align-items: center; justify-content: center; gap: 10px; margin-top: 18px; padding-top: 16px; border-top: 1px solid #e9e4d7; color: #8c5a1b; }
.feedback-loop > div { display: flex; align-items: baseline; justify-content: center; gap: 8px; }
.feedback-loop strong { color: #4a4439; font-size: 12px; }
.feedback-loop span { color: #8f897e; font-size: 11px; }
.service-impact-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 15px; padding-top: 15px; border-top: 1px solid #e9e4d7; }
.service-impact-row > div { min-width: 0; display: flex; align-items: center; gap: 8px; color: #8c5a1b; }
.service-impact-row span { overflow: hidden; color: #7a7469; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.service-impact-row strong { margin-right: 5px; color: #403b32; }
.primary-action { width: 100%; height: 54px; display: flex; align-items: center; justify-content: center; gap: 10px; border-radius: 14px; background: #ffcc00; color: #3a3326; font-size: 16px; font-weight: 900; box-shadow: 0 12px 22px -8px rgba(140, 90, 27, 0.45); }
.primary-action:hover:not(:disabled) { background: #f7c300; transform: translateY(-1px); }

.demo-launcher { min-height: 104px; display: flex; align-items: center; justify-content: space-between; gap: 24px; margin-top: 20px; padding: 20px 24px; border: 1px solid #eadcae; border-radius: 16px; background: #fffaf0; }
.demo-launcher-copy { min-width: 0; display: flex; align-items: center; gap: 16px; }
.demo-launcher-icon { width: 48px; height: 48px; display: grid; flex: 0 0 auto; place-items: center; border-radius: 13px; background: #ffcc00; color: #44391f; }
.demo-kicker { display: block; margin-bottom: 4px; color: #9a6d16; font-size: 11px; font-weight: 900; }
.demo-launcher h2, .demo-result-heading h2 { margin: 0; color: #292722; font-size: 17px; font-weight: 900; }
.demo-launcher p { margin: 5px 0 0; color: #78746b; font-size: 12px; line-height: 1.5; }
.demo-run-button { height: 42px; display: inline-flex; flex: 0 0 auto; align-items: center; justify-content: center; gap: 7px; padding: 0 18px; border: 1px solid #d2a900; border-radius: 11px; background: #ffcc00; color: #3a3326; font-size: 13px; font-weight: 900; }
.demo-run-button:hover:not(:disabled) { background: #f7c300; }

.demo-result-section { margin-top: 28px; }
.demo-result-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; margin-bottom: 14px; padding: 0 2px; }
.verification-chip { display: inline-flex; align-items: center; gap: 6px; padding: 6px 9px; border-radius: 8px; background: #e9f7ed; color: #287d49; font-size: 11px; font-weight: 900; }
.comparison-panel { display: grid; grid-template-columns: minmax(250px, 1.2fr) minmax(310px, 1fr) minmax(250px, .9fr); align-items: center; gap: 24px; margin-bottom: 14px; padding: 22px 24px; border: 1px solid #e8e5de; border-radius: 14px; background: #fff; }
.comparison-panel.is-promoted { border-color: #e6c450; background: #fffcf2; box-shadow: 0 8px 24px rgba(140, 90, 27, 0.08); }
.comparison-summary { min-width: 0; display: flex; align-items: flex-start; gap: 13px; }
.comparison-icon { width: 42px; height: 42px; display: grid; flex: 0 0 auto; place-items: center; border-radius: 10px; background: #ffcc00; color: #44391f; }
.comparison-summary h3 { margin: 0; color: #292722; font-size: 17px; font-weight: 900; line-height: 1.35; }
.comparison-summary p { margin: 6px 0 0; color: #817b70; font-size: 11px; line-height: 1.55; }
.product-comparison { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) 24px minmax(0, 1fr); align-items: center; gap: 9px; }
.product-comparison > svg { color: #b99a2f; }
.comparison-product { min-width: 0; display: grid; gap: 4px; padding: 13px; border: 1px solid #ece9e1; border-radius: 10px; background: #fff; }
.comparison-product > span { color: #9ca3af; font-size: 10px; font-weight: 800; }
.comparison-product strong, .comparison-product small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.comparison-product strong { color: #292722; font-size: 13px; }
.comparison-product small { color: #8d887f; font-size: 10px; }
.comparison-product b { margin-top: 3px; color: #645d50; font-size: 11px; }
.comparison-product.new-product { border-color: #e5bd27; }
.comparison-product.new-product > span, .comparison-product.new-product b { color: #916600; }
.comparison-evidence { min-width: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.comparison-evidence > div { display: grid; gap: 3px; padding: 9px 10px; border-radius: 8px; background: #f7f6f2; }
.comparison-evidence span { color: #8d887f; font-size: 9px; font-weight: 800; }
.comparison-evidence strong { color: #8b6500; font-size: 13px; }
.comparison-evidence ul { grid-column: 1 / -1; display: grid; gap: 5px; margin: 4px 0 0; padding: 0; list-style: none; }
.comparison-evidence li { position: relative; padding-left: 12px; color: #625d54; font-size: 10px; line-height: 1.4; }
.comparison-evidence li::before { position: absolute; top: 5px; left: 1px; width: 5px; height: 5px; border-radius: 50%; background: #d8b11b; content: ''; }
.demo-context { display: grid; grid-template-columns: repeat(6, 1fr); overflow: hidden; margin-bottom: 14px; border: 1px solid #ece9e1; border-radius: 14px; background: #fff; }
.demo-context > div { min-width: 0; display: grid; gap: 5px; padding: 15px 17px; border-right: 1px solid #f0eee8; }
.demo-context > div:last-child { border-right: 0; }
.demo-context span { color: #9ca3af; font-size: 11px; font-weight: 700; }
.demo-context strong { overflow: hidden; color: #292722; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.demo-context .accent-value { color: #a47000; }
.recommendation-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.recommendation-card { min-width: 0; padding: 18px; border: 1px solid #e8e5de; border-radius: 14px; background: #fff; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04); }
.recommendation-card.is-winner { border-color: #e4b900; box-shadow: 0 8px 24px rgba(140, 90, 27, 0.12); }
.recommendation-topline, .history-metric, .score-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.rank-badge { display: inline-flex; min-width: 34px; height: 26px; align-items: center; justify-content: center; border-radius: 7px; background: #f3f1ec; color: #60584c; font-size: 11px; font-weight: 900; }
.is-winner .rank-badge { background: #ffcc00; color: #3a3326; }
.winner-label, .new-product-label { color: #9a6d16; font-size: 10px; font-weight: 900; }
.new-product-label { padding: 5px 7px; border-radius: 6px; background: #fff4c2; }
.recommendation-name { min-height: 58px; display: grid; align-content: start; gap: 4px; margin-top: 15px; }
.recommendation-name strong { overflow: hidden; color: #292722; font-size: 15px; text-overflow: ellipsis; white-space: nowrap; }
.recommendation-name span { overflow: hidden; color: #9ca3af; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.history-metric { align-items: flex-end; margin-top: 12px; }
.history-metric > div { display: grid; gap: 3px; }
.history-metric span, .score-row span { color: #9ca3af; font-size: 10px; font-weight: 700; }
.history-metric strong { color: #292722; font-size: 13px; }
.history-metric > span { color: #9a6d16; font-size: 12px; font-weight: 900; }
.history-bar { height: 7px; overflow: hidden; margin-top: 9px; border-radius: 4px; background: #f1efe9; }
.history-bar span { height: 100%; display: block; border-radius: inherit; background: #d8b11b; }
.product-rate-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 13px; }
.product-rate-row span { color: #9ca3af; font-size: 10px; font-weight: 700; }
.product-rate-row strong { color: #8b6500; font-size: 13px; }
.score-row { margin-top: 14px; padding-top: 12px; border-top: 1px solid #f0eee8; }
.score-row strong { color: #292722; font: 700 12px ui-monospace, SFMono-Regular, Menlo, monospace; }
.reason-list { min-height: 49px; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 5px; margin-top: 12px; }
.reason-list span { padding: 5px 7px; border-radius: 6px; background: #f7f6f2; color: #6f695d; font-size: 9px; font-weight: 800; }

.workspace-grid { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(330px, 0.8fr); gap: 18px; margin-top: 20px; }
.panel { min-width: 0; overflow: hidden; border: 1px solid #ece9e1; border-radius: 16px; background: #fff; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05); }
.section-heading { display: flex; align-items: flex-end; justify-content: space-between; padding: 22px 22px 16px; }
.section-heading h2, .log-heading h2 { margin: 0; font-size: 17px; font-weight: 900; }
.section-heading p, .log-heading p { margin: 4px 0 0; color: #9ca3af; font-size: 12px; }
.action-list { border-top: 1px solid #f0eee8; }
.action-item { min-height: 73px; display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 18px; border-bottom: 1px solid #f0eee8; }
.action-item:last-child { border-bottom: 0; }
.action-info { min-width: 0; gap: 12px; }
.action-icon { width: 42px; height: 42px; display: grid; flex: 0 0 auto; place-items: center; border-radius: 12px; background: #f9f8f5; color: #8c5a1b; }
.action-info > div { min-width: 0; display: grid; gap: 3px; }
.action-info strong { color: #1f2937; font-size: 14px; }
.action-info span { overflow: hidden; color: #9ca3af; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.run-button { height: 36px; display: inline-flex; align-items: center; gap: 6px; padding: 0 14px; border: 1px solid #e5e7eb; border-radius: 10px; background: #fff; color: #60584c; font-size: 12px; font-weight: 800; }
.run-button:hover:not(:disabled) { border-color: #fde68a; background: #fefce8; color: #8c5a1b; }

.history-list { border-top: 1px solid #f0eee8; }
.history-item { min-height: 64px; display: flex; align-items: center; gap: 10px; padding: 10px 16px; border-bottom: 1px solid #f0eee8; }
.history-item:last-child { border-bottom: 0; }
.history-state-icon { width: 32px; height: 32px; display: grid; flex: 0 0 auto; place-items: center; border-radius: 50%; background: #f3f4f6; color: #6b7280; }
.history-state-icon.state-succeeded { background: #e9f7ed; color: #287d49; }
.history-state-icon.state-failed { background: #fdecea; color: #b43b35; }
.history-state-icon.state-running, .history-state-icon.state-queued { background: #fff5d8; color: #916600; }
.history-copy { min-width: 0; display: grid; flex: 1; gap: 2px; }
.history-copy strong { overflow: hidden; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.history-copy time { color: #9ca3af; font-size: 11px; }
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
.product-dialog-icon { width: 44px; height: 44px; display: grid; flex: 0 0 auto; place-items: center; border-radius: 10px; background: #ffcc00; color: #44391f; }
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
.analysis-target { margin-top: 20px; overflow: hidden; border: 1px solid #e9dfbd; border-radius: 10px; background: #fffdf5; }
.analysis-target-title { display: flex; align-items: center; gap: 10px; padding: 14px 16px; border-bottom: 1px solid #eee6cc; color: #8b6500; }
.analysis-target-title > div { display: grid; gap: 3px; }
.analysis-target-title strong { color: #3f3a31; font-size: 13px; }
.analysis-target-title span { color: #8e887c; font-size: 10px; }
.analysis-target-metrics { display: grid; grid-template-columns: repeat(3, 1fr); }
.analysis-target-metrics > div { display: grid; gap: 4px; padding: 13px 16px; border-right: 1px solid #eee6cc; }
.analysis-target-metrics > div:last-child { border-right: 0; }
.analysis-target-metrics span { color: #9a958b; font-size: 10px; font-weight: 700; }
.analysis-target-metrics strong { color: #4b463d; font-size: 12px; }
.product-form-error { display: flex; align-items: center; gap: 7px; margin: 14px 0 0; color: #b43b35; font-size: 11px; font-weight: 800; }
.product-form-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 22px; padding-top: 18px; border-top: 1px solid #ece9e1; }
.secondary-button, .submit-product-button { height: 42px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 0 18px; border-radius: 8px; font-size: 12px; font-weight: 900; }
.secondary-button { border: 1px solid #ddd8ce; background: #fff; color: #676158; }
.submit-product-button { min-width: 164px; border: 1px solid #d2a900; background: #ffcc00; color: #3a3326; }
.submit-product-button:hover:not(:disabled) { background: #f7c300; }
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
  .heading-status > span { display: none; }
  .pipeline-card { padding: 20px; }
  .pipeline-summary { align-items: flex-start; }
  .current-task { max-width: 42%; }
  .pipeline-visual { padding: 18px; }
  .pipeline-track { display: flex; align-items: stretch; flex-direction: column; }
  .pipeline-node, .pipeline-node:nth-child(1), .pipeline-node:nth-child(3), .pipeline-node:nth-child(5), .pipeline-node:nth-child(7), .pipeline-node:nth-child(9), .pipeline-node:nth-child(11) { min-height: 104px; display: grid; grid-template-columns: 46px minmax(0, 1fr); grid-template-rows: auto auto 1fr; column-gap: 12px; padding: 14px 12px; }
  .pipeline-node-topline { grid-row: 1 / 4; display: grid; align-content: start; justify-content: start; justify-items: center; gap: 7px; margin: 0; }
  .pipeline-node > strong { align-self: end; font-size: 13px; }
  .pipeline-node-detail { min-height: 0; margin-top: 3px; font-size: 12px; }
  .pipeline-node p { margin-top: 4px; font-size: 11px; }
  .pipeline-connector, .pipeline-connector:nth-child(2), .pipeline-connector:nth-child(4), .pipeline-connector:nth-child(6), .pipeline-connector:nth-child(8), .pipeline-connector:nth-child(10) { width: 100%; height: 38px; grid-auto-flow: column; place-content: center; gap: 7px; }
  .pipeline-connector svg, .pipeline-connector:nth-child(6) svg, .pipeline-connector:nth-child(8) svg, .pipeline-connector:nth-child(10) svg { transform: rotate(90deg); }
  .pipeline-connector span { font-size: 11px; }
  .feedback-loop { align-items: flex-start; justify-content: flex-start; }
  .feedback-loop > div { display: grid; justify-content: start; gap: 4px; }
  .service-impact-row { grid-template-columns: 1fr; gap: 10px; }
  .service-impact-row span { white-space: normal; }
  .workspace-grid { grid-template-columns: 1fr; }
  .comparison-panel { grid-template-columns: 1fr; }
  .demo-context { grid-template-columns: repeat(2, 1fr); }
  .demo-context > div { border-bottom: 1px solid #f0eee8; }
  .demo-context > div:nth-child(2n) { border-right: 0; }
  .demo-context > div:last-child { border-bottom: 0; }
  .recommendation-grid { grid-template-columns: 1fr; }
  .recommendation-name { min-height: 0; }
  .log-viewer { height: 260px; }
}

@media (max-width: 520px) {
  .connection-state { font-size: 0; }
  .connection-state .state-dot { margin-right: 2px; }
  .page-heading h1 { font-size: 26px; }
  .status-icon { width: 46px; height: 46px; }
  .status-summary h2 { font-size: 17px; }
  .current-task { max-width: 38%; font-size: 11px; }
  .primary-action { height: 50px; }
  .demo-launcher { align-items: stretch; flex-direction: column; gap: 16px; padding: 18px; }
  .demo-launcher-copy { align-items: flex-start; }
  .demo-launcher-icon { width: 42px; height: 42px; }
  .demo-run-button { width: 100%; }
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
  .demo-context { grid-template-columns: 1fr; }
  .demo-context > div, .demo-context > div:nth-child(2n) { border-right: 0; border-bottom: 1px solid #f0eee8; }
  .demo-context > div:last-child { border-bottom: 0; }
  .action-item { padding-inline: 14px; }
  .run-button { padding-inline: 11px; }
  .log-heading p { display: none; }
}
</style>
