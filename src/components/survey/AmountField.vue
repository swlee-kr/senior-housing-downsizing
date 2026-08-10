<script setup>
import { computed } from "vue";
import { formatKRW } from "@/stores/survey";
import { MAX_AMOUNT } from "@/utils/surveyValidation";

const MAX_AMOUNT_DIGITS = String(MAX_AMOUNT).length;

const props = defineProps({
  modelValue: { type: Number, default: null },
  inputId: { type: String, required: true },
  label: { type: String, default: "" },
  error: { type: String, default: "" },
  chips: { type: Boolean, default: false },
});

const emit = defineEmits(["update:modelValue", "enter"]);

const hasValue = computed(
  () => props.modelValue !== null && props.modelValue !== undefined,
);

const display = computed(() =>
  hasValue.value ? Number(props.modelValue).toLocaleString("ko-KR") : "",
);

const helpLine = computed(() =>
  hasValue.value ? formatKRW(props.modelValue) : "",
);

function onInput(event) {

  const digits = event.target.value.replace(/[^0-9]/g, "").slice(0, MAX_AMOUNT_DIGITS);
  const value = digits === "" ? null : Math.min(Number(digits), MAX_AMOUNT);

  event.target.value = value === null ? "" : value.toLocaleString("ko-KR");
  emit("update:modelValue", value);
}

const CHIPS = [
  { label: "+ 1,000만", amount: 10_000_000 },
  { label: "+ 5,000만", amount: 50_000_000 },
  { label: "+ 1억", amount: 100_000_000 },
];

function addAmount(amount) {
  // 칩을 연타해도 입력창 상한(100억)을 넘지 않게 자른다. 직접 입력은 onInput이 막는다.
  emit("update:modelValue", Math.min((props.modelValue || 0) + amount, MAX_AMOUNT));
}
</script>

<template>
  <div class="amount-field">
    <label v-if="label" :for="inputId" class="form-label survey-label">
      {{ label }}
    </label>

    <div class="input-group">
      <input
        :id="inputId"
        class="form-control amount-input"
        :class="{ 'is-invalid': !!error }"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        :value="display"
        :aria-invalid="!!error"
        @input="onInput"
        @keydown.enter.prevent="emit('enter')"
      />
      <span class="input-group-text amount-unit">원</span>
    </div>

    <div class="d-flex justify-content-between align-items-start gap-2">
      <span v-if="error" class="invalid-feedback d-block mt-1">
        {{ error }}
      </span>
      <span class="field-help ms-auto text-end">{{ helpLine }}</span>
    </div>

    <div v-if="chips" class="chip-row">
      <button
        v-for="chip in CHIPS"
        :key="chip.label"
        type="button"
        class="chip-btn"
        @click="addAmount(chip.amount)"
      >
        {{ chip.label }}
      </button>
      <button
        type="button"
        class="chip-btn"
        @click="emit('update:modelValue', null)"
      >
        지우기
      </button>
    </div>
  </div>
</template>
