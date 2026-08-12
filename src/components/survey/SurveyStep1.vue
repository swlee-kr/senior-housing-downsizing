<script setup>
import { computed, ref } from "vue";
import { useSurveyStore } from "@/stores/survey";
import { validateSalePrice } from "@/utils/surveyValidation";
import {
  REGULATED_AREAS,
  TAX_DISCLAIMER,
  YEAR_OPTIONS,
} from "@/constants/regions";
import AmountField from "./AmountField.vue";

const survey = useSurveyStore();

/** 네이버페이 부동산 시세 조회. 설문 입력 중에 참고할 수 있게 새 탭으로 연다. */
const PRICE_LOOKUP_URL = "https://new.land.naver.com/";
const emit = defineEmits(["next", "prev"]);

const purchasePrice = ref(survey.purchasePrice);
const expectedSalePrice = ref(survey.expectedSalePrice);
const holdingYears = ref(survey.holdingYears);
const residenceYears = ref(survey.residenceYears);
const isRegulatedArea = ref(survey.isRegulatedArea);
const submitted = ref(false);

const errors = computed(() =>
  validateSalePrice({
    purchasePrice: purchasePrice.value,
    expectedSalePrice: expectedSalePrice.value,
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

function submit() {
  submitted.value = true;
  if (!isValid.value) return;
  survey.saveSalePrice({
    purchasePrice: purchasePrice.value,
    expectedSalePrice: expectedSalePrice.value,
    holdingYears: holdingYears.value,
    residenceYears: residenceYears.value,
    isRegulatedArea: isRegulatedArea.value,
  });
  emit("next");
}

/** 엔터: 비어 있는 다음 칸으로 옮기고, 다 채웠으면 다음 단계로 넘어간다. */
function onEnter() {
  if (purchasePrice.value === null) {
    document.getElementById("survey-purchase-price")?.focus();
    return;
  }
  if (expectedSalePrice.value === null) {
    document.getElementById("survey-expected-sale-price")?.focus();
    return;
  }
  if (holdingYears.value === null) {
    document.getElementById("survey-holding-years")?.focus();
    return;
  }
  submit();
}
</script>

<template>
  <div>
    <p class="info-banner">
      1세대 1주택 비과세·양도소득세 계산을 위해 필요한 정보예요
    </p>

    <h2 class="step-title">내집, 얼마에 사고 팔건지 알려주세요</h2>

    <AmountField
      v-model="purchasePrice"
      input-id="survey-purchase-price"
      label="내 집을 샀던 가격"
      :error="shownError('purchasePrice')"
      @enter="onEnter"
    />

    <div class="amount-gap">
      <AmountField
        v-model="expectedSalePrice"
        input-id="survey-expected-sale-price"
        label="내 집을 팔고 싶은 가격"
        :error="shownError('expectedSalePrice')"
        @enter="onEnter"
      />
    </div>

    <div class="field-pair amount-gap">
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

    <div class="field-block field-block--last amount-gap">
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

    <p class="text-center amount-gap">
      <!-- 설문 입력을 잃지 않도록 새 탭으로 연다.
           rel=noopener 는 새 탭이 window.opener 로 이 페이지를 건드리지 못하게 막는다. -->
      <a
        class="text-link"
        :href="PRICE_LOOKUP_URL"
        target="_blank"
        rel="noopener noreferrer"
      >
        팔고싶은 가격을 정확히 모르겠어요 — 네이버페이 부동산에서 시세 확인하기
      </a>
    </p>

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
