<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppHeader from '@/components/common/AppHeader.vue'
import EvaluationMethodModal from '@/components/favorite/EvaluationMethodModal.vue'
import { getFavoriteEvaluation } from '@/api/favoriteApi'

const router = useRouter()
const route = useRoute()

/**
 * 관심매물과 매물 상세 두 곳에서 열린다. 열어준 화면으로 되돌아간다.
 * from 은 주소창으로도 들어올 수 있어 내부 경로만 받는다.
 * (//evil.com 같은 값은 브라우저가 외부 주소로 읽는다.)
 */
const backTo = computed(() => {
  const from = route.query.from
  const isInternalPath = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')
  return isInternalPath ? from : '/favorite-home'
})

const backLabel = computed(() =>
  backTo.value.startsWith('/recommend/')
    ? '← 매물 상세로 돌아가기'
    : '← 관심 매물로 돌아가기',
)

const weights = ref({ safetyWeight: 60, convenienceWeight: 20, assetWeight: 20 })

onMounted(async () => {
  try {
    weights.value = await getFavoriteEvaluation()
  } catch {
    // 설문이 없을 때는 기본 가중치로 안내한다.
  }
})
</script>

<template>
  <div class="property-detail">
    <AppHeader />
    <main class="content">
      <EvaluationMethodModal
        page
        :weights="weights"
        :back-label="backLabel"
        @close="router.push(backTo)"
      />
    </main>
  </div>
</template>

<style scoped>
.property-detail {
  min-height: 100vh;
  background: #fafafa;
}

.content {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 40px 56px;
}

@media (max-width: 760px) {
  .content {
    padding: 18px 16px 36px;
  }
}
</style>
