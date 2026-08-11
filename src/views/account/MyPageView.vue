<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '@/components/common/AppHeader.vue'
import { authStore } from '@/stores/authStore.js'
import { SERVICE_FLOW, FLOW_TOTAL } from '@/constants/flow'
import surveyApi from '@/api/survey'
import { getFavoriteProperties } from '@/api/favoriteApi'
import { fetchFavoriteProducts } from '@/api/financeApi'

const router = useRouter()

const user = computed(() => authStore.state.user ?? {})
const displayName = computed(() => user.value.name || user.value.userName || '회원')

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

/**
 * 같은 설문을 여러 번 고치면 이력이 여러 줄 쌓인다.
 * 설문 하나당 가장 최근 모습만 남긴다.
 */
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
      profile: PROFILE_LABEL[snapshot.profileCode] ?? null,
      regions: Array.isArray(snapshot.desiredRegions) ? snapshot.desiredRegions : [],
      area: min && max ? `${min}~${max}평` : null,
      budget: formatMoney(snapshot.maxPurchaseBudgetAmount),
    }
  })
})

/** 가장 최근 설문이 지금 진행 중인 여정이다. */
const current = computed(() => surveys.value[0] ?? null)
const pastSurveys = computed(() => surveys.value.slice(1))

const pickedCount = computed(
  () => favorites.value.filter((item) => item.selected === 'Y' || item.selected === true).length,
)

/**
 * 각 단계를 마쳤는지는 짐작하지 않고 남아 있는 자취로 판단한다.
 * 매물 추천만은 따로 볼 자취가 없다 — 설문을 마치면 그때 추천이 만들어지므로
 * 설문 완료를 곧 추천 완료로 본다.
 */
const flow = computed(() => {
  const done = {
    survey: Boolean(current.value),
    recommend: Boolean(current.value),
    favorite: pickedCount.value > 0,
    finance: products.value.length > 0,
    result: false,
  }
  done.result = done.favorite && done.finance

  const note = {
    survey: current.value?.date ?? '',
    recommend: done.recommend ? '받았어요' : '',
    favorite: favorites.value.length
      ? `${favorites.value.length}곳 담음${pickedCount.value ? ` · ${pickedCount.value}곳 선택` : ''}`
      : '',
    finance: products.value.length ? `${products.value.length}개 담음` : '',
    result: done.result ? '볼 수 있어요' : '',
  }

  return SERVICE_FLOW.map((step) => ({
    ...step,
    done: done[step.key],
    note: note[step.key],
  }))
})

const doneCount = computed(() => flow.value.filter((step) => step.done).length)

/** 아직 마치지 않은 첫 단계. 여기로 보내면 사용자가 길을 고민하지 않는다. */
const nextStep = computed(() => flow.value.find((step) => !step.done) ?? null)

/** 설문이 쌓이면 화면이 한없이 길어진다. 한 번에 다섯 개만 보여준다. */
const PAGE_SIZE = 5
const page = ref(1)

const totalPages = computed(() =>
  Math.max(1, Math.ceil(pastSurveys.value.length / PAGE_SIZE)),
)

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

/** 한 곳이 실패해도 나머지 칸은 채운다. 마이페이지는 모아 보는 화면이다. */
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
  <div class="mypage">
    <AppHeader />

    <main class="content">
      <header class="page-head">
        <div>
          <h1 class="page-title">마이페이지</h1>
          <p class="page-user">
            {{ displayName }} 님<span v-if="user.email"> · {{ user.email }}</span>
          </p>
        </div>
        <button type="button" class="line-btn" @click="router.push('/me/edit')">
          내 정보 수정
        </button>
      </header>

      <p v-if="loading" class="muted">불러오는 중이에요…</p>

      <section v-else-if="!current" class="block">
        <div class="empty">
          <p class="empty-title">아직 시작하지 않으셨어요</p>
          <p class="muted">
            설문에 답하시면 조건에 맞는 집과 어울리는 금융상품까지<br />
            차례대로 찾아드려요.
          </p>
          <button type="button" class="fill-btn wide" @click="router.push('/survey')">
            설문 시작하기
          </button>
        </div>
      </section>

      <template v-else>
        <section class="block">
          <div class="block-head">
            <h2>진행 중인 여정</h2>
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
                <span class="step-mark" aria-hidden="true">{{ step.done ? '✓' : index + 1 }}</span>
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
              {{ nextStep.label }}부터 이어서 하기 →
            </button>
            <button v-else type="button" class="fill-btn wide" @click="router.push('/summary')">
              요약 보고서 보기 →
            </button>
          </div>
        </section>

        <section class="block">
          <div class="block-head">
            <h2>지난 설문</h2>
            <button type="button" class="text-btn" @click="router.push('/survey')">
              새 설문 하기 →
            </button>
          </div>

          <p v-if="!pastSurveys.length" class="muted">
            지난 설문이 없어요. 조건을 바꿔 다시 하시면 여기에 쌓여요.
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
                </dl>

                <button
                  type="button"
                  class="fill-btn"
                  @click="router.push(`/survey/${survey.surveyId}?mode=resume`)"
                >
                  이 조건으로 다시 보기
                </button>
              </li>
            </ul>

            <nav v-if="totalPages > 1" class="pager" aria-label="지난 설문 페이지">
              <button
                type="button"
                class="pager-arrow"
                :disabled="page === 1"
                @click="goToPage(page - 1)"
              >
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
        </section>
      </template>
    </main>
  </div>
</template>

<style scoped>
.mypage {
  min-height: 100vh;
  background: #f7f5f0;
}

.content {
  max-width: 760px;
  margin: 0 auto;
  padding: 40px 24px 80px;
}

