<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '@/components/common/AppHeader.vue'
import { authStore } from '@/stores/authStore.js'
import surveyApi from '@/api/survey'
import { getFavoriteProperties } from '@/api/favoriteApi'
import { fetchFavoriteProducts } from '@/api/financeApi'

const router = useRouter()

const user = computed(() => authStore.state.user ?? {})
const displayName = computed(() => user.value.name || user.value.userName || '회원')

const histories = ref([])
const propertyCount = ref(null)
const productCount = ref(null)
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

/** 85.0 ㎡ → 25평. 소수점은 버린다. */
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
 * 마이페이지에서는 설문 하나당 가장 최근 모습만 보여준다.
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

/** 한 곳이 실패해도 나머지 칸은 채운다. 마이페이지는 모아 보는 화면이다. */
onMounted(async () => {
  const [historyResult, propertyResult, productResult] = await Promise.allSettled([
    surveyApi.histories(),
    getFavoriteProperties(),
    fetchFavoriteProducts(),
  ])
  if (historyResult.status === 'fulfilled' && Array.isArray(historyResult.value)) {
    histories.value = historyResult.value
  }
  if (propertyResult.status === 'fulfilled') {
    propertyCount.value = countOf(propertyResult.value)
  }
  if (productResult.status === 'fulfilled') {
    productCount.value = countOf(productResult.value)
  }
  loading.value = false
})

function countOf(payload) {
  if (Array.isArray(payload)) return payload.length
  if (Array.isArray(payload?.data)) return payload.data.length
  if (Array.isArray(payload?.items)) return payload.items.length
  return null
}

function countText(value) {
  return value === null ? '' : `${value}개`
}
</script>

<template>
  <div class="mypage">
    <AppHeader />

    <main class="content">
      <h1 class="page-title">마이페이지</h1>

      <section class="card profile-card">
        <div class="profile-text">
          <p class="profile-name">{{ displayName }} 님</p>
          <p v-if="user.email" class="profile-email">{{ user.email }}</p>
        </div>
        <button type="button" class="ghost-btn" @click="router.push('/me/edit')">
          내 정보 수정
        </button>
      </section>

      <section class="card">
        <div class="card-head">
          <h2>내가 한 설문</h2>
          <button type="button" class="ghost-btn" @click="router.push('/survey')">
            새로 하기
          </button>
        </div>

        <p v-if="loading" class="muted">불러오는 중이에요…</p>

        <p v-else-if="!surveys.length" class="muted">
          아직 마친 설문이 없어요. 설문을 하시면 조건에 맞는 집을 찾아드려요.
        </p>

        <ul v-else class="survey-list">
          <li v-for="survey in surveys" :key="survey.surveyId" class="survey-row">
            <div class="survey-main">
              <p class="survey-date">{{ survey.date }}</p>
              <p class="survey-detail">
                <span v-if="survey.regions.length">{{ survey.regions.join(', ') }}</span>
                <span v-if="survey.area">{{ survey.area }}</span>
                <span v-if="survey.profile">{{ survey.profile }} 중심</span>
              </p>
              <p v-if="survey.budget" class="survey-budget">
                집 살 수 있는 돈 {{ survey.budget }}
              </p>
            </div>
            <button
              type="button"
              class="ghost-btn"
              @click="router.push(`/survey/${survey.surveyId}?mode=resume`)"
            >
              다시 보기
            </button>
          </li>
        </ul>
      </section>

      <section class="card-grid">
        <button type="button" class="card shortcut" @click="router.push('/favorite-home')">
          <span class="shortcut-icon" aria-hidden="true">🏠</span>
          <span class="shortcut-body">
            <span class="shortcut-title">담아둔 매물</span>
            <span class="shortcut-count">{{ countText(propertyCount) }}</span>
          </span>
          <span class="shortcut-arrow" aria-hidden="true">→</span>
        </button>

        <button
          type="button"
          class="card shortcut"
          @click="router.push('/recommendation/favorites')"
        >
          <span class="shortcut-icon" aria-hidden="true">💰</span>
          <span class="shortcut-body">
            <span class="shortcut-title">담아둔 금융상품</span>
            <span class="shortcut-count">{{ countText(productCount) }}</span>
          </span>
          <span class="shortcut-arrow" aria-hidden="true">→</span>
        </button>
      </section>
    </main>
  </div>
</template>

<style scoped>
.mypage {
  min-height: 100vh;
  background: #fafafa;
}

.content {
  max-width: 880px;
  margin: 0 auto;
  padding: 32px 24px 64px;
}

.page-title {
  margin: 0 0 24px;
  font-size: 30px;
  font-weight: 700;
  color: #1a1a1a;
  word-break: keep-all;
}

.card {
  padding: 26px 28px;
  margin-bottom: 18px;
  border: 1px solid #e8e4da;
  border-radius: 18px;
  background: #fff;
}

.profile-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.profile-name {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  color: #1a1a1a;
}

.profile-email {
  margin: 6px 0 0;
  font-size: 16px;
  color: #6b6660;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.card-head h2 {
  margin: 0;
  font-size: 21px;
  font-weight: 700;
  color: #1a1a1a;
}

.ghost-btn {
  flex-shrink: 0;
  padding: 11px 20px;
  border: 1px solid #d8d2c6;
  border-radius: 24px;
  background: #fff;
  color: #4a453e;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
}

.ghost-btn:hover {
  border-color: #b8930a;
  color: #8a6d05;
}

.muted {
  margin: 0;
  color: #6b6660;
  font-size: 17px;
  line-height: 1.6;
  word-break: keep-all;
}

.survey-list {
  display: grid;
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.survey-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 20px;
  border-radius: 14px;
  background: #faf8f2;
}

.survey-main {
  min-width: 0;
}

.survey-date {
  margin: 0;
  font-size: 15px;
  color: #8a857d;
}

.survey-detail {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin: 5px 0 0;
  font-size: 18px;
  font-weight: 600;
  color: #1a1a1a;
  word-break: keep-all;
}

.survey-budget {
  margin: 6px 0 0;
  font-size: 16px;
  color: #6b6660;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 18px;
}

.shortcut {
  display: flex;
  align-items: center;
  gap: 16px;
  margin: 0;
  text-align: left;
  cursor: pointer;
}

.shortcut:hover {
  border-color: #b8930a;
}

.shortcut-icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  border-radius: 26px;
  background: #fdf6df;
  font-size: 24px;
}

.shortcut-body {
  display: grid;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.shortcut-title {
  font-size: 19px;
  font-weight: 700;
  color: #1a1a1a;
}

.shortcut-count {
  font-size: 16px;
  color: #6b6660;
}

.shortcut-arrow {
  flex-shrink: 0;
  font-size: 20px;
  color: #8a857d;
}

@media (max-width: 640px) {
  .content {
    padding: 22px 16px 44px;
  }

  .survey-row {
    flex-direction: column;
    align-items: stretch;
  }

  .survey-row .ghost-btn {
    width: 100%;
  }
}
</style>
