import { describe, expect, it } from "vitest";
import { festiveGreeting, isFestive } from "../lib/festive";

describe("isFestive", () => {
  it("is on from 1 to 27 December", () => {
    expect(isFestive("2026-12-01")).toBe(true);
    expect(isFestive("2026-12-25")).toBe(true);
    expect(isFestive("2026-12-27")).toBe(true);
  });

  it("is off either side", () => {
    expect(isFestive("2026-11-30")).toBe(false);
    expect(isFestive("2026-12-28")).toBe(false);
    expect(isFestive("2027-01-01")).toBe(false);
    expect(isFestive("2027-03-21")).toBe(false);
  });

  it("comes back every year", () => {
    expect(isFestive("2027-12-10")).toBe(true);
  });

  it("can be forced on or off", () => {
    expect(isFestive("2027-03-21", "on")).toBe(true);
    expect(isFestive("2026-12-25", "off")).toBe(false);
    expect(isFestive("2026-12-25", " OFF ")).toBe(false);
  });

  it("ignores other settings", () => {
    expect(isFestive("2026-12-25", "")).toBe(true);
    expect(isFestive("2026-11-01", "yes")).toBe(false);
  });
});

describe("festiveGreeting", () => {
  it("counts the sleeps to Christmas", () => {
    expect(festiveGreeting("2026-12-01")).toBe("24 sleeps to Christmas");
    expect(festiveGreeting("2026-12-23")).toBe("2 sleeps to Christmas");
  });

  it("greets the big days", () => {
    expect(festiveGreeting("2026-12-24")).toBe("Christmas Eve");
    expect(festiveGreeting("2026-12-25")).toBe("Merry Christmas");
    expect(festiveGreeting("2026-12-26")).toBe("Happy Boxing Day");
    expect(festiveGreeting("2026-12-27")).toBe("Season's greetings");
  });

  it("falls back outside December", () => {
    expect(festiveGreeting("2027-03-21")).toBe("Season's greetings");
  });
});
