<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { SERVICE_FLOW, FLOW_TOTAL } from '@/constants/flow'
import surveyApi from '@/api/survey'
import { getFavoriteProperties } from '@/api/favoriteApi'
import { fetchFavoriteProducts } from '@/api/financeApi'
import { useSurveyStore } from '@/stores/survey'
import { Check } from '@lucide/vue'

const router = useRouter()
const surveyStore = useSurveyStore()

const histories = ref([])
const favorites = ref([])
const products = ref([])
const loading = ref(true)

const PROFILE_LABEL = {
  SAFETY_FIRST: '주거 안전',
  CONVENIENCE_FIRST: '생활 편의',
  VALUE_STABILITY: '자산 가치',
  BALANCED: '고루 중요',
}

/** 이력은 저장 시점의 답변을 JSON 으로 들고 있다. 화면에 쓸 것만 꺼낸다. */
function readSnapshot(raw) {
  try {
    return JSON.parse(raw) ?? {}
  } catch {
    return {}
  }
}

/** 85.0 ㎡ → 26평. 소수점은 버린다. */
function toPyeong(sqm) {
  return typeof sqm === 'number' ? Math.round(sqm / 3.3058) : null
}

function formatMoney(value) {
  if (typeof value !== 'number') return null
  const eok = Math.floor(value / 100_000_000)
  const man = Math.round((value % 100_000_000) / 10_000)
  if (eok > 0) return man > 0 ? `${eok}억 ${man.toLocaleString('ko-KR')}만원` : `${eok}억원`
  return `${man.toLocaleString('ko-KR')}만원`
}

