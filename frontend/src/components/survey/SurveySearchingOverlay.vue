<script setup>
import { computed } from "vue";

/**
 * 기다리는 동안 보여주는 카드. 설문 제출과 매물 점수 상세가 함께 쓴다.
 *
 * 백엔드가 진행률을 주지 않으므로 %는 부모가 시간에 따라 올려주는 연출값이다.
 * 메시지는 구간에 따라 갈린다. (피그마: 0/25/50·75/100%)
 * 기본값은 설문 문구다. 다른 화면은 messages 로 갈아 끼운다.
 */
const props = defineProps({
  progress: { type: Number, default: 0 },
  icon: { type: String, default: "🔍" },
  eyebrow: { type: String, default: "곧 결과를 보여드릴게요" },
  /** [0~24%, 25~49%, 50~99%, 100%] 순서 */
  messages: {
    type: Array,
    default: () => [
      "조건에 맞는 동네부터 찾고 있어요",
      "후보 매물들 하나씩 살펴보는 중이에요",
      "안전·편리·자산 점수 매기고 있어요",
      "딱 맞는 곳 골랐어요!",
    ],
  },
});

const message = computed(() => {
  const [start, quarter, half, done] = props.messages;
  if (props.progress >= 100) return done;
  if (props.progress >= 50) return half;
  if (props.progress >= 25) return quarter;
  return start;
});
</script>

<template>
  <div class="searching-backdrop" role="status" aria-live="polite">
    <div class="searching-card">
      <div class="searching-icon" aria-hidden="true">{{ icon }}</div>
      <p class="searching-eyebrow">{{ eyebrow }}</p>
      <p class="searching-message">{{ message }}</p>
      <div class="searching-track">
        <div class="searching-fill" :style="{ width: `${progress}%` }"></div>
      </div>
      <p class="searching-percent">{{ progress }}%</p>
    </div>
  </div>
</template>

<style scoped>
.searching-backdrop {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(25, 30, 36, 0.45);
}

.searching-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: min(360px, 100%);
  padding: 48px 32px 40px;
  background: #ffffff;
  border-radius: 20px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05);
}

.searching-icon {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: 32px;
  background: #fdf6df;
  font-size: 28px;
  line-height: 33px;
}

.searching-eyebrow {
  margin: 24px 0 0;
  font-size: 13px;
  line-height: 15px;
  letter-spacing: 0.2px;
  color: #b8930a;
}

.searching-message {
  display: grid;
  place-items: center;
  min-height: 52px;
  margin: 17px 0 0;
  font-size: 17px;
  font-weight: 700;
  line-height: 26px;
  text-align: center;
  color: #1a1a1a;
}

.searching-track {
  width: 100%;
  height: 8px;
  margin-top: 28px;
  border-radius: 4px;
  background: #f0eee8;
  overflow: hidden;
}

.searching-fill {
  height: 8px;
  border-radius: 4px;
  background: linear-gradient(90deg, #f5c518 0%, #f0b400 100%);
  transition: width 0.45s ease;
}

.searching-percent {
  margin: 12px 0 0;
  font-size: 14px;
  line-height: 16px;
  color: #f0b400;
}
</style>
