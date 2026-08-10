<template>
  <div class="summary-page">
  <div class="summary-shell">
    <!-- 완료 아이콘 -->
    <div class="done-icon">✓</div>
    <h1 class="done-title">모든 준비가 끝났어요</h1>
    <p class="done-sub">
      설문부터 자금 계획까지, {{ data.userName }}님의 다운사이징 여정을 정리했어요
    </p>
    <p class="done-hint">
      아래 내용이 맞는지 한번 확인해보세요.
      바꿀 게 있으면 '완료한 단계' 및 '해당 단계로 돌아가기'로 다시 설정할 수 있어요.
    </p>

    <div class="summary-body">
    <!-- ━━━ 선택결과 한눈에 보기 (매물 정리 결과 + 자금 운용 계획) ━━━ -->
    <section class="summary-card">
      <h2 class="card-heading">선택결과 한눈에 보기</h2>

      <p v-if="loadError" class="load-error">{{ loadError }}</p>

      <!-- 파트 1: 부동산 -->
      <div class="part-block">
      <h3 class="part-heading"><span class="part-num">1</span>🏠 집 옮기기</h3>
      <div class="row-between">
        <span class="row-label">새 집</span>
        <div class="row-value-group">
          <strong v-if="pr.newHome.name">
            {{ pr.newHome.name }}<template v-if="pr.newHome.pyeong"> · {{ pr.newHome.pyeong }}평</template>
          </strong>
          <strong v-else class="row-empty">관심 매물에서 집을 고르면 표시됩니다</strong>
          <span v-if="pr.newHome.fitScore != null" class="row-sub">{{ pr.newHome.fitScore }}점</span>
        </div>
      </div>

      <div class="net-fund-box">
        <span>순 여유자금</span>
        <strong class="highlight-value">{{ formatKRW(pr.netFund) }}</strong>
      </div>

      <button class="detail-toggle" @click="showPropertyDetail = !showPropertyDetail">
        {{ showPropertyDetail ? '상세 내역 접기 ▲' : '상세 내역 보기 ▼' }}
      </button>

      <div v-if="showPropertyDetail" class="detail-section">
        <div class="row-between">
          <span class="row-label">현재 집 매도 예상가</span>
          <div class="row-value-group">
            <strong>{{ formatKRW(pr.currentHome.estimatedSalePrice) }}</strong>
            <span v-if="pr.currentHome.name" class="row-sub">
              {{ pr.currentHome.name }}<template v-if="pr.currentHome.pyeong"> · {{ pr.currentHome.pyeong }}평</template>
            </span>
          </div>
        </div>
        <div class="row-between">
          <span class="row-label">새 집 매수가</span>
          <strong class="negative">-{{ formatKRW(pr.newHome.purchasePrice) }}</strong>
        </div>
        <div v-for="cost in pr.costs" :key="cost.label" class="row-between cost-row">
          <span class="row-label">
            {{ cost.label }}
            <span v-if="cost.note" class="cost-note">{{ cost.note }}</span>
          </span>
          <strong v-if="cost.amount > 0" class="negative">-{{ formatKRW(cost.amount) }}</strong>
          <strong v-else class="cost-zero">0원</strong>
        </div>
      </div>
      </div>

      <!-- 두 파트는 순 여유자금 → 투자 가능 금액으로 이어진다 -->
      <p class="part-link">↓ 남은 이 돈을 그대로 굴립니다</p>

      <!-- 파트 2: 금융 -->
      <div class="part-block">
      <h3 class="part-heading"><span class="part-num">2</span>💰 남는 돈 굴리기</h3>
      <button class="detail-toggle" @click="showExpenseDetail = !showExpenseDetail">
        {{ showExpenseDetail ? '투자 가능 금액 계산 접기 ▲' : '투자 가능 금액은 어떻게 나왔나요? ▼' }}
      </button>

      <div v-if="showExpenseDetail" class="detail-section">
        <div class="row-between">
          <span class="row-label">순 여유자금</span>
          <strong>{{ formatKRW(fp.netFund) }}</strong>
        </div>
        <div v-for="exp in fp.immediateExpenses" :key="exp.label" class="row-between cost-row">
          <span class="row-label">{{ exp.label }}</span>
          <strong class="negative">-{{ formatKRW(exp.amount) }}</strong>
        </div>
        <div class="row-between detail-total">
          <span class="row-label">투자 가능 금액</span>
          <strong>{{ formatKRW(fp.investable) }}</strong>
        </div>
      </div>

      <!-- 포트폴리오는 금융 파트의 하위 항목이라 구분선 없이 이어 붙인다 -->
      <div class="pf-section">
        <!-- 헤더: 매달 인출 기준 -->
        <div class="pf-meta-row">
          <span class="pf-meta-label">포트폴리오 배분 — 총 <b>{{ formatKRW(fp.investable) }}</b></span>
          <span class="pf-meta-monthly">매달 <b>{{ formatKRW(portfolioMonthlyNeed) }}</b> 인출 기준</span>
        </div>

        <!-- 배분 비율 바 -->
        <div class="pf-alloc-bar">
          <div
            v-for="(item, i) in portfolioItems"
            :key="i"
            class="pf-alloc-seg"
            :class="'seg-' + dotColor(item)"
            :style="{ flex: item.percent }"
            :title="item.name + ' ' + item.percent + '%'"
          ></div>
        </div>

        <!-- 상품 목록 -->
        <div class="pf-items">
          <div v-for="(item, i) in portfolioItems" :key="i" class="pf-item">
            <div class="pf-item-left">
              <span class="pf-color-dot" :class="'dot-' + dotColor(item)"></span>
              <span class="pf-item-name">{{ item.name }}</span>
              <span class="pf-item-tag">{{ item.tag }}</span>
            </div>
            <div class="pf-item-nums">
              <span class="pf-item-amount">{{ formatKRW(item.invest) }}</span>
              <span class="pf-item-pct">{{ item.percent }}%</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 파트의 결과. 파트1의 순 여유자금 박스와 같은 자리 -->
      <p v-if="fundedMonths" class="result-line">
        이 배분이면 매달 <b>{{ formatKRW(portfolioMonthlyNeed) }}</b>씩
        <b>{{ fundedMonths }}</b> 동안 쓸 수 있어요
      </p>
      </div>
    </section>

    <!-- 면책 문구 -->
    <p class="disclaimer-text">
      <strong>확인해 주세요.</strong>
      금리와 과거 수익률은 기준일 이후 달라질 수 있습니다.
      예상 금액은 이해를 돕기 위한 계산값이며 실제 수행액을 보장하지 않습니다.
    </p>

    <!-- 완료 단계 + 보고서 액션을 카드 하나로 묶는다 -->
    <aside class="summary-side">
      <h2 class="steps-heading">완료한 단계</h2>
      <p class="steps-sub">항목을 눌러서 그 단계로 돌아가 수정할 수 있어요</p>
      <div class="steps-grid">
        <RouterLink
          v-for="step in data.completedSteps"
          :key="step.key"
          class="step-chip"
          :to="step.to"
        >
          <span class="step-check">✓</span>
          {{ step.label }}
          <span class="step-arrow">›</span>
        </RouterLink>
      </div>

      <hr class="divider" />

      <h2 class="steps-heading">보고서 받기</h2>
      <div class="action-cards">
        <button class="action-card">
          <span class="action-icon">🔊</span>
          <strong>보고서 요약 듣기</strong>
          <span class="action-sub">1분 음성 요약</span>
        </button>
        <button class="action-card primary" :disabled="isPdfLoading" @click="downloadPdf">
          <span class="action-icon">📄</span>
          <strong>{{ isPdfLoading ? 'PDF 생성 중…' : '상세 보고서 PDF 다운로드' }}</strong>
          <span class="action-sub">저장 후 마이페이지에서 다시 볼 수 있어요</span>
        </button>
      </div>
    </aside>
    </div>
  </div>
  </div>

  <!-- PDF 캡처 전용 숨김 컴포넌트 -->
  <PdfReport
    ref="pdfReportRef"
    :report="data"
    :ai-summary="aiSummary"
    :ai-loading="aiLoading"
  />
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import PdfReport from './PdfReport.vue'
import { preparePdfCapture } from '@/utils/pdfCapture'
import { fitCanvasToA4 } from '@/utils/pdfLayout'
import { generateActionPlan } from '@/utils/openaiSummary'
import { fetchFavoriteProducts } from '@/api/financeApi'
import { getFavoriteProperties } from '@/api/favoriteApi'
import { PATHS } from '@/router/paths'
import { useRecommendationStore } from '@/stores/recommendation'
import { useSurveyStore } from '@/stores/survey'
import { authStore } from '@/stores/authStore'
import { periodOf } from '@/utils/finance/portfolioAllocation'
import { buildTimeline, dur } from '@/utils/finance/horizonTimeline'
import { loadPurchaseSummaries, purchaseSummary } from '@/utils/house/purchaseCost'
import { toPyeong } from '@/utils/area'
import '@/styles/survey-tokens.css'

