import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("vue-router", () => ({ useRouter: () => ({ push }) }));

const list = vi.fn(() => Promise.resolve([]));
const regionCounts = vi.fn(() => Promise.resolve([]));
vi.mock("@/api/propertyRecommendation", () => ({
  default: {
    list: (...args) => list(...args),
    regionCounts: (...args) => regionCounts(...args),
  },
}));

const clear = vi.fn();
const loadFavorites = vi.fn(() => Promise.resolve());
vi.mock("@/stores/favoriteStore.js", () => ({
  favoriteStore: () => ({
    count: 3,
    clear,
    loadFavorites,
    isFavorite: () => false,
    toggleFavorite: vi.fn(),
  }),
}));

const reset = vi.fn(() => Promise.resolve());
const startConditionEdit = vi.fn();
vi.mock("@/stores/survey", () => ({
  useSurveyStore: () => ({
    displayName: "홍길동",
    calculation: {},
    expectedSalePrice: 720000000,
    restoreLatest: vi.fn(),
    reset,
    startConditionEdit,
  }),
  formatKRW: (n) => String(n),
}));

import RecommendationList from "./RecommendationList.vue";

async function open(wrapper, label) {
  const button = wrapper
    .findAll("button")
    .find((b) => b.text().includes(label));
  await button.trigger("click");
  await wrapper.vm.$nextTick();
}

describe("추천 매물 화면의 확인창", () => {
  let wrapper;

  beforeEach(async () => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    wrapper = mount(RecommendationList, {
      global: { stubs: { HomeCard: true, HomeMapView: true, PurchaseCostPanel: true } },
    });
    await wrapper.vm.$nextTick();
  });

  it("설문 다시하기를 눌러도 바로 실행하지 않고 확인부터 받는다", async () => {
    await open(wrapper, "설문조사 다시하기");

    expect(wrapper.find(".confirm-dialog").exists()).toBe(true);
    expect(wrapper.text()).toContain("설문조사를 처음부터 다시 할까요?");
    expect(reset).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("담아둔 매물이 지워진다는 것을 개수와 함께 알린다", async () => {
    await open(wrapper, "설문조사 다시하기");

    const warning = wrapper.find(".confirm-warning");
    expect(warning.exists()).toBe(true);
    expect(warning.text()).toContain("3곳");
  });

  it("아니요를 누르면 아무 일도 일어나지 않는다", async () => {
    await open(wrapper, "설문조사 다시하기");
    await open(wrapper, "아니요");

    expect(wrapper.find(".confirm-dialog").exists()).toBe(false);
    expect(reset).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
  });

  it("확인을 누르면 그때 설문을 초기화하고 이동한다", async () => {
    await open(wrapper, "설문조사 다시하기");
    await open(wrapper, "네, 다시 할게요");
    await wrapper.vm.$nextTick();

    expect(clear).toHaveBeenCalled();
    expect(reset).toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith("/survey?mode=restart");
  });

  it("조건 바꾸기는 다른 문구를 보여주고 다른 곳으로 보낸다", async () => {
    await open(wrapper, "조건을 바꿔볼게요");

    expect(wrapper.text()).toContain("추천 조건을 바꿀까요?");
    expect(reset).not.toHaveBeenCalled();

    await open(wrapper, "네, 바꿀게요");
    await wrapper.vm.$nextTick();

    expect(startConditionEdit).toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith("/survey?mode=conditions");
  });
});

describe("관심 매물 상한 알림", () => {
  let wrapper;

  beforeEach(async () => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    wrapper = mount(RecommendationList, {
      global: { stubs: { HomeCard: true, HomeMapView: true, PurchaseCostPanel: true } },
    });
    await wrapper.vm.$nextTick();
  });

  it("카드가 올려보낸 메시지를 alert 대신 팝업으로 띄운다", async () => {
    wrapper.vm.showNotice("관심 매물은 최대 3곳까지 담을 수 있어요.");
    await wrapper.vm.$nextTick();

    const dialog = wrapper.find(".confirm-dialog");
    expect(dialog.exists()).toBe(true);
    expect(dialog.text()).toContain("최대 3곳까지");
  });

  it("3곳을 다 채웠으면 무엇을 해야 하는지까지 알려준다", async () => {
    wrapper.vm.showNotice("관심 매물은 최대 3곳까지 담을 수 있어요.");
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain("이미 담은 매물 중 하나를 먼저 빼주세요");
    const goButton = wrapper
      .findAll("button")
      .find((b) => b.text().includes("담은 매물 보러 가기"));
    expect(goButton).toBeDefined();

    await goButton.trigger("click");
    expect(push).toHaveBeenCalledWith("/favorite-home");
  });

  it("메시지가 없으면 기본 문구를 쓴다", async () => {
    wrapper.vm.showNotice(undefined);
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain("관심 매물을 처리하지 못했어요.");
  });

  it("알겠어요를 누르면 닫힌다", async () => {
    wrapper.vm.showNotice("관심 매물은 최대 3곳까지 담을 수 있어요.");
    await wrapper.vm.$nextTick();

    const ok = wrapper.findAll("button").find((b) => b.text() === "알겠어요");
    await ok.trigger("click");

    expect(wrapper.find(".confirm-dialog").exists()).toBe(false);
  });
});
