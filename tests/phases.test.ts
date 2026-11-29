import { describe, expect, it } from "vitest";
import demoPlan from "../data/demo-plan.json";
import { addDays } from "../lib/dates";
import {
  describeSections,
  planSections,
  sectionAt,
  type PhaseWeek,
} from "../lib/phases";
import type { Plan } from "../lib/types";

/** Plan weeks from Monday 2 Nov 2026, one phase id per week. */
function weeks(phases: string[], names: Record<string, string> = {}): PhaseWeek[] {
  const result = phases.map((phase, i) => {
    const weekCommencing = addDays("2026-11-02", i * 7);
    const week: PhaseWeek = {
      weekCommencing,
      weekEnding: addDays(weekCommencing, 6),
      phase,
      phaseName: names[phase] ?? phase,
    };
    return week;
  });
  return result;
}

describe("planSections", () => {
  it("folds short phases into the section before them", () => {
    const names = { base: "Base", build: "Build", race: "Race-specific" };
    const plan = weeks(
      [
        "kickoff",
        "base",
        "base",
        "base",
        "xmas",
        "build",
        "build",
        "build",
        "deload",
      ].concat(["race", "race", "race", "taper"]),
      names,
    );
    expect(planSections(plan)).toEqual([
      { name: "Base", start: "2026-11-02", end: "2026-12-06" },
      { name: "Build", start: "2026-12-07", end: "2027-01-03" },
      { name: "Race-specific", start: "2027-01-04", end: "2027-01-31" },
    ]);
  });

  it("splits the demo plan's phases into Base, Build and Race-specific", () => {
    const phases = (demoPlan as Plan).phases ?? [];
    const ids = phases.flatMap((p) => p.weeks.map((w) => ({ w, id: p.id })));
    const order = ids.sort((a, b) => a.w - b.w).map((x) => x.id);
    const names = Object.fromEntries(phases.map((p) => [p.id, p.name]));
    const plan = weeks(order, names);
    expect(planSections(plan)).toEqual([
      { name: "Base", start: "2026-11-02", end: "2026-12-20" },
      { name: "Build", start: "2026-12-21", end: "2027-01-24" },
      { name: "Race-specific", start: "2027-01-25", end: "2027-03-07" },
    ]);
  });

  it("uses the longest phases when none lasts three weeks", () => {
    const plan = weeks(["a", "a", "b", "c", "c", "d"], { a: "A", c: "C" });
    expect(planSections(plan).map((s) => [s.name, s.start, s.end])).toEqual([
      ["A", "2026-11-02", "2026-11-22"],
      ["C", "2026-11-23", "2026-12-13"],
    ]);
  });

  it("tidies up phase ids without a name", () => {
    const plan = weeks(
      ["base", "base", "base", "race_specific"].concat([
        "race_specific",
        "race_specific",
      ]),
    );
    expect(planSections(plan).map((s) => s.name)).toEqual(["Base", "Race specific"]);
  });

  it("joins a phase that comes back into one section", () => {
    const plan = weeks(["base", "base", "base", "xmas", "base", "base", "base"]);
    expect(planSections(plan)).toEqual([]);
  });

  it("is empty with one phase or none", () => {
    expect(planSections(weeks(["base", "base", "base"]))).toEqual([]);
    expect(planSections(weeks(["", "", ""]))).toEqual([]);
    expect(planSections([])).toEqual([]);
  });
});

describe("sectionAt and describeSections", () => {
  const sections = planSections(
    weeks(["base", "base", "base", "build", "build", "build"], {
      base: "Base",
      build: "Build",
    }),
  );

  it("finds the section a day falls in", () => {
    expect(sectionAt(sections, "2026-11-22")?.name).toBe("Base");
    expect(sectionAt(sections, "2026-11-23")?.name).toBe("Build");
    expect(sectionAt(sections, "2026-10-01")).toBeNull();
  });

  it("describes the sections for screen readers", () => {
    expect(describeSections(sections, (d) => d)).toBe(
      " Dotted lines mark the plan’s phases: Base from 2026-11-02, Build from 2026-11-23.",
    );
    expect(describeSections([], (d) => d)).toBe("");
  });
});