const rec = useRecommendationStore()
const survey = useSurveyStore()
const RISK_LABELS = { VERY_LOW: '매우 낮은 위험', LOW: '낮은 위험', MEDIUM: '보통 위험', HIGH: '높은 위험' }

// 선택한 관심매물. 서버가 selected='Y'로 표시해 준다.
const selectedHome = ref(null)

// 매물 정리 결과 — 설문(현재 집 매도)과 선택 매물(새 집 매수)에서 만든다.
const propertyResult = computed(() => {
  const home = selectedHome.value
  const buy = purchaseSummary(home)
  // 양도소득세는 0원이어도 숨기지 않는다. 안 보이면 계산이 빠진 건지 비과세인지 알 수 없다.
  const tax = survey.taxResult ?? { amount: 0, exempt: false }
  let taxNote = ''
  if (tax.exempt) taxNote = '1세대 1주택 비과세'
  else if (tax.amount === 0 && (survey.expectedSalePrice ?? 0) > 0) taxNote = '양도차익 없음'

  const costs = [
    // 매도 쪽 — 서버가 net_proceeds_amount를 낼 때 이미 뺀 항목들이다.
    { label: '양도소득세', amount: tax.amount, note: taxNote },
    { label: '현재 집 중개수수료', amount: survey.brokerage?.amount ?? 0, note: '' },
    { label: '주택담보대출 상환', amount: survey.mortgageRepayment ?? 0, note: '' },
    // 매수 쪽
    { label: '새 집 취득세', amount: buy.purchaseCost.totalTax, note: '' },
    { label: '새 집 중개수수료', amount: buy.brokerage.total, note: '' },
  ].filter((c) => c.amount > 0 || c.note)

  return {
    // 설문은 금액만 받고 현재 집의 이름·평수는 저장하지 않는다. 지어내지 않고 비워 둔다.
    currentHome: { name: '', pyeong: null, estimatedSalePrice: survey.expectedSalePrice ?? 0 },
    newHome: {
      name: home?.houseName ?? '',
      pyeong: toPyeong(home?.houseSize),
      fitScore: home?.totalScore ?? null,
      purchasePrice: buy.buyPrice,
      location: home?.houseLocation ?? '',
      // 관심매물 비교표(/favorite-home)와 같은 3개 항목·같은 등급 기준으로 보여준다.
      grades: home
        ? [
            { label: '주거 안전', score: home.safetyScore },
            { label: '생활 편의', score: home.convenienceScore },
            { label: '자산 안정', score: home.assetScore },
          ]
        : [],
      memo: '',
    },
    costs,
    // 새 집까지 사고 남는 돈. 관심매물 화면이 금융 추천으로 넘기는 값과 같은 계산이다.
    netFund: buy.remainingAfterPurchase,
  }
})

