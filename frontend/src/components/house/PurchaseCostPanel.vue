<template>
    <!-- 남는 돈 패널, 지도 -->
        <div class="right-panel">
          <div class="summary-card">
            <p class="summary-title">{{ selectedHome.address }}로 옮기시면</p>
            <div class="summary-row">
              <span>내집 팔고 대출 갚고 남는 돈</span>
              <span>{{ formatKoreanMoney(afterMortgageManwon) }}</span>
            </div>
            <div class="summary-row">
              <span>이 집 가격</span>
              <span>- {{ selectedHome.price }}</span>
            </div>

            <div class="summary-sub">
              <p class="summary-sub-title">집 살 때 드는 비용</p>
              <div class="summary-row small">
                <span>취득세({{ acquisitionRatePercent  }}%)</span>
                <span>- {{ formatKoreanMoney(acquisitionTax) }}</span>
              </div>
              <button
                v-if="taxSteps.length"
                type="button"
                class="calc-toggle"
                :aria-expanded="openTax"
                @click="openTax = !openTax"
              >
                {{ openTax ? '계산식 접기' : '계산식 보기' }}
              </button>
              <div v-if="openTax && taxSteps.length" class="calc-body">
                <p v-for="(line, i) in taxSteps" :key="i" class="calc-line">{{ line }}</p>
                <p class="calc-note">
                  농어촌특별세는 전용면적 85㎡(약 25.7평)를 초과하는 주택을 살 때
                  취득세에 추가로 붙는 세금이에요.
                </p>
              </div>
              <div class="summary-row small">
                <span>중개보수({{ brokerageRatePercent }}%)</span>
                <span>- {{ formatKoreanMoney(brokerFee) }}</span>
              </div>
            </div>

            <div class="summary-row total">
              <span>실제 총 지출</span>
              <span>- {{ formatKoreanMoney(totalCost) }}</span>
            </div>

            <div class="result-box">
              <span>남는 돈</span>
              <strong>약 {{ formatKoreanMoney(remainingManwon) }}</strong>
            </div>
            <p class="goal-compare">
                목표 {{ formatKoreanMoney(reserveManwon) }} 대비
                <span class="diff" :class="{ short: diffManwon < 0 }">
                  {{ diffManwon >= 0 ? '+' : '-' }}{{ formatKoreanMoney(Math.abs(diffManwon)) }}
                  {{ diffManwon >= 0 ? '여유' : '부족' }}
                </span>
            </p>

            <p class="summary-note">
              취득세율은 1주택 조정대상지역 외 기준 예시이며, 실제 세율은 주택 수와 지역, 거래가 구간에 따라 달라져요.
            </p>
          </div>
        </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useSurveyStore } from '@/stores/survey';
import { loadPurchaseSummaries, purchaseSummary } from '@/utils/house/purchaseCost';

const props = defineProps({
    selectedHome : {
        type : Object,
        required : true
    }
})

const survey = useSurveyStore();

// 최신 완료 설문에 저장된 값을 기준으로 고정해서 표시한다.
// net_proceeds_amount 는 이미 "매도가 - 양도세 - 중개수수료 - 대출상환액" 이라
// 여기서 대출을 또 빼면 두 번 차감된다. 그러면 관심매물 화면과 금액이 어긋난다.
const afterMortgageAmount = computed(() => {
  if (typeof survey.latestCompletedNetProceedsAmount === 'number') {
    return Math.max(survey.latestCompletedNetProceedsAmount, 0);
  }
  return survey.afterMortgage || 0;
});
const afterMortgageManwon = computed(() => Math.round(afterMortgageAmount.value / 10000));
// 목표 금액은 조건 수정(페르소나·목표금액·지역)에서 다시 입력할 수 있다. 그때 갱신되는 건
// reserveAmount 쪽이고, latestCompletedReserveAmount 는 설문을 불러올 때만 채워져서
// 옛날 값으로 남는다. 최신값을 먼저 본다. 설문을 불러온 직후에는 두 값이 같다.
const reserveManwon = computed(() => Math.round(((survey.reserveAmount ?? survey.latestCompletedReserveAmount) || 0) / 10000));

// 1. 매수 비용 — 취득세·중개보수는 서버(house/cost)가 계산한다.
// 전용면적(size, ㎡)을 꼭 같이 보내야 한다. 85㎡를 넘으면 농어촌특별세 0.2%가 붙는데,
// 면적을 안 보내면 서버가 국민주택으로 보고 농특세를 0으로 매긴다.
const buyPrice = computed(() => props.selectedHome.priceNum * 10000);
const costTarget = computed(() => ({
  housePrice: buyPrice.value,
  houseSize: props.selectedHome.size == null ? null : Number(props.selectedHome.size),
  netProceedsAmount: afterMortgageAmount.value,
}));

// 이 패널에는 에러를 보여줄 자리가 없다. 실패하면 금액은 0으로 남고 로그만 남긴다.
watch(costTarget, (target) => {
  loadPurchaseSummaries([target]).catch((error) => {
    console.error('매수 비용을 계산하지 못했습니다.', error);
  });
}, { immediate: true });

// 아직 응답이 오기 전에는 0으로 채워진 값이 나온다. 값이 오면 화면이 알아서 다시 그려진다.
const summary = computed(() => purchaseSummary(costTarget.value));
const purchaseCost = computed(() => summary.value.purchaseCost);
const brokerage = computed(() => summary.value.brokerage);

