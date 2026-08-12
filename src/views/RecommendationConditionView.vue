<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  useRecommendationStore,
  RISK_OPTIONS,
} from '@/stores/recommendation'
import { formatKRW } from '@/stores/survey'

const router = useRouter()
const rec = useRecommendationStore()

const welcomeHeroRef = ref(null)
const isDockedHeaderVisible = ref(false)
const didUserTouchStep2 = ref(false)

const monthlyInputRef = ref(null)
const additionalInputRef = ref(null)
const immediateInputRef = ref(null)

const MAX_MANWON = 1000000 // 100억 = 1,000,000만원
const clampNotice = ref('')
let clampTimer = null

function showClamp(msg) {
  clampNotice.value = msg
  clearTimeout(clampTimer)
  clampTimer = setTimeout(() => { clampNotice.value = '' }, 3000)
}

// 표시용 getter (만원 단위)
const monthlyManwon = computed(() => Math.round((rec.monthlyNeed || 0) / 10000))
const additionalManwon = computed(() => Math.round((rec.additionalDeposit || 0) / 10000))
const immediateManwon = computed(() => Math.round((rec.immediateExpense || 0) / 10000))

// investAmount가 줄어들면 monthlyNeed를 자동 보정
watch(() => rec.investAmount, async (newInvest) => {
  if (newInvest >= 0 && rec.monthlyNeed > newInvest) {
    rec.setMonthlyNeed(newInvest)
    showClamp(`투자금 변경으로 생활비가 ${Math.round(newInvest / 10000).toLocaleString()}만원으로 조정되었습니다.`)
    await nextTick()
    if (monthlyInputRef.value) {
      monthlyInputRef.value.value = Math.round(newInvest / 10000)
    }
  }
})

// @input 핸들러: 클램핑 후 e.target.value 및 DOM ref를 직접 덮어씌워 DOM에 즉시 반영
async function onMonthlyInput(e) {
  let val = Number(e.target.value) || 0
  if (val > MAX_MANWON) { val = MAX_MANWON; showClamp('생활비는 최대 100억원까지 입력 가능합니다.') }
  const maxByInvest = Math.max(0, Math.round(rec.investAmount / 10000))
  if (val > maxByInvest) {
    val = maxByInvest
    if (maxByInvest > 0) {
      showClamp(`생활비는 투자금(${maxByInvest.toLocaleString()}만원) 이하로 설정됩니다.`)
    } else {
      showClamp('투자금이 0원이므로 생활비를 설정할 수 없습니다.')
    }
  }
  rec.setMonthlyNeed(val * 10000)
  e.target.value = val
  await nextTick()
  if (monthlyInputRef.value) {
    monthlyInputRef.value.value = val
  }
}
async function onAdditionalInput(e) {
  let val = Number(e.target.value) || 0
  if (val > MAX_MANWON) { val = MAX_MANWON; showClamp('추가 합칠 돈은 최대 100억원까지 입력 가능합니다.') }
  rec.setAdditionalDeposit(val * 10000)
  e.target.value = val
  await nextTick()
  if (additionalInputRef.value) {
    additionalInputRef.value.value = val
  }
}
async function onImmediateInput(e) {
  let val = Number(e.target.value) || 0
  if (val > MAX_MANWON) { val = MAX_MANWON; showClamp('긴급 지출은 최대 100억원까지 입력 가능합니다.') }
  const maxByFund = Math.max(0, Math.round((rec.fundingAmount + (rec.additionalDeposit || 0)) / 10000))
  if (val > maxByFund) {
    val = maxByFund
    showClamp(`긴급 지출은 여유자금(${maxByFund.toLocaleString()}만원) 이하로 설정됩니다.`)
  }
  rec.setImmediateExpense(val * 10000)
  e.target.value = val
  await nextTick()
  if (immediateInputRef.value) {
    immediateInputRef.value.value = val
  }
}

// 웰컴 히어로 지표. 여유자금이 선택되지 않았으면 ?로 표시, 정보가 들어와 있으면 계산된 충당 기간 표시.
const heroRunway = computed(() => {
  if (rec.fundingAmount <= 0) {
    return {
      app: '? 개월',
      appYears: '(?년 ?개월)',
      cash: '? 개월',
      cashYears: '(?년 ?개월)',
    }
  }
  const a = rec.runwayAnalysis
  return {
    app: `${a.appMonths}개월`,
    appYears: `(${a.appYearsText})`,
    cash: `${a.cashMonths}개월`,
    cashYears: `(${a.cashYearsText})`,
  }
})