// 자금 운용 계획 — 금융 추천 조건 입력에서 받은 값.
const financePlan = ref({
  netFund: 0,
  immediateExpenses: [],
  investable: 0,
  monthlyNeed: 0,
  items: [],
})

const data = computed(() => ({
  userName: authStore.state.user?.name ?? '',
  propertyResult: propertyResult.value,
  financePlan: financePlan.value,
  completedSteps: COMPLETED_STEPS,
}))
const pr = propertyResult
const fp = financePlan

// 이동 경로는 상단 StepIndicator와 같은 화면을 가리킨다.
const COMPLETED_STEPS = [
  { key: 'survey', label: '설문 조사', to: `${PATHS.survey}?mode=resume` },
  { key: 'recommend-property', label: '추천 매물 확인', to: PATHS.recommendedProperty },
  { key: 'favorite', label: '관심 매물 비교', to: PATHS.favoriteHome },
  { key: 'recommend', label: '금융상품 추천', to: PATHS.financeRecommendation },
  { key: 'finance-manage', label: '금융상품 관리', to: PATHS.financeHorizon },
]

const showPropertyDetail = ref(false)
const showExpenseDetail = ref(false)
const isPdfLoading = ref(false)
const pdfReportRef = ref(null)
const aiSummary = ref(null)
const aiLoading = ref(false)

