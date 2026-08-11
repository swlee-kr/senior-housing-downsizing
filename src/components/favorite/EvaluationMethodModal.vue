<script setup>
import { computed, ref } from 'vue'

const emit = defineEmits(['close'])
const props = defineProps({
  page: { type: Boolean, default: false },
  /** 이 화면은 관심매물과 매물 상세 두 곳에서 열려 돌아갈 곳이 다르다. */
  backLabel: { type: String, default: '← 관심 매물로 돌아가기' },
  weights: { type: Object, default: () => ({ safetyWeight: 60, convenienceWeight: 20, assetWeight: 20 }) },
})

const weights = computed(() => ({
  safety: Number(props.weights.safetyWeight ?? 60),
  convenience: Number(props.weights.convenienceWeight ?? 20),
  asset: Number(props.weights.assetWeight ?? 20),
}))
const profileLabel = computed(() => ({
  SAFETY_FIRST: '안전 우선형',
  VALUE_STABILITY: '자산 안정형',
  CONVENIENCE_FIRST: '생활 편의형',
  BALANCED: '균형형',
}[props.weights.profileCode] || '맞춤형'))
const categories = computed(() => [
  {
    key: 'safety', title: '주거 안전', weight: weights.value.safety,
    metrics: [
      ['넘어짐 위험', '엘리베이터, 경사', '30%'],
      ['의료', '동네의원, 종합병원, 약국', '30%'],
      ['치안', 'CCTV, 경찰서·지구대, 소방서', '20%'],
      ['재난·침수', '침수, 산사태 위험', '20%'],
    ],
  },
  {
    key: 'convenience', title: '생활 편의', weight: weights.value.convenience,
    metrics: [
      ['장보기·산책', '전통시장, 대형마트, 공원', '40%'],
      ['버스·지하철', '버스정류장, 지하철역', '35%'],
      ['동네 시설', '행정복지센터, 은행, 요양시설', '25%'],
    ],
  },
  {
    key: 'asset', title: '자산 안정', weight: weights.value.asset,
    metrics: [
      ['집값 수준', '기준값과의 매매값 차이율', '50%'],
      ['팔기 쉬운 정도', '하락장 거래건수', '50%'],
    ],
  },
].sort((left, right) => right.weight - left.weight).map((category, index) => ({ ...category, rank: `${index + 1}순위` })))
const tabs = computed(() => categories.value.map(({ key, title, weight }) => ({ key, title, weight })))

/**
 * 연결선이 시작할 위 칸의 좌우 끝을 백분율로 준다.
 * 위 칸은 폭이 같은 3등분이라 가중치가 아니라 자리 순서로 계산한다.
 * 칸 사이 간격(TAB_GAP_PERCENT)도 %라서 그대로 빼면 눈금이 정확히 맞는다.
 */
// 계산식 — 양도세·취득세 계산식과 같은 형태로, 지금 선택한 가중치를 그대로 넣어 보여준다.
const openFormula = ref(false)
const formulaSteps = computed(() => {
  const byWeight = categories.value
  const detail = byWeight.map((category) => {
    const terms = category.metrics
      .map(([label, , percent]) => `${label} × ${percent}`)
      .join(' + ')
    return `${category.title} 점수 = ${terms}`
  })
  const final = byWeight
    .map((category) => `${category.title} × ${category.weight}%`)
    .join(' + ')

  return [
    { title: '1단계 · 세부 항목 점수', lines: ['각 항목 점수 = 갖춘 시설 수 ÷ 항목별 최대 개수 × 100점'] },
    { title: '2단계 · 영역 점수 (항목 가중치 적용)', lines: detail },
    { title: '3단계 · 최종 점수 (페르소나 가중치 적용)', lines: [`최종 점수 = ${final}`] },
  ]
})

/**
 * 하위 항목 막대의 색 농도. 왼쪽에서 오른쪽으로 연하게 -> 진하게 간다.
 * 항목 수가 카테고리마다 다르므로(안전 4, 편의 3, 자산 2) 개수로 나눠 균등하게 벌린다.
 */
const SHADE_MIN = 38
const SHADE_MAX = 100
function shade(index, count) {
  if (count <= 1) return `${SHADE_MAX}%`
  return `${SHADE_MIN + ((SHADE_MAX - SHADE_MIN) * index) / (count - 1)}%`
}

