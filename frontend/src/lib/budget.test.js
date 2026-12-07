import { describe, expect, it } from "vitest";
import { estimateAllocation, perPersonPerDay, summarizeExpenses } from "./budget.js";

const trip = { startDate: "2027-03-10", endDate: "2027-03-14", budget: 2500, travelers: 2, travelStyles: ["food"] };

describe("estimateAllocation", () => {
  it("always adds up exactly to the budget", () => {
    for (const styles of [[], ["luxury"], ["budget", "nature", "food"]]) {
      const rows = estimateAllocation({ ...trip, travelStyles: styles, budget: 1999 });
      expect(rows.reduce((s, r) => s + r.amount, 0)).toBe(1999);
    }
  });

  it("gives food more for food lovers", () => {
    const food = estimateAllocation(trip).find((r) => r.key === "food");
    const plain = estimateAllocation({ ...trip, travelStyles: [] }).find((r) => r.key === "food");
    expect(food.amount).toBeGreaterThan(plain.amount);
  });

  it("skips accommodation on a day trip", () => {
    const rows = estimateAllocation({ ...trip, endDate: trip.startDate });
    expect(rows.find((r) => r.key === "accommodation").amount).toBe(0);
  });
});

describe("expenses", () => {
  it("sums by category and ignores unknown categories", () => {
    const { byCategory, total } = summarizeExpenses([
      { category: "food", amount: 10.5 },
      { category: "food", amount: 4.5 },
      { category: "transport", amount: 20 },
      { category: "bogus", amount: 99 },
    ]);
    expect(byCategory.food).toBe(15);
    expect(total).toBe(35);
  });

  it("per person per day", () => {
    expect(perPersonPerDay(trip)).toBe(250);
  });
});