// 포트폴리오 배분: DB에 저장된 관심상품 배분(금액/비율)을 조회해서 구성
const portfolioItems = ref([])
const portfolioMonthlyNeed = ref(0)
// 이자 반영 기준 지속 기간 — horizon과 같은 buildTimeline으로 계산해 숫자가 어긋나지 않게 한다
const fundedMonths = ref('')
const loadError = ref('')

// 관심매물 목록에서 사용자가 고른 집. 없으면 매물 정리 결과를 채울 수 없다.
async function loadSelectedHome() {
  const homes = await getFavoriteProperties()
  const home = homes.find((h) => h.selected === 'Y') ?? homes[0] ?? null
  // 취득세·중개보수는 서버가 계산한다. 이 화면은 그린 그대로 PDF가 되므로
  // 금액이 다 찬 뒤에 매물을 넣는다.
  if (home) await loadPurchaseSummaries([home])
  selectedHome.value = home
}

// 금융 추천 조건 입력에서 받은 금액들. 즉시지출은 항목별 내역 없이 총액만 받는다.
function buildFinancePlan() {
  financePlan.value = {
    netFund: propertyResult.value.netFund,
    immediateExpenses: rec.immediateExpense > 0
      ? [{ label: '즉시 지출', amount: rec.immediateExpense }]
      : [],
    investable: rec.investAmount,
    monthlyNeed: rec.monthlyNeed,
    items: [],
  }
  portfolioMonthlyNeed.value = rec.monthlyNeed
}

onMounted(async () => {
  // 새로고침으로 들어오면 설문 스토어가 비어 있다. 매도 금액은 서버에서 복원한다.
  if (!survey.calculation && !survey.expectedSalePrice) {
    try {
      await survey.restoreLatest()
    } catch {
      // 복원 실패는 매도 관련 금액만 비게 만든다. 나머지는 그대로 보여준다.
    }
  }
  // 추천 조건도 메모리에만 있다. 비어 있으면 서버에 저장된 마지막 조건을 되살린다.
  try {
    await rec.restoreLatest()
  } catch {
    // 조건을 못 살리면 투자 관련 금액만 0으로 남는다. 매물 정리 결과는 그대로 보여준다.
  }
  try {
    await loadSelectedHome()
  } catch (e) {
    loadError.value = '관심 매물을 불러오지 못했습니다.'
  }
  buildFinancePlan()

  try {
    const favorites = await fetchFavoriteProducts()
    const totalFund = rec.investAmount
    if (totalFund <= 0) return

    const allocated = favorites
      .filter((f) => f.amount != null)
      .map((f) => {
        // horizon과 동일하게 서버가 정한 대표금리·세후금리를 그대로 쓴다
        const rate = Number(f.rate)
        const afterTax = f.afterTaxRate == null ? null : Number(f.afterTaxRate)
        return {
          name: f.productName,
          tag: `${periodOf(f.termMonths).short} · ${RISK_LABELS[f.productRiskGrade] || f.productRiskGrade || ''}`,
          description:
            `${f.termMonths}개월 · 연 ${rate.toFixed(1)}%` +
            (afterTax == null ? '' : ` (세후 ${afterTax.toFixed(2)}%)`),
          maturityMonths: f.termMonths || 0,
          rate: rate / 100,
          afterTaxRate: afterTax == null ? null : afterTax / 100,
          fixed: !!f.fixed,
          invest: Number(f.amount),
          percent: Math.round(Number(f.percent)),
        }
      })
      .sort((a, b) => a.maturityMonths - b.maturityMonths)

    const parking = totalFund - allocated.reduce((s, it) => s + it.invest, 0)
    portfolioItems.value = parking > 0
      ? [{
          name: '파킹통장·CMA',
          tag: '즉시 인출',
          description: '첫 상품 만기 전 생활비 커버',
          maturityMonths: 0,
          rate: 0,
          fixed: false,
          invest: parking,
          percent: Math.round((parking / totalFund) * 100),
        }, ...allocated]
      : allocated

    const { funded } = buildTimeline(
      portfolioItems.value.map((it) => ({
        maturity: it.maturityMonths,
        rate: it.rate,
        afterTaxRate: it.afterTaxRate,
        fixed: it.fixed,
        invest: it.invest,
      })),
      portfolioMonthlyNeed.value,
    )
    fundedMonths.value = dur(funded)

    // PDF도 화면과 같은 실제 배분 결과를 그리도록 연결
    if (portfolioItems.value.length) financePlan.value.items = portfolioItems.value
  } catch (e) {
    console.warn('포트폴리오 배분 조회 실패', e)
  }
})

