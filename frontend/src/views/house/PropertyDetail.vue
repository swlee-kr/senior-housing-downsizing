<template>
  <div class="property-detail">
    <AppHeader/>

    <SurveySearchingOverlay
      v-if="searching"
      :progress="searchPct"
      icon="🏠"
      eyebrow="곧 보여드릴게요"
      :messages="LOADING_MESSAGES"
    />

    <div class="content" v-if="loading"></div>

    <div class="content" v-else-if="error">
        <p>{{ error }}</p>
        <button class="back-btn" @click="router.push('/recommend')">
        ← 추천주택 단계로 돌아가기
      </button>
    </div>

    <div class="content" v-else-if="property">
      <button class="back-btn" @click="router.push('/recommend')">
        ← 추천주택 단계로 돌아가기
      </button>

      <div class="header-row">
        <div class="address-info">
          <h2>{{ property.name }}</h2>
          <p class="sub-address">{{ property.address }}</p>
          <div class="tags">
            <span class="tag">{{ property.buildYear }}.{{ property.buildMonth }}준공 · {{ property.buildingAge }}년차</span>
            <span class="tag">{{ property.floors }}층 · {{ property.buildingCount }}개동</span>
            <span class="tag">총 {{ property.householdCount }}세대</span>
            <span class="tag">{{ property.pyeong }}평</span>
          </div>
        </div>
        <button class="eval-link" type="button" @click="openEvaluationMethod">평가 방법 상세보기 →</button>
      </div>

      <div class="ai-summary">
        <p class="ai-title">✦ AI 요약</p>

        <template v-if="summary">
          <p class="ai-fit">{{ summary.fit }}</p>

          <ul v-if="summary.strengths.length" class="ai-list">
            <li v-for="(line, i) in summary.strengths" :key="i">{{ line }}</li>
          </ul>

          <p v-if="summary.caution" class="ai-caution">
            <span class="ai-label">살펴볼 점</span>{{ summary.caution }}
          </p>
          <p v-if="summary.checkOnSite" class="ai-check">
            <span class="ai-label">직접 확인</span>{{ summary.checkOnSite }}
          </p>
        </template>

        <p v-else class="ai-fit">{{ property.aiSummary }}</p>
      </div>

      <div class="evaluation-sections">
        <!-- 3개 카드 컴포넌트 자리 -->
         <EvaluationSection
         title="주거안전"
         :grade="property.evaluation.safety.grade"
         :items="property.evaluation.safety.items"
         :details="property.evaluation.safety.details"
         />
         <EvaluationSection
         title="생활 편의"
         :grade="property.evaluation.convenience.grade"
         :items="property.evaluation.convenience.items"
         :details="property.evaluation.convenience.details"
         />
         <EvaluationSection
         title="자산 안정"
         :grade="property.evaluation.asset.grade"
         :items="property.evaluation.asset.items"
         :details="property.evaluation.asset.details"
         />
      </div>
    </div>
  </div>
</template>

<script setup>
import AppHeader from '@/components/common/AppHeader.vue';
import { useRoute, useRouter } from 'vue-router';
import { fetchPropertyDetail } from '@/api/propertyDetailApi';
import { onMounted, watch, ref } from 'vue';
import EvaluationSection from '@/components/house/EvaluationSection.vue';
import SurveySearchingOverlay from '@/components/survey/SurveySearchingOverlay.vue';
import { computed, onBeforeUnmount } from 'vue';

const router = useRouter();

const route = useRoute();

const property = ref(null);

/**
 * AI 요약은 JSON 문자열로 온다. 파싱에 실패하면 null 이고, 그때는
 * 서버가 내려준 고정 문구를 그대로 한 줄로 보여준다.
 */
const summary = computed(() => {
  const raw = property.value?.aiSummary;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      fit: parsed.fit ?? '',
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
      caution: parsed.caution ?? '',
      checkOnSite: parsed.checkOnSite ?? '',
    };
  } catch {
    return null;
  }
});
const loading = ref(true);
const error = ref(null);

// AI 요약을 처음 만드는 매물은 응답이 3초쯤 걸린다. 그동안 빈 화면을 두지 않고
// 설문에서 쓰던 로딩 카드를 그대로 보여준다. 다만 저장된 요약이 있으면 0.1초도
// 안 걸리므로, 바로 띄우면 화면이 깜빡인다. 그래서 SHOW_AFTER_MS 만큼 늦게 띄우고
// 그 안에 끝나면 아예 보여주지 않는다.
const LOADING_MESSAGES = [
  '이 집의 점수를 살펴보고 있어요',
  '주변 시설을 하나씩 세어보는 중이에요',
  '고르신 기준에 맞춰 정리하고 있어요',
  '다 정리했어요!',
];
const SHOW_AFTER_MS = 300;
const STAGE_MS = 700;
const FINISH_HOLD_MS = 400;

