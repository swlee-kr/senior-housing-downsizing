<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppHeader from '@/components/common/AppHeader.vue'
import EvaluationMethodModal from '@/components/favorite/EvaluationMethodModal.vue'
import { getFavoriteEvaluation } from '@/api/favoriteApi'
import { fetchPropertyDetail } from '@/api/propertyDetailApi'

const route = useRoute()
const router = useRouter()
const weights = ref({ safetyWeight: 60, convenienceWeight: 20, assetWeight: 20 })

// 어떤 매물을 보다가 들어왔는지. 있으면 그 매물의 실제 점수로 계산식을 보여주고,
// 없으면(관심매물 목록 등에서 바로 들어온 경우) 평가 방법만 설명한다.
const evaluation = ref(null)
const propertyName = ref('')

onMounted(async () => {
  try {
    weights.value = await getFavoriteEvaluation()
  } catch {
    // 설문이 없을 때는 기본 가중치로 안내한다.
  }

  const houseId = route.query.houseId
  if (!houseId) return
  try {
    const property = await fetchPropertyDetail(houseId)
    evaluation.value = property?.evaluation ?? null
    propertyName.value = property?.name ?? ''
  } catch {
    // 매물을 못 불러오면 점수 없이 평가 방법만 보여준다.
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
        :evaluation="evaluation"
        :property-name="propertyName"
        @close="router.back()"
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