function formatKRW(value) {
  const eok = Math.floor(value / 1_0000_0000)
  const man = Math.round((value % 1_0000_0000) / 1_0000)
  if (eok && man) return `${eok}억 ${man.toLocaleString()}만원`
  if (eok) return `${eok}억원`
  return `${man.toLocaleString()}만원`
}

function dotColor(item) {
  if (!item || item.maturityMonths === 0) return 'park'
  return periodOf(item.maturityMonths).css
}

async function downloadPdf() {
  if (!pdfReportRef.value) return
  const el = pdfReportRef.value.pdfRoot
  if (!el) return

  isPdfLoading.value = true
  aiLoading.value = true
  aiSummary.value = null
  let restoreCaptureStyle = () => {}
  try {
    // pr·fp는 ref다. 템플릿과 달리 스크립트에서는 .value로 꺼내야 한다.
    const property = propertyResult.value
    const plan = financePlan.value

    // 1단계: 요약 문장을 먼저 만들고, OpenAI에는 그 문장에 대한 전문가 조언만 요청
    const items = portfolioItems.value.length ? portfolioItems.value : plan.items
    if (!items.length) {
      throw new Error('배분된 금융상품이 없어 보고서를 만들 수 없습니다.')
    }
    const birthYear = authStore.state.user?.birthYear
    const userAge = birthYear
      ? Math.floor((new Date().getFullYear() - birthYear) / 10) * 10
      : 60
    const itemNames = items.map((i) => i.name).join(', ')
    const itemAmounts = items.map((i) => formatKRW(i.invest)).join(', ')
    // 설문은 현재 집 이름을 저장하지 않는다. 비어 있으면 문장이 "살고 계신 을(를)"이 된다.
    const currentHomeText = property.currentHome.name || '현재 집'
    const newHomeText = property.newHome.name || '새 집'
    const dataTemplateText =
      `현재 살고 계신 ${currentHomeText}을(를) 팔고 관련 세금 및 주택담보 대출을 갚고 나면 ` +
      `${formatKRW(property.currentHome.estimatedSalePrice)}이 남고, ${newHomeText}으(로) 이사를 가신다면 ` +
      `${formatKRW(property.netFund)}이 남습니다. 남는 돈을 ${itemNames}에 각각 ${itemAmounts}씩 투자하신다면, ` +
      `매달 추가로 ${formatKRW(portfolioMonthlyNeed.value)}씩을 ${fundedMonths.value} 동안 사용 가능합니다.`

    const generated = await generateActionPlan({
      investable: plan.investable,
      monthlyNeed: portfolioMonthlyNeed.value,
      fundedMonths: fundedMonths.value,
      items,
      propertyResult: property,
      userAge,
      profileCode: rec.riskLevel,
      dataTemplateText,
    })
    aiSummary.value = { ...generated, dataTemplateText }
    aiLoading.value = false

    // 2단계: Vue가 aiSummary를 PdfReport에 반영할 때까지 대기
    await nextTick()
    await nextTick()

    // 3단계: 캡처
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import('html2canvas'),
      import('jspdf'),
    ])

    restoreCaptureStyle = preparePdfCapture(el)
    el.style.top = '0'
    el.style.left = '0'
    await nextTick()
    await document.fonts?.ready

    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
    })

    const imgData = canvas.toDataURL('image/png')
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
    const { x, y, width, height } = fitCanvasToA4(canvas)
    pdf.addImage(imgData, 'PNG', x, y, width, height)
    pdf.save('다운사이징_보고서.pdf')
  } catch (error) {
    console.error('PDF generation failed:', error)
    // 원인을 감추면 "다시 시도"만 반복하게 된다. 실패 사유를 그대로 보여준다.
    window.alert(`PDF 생성에 실패했습니다.\n\n${error?.message ?? error}`)
  } finally {
    aiLoading.value = false
    restoreCaptureStyle()
    isPdfLoading.value = false
  }
}
</script>

