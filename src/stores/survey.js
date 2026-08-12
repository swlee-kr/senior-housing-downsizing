import { defineStore } from "pinia";
import surveyApi from "@/api/survey";
import { authStore } from "@/stores/authStore";
import { areaCodeOf, areaRangeOf } from "@/constants/regions";
import {
  calculateBrokerageFee,
  calculateCapitalGainsTax,
} from "@/utils/housingTax";

export const STEP_ORDER = [
  "SALE_PRICE",
  "TAX_SUMMARY",
  "MORTGAGE",
  "RESERVE_BUDGET",
  "PREFERENCE_PROFILE",
  "DESIRED_AREA",
  "DESIRED_REGION",
];

/** 단계 이름으로 인덱스를 얻는다. 중간에 단계를 끼워 넣어도 숫자를 고칠 일이 없다. */
export const stepIndexOf = (name) => STEP_ORDER.indexOf(name);

/** 조건 변경 모드에서 거치는 단계 순서. 전체 설문 순서와 다르다. */
export const CONDITION_EDIT_FLOW = [
  "PREFERENCE_PROFILE",
  "RESERVE_BUDGET",
  "DESIRED_AREA",
  "DESIRED_REGION",
];

const PROGRESS_NUMBER = {
  SALE_PRICE: 1,
  TAX_SUMMARY: 2,
  MORTGAGE: 3,
  RESERVE_BUDGET: 4,
  PREFERENCE_PROFILE: 5,
  DESIRED_AREA: 6,
  DESIRED_REGION: 7,
};

export const PROGRESS_STEPS_TOTAL = Math.max(...Object.values(PROGRESS_NUMBER));
export const CONDITION_EDIT_STEPS_TOTAL = CONDITION_EDIT_FLOW.length;

export function formatKRW(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "";
  const value = Number(n);
  if (value === 0) return "0원";
  const eok = Math.floor(value / 100_000_000);
  const man = Math.round((value % 100_000_000) / 10_000);
  let out = "";
  if (eok > 0) out += `${eok}억 `;
  if (man > 0) out += `${man.toLocaleString("ko-KR")}만`;
  return out.trim() + "원";
}

function emptyAnswers() {
  return {
    purchasePrice: null,
    expectedSalePrice: null,
    holdingYears: null,
    residenceYears: null,
    isRegulatedArea: null,
    hasMortgage: null,
    mortgageBalance: null,
    reserveAmount: null,
    profileCode: null,
    /** 희망 평수 구간 코드. null이면 아직 안 골랐고, "ANY"면 상관없음 */
    desiredAreaCode: null,
    desiredRegions: [],
    latestCompletedNetProceedsAmount: null,
    latestCompletedMortgageBalanceAmount: null,
    latestCompletedReserveAmount: null,
  };
}

/**
 * 다시 계산한 결과가 저장된 금액과 같을 때만 계산식을 쓴다.
 * 프론트 계산기(housingTax.js)와 서버 계산기(HousingTaxCalculator.java)는
 * 같은 식을 각자 들고 있어서, 한쪽만 고쳐지면 어긋날 수 있다.
 * 어긋난 계산식은 없느니만 못하므로 그때는 보여주지 않는다.
 */
function restoredSteps(computed, savedAmount) {
  return computed?.amount === savedAmount ? (computed.steps ?? []) : [];
}