const TAB_GAP_PERCENT = 1
function tabBounds(key) {
  const index = tabs.value.findIndex((tab) => tab.key === key)
  if (index < 0) return { left: 0, right: 100 }

  const count = tabs.value.length
  const width = (100 - TAB_GAP_PERCENT * (count - 1)) / count
  const left = index * (width + TAB_GAP_PERCENT)
  return { left, right: left + width }
}
</script>

<template>
  <div :class="page ? 'evaluation-page' : 'evaluation-backdrop'" @click.self="!page && emit('close')">
    <section class="evaluation-modal" :class="{ 'evaluation-modal--page': page }" aria-labelledby="evaluation-title">
      <header class="evaluation-header">
        <button v-if="page" type="button" class="back-button" @click="emit('close')">{{ backLabel }}</button>
        <h2 id="evaluation-title">평가 방법 상세보기</h2>
        <p>설문에서 선택한 페르소나 가중치와 매물 평가 기준이에요.</p>
      </header>

      <section class="weight-summary">
        <span aria-hidden="true">🏠</span>
        <p><strong>{{ profileLabel }}</strong>을 선택하셨어요. 현재 가중치는 <strong>주거 안전 {{ weights.safety }}% · 생활 편의 {{ weights.convenience }}% · 자산 안정 {{ weights.asset }}%</strong>예요.<br>동일한 매물도 선택한 페르소나에 따라 최종 추천점수가 달라집니다.</p>
      </section>

      <section v-for="category in categories" :key="category.key" class="category" :class="`category--${category.key}`">
        <div class="category-label"><b>{{ category.rank }}</b><strong>{{ category.title }} (전체 비중 {{ category.weight }}%)</strong></div>
        <div class="category-tabs">
          <div v-for="tab in tabs" :key="tab.key" :class="{ active: tab.key === category.key }">{{ tab.title }}<small>{{ tab.weight }}%</small></div>
        </div>
        <!-- 위 칸에서 아래 막대로 벌어지는 사다리꼴 점선. 지금 보고 있는 영역이
             아래에서 어떤 항목들로 나뉘는지 눈으로 잇는다. -->
        <div class="connector" aria-hidden="true">
          <svg viewBox="0 0 100 24" preserveAspectRatio="none">
            <line :x1="tabBounds(category.key).left" y1="0" x2="0" y2="24" />
            <line :x1="tabBounds(category.key).right" y1="0" x2="100" y2="24" />
          </svg>
        </div>
        <div class="metric-bars" :style="{ gridTemplateColumns: `repeat(${category.metrics.length}, 1fr)` }"><div v-for="(_, index) in category.metrics" :key="index" :style="{ '--shade': shade(index, category.metrics.length) }"><span>{{ index + 1 }}</span></div></div>
        <ul class="metric-list"><li v-for="(metric, index) in category.metrics" :key="metric[0]"><span>{{ index + 1 }}</span><div><strong>{{ metric[0] }}</strong><small>{{ metric[1] }}</small></div><em>{{ metric[2] }}</em></li></ul>
      </section>
      <footer>
        <p class="footer-note">모든 세부 점수는 0~100점으로 계산하고, 설문 페르소나의 안전·편리·자산 가중치를 적용해 최종점수를 산정합니다.</p>
        <button type="button" class="formula-toggle" :aria-expanded="openFormula" @click="openFormula = !openFormula">
          {{ openFormula ? '계산식 접기' : '자세한 계산식 보기' }}
        </button>
        <div v-if="openFormula" class="formula-body">
          <div v-for="step in formulaSteps" :key="step.title" class="formula-step">
            <strong>{{ step.title }}</strong>
            <p v-for="line in step.lines" :key="line">{{ line }}</p>
          </div>
        </div>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.evaluation-backdrop { position: fixed; z-index: 60; inset: 0; display: grid; place-items: center; padding: 22px; overflow-y: auto; background: rgba(25, 30, 36, .63); }.evaluation-page { min-height: auto; padding: 0; background: transparent; }.evaluation-modal { width: min(100%, 1020px); max-height: calc(100vh - 44px); overflow-y: auto; padding: 38px 46px 48px; border-radius: 28px; background: #fffcf3; color: #3e3b35; box-shadow: 0 25px 70px rgba(0,0,0,.34); }.evaluation-modal--page { width: 100%; max-height: none; margin: 0; padding: 0; border: 0; border-radius: 0; background: transparent; box-shadow: none; }.evaluation-header { padding-bottom: 18px; border-bottom: 1px solid #e5dfd2; }.back-button { margin: 0 0 20px; padding: 8px 16px; border: 1px solid #ddd; border-radius: 20px; background: transparent; color: #888; font-size: 14px; font-weight: 400; }.evaluation-header h2 { margin: 0; font-size: 26px; font-weight: 700; }.evaluation-header p { margin: 8px 0 0; color: #666; font-size: 15px; }.weight-summary { display: flex; gap: 13px; margin: 20px 0 24px; padding: 16px 20px; border-radius: 12px; background: #fff4d6; line-height: 1.5; }.weight-summary span { font-size: 28px; }.weight-summary p { margin: 0; }.weight-summary strong { color: #a66f13; }/* 좌우를 100px 고정으로 깎으면 넓은 화면에서 가운데만 좁게 남는다.
   화면이 넓어질수록 여백도 같이 늘되 상한을 둬서 본문이 흩어지지 않게 한다. */
.category { padding: 0 clamp(8px, 5vw, 72px) 34px; }.category + .category { padding-top: 34px; border-top: 1px solid #e7e0d4; }.category-label { display: flex; align-items: center; gap: 10px; margin-bottom: 13px; color: var(--theme); }.category-label b { padding: 5px 12px; border-radius: 999px; background: var(--theme); color: #fff; font-size: 13px; }.category-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1%; }.category-tabs div { min-height: 70px; display: grid; place-content: center; justify-items: center; border-radius: 14px; color: #a9a69d; background: #e7e5de; font-size: 16px; font-weight: 700; }.category-tabs div.active { color: #fff; background: var(--theme); }.category-tabs small { margin-top: 3px; font-size: 13px; font-weight: 400; }.connector { height: 24px; margin-top: 10px; }.connector svg { display: block; width: 100%; height: 100%; }.connector line { stroke: var(--theme); stroke-width: 2.5; stroke-dasharray: 4 3; vector-effect: non-scaling-stroke; }.metric-bars { display: grid; margin-top: 10px; overflow: hidden; border-radius: 16px; }.metric-bars div { height: 68px; display: grid; place-items: center; background: color-mix(in srgb, var(--theme) var(--shade, 60%), #fff); }.metric-bars span, .metric-list span { display: grid; place-items: center; border-radius: 50%; background: #fff; color: var(--theme); font-weight: 900; }.metric-bars span { width: 32px; height: 32px; }.metric-list { display: grid; gap: 12px; padding: 24px 0 0; margin: 0; list-style: none; }.metric-list li { display: grid; grid-template-columns: 28px 1fr auto; align-items: center; gap: 10px; }.metric-list span { width: 25px; height: 25px; background: var(--theme); color: #fff; font-size: 13px; }.metric-list strong, .metric-list small { display: block; }.metric-list small { margin-top: 3px; color: #898378; }.metric-list em { color: #8a867c; font-style: normal; font-weight: 700; }.category--safety { --theme: #ce8524; }.category--convenience { --theme: #6d7e3d; }.category--asset { --theme: #1d315b; }.evaluation-modal footer { margin-top: 18px; padding: 18px 20px; border-radius: 11px; background: #f4f0e5; color: #77736b; font-size: 13px; }.footer-note { margin: 0; }.formula-toggle { margin-top: 10px; padding: 0; border: 0; background: none; color: #a66f13; font-size: 13px; font-weight: 600; text-decoration: underline; cursor: pointer; }.formula-body { margin-top: 14px; padding-top: 14px; border-top: 1px solid #e2dccd; display: grid; gap: 16px; }.formula-step strong { display: block; margin-bottom: 6px; color: #5f5b52; font-size: 13px; }.formula-step p { margin: 0 0 4px; padding-left: 10px; border-left: 2px solid #ded7c6; color: #6f6b62; font-size: 13px; line-height: 1.7; word-break: keep-all; }
@media (max-width: 760px) { .evaluation-page { padding: 22px 12px; }.evaluation-modal { padding: 30px 18px; }.category { padding-inline: 8px; }.category-tabs div { min-height: 58px; font-size: 13px; }.metric-list { font-size: 13px; } }
</style>