<style scoped>
/* 60대 이상 사용자 기준: 본문 19px, 넉넉한 여백, 큰 클릭 영역, 흐린 회색 최소화 */
/* 흰 카드가 떠 보이지 않도록 페이지 바닥을 한 톤 깐다 */
.summary-page {
  background: #f5f4f1;
  min-height: 100%;
}

.summary-shell {
  max-width: 1240px;
  margin: 0 auto;
  padding: 56px 32px 80px;
  font-family: "Pretendard", "Noto Sans KR", -apple-system, sans-serif;
  color: var(--text-dark);
  font-size: 19px;
  line-height: 1.6;
}

.done-icon {
  width: 76px;
  height: 76px;
  margin: 0 auto 20px;
  border-radius: 50%;
  background: var(--kb-yellow);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40px;
  font-weight: 800;
}

.done-title {
  text-align: center;
  font-size: 36px;
  font-weight: 800;
  margin: 0 0 12px;
}

.done-sub {
  text-align: center;
  font-size: 21px;
  color: var(--text-muted);
  margin: 0 0 6px;
}

.done-hint {
  text-align: center;
  font-size: 17px;
  color: var(--text-muted);
  max-width: 760px;
  margin: 0 auto 40px;
}

/* 본문 2단: 왼쪽 결과 카드, 오른쪽 단계·액션 사이드바 */
.summary-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 400px;
  gap: 28px;
  align-items: start;
}

.summary-body > .summary-card,
.summary-body > .disclaimer-text {
  grid-column: 1;
}

.summary-side {
  grid-column: 2;
  grid-row: 1;
}

/* ── 카드 공통: 좌우가 같은 판 위에 놓이도록 형태를 맞춘다 ── */
.summary-card,
.summary-side {
  background: #fff;
  border: 1px solid #e5e3dd;
  border-radius: 20px;
  padding: 36px 40px 40px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  margin-bottom: 20px;
}

.summary-side {
  padding: 36px 28px 32px;
}

.card-heading {
  font-size: 27px;
  font-weight: 800;
  margin: 0 0 28px;
}

/* 파트 덩어리. 스크롤해도 어디서 시작하고 끝나는지 보이게 감싼다 */
.part-block {
  background: #faf9f7;
  border: 1px solid #eae7e0;
  border-radius: 16px;
  padding: 24px 26px 26px;
}

/* 부동산 / 금융 두 파트의 제목. 같은 위계로 세운다 */
.part-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 24px;
  font-weight: 800;
  color: var(--text-dark);
  margin: 0 0 18px;
}

/* 파트가 둘뿐이라는 걸 숫자로 못 박는다 */
.part-num {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--kb-yellow);
  color: #3a3326;
  font-size: 22px;
  font-weight: 800;
}

/* 파트 1의 순 여유자금이 파트 2의 투자 가능 금액으로 넘어간다 */
.part-link {
  margin: 0;
  padding: 14px 0;
  text-align: center;
  font-size: 18px;
  font-weight: 700;
  color: var(--kb-yellow-deep);
}

.row-between {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
  padding: 12px 0;
}

