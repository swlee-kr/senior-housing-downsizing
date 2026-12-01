import { mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: { homeId: "1" } }),
}));

let resolveDetail;
const detail = vi.fn(
  () =>
    new Promise((resolve) => {
      resolveDetail = resolve;
    })
);
vi.mock("@/api/propertyDetailApi", () => ({
  fetchPropertyDetail: (...args) => detail(...args),
}));

import PropertyDetail from "./PropertyDetail.vue";

const section = { grade: "A", items: [], details: [] };
const PROPERTY = {
  id: 1,
  name: "테스트단지",
  evaluation: { safety: section, convenience: section, asset: section },
};

function open() {
  return mount(PropertyDetail, {
    global: { stubs: { AppHeader: true, EvaluationSection: true } },
  });
}

async function tick(wrapper, ms) {
  vi.advanceTimersByTime(ms);
  await wrapper.vm.$nextTick();
}

describe("매물 상세의 로딩 화면", () => {
  let wrapper;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
    vi.useRealTimers();
  });

  it("AI 요약을 기다리는 동안 설문에서 쓰던 로딩 카드를 보여준다", async () => {
    wrapper = open();
    await tick(wrapper, 300);

    expect(wrapper.find(".searching-card").exists()).toBe(true);
    expect(wrapper.text()).toContain("이 집의 점수를 살펴보고 있어요");
  });

  it("기다리는 동안 진행률과 문구가 올라간다", async () => {
    wrapper = open();
    await tick(wrapper, 300);
    await tick(wrapper, 700);

    expect(wrapper.text()).toContain("25%");
    expect(wrapper.text()).toContain("주변 시설을 하나씩 세어보는 중이에요");

    await tick(wrapper, 700);
    expect(wrapper.text()).toContain("고르신 기준에 맞춰 정리하고 있어요");
  });

  it("저장된 요약이라 곧바로 끝나면 로딩 카드를 아예 띄우지 않는다", async () => {
    wrapper = open();
    await tick(wrapper, 100);

    resolveDetail(PROPERTY);
    await wrapper.vm.$nextTick();
    await tick(wrapper, 1000);

    expect(wrapper.find(".searching-card").exists()).toBe(false);
  });

  it("응답이 오면 100%를 찍고 사라진다", async () => {
    wrapper = open();
    await tick(wrapper, 300);
    expect(wrapper.find(".searching-card").exists()).toBe(true);

    resolveDetail(PROPERTY);
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain("100%");

    await tick(wrapper, 400);
    expect(wrapper.find(".searching-card").exists()).toBe(false);
  });
});
