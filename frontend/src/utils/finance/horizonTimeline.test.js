import { beforeEach, describe, expect, it, vi } from "vitest";

// 계산식은 백엔드로 갔다. 여기서 검증할 건 "언제 서버를 부르고 언제 안 부르는지"다.
// 세율·이자 계산 기준값은 백엔드 HorizonPlannerTest 로 옮겼다.
vi.mock("@/api/horizonApi", () => ({ fetchHorizonPlan: vi.fn() }));

import { fetchHorizonPlan } from "@/api/horizonApi";
import { dur, horizonPlan, loadHorizonPlan, resetHorizonPlans } from "./horizonTimeline";

const PLAN = {
  totalFund: 50_000_000,
  monthlyNeed: 1_000_000,
  leftover: 0,
  segments: [{ favoriteId: null, name: "파킹통장·CMA", kind: "park", invest: 6_000_000 }],
  timeline: { fundedMonths: 53, spanMonths: 53, totalInterest: 3_263_509, segs: [] },
};

beforeEach(() => {
  resetHorizonPlans();
  vi.mocked(fetchHorizonPlan).mockReset();
  vi.mocked(fetchHorizonPlan).mockResolvedValue(PLAN);
});

describe("loadHorizonPlan (캐시)", () => {
  it("같은 금액 조합이면 두 번째부터는 서버를 부르지 않는다", async () => {
    await loadHorizonPlan({ monthlyNeed: 1_000_000, totalFund: 50_000_000 });
    await loadHorizonPlan({ monthlyNeed: 1_000_000, totalFund: 50_000_000 });

    expect(fetchHorizonPlan).toHaveBeenCalledTimes(1);
  });

  it("금액이 하나라도 다르면 다시 부른다", async () => {
    await loadHorizonPlan({ monthlyNeed: 1_000_000, totalFund: 50_000_000 });
    await loadHorizonPlan({ monthlyNeed: 2_000_000, totalFund: 50_000_000 });
    await loadHorizonPlan({ monthlyNeed: 2_000_000, totalFund: 60_000_000 });

    expect(fetchHorizonPlan).toHaveBeenCalledTimes(3);
  });

  it("숫자가 아닌 값은 0으로 보낸다 — 화면이 빈 입력을 그대로 흘려도 요청은 성립한다", async () => {
    await loadHorizonPlan({ monthlyNeed: undefined, totalFund: null });

    expect(fetchHorizonPlan).toHaveBeenCalledWith({ monthlyNeed: 0, totalFund: 0 });
  });

  it("실패하면 캐시를 채우지 않고 에러를 올린다 — 0원을 진짜 금액처럼 보여주면 안 된다", async () => {
    vi.mocked(fetchHorizonPlan).mockRejectedValueOnce(new Error("500"));

    await expect(
      loadHorizonPlan({ monthlyNeed: 1_000_000, totalFund: 50_000_000 }),
    ).rejects.toThrow("500");
    expect(horizonPlan({ monthlyNeed: 1_000_000, totalFund: 50_000_000 }).timeline.fundedMonths)
      .toBe(0);
  });

  it("resetHorizonPlans 뒤에는 다시 부른다 — 관심상품이 바뀌면 답도 달라진다", async () => {
    await loadHorizonPlan({ monthlyNeed: 1_000_000, totalFund: 50_000_000 });
    resetHorizonPlans();
    await loadHorizonPlan({ monthlyNeed: 1_000_000, totalFund: 50_000_000 });

    expect(fetchHorizonPlan).toHaveBeenCalledTimes(2);
  });
});

describe("horizonPlan (동기 읽기)", () => {
  it("받아온 뒤에는 서버 응답을 그대로 돌려준다", async () => {
    await loadHorizonPlan({ monthlyNeed: 1_000_000, totalFund: 50_000_000 });

    expect(horizonPlan({ monthlyNeed: 1_000_000, totalFund: 50_000_000 })).toEqual(PLAN);
  });

  it("아직 안 받아왔으면 0으로 채운 값이라 렌더링이 깨지지 않는다", () => {
    const plan = horizonPlan({ monthlyNeed: 1_000_000, totalFund: 50_000_000 });

    expect(plan.segments).toEqual([]);
    expect(plan.timeline.segs).toEqual([]);
    expect(plan.timeline.fundedMonths).toBe(0);
  });
});

describe("dur (표시 서식)", () => {
  it("개월 수를 년/개월로 읽어 준다", () => {
    expect(dur(6)).toBe("6개월");
    expect(dur(12)).toBe("1년");
    expect(dur(53)).toBe("4년 5개월");
    expect(dur(600)).toBe("50년 이상");
  });
});
