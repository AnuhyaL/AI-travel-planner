import { describe, expect, it } from "vitest";
import { addDays, listTripDates, tripDayCount, tripNightCount } from "./dates.js";

describe("dates", () => {
  it("counts days and nights including both ends", () => {
    expect(tripDayCount("2027-03-10", "2027-03-14")).toBe(5);
    expect(tripNightCount("2027-03-10", "2027-03-14")).toBe(4);
    expect(tripNightCount("2027-03-10", "2027-03-10")).toBe(0);
  });

  it("crosses month, year and daylight-saving boundaries", () => {
    expect(addDays("2027-12-31", 1)).toBe("2028-01-01");
    expect(listTripDates("2027-03-27", "2027-03-29")).toEqual(["2027-03-27", "2027-03-28", "2027-03-29"]);
    expect(tripDayCount("2027-10-30", "2027-11-01")).toBe(3);
  });
});