// 2. computed — 화면은 만원 단위로 보여준다.
const acquisitionTax = computed(() => Math.round(purchaseCost.value.totalTax / 10000));
const brokerFee = computed(() => Math.round(brokerage.value.total / 10000));
const totalCost = computed(() => Math.round(summary.value.totalPurchaseAmount / 10000));

// 대출 갚고 남은 돈에서 이 집 사는 데 드는 총비용을 뺀, 실제로 손에 남는 돈.
// 만원으로 반올림한 값끼리 빼면 안 된다. 반올림이 두 번 겹쳐 관심매물 비교 화면과
// 1만원까지 어긋난다. 원 단위로 뺀 다음 마지막에 한 번만 반올림한다.
// 서버 remainingAfterPurchase 는 음수를 0으로 자르므로 여기서 쓰지 않는다.
// 이 패널은 목표 대비 "부족"을 보여줘야 해서 음수가 필요하다.
const remainingManwon = computed(() =>
  Math.round((afterMortgageAmount.value - summary.value.totalPurchaseAmount) / 10000),
);
// 남는 돈이 설문에서 정한 유보금(목표) 대비 얼마나 여유/부족한지.
const diffManwon = computed(() => remainingManwon.value - reserveManwon.value);

// 화면에 뜨는 "취득세(N%)"는 취득 관련 세금 3종을 합친 실효세율이다.
// 85㎡ 이하면 취득세 1% + 지방교육세 0.1% = 1.10%,
// 85㎡를 넘으면 농어촌특별세 0.2%가 더해져 1.30%가 된다.
const acquisitionRatePercent = computed(() => {
    if (!buyPrice.value) return '0.00';
    return ((purchaseCost.value.totalTax / buyPrice.value) * 100).toFixed(2);
});

const brokerageRatePercent = computed(() => (brokerage.value.rate * 100).toFixed(1));

// 취득세 계산식 — 서버(house/cost)가 문장으로 내려준다.
// 설문 화면의 양도세 계산식과 같이, 화면은 받은 문장을 그대로 찍기만 한다.
const openTax = ref(false);
const taxSteps = computed(() => purchaseCost.value.steps || []);

// 3. 유틸 함수
function formatKoreanMoney(manwon) {
  const eok = Math.floor(manwon / 10000);
  const man = manwon % 10000;

  if (eok === 0) return `${man.toLocaleString()}만원`;
  if (man === 0) return `${eok}억원`;
  return `${eok}억 ${man.toLocaleString()}만원`;
}
</script>

<style scoped>
.right-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
}

/* 남는 돈 요약 카드 */
.summary-card {
  background: #545045;
  color: white;
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 16px;
}

.summary-title {
  font-size: 13px;
  color: #ddd;
  margin: 0 0 12px;
}

.summary-row {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  padding: 4px 0;
}

.summary-row.small {
  font-size: 12px;
  color: #ccc;
  padding: 2px 0;
}

.summary-row.total {
  border-top: 1px solid #6b665a;
  margin-top: 8px;
  padding-top: 8px;
  font-weight: 700;
}

.summary-sub {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 8px 12px;
  margin: 8px 0;
}

.summary-sub-title {
  font-size: 12px;
  color: #ccc;
  margin: 0 0 4px;
}

/* 취득세 계산식 토글 — 어두운 카드 위라 밝은 글씨를 쓴다. */
.calc-toggle {
  background: none;
  border: none;
  padding: 6px 0 2px;
  color: #f5c518;
  font-size: 12px;
  font-weight: 600;
  text-decoration: underline;
  cursor: pointer;
}

.calc-body {
  background: rgba(0, 0, 0, 0.18);
  border-radius: 8px;
  padding: 14px 14px 12px;
  margin-top: 8px;
}

.calc-line {
  margin: 0;
  font-size: 12px;
  line-height: 1.75;
  color: #ddd;
  word-break: keep-all;
  overflow-wrap: break-word;
}

/* 한 줄이 길어 두 줄로 넘어가므로, 항목 사이를 넉넉히 띄워야 어디까지가
   한 항목인지 구분된다. */
.calc-line + .calc-line {
  margin-top: 10px;
}

/* 마지막 줄이 합계다. 양도세 계산식처럼 구분선을 두고 강조한다. */
.calc-line:last-of-type {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.16);
  font-weight: 700;
  color: #fff;
}

.calc-note {
  margin: 12px 0 0;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 11px;
  line-height: 1.6;
  color: #bbb;
  word-break: keep-all;
}

.result-box {
  background: #f5c518;
  color: #4a3a00;
  border-radius: 8px;
  padding: 12px 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
  font-weight: 700;
}

.summary-note {
  font-size: 11px;
  color: #bbb;
  margin-top: 10px;
  line-height: 1.5;
}

.goal-compare {
  font-size: 12px;
  color: #999;
  margin: 8px 0 0;
}

.diff {
  color: #7ec850;
  font-weight: 700;
}

.diff.short {
  color: #e05a5a;
}

/* 항목 이름과 금액이 한 줄에 안 들어가면 금액을 아래로 내린다.
   억지로 붙여 두면 "5억 7,700만원" 이 한 자씩 세로로 쌓인다. */
@media (max-width: 560px) {
  .summary-row,
  .summary-sub,
  .goal-compare {
    flex-wrap: wrap;
    row-gap: 2px;
  }

  .summary-row > *,
  .summary-sub > * {
    min-width: 0;
  }
}
</style>