function applySavedSurveyState(store, payload) {
  const savedSurvey = payload?.survey;
  if (!savedSurvey) return false;

  store.surveyId = savedSurvey.surveyId ?? null;
  store.profileCode = savedSurvey.profileCode ?? null;
  store.purchasePrice = savedSurvey.acquisitionPriceAmount ?? null;
  store.expectedSalePrice = savedSurvey.transferPriceAmount ?? null;
  store.holdingYears = savedSurvey.holdingYears ?? null;
  store.residenceYears = savedSurvey.residenceYears ?? null;
  store.isRegulatedArea = savedSurvey.regulatedArea ?? null;
  store.hasMortgage = savedSurvey.hasMortgage ?? null;
  store.mortgageBalance = savedSurvey.mortgageBalanceAmount ?? null;
  store.reserveAmount = savedSurvey.reserveAmountUsed ?? savedSurvey.reserveCustomAmount ?? null;
  store.desiredAreaCode = areaCodeOf(
    savedSurvey.desiredMinAreaSqm ?? null,
    savedSurvey.desiredMaxAreaSqm ?? null,
  );
  store.latestCompletedNetProceedsAmount = savedSurvey.netProceedsAmount ?? null;
  store.latestCompletedMortgageBalanceAmount = savedSurvey.hasMortgage
    ? (savedSurvey.mortgageBalanceAmount ?? 0)
    : 0;
  store.latestCompletedReserveAmount = savedSurvey.reserveAmountUsed ?? savedSurvey.reserveCustomAmount ?? null;
  // 계산 API 응답과 같은 모양으로 맞춘다.
  // 서버는 금액만 저장하고 계산식은 남기지 않는다. 그래서 저장된 답변으로
  // 계산식을 다시 만들어 붙인다. 안 붙이면 조건 바꾸기나 설문 탭으로 들어왔을 때
  // 세금 화면에 금액만 뜨고 "어떻게 나온 값인지"가 통째로 사라진다.
  store.calculation = savedSurvey.maxPurchaseBudgetAmount == null
    ? null
    : {
        availableAsset: savedSurvey.maxPurchaseBudgetAmount,
        capitalGainsTax: {
          amount: savedSurvey.capitalGainsTaxAmount ?? 0,
          exempt: (savedSurvey.capitalGainsTaxAmount ?? 0) === 0,
          steps: restoredSteps(
            calculateCapitalGainsTax({
              purchasePrice: store.purchasePrice,
              salePrice: store.expectedSalePrice,
              holdingYears: store.holdingYears,
              residenceYears: store.residenceYears,
              isRegulatedArea: store.isRegulatedArea,
            }),
            savedSurvey.capitalGainsTaxAmount ?? 0,
          ),
        },
        brokerageFee: {
          amount: savedSurvey.brokerageFeeAmount ?? 0,
          steps: restoredSteps(
            calculateBrokerageFee(store.expectedSalePrice),
            savedSurvey.brokerageFeeAmount ?? 0,
          ),
        },
        netProceeds: savedSurvey.netProceedsAmount ?? 0,
      };
  store.desiredRegions = (payload?.desiredRegions || []).map((region) => ({
    sidoName: region.sidoName,
    sigunguName: region.sigunguName,
    eupmyeondongName: region.eupmyeondongName ?? null,
  }));
  store.userName = payload?.userName || authStore.state.user?.name || "";
  store.done = savedSurvey.status === "COMPLETED";
  store.showIntro = !store.done;
  store.stepIndex = store.done ? STEP_ORDER.length - 1 : 0;
  store.conditionEditMode = false;
  store.errorMessage = null;
  store.calculationFailed = false;
  store.fieldErrors = {};
  return true;
}

export function toCalculationRequest(state) {
  return {
    acquisitionPrice: state.purchasePrice,
    transferPrice: state.expectedSalePrice,
    holdingYears: state.holdingYears,
    residenceYears: state.residenceYears,
    regulatedArea: state.isRegulatedArea,
    hasMortgage: state.hasMortgage ?? false,
    mortgageBalance: state.hasMortgage ? state.mortgageBalance : null,
    requiredReserve: state.reserveAmount,
    recommendationType: state.profileCode,
  };
}

export function toSubmitRequest(state) {
  const area = areaRangeOf(state.desiredAreaCode);
  return {
    answers: toCalculationRequest(state),
    desiredRegions: state.desiredRegions.map((region) => ({
      sidoName: region.sidoName,
      sigunguName: region.sigunguName,
      eupmyeondongName: region.eupmyeondongName ?? null,
    })),
    desiredMinAreaSqm: area.min,
    desiredMaxAreaSqm: area.max,
  };
}

