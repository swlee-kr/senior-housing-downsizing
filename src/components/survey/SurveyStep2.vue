<script setup>
import { computed, ref } from "vue";
import { useSurveyStore } from "@/stores/survey";
import { validateHoldingPeriod } from "@/utils/surveyValidation";
import {
  REGULATED_AREAS,
  TAX_DISCLAIMER,
  YEAR_OPTIONS,
} from "@/constants/regions";

const survey = useSurveyStore();
const emit = defineEmits(["next", "prev"]);

const holdingYears = ref(survey.holdingYears);
const residenceYears = ref(survey.residenceYears);
const isRegulatedArea = ref(survey.isRegulatedArea);
const submitted = ref(false);

const errors = computed(() =>
  validateHoldingPeriod({
    holdingYears: holdingYears.value,
    residenceYears: residenceYears.value,
    isRegulatedArea: isRegulatedArea.value,
  }),
);
const isValid = computed(() => Object.keys(errors.value).length === 0);

function shownError(field) {
  return submitted.value ? errors.value[field] || "" : "";
}

function toYears(event) {
  const raw = event.target.value;
  return raw === "" ? null : Number(raw);
}

function toRegulated(event) {
  const raw = event.target.value;
  return raw === "" ? null : raw === "true";
}

function submit() {
  submitted.value = true;
  if (!isValid.value) return;
  survey.saveHoldingPeriod({
    holdingYears: holdingYears.value,
    residenceYears: residenceYears.value,
    isRegulatedArea: isRegulatedArea.value,
  });
  emit("next");
}
</script>

<template>
  <div>
    <p class="info-banner">
      1세대 1주택 비과세·양도소득세 계산을 위해 필요한 정보예요
    </p>

    <h2 class="step-title">내집에 대해서 좀더 알려주세요</h2>

    <div class="field-pair">
      <div class="field-block">
        <label for="survey-holding-years" class="form-label survey-label">
          보유기간
        </label>
        <select
          id="survey-holding-years"
          class="form-select survey-select"
          :class="{ 'is-invalid': !!shownError('holdingYears') }"
          :value="holdingYears === null ? '' : String(holdingYears)"
          @change="holdingYears = toYears($event)"
        >
          <option value="">선택해주세요</option>
          <option v-for="o in YEAR_OPTIONS" :key="o.value" :value="o.value">
            {{ o.label }}
          </option>
        </select>
        <div v-if="shownError('holdingYears')" class="invalid-feedback d-block">
          {{ shownError("holdingYears") }}
        </div>
      </div>

      <div class="field-block">
        <label for="survey-residence-years" class="form-label survey-label">
          거주기간
        </label>
        <select
          id="survey-residence-years"
          class="form-select survey-select"
          :class="{ 'is-invalid': !!shownError('residenceYears') }"
          :value="residenceYears === null ? '' : String(residenceYears)"
          @change="residenceYears = toYears($event)"
        >
          <option value="">선택해주세요</option>
          <option v-for="o in YEAR_OPTIONS" :key="o.value" :value="o.value">
            {{ o.label }}
          </option>
        </select>
        <div v-if="shownError('residenceYears')" class="invalid-feedback d-block">
          {{ shownError("residenceYears") }}
        </div>
      </div>
    </div>

    <div class="field-block field-block--last">
      <span class="form-label survey-label" id="survey-regulated-area-label">
        조정대상지역 주택인가요?
      </span>
      <div
        class="toggle-pair"
        role="group"
        aria-labelledby="survey-regulated-area-label"
      >
        <button
          id="survey-regulated-area"
          type="button"
          class="toggle-opt"
          :class="{ on: isRegulatedArea === false }"
          :aria-pressed="isRegulatedArea === false"
          @click="isRegulatedArea = false"
        >
          아니요
        </button>
        <button
          type="button"
          class="toggle-opt"
          :class="{ on: isRegulatedArea === true }"
          :aria-pressed="isRegulatedArea === true"
          @click="isRegulatedArea = true"
        >
          예
        </button>
      </div>
      <div
        v-if="shownError('isRegulatedArea')"
        class="invalid-feedback d-block"
      >
        {{ shownError("isRegulatedArea") }}
      </div>
    </div>

    <div class="survey-notes">
      <div class="footnote">
        <strong>조정대상지역</strong>
        <div v-for="line in REGULATED_AREAS" :key="line">{{ line }}</div>
      </div>

      <div class="disclaimer">
        <p v-for="line in TAX_DISCLAIMER" :key="line">{{ line }}</p>
      </div>
    </div>

    <div class="btn-row">
      <button type="button" class="secondary-btn" @click="emit('prev')">
        이전
      </button>
      <button
        type="button"
        class="primary-btn"
        :disabled="submitted && !isValid"
        @click="submit"
      >
        다음
      </button>
    </div>
  </div>
</template>