.row-label {
  font-size: 19px;
  color: var(--text-muted);
  flex-shrink: 0;
}

.row-value-group {
  text-align: right;
}

.row-value-group strong {
  display: block;
  font-size: 22px;
}

.row-sub {
  font-size: 16px;
  color: var(--text-muted);
}

/* 0원인 항목의 사유(비과세 등). 숨기면 계산이 빠진 것처럼 보인다 */
.cost-note {
  margin-left: 8px;
  padding: 2px 8px;
  border-radius: 6px;
  background: #eef2f7;
  color: var(--text-muted);
  font-size: 15px;
}

.cost-zero {
  font-size: 21px;
  color: var(--text-muted);
}

/* 아직 채워지지 않은 값 — 숫자 자리에 안내 문구가 들어간다 */
.row-empty {
  font-size: 17px !important;
  font-weight: 500;
  color: var(--text-muted);
}

.load-error {
  margin: 0 0 18px;
  padding: 14px 18px;
  border-radius: 10px;
  background: #fdeceb;
  color: #a3352c;
  font-size: 17px;
}

.negative {
  color: var(--jh-danger, #c8372a);
}

.highlight-value {
  font-size: 30px;
  color: var(--kb-yellow-deep);
}

.divider {
  border: none;
  border-top: 1px solid #e7e9ec;
  margin: 24px 0;
}

.cost-row {
  padding: 8px 0;
}

.cost-row .row-label {
  font-size: 18px;
}

/* ── 순 여유자금 / 투자 가능 금액 박스 ── */
.net-fund-box {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  background: var(--kb-yellow-soft);
  border: 2px solid var(--card-selected-border);
  border-radius: 14px;
  padding: 20px 24px;
  margin-top: 16px;
  font-weight: 700;
  font-size: 21px;
}

.net-fund-box strong {
  font-size: 28px;
}

/* ── 상세 토글: 근거 링크라 결과 박스보다 가볍게. 클릭 영역은 padding으로 확보 ── */
.detail-toggle {
  display: block;
  margin-top: 6px;
  padding: 12px 4px;
  background: none;
  border: none;
  color: var(--text-muted);
  font-size: 17px;
  font-weight: 700;
  cursor: pointer;
  text-align: left;
  text-decoration: underline;
  text-underline-offset: 4px;
}

.detail-toggle:hover {
  color: var(--text-dark);
}

.detail-section {
  margin-top: 12px;
  padding: 20px 24px;
  background: #f7f8fa;
  border-radius: 12px;
}

.detail-section .row-between {
  padding: 8px 0;
}

/* 계산의 결론 줄 — 위 항목들의 합계 */
.detail-total {
  margin-top: 6px;
  padding-top: 14px !important;
  border-top: 2px solid #e0ddd6;
  font-weight: 800;
}

.detail-total .row-label {
  color: var(--text-dark);
  font-weight: 800;
}

/* ── 포트폴리오 섹션 ── */
.pf-section {
  margin-top: 24px;
}

.pf-meta-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 16px;
  margin-bottom: 14px;
}
/* 금융 파트의 하위 항목이라 파트 제목보다 한 단계 낮춘다 */
.pf-meta-label { font-size: 19px; font-weight: 800; color: var(--text-muted); }
.pf-meta-monthly { font-size: 17px; color: var(--text-muted); }
.pf-meta-monthly b { color: var(--text-dark); font-weight: 800; }

/* 배분 비율 바 */
.pf-alloc-bar {
  display: flex;
  height: 14px;
  border-radius: 99px;
  overflow: hidden;
  gap: 3px;
  margin-bottom: 20px;
}
.pf-alloc-seg { border-radius: 3px; min-width: 3px; }