// 투자금 및 생활비 유효성 검증
const validationError = computed(() => {
  const invest = rec.investAmount || 0
  const monthly = (monthlyManwon.value || 0) * 10000

  if (invest <= 0) {
    return '긴급 지출이 여유 자금을 초과했습니다. 실제 굴릴 총 투자금이 최소 1만원 이상이어야 금융 추천을 진행할 수 있습니다.'
  }
  if (monthly <= 0) {
    return '매달 꺼내 쓸 생활비를 최소 1만원 이상 입력해 주세요.'
  }
  return null
})

function addMonthly(manwon) {
  const cur = monthlyManwon.value
  onMonthlyInput({ target: { value: cur + manwon } })
}
function resetMonthly() {
  rec.setMonthlyNeed(0)
}

function addAdditional(manwon) {
  const cur = additionalManwon.value
  onAdditionalInput({ target: { value: cur + manwon } })
}
function resetAdditional() {
  rec.setAdditionalDeposit(0)
}

function addImmediate(manwon) {
  const cur = immediateManwon.value
  onImmediateInput({ target: { value: cur + manwon } })
}

function resetImmediate() {
  rec.setImmediateExpense(0)
}

const step3BackText = computed(() => {
  return didUserTouchStep2.value ? '자금 조정 다시하기 ↑' : '생활비 설정으로 돌아가기 ↑'
})

function scrollToStep(stepNum, fromStep2) {
  if (stepNum === 2) didUserTouchStep2.value = true
  if (fromStep2 !== undefined && fromStep2) didUserTouchStep2.value = true

  const targetCard = document.getElementById(`stepCard${stepNum}`)
  if (!targetCard) return

  const stickyHeaderHeight = 90
  const targetY = targetCard.getBoundingClientRect().top + window.scrollY - stickyHeaderHeight

  window.scrollTo({ top: targetY, behavior: 'smooth' })
}

function handleStep3Back() {
  if (didUserTouchStep2.value) {
    scrollToStep(2)
  } else {
    scrollToStep(1)
  }
}

function submit() {
  if (validationError.value) {
    alert(validationError.value)
    return
  }
  if (!rec.riskLevel) {
    alert('위험도를 먼저 선택해 주세요.')
    return
  }
  router.push('/recommendation/result')
}

let observer = null

onMounted(async () => {
  rec.clampMonthlyNeed()
  if (welcomeHeroRef.value) {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isDockedHeaderVisible.value = !entry.isIntersecting
        })
      },
      { threshold: 0.1 }
    )
    observer.observe(welcomeHeroRef.value)
  }

  // 스토어는 메모리에만 있어서 새로고침이나 URL 직접 진입이면 비어 있다.
  // 관심매물에서 방금 주입받았으면 그 값이 우선이고(restoreLatest가 건드리지 않는다),
  // 아니면 서버에 저장된 마지막 조건을 불러온다.
  try {
    await rec.restoreLatest()
  } catch {
    // 못 불러오면 여유자금 0으로 남고 화면이 "관심 매물에서 고르면 채워집니다"를 띄운다.
  }
})

onUnmounted(() => {
  if (observer) {
    observer.disconnect()
  }
})
</script>