export const useSurveyStore = defineStore("survey", {
  state: () => ({
    showIntro: true,
    stepIndex: 0,
    done: false,
    conditionEditMode: false,
    loading: false,
    errorMessage: null,
    calculation: null,
    calculationFailed: false,
    fieldErrors: {},
    surveyId: null,

    userName: "",

    ...emptyAnswers(),
  }),

  getters: {
    currentStepName: (state) => STEP_ORDER[state.stepIndex],
    progressStep: (state) => {
      if (state.conditionEditMode) {
        const position = CONDITION_EDIT_FLOW.indexOf(STEP_ORDER[state.stepIndex]);
        return position < 0 ? null : position + 1;
      }

      return PROGRESS_NUMBER[STEP_ORDER[state.stepIndex]] ?? null;
    },
    progressTotal: (state) =>
      state.conditionEditMode
        ? CONDITION_EDIT_STEPS_TOTAL
        : PROGRESS_STEPS_TOTAL,
    showProgress() {
      return this.progressStep !== null;
    },
    progressPct() {
      return ((this.progressStep ?? 0) / this.progressTotal) * 100;
    },

    displayName: (state) =>
      state.userName || authStore.state.user?.name || "고객",

    taxResult(state) {
      if (state.calculation) return state.calculation.capitalGainsTax;
      return calculateCapitalGainsTax({
        purchasePrice: state.purchasePrice,
        salePrice: state.expectedSalePrice,
        holdingYears: state.holdingYears,
        residenceYears: state.residenceYears,
        isRegulatedArea: state.isRegulatedArea,
      });
    },

    brokerage(state) {
      if (state.calculation) return state.calculation.brokerageFee;
      return calculateBrokerageFee(state.expectedSalePrice);
    },

    netProceeds() {
      return Math.max(
        (this.expectedSalePrice || 0) -
          this.taxResult.amount -
          this.brokerage.amount,
        0,
      );
    },

    mortgageRepayment(state) {
      return state.hasMortgage ? state.mortgageBalance || 0 : 0;
    },

    afterMortgage() {
      return Math.max(this.netProceeds - this.mortgageRepayment, 0);
    },

    maxPurchaseBudget(state) {
      if (state.calculation) return state.calculation.availableAsset;
      return Math.max(this.afterMortgage - (this.reserveAmount || 0), 0);
    },

    weights: (state) => state.calculation?.weights ?? null,

    recommendationQuery(state) {
      return {
        budget: this.maxPurchaseBudget,
        type: state.profileCode,
        regions: state.desiredRegions.map((r) => ({
          sidoName: r.sidoName,
          sigunguName: r.sigunguName,
        })),
      };
    },
  },

  actions: {
    init() {
      if (this.conditionEditMode) {
        this.showIntro = false;
        return;
      }

      if (this.done) {
        this.showIntro = false;
        this.stepIndex = STEP_ORDER.length - 1;
        return;
      }
      this.stepIndex = 0;
    },

    /**
     * 지난 설문 하나를 불러와 스토어를 그 설문으로 바꾼다.
     * 종전에는 인자를 버리고 init() 만 불러, 어느 설문을 눌러도
     * 가장 최근 설문이 열렸다.
     */
    async loadById(surveyId) {
      if (!surveyId) {
        this.init();
        return false;
      }
      try {
        const response = await surveyApi.findById(surveyId);
        return applySavedSurveyState(this, response);
      } catch (error) {
        if (error?.response?.status !== 404) {
          this.errorMessage =
            error.response?.data?.message || "설문을 불러오지 못했습니다.";
        }
        this.init();
        return false;
      }
    },

    async restoreLatest() {
      const userId = authStore.state.user?.userId;
      if (!userId) return false;
      try {
        const response = await surveyApi.findLatest(userId);
        return applySavedSurveyState(this, response);
      } catch (error) {
        if (error?.response?.status !== 404) {
          this.errorMessage =
            error.response?.data?.message || "저장된 설문을 불러오지 못했습니다.";
        }
        return false;
      }
    },

    startSurvey() {
      this.showIntro = false;
      this.stepIndex = 0;
      this.done = false;
      this.conditionEditMode = false;
    },

    startConditionEdit() {
      // 기존 주택·세금 정보는 유지하고, 추천 조건만 다시 입력합니다.
      this.showIntro = false;
      this.stepIndex = stepIndexOf(CONDITION_EDIT_FLOW[0]);
      this.done = false;
      this.conditionEditMode = true;
      this.desiredRegions = [];
      this.errorMessage = null;
      this.fieldErrors = {};
      this.calculation = null;
      this.calculationFailed = false;
    },

    next() {
      this.errorMessage = null;
      if (this.conditionEditMode) {
        const position = CONDITION_EDIT_FLOW.indexOf(STEP_ORDER[this.stepIndex]);
        if (position >= 0 && position < CONDITION_EDIT_FLOW.length - 1) {
          this.stepIndex = stepIndexOf(CONDITION_EDIT_FLOW[position + 1]);
        }
        return;
      }

      if (this.stepIndex < STEP_ORDER.length - 1) this.stepIndex += 1;
    },

    back() {
      this.errorMessage = null;
      if (this.conditionEditMode) {
        const position = CONDITION_EDIT_FLOW.indexOf(STEP_ORDER[this.stepIndex]);
        if (position > 0) {
          this.stepIndex = stepIndexOf(CONDITION_EDIT_FLOW[position - 1]);
        } else {
          this.showIntro = true;
          this.conditionEditMode = false;
        }
        return;
      }

      if (this.stepIndex > 0) this.stepIndex -= 1;
      else this.showIntro = true;
    },

    async saveSalePrice({
      purchasePrice,
      expectedSalePrice,
      holdingYears,
      residenceYears,
      isRegulatedArea,
    }) {
      this.purchasePrice = purchasePrice;
      this.expectedSalePrice = expectedSalePrice;
      this.holdingYears = holdingYears;
      this.residenceYears = residenceYears;
      this.isRegulatedArea = isRegulatedArea;
      this.next();
    },

    async saveMortgage({ hasMortgage, mortgageBalance }) {
      this.hasMortgage = hasMortgage;
      this.mortgageBalance = hasMortgage ? mortgageBalance : null;
      this.next();
    },

    advanceFromTaxSummary() {
      this.next();
    },

    async saveReserveBudget({ reserveAmount }) {
      this.reserveAmount = reserveAmount;
      this.next();
    },

    async savePreference(profileCode) {
      this.profileCode = profileCode;
      this.next();
    },

    async saveDesiredArea(areaCode) {
      this.desiredAreaCode = areaCode;
      this.next();
    },

    async saveDesiredRegions(regions) {
      this.desiredRegions = regions;
      this.done = true;
    },

    async fetchCalculation() {
      this.loading = true;
      try {
        if (authStore.state.accessToken && this.desiredRegions.length > 0) {
          const saved = await surveyApi.submit(toSubmitRequest(this));
          this.surveyId = saved.surveyId;
          this.calculation = saved.calculation;
        } else {
          this.surveyId = null;
          this.calculation = await surveyApi.calculate(
            toCalculationRequest(this),
          );
        }
        this.calculationFailed = false;
      } catch (err) {
        this.calculation = null;
        this.calculationFailed = true;
        const fieldErrors = err?.response?.data?.errors;
        if (err?.response?.status === 400) {
          this.errorMessage =
            err.response.data?.message || "입력값을 다시 확인해주세요";
          this.fieldErrors = Object.fromEntries(
            Object.entries(fieldErrors || {}).map(([key, message]) => [
              key.replace(/^answers\./, ""),
              message,
            ]),
          );
        }
      } finally {
        this.loading = false;
      }
      return this.calculation;
    },

    async submitSurvey(regions) {
      await this.saveDesiredRegions(regions);
      await this.fetchCalculation();
    },

    toggleRegion(sidoName, sigunguName) {
      const idx = this.desiredRegions.findIndex(
        (r) => r.sidoName === sidoName && r.sigunguName === sigunguName,
      );
      if (idx >= 0) this.desiredRegions.splice(idx, 1);
      else
        this.desiredRegions.push({
          sidoName,
          sigunguName,
          eupmyeondongName: null,
        });
    },

    isRegionSelected(sidoName, sigunguName) {
      return this.desiredRegions.some(
        (r) => r.sidoName === sidoName && r.sigunguName === sigunguName,
      );
    },

    async reset() {
      Object.assign(this, emptyAnswers());
      this.showIntro = true;
      this.stepIndex = 0;
      this.done = false;
      this.conditionEditMode = false;
      this.calculation = null;
      this.calculationFailed = false;
      this.fieldErrors = {};
      this.surveyId = null;
    },
  },
});