/* 상품 목록. 비율은 위 배분 바가 이미 그리므로 항목별 막대는 두지 않고 한 줄로 만든다 */
.pf-items { display: flex; flex-direction: column; gap: 8px; }
.pf-item {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 20px;
  padding: 12px 18px;
  background: #fff;
  border-radius: 10px;
  border: 1px solid #e7e4dd;
}
.pf-item-left { display: flex; align-items: baseline; gap: 12px; min-width: 0; }
.pf-color-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  flex-shrink: 0;
  align-self: center;
}
.pf-item-name { font-size: 19px; font-weight: 700; color: var(--text-dark); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pf-item-tag { font-size: 16px; color: var(--text-muted); white-space: nowrap; }

.pf-item-nums { display: flex; justify-content: flex-end; align-items: baseline; gap: 10px; flex-shrink: 0; }
.pf-item-amount { font-size: 20px; font-weight: 800; color: var(--text-dark); }
.pf-item-pct { font-size: 17px; font-weight: 800; color: var(--kb-yellow-deep); }

/* 파트 2의 결과 박스. 파트 1의 net-fund-box 자리와 같은 위치·무게 */
.result-line {
  margin: 16px 0 0;
  padding: 20px 24px;
  background: var(--kb-yellow-soft);
  border: 2px solid var(--card-selected-border);
  border-radius: 14px;
  text-align: center;
  font-size: 21px;
  color: var(--text-dark);
}

.result-line b {
  font-weight: 800;
  color: var(--kb-yellow-deep);
}

/* 색상 토큰 */
.seg-park, .dot-park { background: var(--period-park); }
.seg-short, .dot-short { background: var(--period-short); }
.seg-mid, .dot-mid { background: var(--period-mid); }
.seg-mid2, .dot-mid2 { background: var(--period-mid2); }
.seg-long, .dot-long { background: var(--period-long); }

/* ── 면책 ── */
.disclaimer-text {
  margin: 0 0 8px;
  font-size: 16px;
  line-height: 1.7;
  color: var(--text-muted);
}

.disclaimer-text strong {
  color: var(--text-dark);
}

/* ── 완료 단계 ── */
.steps-heading {
  font-size: 23px;
  font-weight: 800;
  margin: 0 0 6px;
}

.steps-sub {
  font-size: 17px;
  color: var(--text-muted);
  margin: 0 0 18px;
}

/* 사이드바 폭에서는 한 줄에 하나. 글자가 커도 줄바꿈되지 않는다 */
.steps-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}

.step-chip {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 20px;
  border: 2px solid var(--card-border);
  border-radius: 14px;
  background: #fff;
  font-size: 19px;
  font-weight: 700;
  color: var(--text-dark);
  cursor: pointer;
}

.step-chip:hover {
  background: var(--kb-yellow-soft);
  border-color: var(--card-selected-border);
}

/* 링크가 되면 <a>라서 밑줄이 생긴다 */
a.step-chip {
  text-decoration: none;
}


.step-check {
  color: var(--kb-yellow-deep);
  font-size: 20px;
  font-weight: 800;
}

.step-arrow {
  margin-left: auto;
  font-size: 24px;
  color: var(--text-muted);
}

/* ── 하단 액션 ── */
.action-cards {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
}

/* 아이콘은 왼쪽에 크게, 제목·설명은 오른쪽에 두 줄로 */
.action-card {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  column-gap: 16px;
  padding: 20px 22px;
  background: #f9f8f5;
  border: 2px solid var(--card-border);
  border-radius: 16px;
  cursor: pointer;
  text-align: left;
}

.action-card:hover {
  background: var(--kb-yellow-soft);
  border-color: var(--card-selected-border);
}

.action-icon {
  font-size: 34px;
  grid-row: 1 / span 2;
}

.action-card strong {
  font-size: 20px;
}

.action-sub {
  font-size: 16px;
  color: var(--text-muted);
}

/* 주 액션(PDF)만 노란색으로 남겨 둔다 */
.action-card.primary {
  background: var(--kb-yellow);
  border-color: var(--kb-yellow);
  color: #3a3326;
  box-shadow: var(--btn-shadow);
}

.action-card.primary .action-sub {
  color: #6b5a20;
}

.action-card.primary:hover {
  background: #ffd633;
  border-color: #ffd633;
}

.action-card:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 키보드 사용자를 위한 또렷한 초점 표시 */
.detail-toggle:focus-visible,
.step-chip:focus-visible,
.action-card:focus-visible,
.action-card:focus-visible {
  outline: 3px solid var(--text-dark);
  outline-offset: 2px;
}
</style>
