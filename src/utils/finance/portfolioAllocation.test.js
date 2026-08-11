import { describe, it, expect } from "vitest";
import { maturityFromName } from "./portfolioAllocation";

describe("maturityFromName", () => {
  it("YY-MM과 YYYY-MM을 모두 YYYY-MM으로 뽑는다", () => {
    expect(maturityFromName("KODEX 26-12 금융채(AA-이상)액티브")).toBe("2026-12");
    expect(maturityFromName("TIGER 28-04 회사채(A+이상)액티브")).toBe("2028-04");
    expect(maturityFromName("KODEX 2028-12 회사채(AA-이상)")).toBe("2028-12");
  });

  it("만기형이 아니면 null (기간범위·등급·일반ETF·빈값)", () => {
    // 뒤 두 자리가 월(1~12) 밖 → 잔존기간 범위이지 만기 아님
    expect(maturityFromName("KODEX 국고채10-20년")).toBeNull();
    expect(maturityFromName("KBSTAR 채권13-25혼합")).toBeNull();
    // 신용등급 표기의 하이픈 오탐 방지
    expect(maturityFromName("KODEX 종합채권(AA-이상)액티브")).toBeNull();
    expect(maturityFromName("KODEX 200")).toBeNull();
    expect(maturityFromName("TIGER 미국채10년")).toBeNull();
    expect(maturityFromName(null)).toBeNull();
  });
});