function formatDate(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}. ${date.getMonth() + 1}. ${date.getDate()}.`
}

/** 같은 설문을 여러 번 고치면 이력이 여러 줄 쌓인다. 설문 하나당 최근 모습만 남긴다. */
const surveys = computed(() => {
  const latestBySurvey = new Map()
  for (const row of histories.value) {
    if (!latestBySurvey.has(row.surveyId)) latestBySurvey.set(row.surveyId, row)
  }
  return [...latestBySurvey.values()].map((row) => {
    const snapshot = readSnapshot(row.afterSnapshot)
    const min = toPyeong(snapshot.desiredMinAreaSqm)
    const max = toPyeong(snapshot.desiredMaxAreaSqm)
    return {
      surveyId: row.surveyId,
      date: formatDate(row.occurredAt),
      progress: row.progress ?? null,
      profile: PROFILE_LABEL[snapshot.profileCode] ?? null,
      regions: Array.isArray(snapshot.desiredRegions) ? snapshot.desiredRegions : [],
      area: min && max ? `${min}~${max}평` : null,
      budget: formatMoney(snapshot.maxPurchaseBudgetAmount),
      pickedHouse: row.progress?.selectedHouseName ?? null,
    }
  })
})

/**
 * 설문 하나가 어디까지 갔는지. 서버가 센 자취를 단계 이름으로 바꾼다.
 *
 * <p>눈금은 진행 중인 설문과 같은 여섯 칸이다. 다섯만 그리면 같은 화면에서
 * 두 카드의 기준이 달라 헷갈린다.
 */
const PAST_STAGES = SERVICE_FLOW.map((step) => step.label)

function stageOf(progress) {
  if (!progress) return null
  const reached = Math.min(progress.stage ?? 1, SERVICE_FLOW.length)
  return {
    reached,
    total: PAST_STAGES.length,
    label: PAST_STAGES[reached - 1],
    detail: stageDetail(progress, reached),
  }
}

/**
 * 그 설문이 다음에 할 자리로 보낸다.
 *
 * <p>도달한 단계로 보내면 이미 끝낸 일을 다시 하게 된다. 특히 설문만 마친
 * 설문(추천 목록을 아직 안 열어 자취가 없는 경우)을 설문 화면으로 보내면,
 * 완료된 설문이라 마지막 칸인 지역 설정에 서 버린다.
 * 진행 중인 여정 카드와 같은 규칙이다 — 아직 안 한 첫 단계로 간다.
 */
const moving = ref(null)

async function goToStage(row) {
  if (moving.value) return
  moving.value = row.surveyId

  // 화면만 옮기면 그 자리에는 최신 설문의 매물·상품이 뜬다. 먼저 갈아 끼운다.
  const loaded = await surveyStore.loadById(row.surveyId)
  moving.value = null

  router.push(nextStepOf(row.progress).to)
}

/**
 * 이 목록은 마친 설문만 담는다. 그러니 최소한 매물 추천부터 볼 수 있다.
 * 진행 상태를 못 셌을 때도 설문 화면이 아니라 추천 목록으로 보낸다.
 */
function nextStepOf(progress) {
  const stage = stageOf(progress)
  const index = stage ? Math.min(stage.reached, SERVICE_FLOW.length - 1) : 1
  return SERVICE_FLOW[index]
}

/**
 * 단계 근거. 뒤 단계를 지나왔는데 앞 단계 숫자가 없으면 "지나오셨어요" 로 적는다.
 * 숫자가 없다고 빼 버리면 "보고서 받음" 만 남아 앞뒤가 안 맞아 보인다.
 */
function stageDetail(progress, reached) {
  const parts = []
  if (progress.recommendedCount) parts.push(`추천 ${progress.recommendedCount}곳`)
  if (progress.favoriteCount) {
    parts.push(
      progress.selectedHouseName
        ? `${progress.favoriteCount}곳 중 ${progress.selectedHouseName} 선택`
        : `${progress.favoriteCount}곳 담음`,
    )
  }
  if (progress.financeCount) parts.push(`금융상품 ${progress.financeCount}개`)
  if (progress.allocatedCount) parts.push(`${progress.allocatedCount}개 배분함`)
  else if (reached >= 5) parts.push('배분 지나옴')
  if (progress.reportIssued) parts.push('보고서 받음')
  return parts.join(' · ')
}

/** 이번 설문에서 보고서를 받아 갔는지. 서버 이력이 유일한 근거다. */
const reportIssued = computed(() => Boolean(current.value?.progress?.reportIssued))

/** 가장 최근 설문이 지금 진행 중인 여정이다. */
const current = computed(() => surveys.value[0] ?? null)
const pastSurveys = computed(() => surveys.value.slice(1))

const picked = computed(() =>
  favorites.value.filter((item) => item.selected === 'Y' || item.selected === true),
)
const pickedCount = computed(() => picked.value.length)

/** 최종으로 고른 아파트. 이름이 있으면 개수보다 이게 알고 싶은 것이다. */
const pickedName = computed(() => picked.value[0]?.houseName ?? null)

/** 만기 사다리에서 금액을 채운 상품. 금융상품 관리를 마쳤는지 가리는 자취다. */
const allocatedCount = computed(
  () => products.value.filter((item) => item.amount != null || item.percent != null).length,
)

/**
 * 각 단계를 마쳤는지는 짐작하지 않고 남아 있는 자취로 판단한다.
 *
 * <p>매물 추천만은 따로 볼 자취가 없다 — 설문을 마치면 그때 추천이 만들어지므로
 * 설문 완료를 곧 추천 완료로 본다.
 *
 * <p>결과 보기는 보고서를 받아 갈 때 서버가 이력을 남긴다(REPORT_ISSUED).
 * 보고서 파일은 서버에 두지 않아 그 기록이 유일한 근거다.
 */
/**
 * 지금 몇 단계까지 왔는지. 서버가 매기는 규칙과 같다.
 * 뒤 단계에 자취가 있으면 앞 단계는 지나온 것이다 — 보고서를 받았는데
 * 금융상품 관리가 미완료로 남는 앞뒤 안 맞는 표시를 막는다.
 */
const reachedIndex = computed(() => {
  if (reportIssued.value) return 5
  if (allocatedCount.value > 0) return 4
  if (products.value.length > 0) return 3
  if (pickedCount.value > 0) return 2
  return current.value ? 1 : 0
})

const flow = computed(() => {
  const reached = reachedIndex.value
  const done = Object.fromEntries(
    SERVICE_FLOW.map((step, index) => [step.key, index <= reached]),
  )
  const readyForReport = reached >= 4 && !done.result

  const note = {
    survey: current.value?.date ?? '',
    recommend: done.recommend ? '받았어요' : '',
    favorite: favorites.value.length
      ? pickedName.value
        ? `${pickedName.value} 선택 · ${favorites.value.length}곳 중에서`
        : `${favorites.value.length}곳 담음`
      : '',
    'finance-recommend': products.value.length ? `${products.value.length}개 담음` : '',
    'finance-manage': allocatedCount.value
      ? `${allocatedCount.value}개 배분함`
      : done['finance-manage']
        ? '지나오셨어요'
        : '',
    result: done.result ? '받아 가셨어요' : readyForReport ? '이제 보실 수 있어요' : '',
  }

  return SERVICE_FLOW.map((step) => ({ ...step, done: done[step.key], note: note[step.key] }))
})

const doneCount = computed(() => flow.value.filter((step) => step.done).length)

/** 아직 마치지 않은 첫 단계. 여기로 보내면 사용자가 길을 고민하지 않는다. */
const nextStep = computed(() => flow.value.find((step) => !step.done) ?? null)

/** 설문이 쌓이면 화면이 한없이 길어진다. 한 번에 다섯 개만 보여준다. */
const PAGE_SIZE = 5
const page = ref(1)

const totalPages = computed(() => Math.max(1, Math.ceil(pastSurveys.value.length / PAGE_SIZE)))

const pagedSurveys = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  return pastSurveys.value.slice(start, start + PAGE_SIZE)
})

const pageNumbers = computed(() =>
  Array.from({ length: totalPages.value }, (_, index) => index + 1),
)

function goToPage(next) {
  if (next < 1 || next > totalPages.value) return
  page.value = next
}

function listOf(payload) {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.items)) return payload.items
  return []
}

/** 한 곳이 실패해도 나머지 칸은 채운다. 모아 보는 화면이다. */
onMounted(async () => {
  const [historyResult, favoriteResult, productResult] = await Promise.allSettled([
    surveyApi.histories(),
    getFavoriteProperties(),
    fetchFavoriteProducts(),
  ])
  if (historyResult.status === 'fulfilled') histories.value = listOf(historyResult.value)
  if (favoriteResult.status === 'fulfilled') favorites.value = listOf(favoriteResult.value)
  if (productResult.status === 'fulfilled') products.value = listOf(productResult.value)
  loading.value = false
})
</script>

<template>
  <section class="panel">
    <h2 class="panel-title">내 설문</h2>

    <p v-if="loading" class="muted">불러오는 중이에요…</p>

    <div v-else-if="!current" class="empty">
      <p class="empty-title">아직 시작하지 않으셨어요</p>
      <p class="muted">
        설문에 답하시면 조건에 맞는 집과 어울리는 금융상품까지<br />
        차례대로 찾아드려요.
      </p>
      <button type="button" class="fill-btn wide narrow-btn" @click="router.push('/survey')">
        설문 시작하기
      </button>
    </div>

    <template v-else>
      <div class="sub-head">
        <h3>진행 중인 설문</h3>
        <span class="progress-count">{{ doneCount }} / {{ FLOW_TOTAL }} 단계</span>
      </div>

      <div class="journey">
        <p class="journey-cond">
          <span v-if="current.regions.length">{{ current.regions.join(', ') }}</span>
          <span v-if="current.area"> · {{ current.area }}</span>
          <span v-if="current.profile"> · {{ current.profile }} 중심</span>
        </p>

        <ol class="steps">
          <li
            v-for="(step, index) in flow"
            :key="step.key"
            class="step"
            :class="{ done: step.done, next: step.key === nextStep?.key }"
          >
            <span class="step-mark" aria-hidden="true">
              <Check v-if="step.done" :size="16" /><template v-else>{{ index + 1 }}</template>
            </span>
            <span class="step-body">
              <span class="step-label">{{ step.label }}</span>
              <span v-if="step.note" class="step-note">{{ step.note }}</span>
            </span>
          </li>
        </ol>

        <button
          v-if="nextStep"
          type="button"
          class="fill-btn wide"
          @click="router.push(nextStep.to)"
        >
          {{ nextStep.key === 'result' ? `${nextStep.label} →` : `${nextStep.label}부터 이어서 하기 →` }}
        </button>

      </div>

      <div class="sub-head spaced">
        <h3>완료한 설문</h3>
        <button type="button" class="text-btn" @click="router.push('/survey')">
          새 설문 하기 →
        </button>
      </div>

      <p v-if="!pastSurveys.length" class="muted">
        아직 없어요. 조건을 바꿔 다시 하시면 여기에 쌓여요.
      </p>

      <template v-else>
        <ul class="survey-list">
          <li v-for="survey in pagedSurveys" :key="survey.surveyId" class="survey-card">
            <p class="survey-date">{{ survey.date }}</p>

            <dl class="survey-facts">
              <template v-if="survey.regions.length">
                <dt>찾는 곳</dt>
                <dd>{{ survey.regions.join(', ') }}</dd>
              </template>
              <template v-if="survey.area">
                <dt>집 크기</dt>
                <dd>{{ survey.area }}</dd>
              </template>
              <template v-if="survey.profile">
                <dt>중요하게 본 것</dt>
                <dd>{{ survey.profile }}</dd>
              </template>
              <template v-if="survey.budget">
                <dt>살 수 있는 돈</dt>
                <dd class="strong">{{ survey.budget }}</dd>
              </template>
              <template v-if="survey.pickedHouse">
                <dt>고른 집</dt>
                <dd class="picked">{{ survey.pickedHouse }}</dd>
              </template>
            </dl>

            <div v-if="stageOf(survey.progress)" class="past-stage">
              <span class="past-stage-head">
                <b>{{ stageOf(survey.progress).label }}</b>까지 진행
                <span class="past-stage-count">
                  {{ stageOf(survey.progress).reached }} / {{ stageOf(survey.progress).total }}
                </span>
              </span>

              <span class="past-bar" aria-hidden="true">
                <i
                  v-for="n in stageOf(survey.progress).total"
                  :key="n"
                  :class="{ on: n <= stageOf(survey.progress).reached }"
                ></i>
              </span>

              <span v-if="stageOf(survey.progress).detail" class="past-stage-detail">
                {{ stageOf(survey.progress).detail }}
              </span>
            </div>

            <button
              type="button"
              class="fill-btn"
              :disabled="moving === survey.surveyId"
              @click="goToStage(survey)"
            >
              {{ moving === survey.surveyId ? '불러오는 중…' : `${nextStepOf(survey.progress).label}부터 이어서 하기` }}
            </button>
          </li>
        </ul>

        <nav v-if="totalPages > 1" class="pager" aria-label="완료한 설문 페이지">
          <button type="button" class="pager-arrow" :disabled="page === 1" @click="goToPage(page - 1)">
            ← 이전
          </button>

          <ul class="pager-nums">
            <li v-for="number in pageNumbers" :key="number">
              <button
                type="button"
                class="pager-num"
                :class="{ on: number === page }"
                :aria-current="number === page ? 'page' : undefined"
                @click="goToPage(number)"
              >
                {{ number }}
              </button>
            </li>
          </ul>

          <button
            type="button"
            class="pager-arrow"
            :disabled="page === totalPages"
            @click="goToPage(page + 1)"
          >
            다음 →
          </button>
        </nav>
      </template>
    </template>
  </section>
</template>

<style scoped>
.sub-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.sub-head.spaced {
  margin-top: 40px;
}

.sub-head h3 {
  margin: 0;
  font-size: 19px;
  font-weight: 700;
  color: #545045;
}

.progress-count {
  flex-shrink: 0;
  font-size: 16px;
  font-weight: 600;
  color: #a27617;
}

.journey {
  padding: 22px 24px 24px;
  border: 1px solid #e4e0d8;
  border-radius: 13px;
  background: #fffcf0;
}

.journey-cond {
  margin: 0 0 18px;
  padding-bottom: 16px;
  border-bottom: 1px solid #e9e6df;
  font-size: 17px;
  font-weight: 600;
  color: #545045;
  word-break: keep-all;
}

/* 단계는 세로로 쌓는다. 가로로 눕히면 좁은 화면에서 글자가 뭉개진다. */
.steps {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.step {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 12px;
  border-radius: 8px;
}

.step-mark {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  border-radius: 15px;
  background: #efeeec;
  color: #918b80;
  font-size: 15px;
  font-weight: 700;
}

.step.done .step-mark {
  background: #ffbb08;
  color: #342e22;
}

/* 다음에 할 일만 배경을 준다. 어디를 눌러야 할지 한눈에 보이게. */
.step.next {
  background: #fffcf0;
  outline: 2px solid #ffb800;
}

.step-body {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 10px;
  min-width: 0;
}

.step-label {
  font-size: 17px;
  font-weight: 600;
  color: #545045;
}

.step:not(.done):not(.next) .step-label {
  color: #918b80;
  font-weight: 500;
}

.step-note {
  font-size: 15px;
  color: #77736b;
}

.survey-list {
  display: grid;
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.survey-card {
  padding: 20px 22px 22px;
  border: 1px solid #e4e0d8;
  border-radius: 13px;
  background: #fff;
}

.survey-date {
  margin: 0 0 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid #e9e6df;
  font-size: 15px;
  font-weight: 600;
  color: #918b80;
}

/* 값만 늘어놓으면 무슨 값인지 알 수 없다. 이름을 붙여 짝으로 읽게 한다. */
.survey-facts {
  display: grid;
  grid-template-columns: 122px 1fr;
  gap: 9px 16px;
  margin: 0;
}

.survey-facts dt {
  font-size: 16px;
  color: #837d73;
  word-break: keep-all;
}

.survey-facts dd {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  color: #545045;
  word-break: keep-all;
}

.survey-facts dd.strong {
  color: #a27617;
  font-size: 18px;
}

.survey-facts dd.picked {
  color: #545045;
  font-weight: 800;
}

.survey-card .fill-btn {
  display: block;
  margin: 18px 0 0 auto;
}

.past-stage {
  display: grid;
  gap: 8px;
  margin-top: 16px;
  padding-top: 15px;
  border-top: 1px solid #e9e6df;
}

.past-stage-head {
  font-size: 16px;
  color: #77736b;
}

.past-stage-head b {
  color: #545045;
  font-weight: 800;
}

.past-stage-count {
  margin-left: 7px;
  color: #a27617;
  font-weight: 700;
}

/* 칸을 나눠 채운다. 이어진 막대보다 "몇 단계 중 몇" 이 눈에 바로 들어온다. */
.past-bar {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 4px;
}

.past-bar i {
  height: 6px;
  border-radius: 3px;
  background: #e9e6df;
}

.past-bar i.on {
  background: #ffbb08;
}

.past-stage-detail {
  font-size: 15px;
  color: #918b80;
  word-break: keep-all;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: 24px;
}

/* 시니어가 쓰는 화면이라 누를 곳을 작게 만들지 않는다. 최소 44px. */
.pager-arrow,
.pager-num {
  min-width: 46px;
  height: 46px;
  padding: 0 14px;
  border: 1px solid #ddd8d0;
  border-radius: 8px;
  background: #fff;
  color: #5a564d;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
}

.pager-arrow:disabled {
  color: #bdb8ae;
  background: #f1efe8;
  cursor: default;
}

.pager-arrow:not(:disabled):hover,
.pager-num:hover {
  border-color: #ffb800;
  color: #a27617;
}

.pager-num.on {
  border-color: #ffbb08;
  background: #ffbb08;
  color: #342e22;
}

.pager-nums {
  display: flex;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.narrow-btn {
  max-width: 320px;
  margin-inline: auto;
}

@media (max-width: 620px) {
  .survey-facts {
    grid-template-columns: 1fr;
    gap: 4px;
  }

  .survey-facts dd {
    margin-bottom: 10px;
  }

  /* 좁은 화면에서는 숫자를 접고 이전·다음만 남긴다. */
  .pager-nums {
    display: none;
  }

  .pager-arrow {
    flex: 1;
  }

  /* 손가락으로 누르는 화면에서는 전폭이 낫다. */
  .survey-card .fill-btn {
    width: 100%;
    margin-left: 0;
  }
}
</style>
