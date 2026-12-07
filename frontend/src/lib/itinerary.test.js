import { describe, expect, it } from "vitest";
import { backupActivities, formatClock, formatDuration, hoursForDate, mainActivities, mapsLink } from "./itinerary.js";

describe("itinerary helpers", () => {
  it("formats times and durations", () => {
    expect(formatClock("09:30:00")).toBe("09:30");
    expect(formatClock(null)).toBe("");
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(120)).toBe("2 h");
    expect(formatDuration(150)).toBe("2 h 30 min");
  });

  it("picks the opening hours line for the right weekday", () => {
    const hours = ["Monday: 9:00 AM - 5:00 PM", "Tuesday: Closed"];
    expect(hoursForDate(hours, "2027-01-05")).toBe("Tuesday: Closed"); // a Tuesday
    expect(hoursForDate(hours, "2027-01-06")).toBe("");
    expect(hoursForDate([], "2027-01-05")).toBe("");
  });

  it("builds Google Maps links without any API key", () => {
    expect(mapsLink({ placeDetails: { mapsUrl: "https://maps.google.com/?cid=1" } })).toBe("https://maps.google.com/?cid=1");
    const byCoords = mapsLink({ latitude: 35, longitude: 135.5, googlePlaceId: "abc", title: "x" });
    expect(byCoords).toContain("query=35%2C135.5");
    expect(byCoords).toContain("query_place_id=abc");
    expect(mapsLink({ title: "Old town walk" })).toContain("query=Old+town+walk");
  });

  it("splits planned activities from backups", () => {
    const day = { activities: [{ id: 1, isBackup: false }, { id: 2, isBackup: true }] };
    expect(mainActivities(day).map((a) => a.id)).toEqual([1]);
    expect(backupActivities(day).map((a) => a.id)).toEqual([2]);
    expect(mainActivities(undefined)).toEqual([]);
  });
});