<template>
  <div class="rec-page">
    <!-- 클램프 안내 토스트 -->
    <transition name="clamp-fade">
      <div v-if="clampNotice" class="clamp-toast">{{ clampNotice }}</div>
    </transition>
    <!-- 1. 첫 진입 전면 웰컴 히어로 캔버스 (지표는 항상 ? 개월 고정) -->
    <div ref="welcomeHeroRef" class="hero-welcome-canvas">
      <div class="welcome-container">
        <span class="welcome-tag">✨ 시니어 매각 자금 맞춤 연계 서비스</span>
        <h1 class="welcome-title">내게 맞는 4단계 금융상품 찾기</h1>
        <p class="welcome-sub">
          선택하신 매물 거래 후 남은 여유자금을 <b>1~11개월 · 12~23개월 · 24~35개월 · 36개월 이상</b> 4개 만기 기간에 배치해 드립니다.
        </p>
        <p class="welcome-note">
          선택하신 위험도 위주로 추천하고 만기가 있는 상품만 보여드립니다.
        </p>

        <!-- 여유자금이 들어와 있으면 실제 계산값, 없으면 ? -->
        <div class="welcome-stats-bar">
          <div class="w-stat">
            <span class="w-stat-label">4단계 예치 시 생활비 충당 기간</span>
            <strong class="w-stat-val question">
              {{ heroRunway.app }}
              <span v-if="rec.fundingAmount > 0" class="stat-value-sub hero-diff-badge">+최소 {{ rec.runwayAnalysis.diffMonths }}개월</span>
            </strong>
            <span class="w-stat-subtext">{{ heroRunway.appYears }}</span>
          </div>
          <div class="w-divider"></div>
          <div class="w-stat">
            <span class="w-stat-label">현금 단순 보유 충당 기간</span>
            <strong class="w-stat-val">{{ heroRunway.cash }}</strong>
            <span class="w-stat-subtext">{{ heroRunway.cashYears }}</span>
          </div>
          <div class="w-divider"></div>
          <div class="w-stat">
            <span class="w-stat-label">실제 굴릴 투자금</span>
            <strong class="w-stat-val">{{ formatKRW(rec.fundingAmount) }}</strong>
            <span class="w-stat-subtext">
              {{ rec.fundingAmount > 0 ? '(관심 매물 차액 연동)' : '(관심 매물에서 집을 고르면 채워집니다)' }}
            </span>
          </div>
        </div>

        <!-- '4단계 예치란?' 안내 박스 (한 줄 요약 1:1 반영) -->
        <div class="easy-calc-explain-box">
          <div class="explain-title">💡 '4단계 예치'란 무엇인가요?</div>
          <p class="explain-intro-text">
            '4단계'는 <b>1~11개월 · 12~23개월 · 24~35개월 · 36개월 이상</b> 4개의 만기 기간을 의미하며, 아래 ① ➔ ② ➔ ③ 순서대로 시뮬레이션이 진행됩니다.
          </p>

          <div class="explain-flow-container">
            <div class="flow-step-card">
              <span class="flow-num">① 생활비 설정</span>
              <p class="flow-text">매달 꺼내 쓸 생활비를 정합니다.</p>
            </div>

            <div class="flow-arrow">➔</div>

            <div class="flow-step-card">
              <span class="flow-num">② 4개 만기 분할</span>
              <p class="flow-text">찾아 쓸 시기별 4개 만기에 나누어 둡니다.</p>
            </div>

            <div class="flow-arrow">➔</div>

            <div class="flow-step-card">
              <span class="flow-num">③ 연장 기간 계산</span>
              <p class="flow-text">이자가 더해져 몇 개월 더 쓰는지 계산합니다.</p>
            </div>
          </div>
        </div>

        <!-- 히어로 진입 버튼 -->
        <button type="button" class="hero-enter-btn" @click="scrollToStep(1)">
          정보 입력 후 사용 가능 개월 수 확인하기 ↓
        </button>
      </div>
    </div>

    <!-- 2. 스크롤 시 상단에 고정되는 스티키 도킹 헤더 -->
    <div class="sticky-docked-bar" :class="{ 'is-visible': isDockedHeaderVisible }">
      <header class="r-head-docked">
        <div class="r-head-left">
          <h1 class="r-title-docked">내게 맞는 4단계 금융상품 찾기</h1>
          <p class="r-sub-docked">선택하신 여유자금을 4개 만기 기간에 나누어 배치해 드립니다.</p>
        </div>

        <div class="r-stats">
          <div class="stat">
            <span class="stat-label">4단계 예치 시 충당 기간</span>
            <strong class="stat-value invest">
              {{ rec.runwayAnalysis.appMonths }}개월
              <span class="stat-value-sub">+최소 {{ rec.runwayAnalysis.diffMonths }}개월</span>
              <span class="stat-years-tag">({{ rec.runwayAnalysis.appYearsText }})</span>
            </strong>
          </div>
          <div class="stat">
            <span class="stat-label">현금 보유 충당 기간</span>
            <strong class="stat-value">
              {{ rec.runwayAnalysis.cashMonths }}개월
              <span class="stat-years-tag">({{ rec.runwayAnalysis.cashYearsText }})</span>
            </strong>
          </div>
          <div class="stat">
            <span class="stat-label">실제 굴릴 투자금</span>
            <strong class="stat-value">{{ formatKRW(rec.investAmount) }}</strong>
          </div>
        </div>
      </header>
    </div>

    <!-- 3. 메인 1자 수직 쉘 -->
    <div class="rec-shell">
      <!-- 붉은색 검증 안내 박스 (오류 발생 시 상단 노출) -->
      <div v-if="validationError" class="validation-error-board">
        <span class="error-icon">⚠️</span>
        <span class="error-msg">{{ validationError }}</span>
      </div>

      <!-- STEP 1 카드: 생활비 설정 (카테고리 배지 적용) -->
      <div class="step-card" id="stepCard1">
        <span class="step-badge-chip">생활비 설정</span>
        <h2 class="step-question-title">매달 꺼내 쓸 생활비 정하기</h2>
        <p class="step-question-desc">국민연금 등 고정 수입 외에, 이 목돈에서 매달 얼마씩 꺼내 쓰실 예정인가요?</p>

        <div class="base-funding-chip">
          <span class="base-funding-label">선택 매물 남은 여유 자금 (실연동)</span>
          <strong class="base-funding-val">{{ formatKRW(rec.fundingAmount) }}</strong>
        </div>

        <div class="toss-input-wrap" :class="{ 'input-error': validationError && monthlyManwon <= 0 }">
          <span class="toss-prefix">매달</span>
          <input
            ref="monthlyInputRef"
            type="number"
            class="toss-amount-input"
            :value="monthlyManwon"
            @input="onMonthlyInput"
            min="0"
            step="10"
            placeholder="0"
          />
          <span class="toss-amount-unit">만원 씩 꺼내 쓰기</span>
        </div>

        <div class="quick-chips">
          <button type="button" class="chip" @click="addMonthly(10)">+10만원</button>
          <button type="button" class="chip" @click="addMonthly(50)">+50만원</button>
          <button type="button" class="chip" @click="addMonthly(100)">+100만원</button>
          <button type="button" class="chip chip-reset" @click="resetMonthly">재설정</button>
        </div>

        <div class="adjust-question-wrap">
          <div class="adjust-question-text">당장 빠질 긴급 자금이나, 추가로 더 넣을 돈이 있으신가요?</div>
        </div>

        <!-- Step 1: 하단 우측 정렬 2개 분기 버튼 (가로 배치 + 깔끔한 우측 밀착) -->
        <div class="btn-row-step1">
          <button type="button" class="step1-option-btn secondary" @click="scrollToStep(2, true)">
            예, 자금 조정하기 (+/-) ↓
          </button>
          <button type="button" class="step1-option-btn primary" @click="scrollToStep(3, false)">
            아니오, 그대로 위험도 선택 ↓
          </button>
        </div>
      </div>

      <!-- STEP 2 카드: 자금 조정 (카테고리 배지 적용) -->
      <div class="step-card" id="stepCard2">
        <span class="step-badge-chip">자금 조정</span>
        <h2 class="step-question-title">자금 조정하기</h2>
        <p class="step-question-desc">선택 매물 남은 돈에서 더할 돈이나, 미리 뺄 지출이 있다면 입력해 주세요.</p>

        <div class="adjust-field-group">
          <label class="adjust-field-label plus-label">+ 추가로 합칠 돈 (퇴직금·만기 예금 등)</label>
          <div class="toss-input-wrap">
            <span class="toss-prefix">+</span>
            <input
              ref="additionalInputRef"
              type="number"
              class="toss-amount-input"
              :value="additionalManwon"
              @input="onAdditionalInput"
              min="0"
              step="100"
              placeholder="0"
            />
            <span class="toss-amount-unit">만원</span>
          </div>
          <div class="quick-chips">
            <button type="button" class="chip" @click="addAdditional(100)">+100만원</button>
            <button type="button" class="chip" @click="addAdditional(500)">+500만원</button>
            <button type="button" class="chip" @click="addAdditional(1000)">+1000만원</button>
            <button type="button" class="chip chip-reset" @click="resetAdditional">재설정</button>
          </div>
        </div>

        <div class="adjust-field-group">
          <label class="adjust-field-label minus-label">− 당장 쓸 긴급 돈 (병원비·이사비 등)</label>
          <div class="toss-input-wrap" :class="{ 'input-error': validationError && rec.investAmount <= 0 }">
            <span class="toss-prefix">−</span>
            <input
              ref="immediateInputRef"
              type="number"
              class="toss-amount-input"
              :value="immediateManwon"
              @input="onImmediateInput"
              min="0"
              step="100"
              placeholder="0"
            />
            <span class="toss-amount-unit">만원</span>
          </div>
          <div class="quick-chips">
            <button type="button" class="chip" @click="addImmediate(100)">-100만원</button>
            <button type="button" class="chip" @click="addImmediate(500)">-500만원</button>
            <button type="button" class="chip" @click="addImmediate(1000)">-1000만원</button>
            <button type="button" class="chip chip-reset" @click="resetImmediate">재설정</button>
          </div>
        </div>

        <div class="btn-row">
          <button type="button" class="secondary-btn" @click="scrollToStep(1, false)">
            월 사용 금액 다시하기 ↑
          </button>
          <button type="button" class="primary-btn" @click="scrollToStep(3, true)">
            위험도 선택 넘어가기 ↓
          </button>
        </div>
      </div>

      <!-- STEP 3 카드: 위험도 선택 (카테고리 배지 적용) -->
      <div class="step-card" id="stepCard3">
        <span class="step-badge-chip">위험도 선택</span>
        <h2 class="step-question-title">위험도 선택하기</h2>
        <p class="step-question-desc">선택하신 위험도 위주로 4개 만기 기간에 배치해 드립니다.</p>

        <div class="risk-cards">
          <button
            v-for="opt in RISK_OPTIONS"
            :key="opt.code"
            type="button"
            class="risk-card"
            :class="[{ on: rec.riskLevel === opt.code }, 'tone-' + opt.tone]"
            @click="rec.setRisk(opt.code)"
          >
            <span class="risk-grade">{{ opt.grade }}등급</span>
            <strong class="risk-label">{{ opt.label }}</strong>
            <span class="risk-sub">{{ opt.subtitle }}</span>
          </button>
        </div>

        <div v-if="rec.selectedRisk" class="risk-info-board" :class="'tone-' + rec.selectedRisk.tone">
          <div class="board-header">
            <strong class="board-title">{{ rec.selectedRisk.grade }}등급 {{ rec.selectedRisk.label }} 추천 안내</strong>
          </div>
          <p class="board-desc">{{ rec.selectedRisk.helperBody }}</p>
        </div>

        <div class="btn-row">
          <button type="button" class="secondary-btn" @click="handleStep3Back">
            {{ step3BackText }}
          </button>
          <button
            type="button"
            class="primary-btn submit-btn"
            :class="{ disabled: validationError || !rec.riskLevel }"
            @click="submit"
          >
            4단계 만기 추천 상품 보기 →
          </button>
        </div>
      </div>
    </div>

    <!-- 푸터 -->
    <footer class="rec-footer">
      <div class="footer-inner">
        <div class="footer-col">
          <h4>투자 및 예금 관련 안내</h4>
          <ul>
            <li>본 서비스에서 제공하는 정보는 참고용 시뮬레이션입니다.</li>
            <li>금융상품 가입 전 반드시 상품설명서를 확인하시기 바랍니다.</li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>원금손실 가능성 안내</h4>
          <ul>
            <li>예금자보호 대상이 아닌 금융상품은 원금 손실이 발생할 수 있습니다.</li>
          </ul>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.rec-page {
  font-family: "Pretendard", -apple-system, sans-serif;
  background: var(--bg-page, #f9f8f5);
  color: var(--text-dark, #2f2d29);
  line-height: 1.55;
}

/* 유효성 오류 알림 보드 */
.validation-error-board {
  display: flex;
  align-items: center;
  gap: 12px;
  background: #fdeeeb;
  border: 1.5px solid #c0442e;
  color: #722718;
  padding: 14px 20px;
  border-radius: 14px;
  font-size: 14px;
  font-weight: 800;
  margin-bottom: 20px;
  animation: fadeIn 0.2s ease-in;
}
.error-icon { font-size: 18px; }

/* 1. 첫 진입 전면 웰컴 히어로 캔버스 */
.hero-welcome-canvas {
  background: #fff;
  border-bottom: 1.5px solid #e9e6df;
  padding: 34px 0 26px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.03);
}
.welcome-container {
  max-width: 920px;
  margin: 0 auto;
  padding: 0 24px;
  text-align: center;
}
.welcome-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #fffcf0;
  color: #8a6a20;
  border: 1.2px solid #ffe899;
  font-size: 12.5px;
  font-weight: 800;
  padding: 4px 11px;
  border-radius: 8px;
  margin-bottom: 10px;
}
.welcome-title {
  font-size: 26px;
  font-weight: 900;
  color: #2f2d29;
  margin: 0 0 8px;
  letter-spacing: -0.5px;
}
.welcome-sub {
  font-size: 13.5px;
  color: var(--text-muted, #777267);
  margin: 0 auto 6px;
  max-width: 780px;
  line-height: 1.55;
  white-space: nowrap;
}
.welcome-sub b {
  color: var(--text-dark, #2f2d29);
  font-weight: 800;
}
.welcome-note {
  font-size: 12px;
  color: #888;
  margin: 0 0 20px;
}

.welcome-stats-bar {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 30px;
  background: #faf8f5;
  border: 1.5px solid #eae5db;
  border-radius: 16px;
  padding: 15px 28px;
  margin: 0 auto 20px;
  max-width: 920px;
}
.w-stat { text-align: center; }
.w-stat-label { font-size: 12px; color: var(--text-muted, #777267); font-weight: 700; display: block; margin-bottom: 3px; }
.w-stat-val { font-size: 22px; font-weight: 900; color: #2f2d29; }
.w-stat-val.question { color: var(--kb-yellow-deep, #d4a000); }
.hero-diff-badge {
  font-size: 12px;
  font-weight: 900;
  color: #137333;
  background: #e6f4ea;
  border: 1px solid #ceead6;
  padding: 3px 8px;
  border-radius: 6px;
  margin-left: 6px;
  vertical-align: middle;
  display: inline-block;
}
.w-stat-subtext { font-size: 11.5px; color: #777; font-weight: 700; display: block; margin-top: 2px; }
.w-divider { width: 1px; height: 32px; background: #e0dad0; }

/* '4단계 예치란?' 안내 박스 스타일 */
.easy-calc-explain-box {
  background: #fffcf0;
  border: 1.5px solid #ffe899;
  border-radius: 15px;
  padding: 16px 22px;
  max-width: 920px;
  margin: 0 auto 22px;
  text-align: left;
}
.explain-title { font-size: 14px; font-weight: 900; color: #8a6a20; margin: 0 0 6px; }
.explain-intro-text { font-size: 12.5px; color: #555; margin: 0 0 14px; line-height: 1.5; }
.explain-intro-text b { color: #2f2d29; font-weight: 800; }

.explain-flow-container {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.flow-step-card {
  flex: 1;
  background: #ffffff;
  padding: 12px 14px;
  border-radius: 11px;
  border: 1px solid #f0e6c8;
  min-height: 64px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.flow-num { font-size: 12px; font-weight: 800; color: var(--kb-yellow-deep, #d4a000); display: block; margin-bottom: 3px; white-space: nowrap; }
.flow-text { font-size: 12px; color: #444; margin: 0; line-height: 1.4; font-weight: 600; white-space: nowrap; }
.flow-text b { color: var(--text-dark, #2f2d29); font-weight: 800; }
.flow-arrow { font-size: 15px; font-weight: 900; color: #d4a000; flex-shrink: 0; }

.hero-enter-btn {
  padding: 14px 40px;
  border-radius: 13px;
  background: var(--kb-yellow, #fabb08);
  color: #342e22;
  font-size: 15.5px;
  font-weight: 900;
  border: none;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(250,187,8,0.3);
  transition: all 0.15s;
}
.hero-enter-btn:hover { background: #f0b000; transform: translateY(-2px); box-shadow: 0 8px 20px rgba(250,187,8,0.4); }

/* 2. 스크롤 시 상단 고정 도킹 헤더 */
.sticky-docked-bar {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgba(255, 255, 255, 0.97);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid #e9e6df;
  box-shadow: 0 4px 14px rgba(0,0,0,0.06);
  padding: 12px 0;
  opacity: 0;
  transform: translateY(-100%);
  pointer-events: none;
  transition: opacity 0.3s ease, transform 0.3s ease;
}
.sticky-docked-bar.is-visible {
  opacity: 1;
  transform: translateY(0);
  pointer-events: auto;
}
.r-head-docked {
  max-width: 980px;
  margin: 0 auto;
  padding: 0 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
}
.r-head-left { flex: 1; min-width: 0; }
.r-title-docked { font-weight: 800; font-size: 19px; margin: 0 0 2px; color: #2f2d29; word-break: keep-all; }
.r-sub-docked { font-size: 12px; color: var(--text-muted, #777267); margin: 0; }

.r-stats {
  display: flex;
  gap: 24px;
  border-left: 3.5px solid var(--kb-yellow, #fabb08);
  padding: 2px 0 2px 20px;
  white-space: nowrap;
  flex-shrink: 0;
}
.stat-label { display: block; font-size: 11.5px; color: var(--text-muted, #777267); margin-bottom: 2px; font-weight: 600; }
.stat-value { font-size: 19px; font-weight: 900; color: #2f2d29; }
.stat-value.invest { color: var(--kb-yellow-deep, #d4a000); }
.stat-value-sub {
  font-size: 11.5px;
  font-weight: 900;
  color: #137333;
  background: #e6f4ea;
  border: 1px solid #ceead6;
  padding: 2.5px 7px;
  border-radius: 5px;
  margin-left: 5px;
  vertical-align: middle;
  display: inline-block;
}
.stat-years-tag { font-size: 12px; font-weight: 700; color: #555; margin-left: 3px; }

/* 3. 메인 1자 수직 쉘 */
.rec-shell {
  max-width: 920px;
  margin: 32px auto 64px;
  padding: 0 20px;
}

.step-card {
  background: #fff;
  border: 1.5px solid var(--card-border, #e2ded6);
  border-radius: 20px;
  padding: 32px;
  margin-bottom: 24px;
  box-shadow: 0 4px 18px rgba(0,0,0,0.03);
  scroll-margin-top: 90px;
}

.step-badge-chip {
  background: var(--text-dark, #2f2d29);
  color: #fff;
  font-size: 12px;
  font-weight: 800;
  padding: 3px 9px;
  border-radius: 6px;
  display: inline-block;
  margin-bottom: 10px;
}
.step-question-title { font-size: 20px; font-weight: 800; margin: 0 0 6px; }
.step-question-desc { font-size: 13.5px; color: var(--text-muted, #777267); margin: 0 0 20px; }

.base-funding-chip {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #faf8f5;
  border: 1.5px solid #eae5db;
  padding: 14px 18px;
  border-radius: 12px;
  margin-bottom: 18px;
}
.base-funding-label { font-weight: 700; font-size: 14px; color: #444; }
.base-funding-val { font-size: 18px; font-weight: 800; }

.toss-input-wrap {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border: 1.5px solid #c9c3bc;
  border-radius: 14px;
  padding: 12px 18px;
  background: #fff;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.toss-input-wrap:focus-within {
  border-color: var(--kb-yellow-deep, #d4a000);
  box-shadow: 0 0 0 3px rgba(250, 187, 8, 0.25);
}
.toss-input-wrap.input-error {
  border-color: #c0442e;
  box-shadow: 0 0 0 3px rgba(192, 68, 46, 0.2);
}
.toss-prefix { font-weight: 700; font-size: 16.5px; color: #333; }
.toss-amount-input { flex: 1; font-size: 24px; font-weight: 800; color: var(--text-dark, #2f2d29); border: none; outline: none; text-align: right; background: transparent; }
.toss-amount-unit { font-size: 15px; font-weight: 700; color: #555; margin-left: 8px; }

.quick-chips { display: flex; justify-content: flex-end; gap: 6px; margin-top: 10px; }
.chip { padding: 7px 14px; border-radius: 8px; border: 1.4px solid var(--card-border, #e2ded6); background: #fff; font-weight: 700; font-size: 13px; color: var(--text-muted, #777267); cursor: pointer; }
.chip:hover { background: #f5f3ee; color: #333; }
.chip-reset { color: #888; border-color: #d9d4cc; background: #f5f3ee; }
.chip-reset:hover { background: #ece9e3; color: #444; }

.adjust-question-wrap { margin-top: 24px; }
.adjust-question-text { font-size: 15px; font-weight: 800; color: #2c2a26; margin-bottom: 6px; }

.adjust-field-group { margin-bottom: 16px; }
.adjust-field-label { font-size: 14.5px; font-weight: 800; display: block; margin-bottom: 6px; }
.adjust-field-label.plus-label { color: #2d7a44; }
.adjust-field-label.minus-label { color: #c0442e; }

/* 🔥 Step 1: 하단 우측 정렬 2개 분기 버튼 (Side-by-Side 우측 밀착 + 동일 형태) */
.btn-row-step1 {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 12px;
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid #eee;
}

.step1-option-btn {
  height: 52px;
  padding: 0 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
  box-sizing: border-box;
  transition: all 0.15s;
  white-space: nowrap;
}
.step1-option-btn.secondary {
  background: #ffffff;
  border: 1.5px solid #d9d4cc;
  color: #555;
}
.step1-option-btn.secondary:hover {
  background: #f7f5f0;
  color: #222;
}
.step1-option-btn.primary {
  background: var(--kb-yellow, #fabb08);
  border: none;
  color: #342e22;
  box-shadow: 0 4px 10px rgba(0,0,0,0.06);
}
.step1-option-btn.primary:hover {
  background: #f0b000;
  transform: translateY(-1px);
}

.btn-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 28px;
  padding-top: 20px;
  border-top: 1px solid #eee;
}

.primary-btn {
  height: 52px;
  padding: 0 32px;
  border-radius: 12px;
  background: var(--kb-yellow, #fabb08);
  color: #342e22;
  font-size: 15.5px;
  font-weight: 800;
  border: none;
  cursor: pointer;
  box-shadow: 0 4px 10px rgba(0,0,0,0.06);
  transition: background 0.15s, transform 0.15s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.primary-btn:hover { background: #f0b000; transform: translateY(-1px); }
.primary-btn.disabled { opacity: 0.6; cursor: not-allowed; }

.secondary-btn {
  height: 52px;
  padding: 0 24px;
  border-radius: 12px;
  background: #ffffff;
  border: 1.5px solid #d9d4cc;
  color: #555;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.secondary-btn:hover { background: #f7f5f0; }

.risk-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 12px; }
.risk-card { padding: 16px; border: 1.5px solid var(--card-border, #e2ded6); border-radius: 16px; background: #fff; cursor: pointer; text-align: left; transition: all 0.15s; }
.risk-grade { font-size: 11.5px; font-weight: 700; color: var(--text-muted, #777267); display: block; }
.risk-label { font-size: 15.5px; font-weight: 800; margin-top: 2px; display: block; }
.risk-sub { font-size: 12px; color: var(--text-muted, #777267); display: block; margin-top: 2px; }
.risk-card.on.tone-safe { border-color: #2d7a44; background: #eef8f1; }
.risk-card.on.tone-caution { border-color: #b5760a; background: #fff6e6; }
.risk-card.on.tone-warn { border-color: #c0442e; background: #fdeeeb; }

.risk-info-board { margin-top: 16px; border-radius: 14px; padding: 16px 18px; border-left: 5px solid #2d7a44; background: #eef8f1; color: #1e4d2b; }
.risk-info-board.tone-safe { border-left-color: #2d7a44; background: #eef8f1; color: #1e4d2b; }
.risk-info-board.tone-caution { border-left-color: #b5760a; background: #fff6e6; color: #6f480a; }
.risk-info-board.tone-warn { border-left-color: #c0442e; background: #fdeeeb; color: #722718; }
.board-header { font-size: 14.5px; font-weight: 800; margin-bottom: 4px; }
.board-desc { font-size: 13px; margin: 0; line-height: 1.5; }

.submit-btn { padding: 0 36px; }

.rec-footer { background: #46413a; color: #cdc7bc; margin-top: 48px; }
.footer-inner { max-width: 1140px; margin: 0 auto; padding: 30px 32px 36px; display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
.footer-col h4 { color: #fff; font-size: 14px; font-weight: 700; margin: 0 0 8px; }
.footer-col ul { margin: 0; padding-left: 16px; font-size: 12.5px; line-height: 1.7; color: #b7b1a6; }

@media (max-width: 600px) {
  .welcome-stats-bar { flex-direction: column; gap: 16px; }
  .w-divider { width: 100%; height: 1px; }
  .explain-flow-container { flex-direction: column; gap: 10px; }
  .flow-arrow { transform: rotate(90deg); }
  .risk-cards { grid-template-columns: 1fr; }
  .footer-inner { grid-template-columns: 1fr; gap: 20px; }
  .btn-row-step1 { flex-direction: column; width: 100%; }
  .step1-option-btn { width: 100%; }
}

/* 클램프 안내 토스트 */
.clamp-toast {
  position: fixed;
  bottom: 32px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(47, 45, 41, 0.92);
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  padding: 12px 24px;
  border-radius: 12px;
  z-index: 999;
  box-shadow: 0 6px 20px rgba(0,0,0,0.25);
  white-space: nowrap;
}
.clamp-fade-enter-active, .clamp-fade-leave-active { transition: opacity 0.3s; }
.clamp-fade-enter-from, .clamp-fade-leave-to { opacity: 0; }

/*
 * 좁은 화면 보정.
 * 제목과 지표가 한 줄을 다투다 제목이 한 글자씩 세로로 쌓였다.
 * 지표는 아래로 내리고, 그래도 좁으면 옆으로 넘겨 본다.
 */
@media (max-width: 900px) {
  .r-head-docked {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
    height: auto;
    padding: 12px 16px;
  }

  .r-stats {
    padding: 0;
    gap: 16px;
    overflow-x: auto;
  }

  .welcome-title,
  .welcome-sub,
  .welcome-note {
    word-break: keep-all;
  }

  .welcome-stats-bar {
    flex-wrap: wrap;
    gap: 12px;
  }
}

@media (max-width: 560px) {
  .r-title-docked {
    font-size: 16px;
  }

  /* 두 줄 설명까지 넣으면 화면 위쪽을 다 먹는다. */
  .r-sub-docked {
    display: none;
  }
}
</style>