const searching = ref(false);
const searchPct = ref(0);
let showTimer;
let stageTimer;
let finishTimer;

function startSearching() {
    stopTimers();
    searchPct.value = 0;
    showTimer = setTimeout(() => {
        searching.value = true;
        const stages = [25, 50, 75];
        let next = 0;
        stageTimer = setInterval(() => {
            if (next < stages.length) searchPct.value = stages[next++];
            else clearInterval(stageTimer);
        }, STAGE_MS);
    }, SHOW_AFTER_MS);
}

function finishSearching() {
    clearTimeout(showTimer);
    clearInterval(stageTimer);
    if (!searching.value) return;
    searchPct.value = 100;
    finishTimer = setTimeout(() => {
        searching.value = false;
    }, FINISH_HOLD_MS);
}

function stopTimers() {
    clearTimeout(showTimer);
    clearInterval(stageTimer);
    clearTimeout(finishTimer);
}

/**
 * 평가 방법 화면은 관심매물에서도 열린다. 닫을 때 관심매물로 가버리지 않도록
 * 지금 보고 있는 매물 주소를 함께 넘긴다.
 */
function openEvaluationMethod() {
    router.push({ path: '/evaluation-method', query: { from: route.fullPath } });
}

async function loadProperty(homeId) {
    loading.value = true;
    error.value = null;
    startSearching();
    try {
        property.value = await fetchPropertyDetail(homeId);
    } catch (e) {
        const status = e.response?.status
        if (status === 400 || status === 401 || status === 403 || status >= 500) {
            await router.push(`/error/${status >= 500 ? 500 : status}`)
            return
        }
        if (!e.response) {
            await router.push('/error/network')
            return
        }
        error.value = e.message;
    } finally {
        loading.value = false;
        finishSearching();
    }
}

onMounted(() => {
    loadProperty(route.params.homeId);
});

onBeforeUnmount(() => {
    stopTimers();
});

// 같은 화면에서 homeId만 바뀌는 경우 (예 : 비교 화면에서 상세로 다시 이동) 대비
watch(() => route.params.homeId, (newId) => {
    if(newId) loadProperty(newId);
});
</script>

<style scoped>
.property-detail {
  min-height: 100vh;
  background: #fafafa;
}

.content {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 40px;
}

.back-btn {
  background: none;
  border: 1px solid #ddd;
  border-radius: 20px;
  color: #888;
  font-size: 14px;
  cursor: pointer;
  padding: 8px 16px;
  margin-bottom: 20px;
}

.header-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20px;
}

.address-info h2 {
  margin: 0 0 4px;
  font-size: 26px;
  font-weight: 700;
}

.sub-address {
  color: #666;
  font-size: 15px;
  margin: 0 0 12px;
}

.tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.tag {
  font-size: 14px;
  color: #666;
  background: #f0f0f0;
  padding: 4px 10px;
  border-radius: 12px;
}

.eval-link {
  background: none;
  border: none;
  color: #545045;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.ai-summary {
  background: #fff4d6;
  border-radius: 12px;
  padding: 16px 20px;
  margin-bottom: 24px;
  font-size: 16px;
}

.evaluation-sections {
  display: flex;
  gap: 16px;
}

.ai-title {
  margin: 0 0 10px;
  font-weight: 800;
}
.ai-fit {
  margin: 0;
  font-size: 17px;
  line-height: 1.55;
  word-break: keep-all;
}
.ai-list {
  margin: 10px 0 0;
  padding-left: 20px;
  line-height: 1.6;
  word-break: keep-all;
}
.ai-caution,
.ai-check {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 12px 0 0;
  line-height: 1.55;
  word-break: keep-all;
}
/* 살펴볼 점과 직접 확인은 성격이 달라 라벨로 구분한다. */
.ai-label {
  flex-shrink: 0;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.06);
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
}

/*
 * 좁은 화면 보정.
 * 안전·편의·자산 세 칸이 가로로 붙어 있어 모바일에서 한 칸이 100px 남짓이 된다.
 * 별점과 항목 이름이 서로를 밀어 글자가 한 자씩 세로로 쌓인다.
 */
@media (max-width: 900px) {
  .content {
    padding: 20px 16px 40px;
  }

  .evaluation-sections {
    flex-direction: column;
  }

  /* 단지 이름과 "평가 방법 상세보기" 가 한 줄에 안 들어간다. */
  .header-row {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }

  .eval-link {
    align-self: flex-start;
  }

  h2 {
    word-break: keep-all;
  }
}

@media (max-width: 560px) {
  /* 라벨과 값을 붙여 두면 "직접 확인" 뒤 문장이 눌린다. */
  .ai-check,
  .ai-caution {
    flex-direction: column;
    gap: 4px;
  }

  .ai-label {
    align-self: flex-start;
  }
}
</style>