<script setup>
import { computed, ref } from "vue";
import { useSurveyStore, formatKRW } from "@/stores/survey";

const survey = useSurveyStore();
const emit = defineEmits(["next", "prev"]);

const tax = computed(() => withSteps(survey.taxResult));
const brokerage = computed(() => withSteps(survey.brokerage));

/** 저장된 설문을 복원해 들어오면 계산식이 없다. 모양만 맞춰 화면이 터지지 않게 한다. */
function withSteps(result) {
  return { amount: 0, steps: [], ...(result || {}), steps: result?.steps ?? [] };
}

const openTax = ref(false);
const openBrokerage = ref(false);

function won(n) {
  return `${Math.floor(n || 0).toLocaleString("ko-KR")}원`;
}

function submit() {
  survey.advanceFromTaxSummary();
  emit("next");
}
</script>

<template>
  <div>
    <h2 class="step-title">
      지금 집을 팔면 {{ formatKRW(survey.netProceeds) }} 정도 받으실 것으로 보여요
    </h2>

    <section class="result-sheet">
      <div class="sheet-row">
        <span class="sheet-label">내집 팔 가격</span>
        <span class="sheet-value">{{ won(survey.expectedSalePrice) }}</span>
      </div>

      <div class="sheet-row">
        <div class="sheet-head">
          <span class="sheet-label">양도세</span>
          <span class="sheet-value is-minus">− {{ won(tax.amount) }}</span>
        </div>
        <p class="sheet-note">26년 5월 9일 바뀐 세법을 적용했어요</p>
        <button
          v-if="tax.steps.length"
          type="button"
          class="calc-toggle"
          :aria-expanded="openTax"
          @click="openTax = !openTax"
        >
          {{ openTax ? "계산식 접기" : "자세한 계산식 보기" }}
        </button>
        <div v-if="openTax && tax.steps.length" class="calc-body">
          <p v-for="(line, i) in tax.steps" :key="i">{{ line }}</p>
        </div>
      </div>

      <div class="sheet-row">
        <div class="sheet-head">
          <span class="sheet-label">주택 매매 중개수수료</span>
          <span class="sheet-value is-minus">− 최대 {{ won(brokerage.amount) }}</span>
        </div>
        <button
          v-if="brokerage.steps.length"
          type="button"
          class="calc-toggle"
          :aria-expanded="openBrokerage"
          @click="openBrokerage = !openBrokerage"
        >
          {{ openBrokerage ? "계산식 접기" : "자세한 계산식 보기" }}
        </button>
        <div v-if="openBrokerage && brokerage.steps.length" class="calc-body">
          <p v-for="(line, i) in brokerage.steps" :key="i">{{ line }}</p>
        </div>
      </div>

      <div class="sheet-row sheet-row--total">
        <span class="sheet-label">내집 팔고 남는 돈</span>
        <span class="sheet-value">{{ won(survey.netProceeds) }}</span>
      </div>
    </section>

    <div class="btn-row">
      <button type="button" class="secondary-btn" @click="emit('prev')">
        이전
      </button>
      <button type="button" class="primary-btn" @click="submit">다음</button>
    </div>
  </div>
</template>