/* 사용자 정보는 카드로 감싸지 않는다. 페이지의 머리말이지 항목이 아니다. */
.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding-bottom: 22px;
  margin-bottom: 38px;
  border-bottom: 2px solid #e5e0d4;
}

.page-title {
  margin: 0;
  font-size: 32px;
  font-weight: 700;
  color: #1a1a1a;
}

.page-user {
  margin: 8px 0 0;
  font-size: 18px;
  color: #6b6660;
  word-break: keep-all;
}

.block + .block {
  margin-top: 46px;
}

.block-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.block-head h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: #1a1a1a;
}

/* 버튼은 셋 다 무게가 달라야 한다.
   fill(주된 행동) > line(가끔 쓰는 설정) > text(부차적 이동) */
.fill-btn {
  display: block;
  margin: 18px 0 0 auto;
  padding: 12px 22px;
  border: 0;
  border-radius: 12px;
  background: #f0b400;
  color: #3d2f00;
  font-size: 17px;
  font-weight: 700;
  cursor: pointer;
}

.fill-btn:hover {
  background: #dca400;
}

.line-btn {
  flex-shrink: 0;
  padding: 11px 20px;
  border: 1px solid #cdc6b8;
  border-radius: 10px;
  background: #fff;
  color: #4a453e;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
}

.line-btn:hover {
  border-color: #b8930a;
  color: #8a6d05;
}

.text-btn {
  flex-shrink: 0;
  padding: 4px 0;
  border: 0;
  background: none;
  color: #8a6d05;
  font-size: 17px;
  font-weight: 600;
  cursor: pointer;
}

.text-btn:hover {
  text-decoration: underline;
}

.muted {
  margin: 0;
  color: #6b6660;
  font-size: 18px;
  line-height: 1.7;
  word-break: keep-all;
}

.empty {
  padding: 40px 24px;
  border: 1px dashed #d5cebe;
  border-radius: 16px;
  background: #fffdf7;
  text-align: center;
}

.survey-list {
  display: grid;
  gap: 18px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 설문 하나가 상자 하나. 상자 안에 상자를 또 두지 않는다. */
.survey-card {
  padding: 20px 24px 22px;
  border: 1px solid #e5e0d4;
  border-radius: 16px;
  background: #fff;
}

.survey-date {
  margin: 0 0 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f0ece2;
  font-size: 16px;
  font-weight: 600;
  color: #8a857d;
}

/* 값만 늘어놓으면 무슨 값인지 알 수 없다. 이름을 붙여 짝으로 읽게 한다. */
.survey-facts {
  display: grid;
  grid-template-columns: 122px 1fr;
  gap: 9px 16px;
  margin: 0;
}

.survey-facts dt {
  font-size: 17px;
  color: #837d73;
  word-break: keep-all;
}

.survey-facts dd {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #1a1a1a;
  word-break: keep-all;
}

.survey-facts dd.strong {
  color: #8a6d05;
  font-size: 19px;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: 26px;
}

/* 시니어가 쓰는 화면이라 누를 곳을 작게 만들지 않는다. 최소 44px. */
.pager-arrow,
.pager-num {
  min-width: 46px;
  height: 46px;
  padding: 0 14px;
  border: 1px solid #ddd6c8;
  border-radius: 10px;
  background: #fff;
  color: #4a453e;
  font-size: 17px;
  font-weight: 600;
  cursor: pointer;
}

.pager-arrow:disabled {
  color: #bdb8ae;
  background: #f2efe8;
  cursor: default;
}

.pager-arrow:not(:disabled):hover,
.pager-num:hover {
  border-color: #b8930a;
  color: #8a6d05;
}

.pager-num.on {
  border-color: #f0b400;
  background: #f0b400;
  color: #3d2f00;
}

.pager-nums {
  display: flex;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.progress-count {
  flex-shrink: 0;
  font-size: 17px;
  font-weight: 600;
  color: #8a6d05;
}

.journey {
  padding: 24px 26px 26px;
  border: 1px solid #e5e0d4;
  border-radius: 16px;
  background: #fff;
}

.journey-cond {
  margin: 0 0 20px;
  padding-bottom: 18px;
  border-bottom: 1px solid #f0ece2;
  font-size: 18px;
  font-weight: 600;
  color: #1a1a1a;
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
  padding: 11px 12px;
  border-radius: 10px;
}

.step-mark {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: 16px;
  background: #ece8de;
  color: #8a857d;
  font-size: 16px;
  font-weight: 700;
}

.step.done .step-mark {
  background: #f0b400;
  color: #3d2f00;
}

/* 다음에 할 일만 배경을 준다. 어디를 눌러야 할지 한눈에 보이게. */
.step.next {
  background: #fffaea;
  outline: 2px solid #f5d987;
}

.step-body {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 10px;
  min-width: 0;
}

.step-label {
  font-size: 18px;
  font-weight: 600;
  color: #1a1a1a;
}

.step:not(.done):not(.next) .step-label {
  color: #8a857d;
  font-weight: 500;
}

.step-note {
  font-size: 16px;
  color: #6b6660;
}

.fill-btn.wide {
  width: 100%;
  margin: 22px 0 0;
  padding: 16px 20px;
  font-size: 18px;
}

.empty {
  padding: 44px 28px;
  border: 1px dashed #d5cebe;
  border-radius: 16px;
  background: #fffdf7;
  text-align: center;
}

.empty-title {
  margin: 0 0 10px;
  font-size: 21px;
  font-weight: 700;
  color: #1a1a1a;
}

.empty .fill-btn.wide {
  max-width: 320px;
  margin: 24px auto 0;
}







@media (max-width: 620px) {
  .content {
    padding: 28px 16px 56px;
  }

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

  .fill-btn {
    width: 100%;
    margin-left: 0;
  }
}
</style>
