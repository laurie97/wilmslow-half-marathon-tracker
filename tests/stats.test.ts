import { describe, expect, it } from "vitest";
import { matchPlan } from "../lib/matching";
import {
  countRuns,
  countStrength,
  cumulativeDistance,
  fastestSession,
  halfMarathons,
  longestRun,
  percentDone,
  runningTotals,
  seasonStats,
  weeklyCompletion,
  weeklyDistance,
} from "../lib/stats";
import type { Activity, Plan, PlanSession } from "../lib/types";

function s(id: string, date: string, type: string, km?: number): PlanSession {
  const session: PlanSession = {
    id,
    date,
    day: "",
    type,
    title: id,
    est_distance_km: km,
  };
  return session;
}

let nextId = 1;
function run(date: string, km: number, paceS = 330): Activity {
  const activity: Activity = {
    id: nextId++,
    name: `Run ${date}`,
    date,
    startLocal: `${date}T07:00:00`,
    sportType: "Run",
    distanceKm: km,
    movingTimeS: Math.round(km * paceS),
    avgHr: 150,
  };
  return activity;
}

// Two weeks from Mon 16 Nov 2026.
const plan: Plan = {
  weeks: [
    {
      week: 1,
      week_commencing: "2026-11-16",
      phase: "base",
      sessions: [
        s("w1-strength", "2026-11-16", "strength"),
        s("w1-intervals", "2026-11-17", "intervals", 7),
        s("w1-tempo", "2026-11-19", "tempo", 8),
        s("w1-long", "2026-11-22", "long_run", 12),
      ],
    },
    {
      week: 2,
      week_commencing: "2026-11-23",
      phase: "base",
      sessions: [
        s("w2-intervals", "2026-11-24", "intervals", 7),
        s("w2-tempo", "2026-11-26", "tempo", 8),
        s("w2-long", "2026-11-29", "long_run", 14),
      ],
    },
  ],
};

const TODAY = "2026-11-25";
const activities = [
  run("2026-11-17", 7.2, 300), // intervals, 5:00/km
  run("2026-11-19", 5, 290), // tempo, short: partial
  run("2026-11-22", 12.4, 360), // long run
  run("2026-11-24", 7.1, 280), // intervals, 4:40/km
];
const weeks = matchPlan(plan, activities, [], TODAY);

describe("countRuns", () => {
  it("counts run sessions only, with done, partial and due", () => {
    const counts = countRuns(weeks, TODAY);
    expect(counts).toEqual({ total: 6, due: 4, done: 3, partial: 1 });
  });
});

describe("countStrength", () => {
  // A second strength session in week 2, so there is one due and one to come.
  const withStrength: Plan = structuredClone(plan);
  withStrength.weeks[1].sessions.push(s("w2-strength", "2026-11-27", "strength"));

  it("counts strength sessions only, ticked by hand", () => {
    const ticked = matchPlan(
      withStrength,
      activities,
      [{ sessionId: "w1-strength", status: "partial", activityIds: null }],
      TODAY,
    );
    expect(countStrength(ticked, TODAY)).toEqual({
      total: 2,
      due: 1,
      done: 0,
      partial: 1,
    });
    expect(seasonStats(ticked, TODAY).strength.partial).toBe(1);
  });

  it("counts a session ticked early as due", () => {
    const early = matchPlan(
      withStrength,
      activities,
      [{ sessionId: "w2-strength", status: "done", activityIds: null }],
      TODAY,
    );
    expect(countStrength(early, TODAY)).toEqual({
      total: 2,
      due: 2,
      done: 1,
      partial: 0,
    });
  });

  it("leaves strength out of the run counts", () => {
    expect(countRuns(weeks, TODAY).total).toBe(6);
  });
});

describe("weeklyCompletion", () => {
  const withStrength: Plan = structuredClone(plan);
  withStrength.weeks[1].sessions.push(s("w2-strength", "2026-11-27", "strength"));
  const ticked = matchPlan(
    withStrength,
    activities,
    [{ sessionId: "w1-strength", status: "done", activityIds: null }],
    TODAY,
  );
  const weekly = weeklyCompletion(ticked, TODAY);

  it("has one entry per week of the plan", () => {
    expect(weekly.map((w) => w.weekCommencing)).toEqual(["2026-11-16", "2026-11-23"]);
    expect(weekly.every((w) => w.started)).toBe(true);
  });

  it("counts each week's runs and strength, and both together", () => {
    expect(weekly[0].runs).toEqual({ total: 3, due: 3, done: 2, partial: 1 });
    expect(weekly[0].strength).toEqual({ total: 1, due: 1, done: 1, partial: 0 });
    expect(weekly[0].total).toEqual({ total: 4, due: 4, done: 3, partial: 1 });
  });

  it("only counts sessions due by today in the current week", () => {
    expect(weekly[1].runs).toEqual({ total: 3, due: 1, done: 1, partial: 0 });
    expect(weekly[1].strength).toEqual({ total: 1, due: 0, done: 0, partial: 0 });
    expect(weekly[1].total).toEqual({ total: 4, due: 1, done: 1, partial: 0 });
  });

  it("marks weeks that haven't started", () => {
    const early = weeklyCompletion(ticked, "2026-11-20");
    expect(early.map((w) => w.started)).toEqual([true, false]);
  });

  it("adds up to the season's counts", () => {
    const stats = seasonStats(ticked, TODAY);
    const due = stats.weekly.reduce((acc, w) => acc + w.total.due, 0);
    expect(due).toBe(stats.runs.due + stats.strength.due);
  });
});

describe("runningTotals", () => {
  const withStrength: Plan = structuredClone(plan);
  withStrength.weeks[1].sessions.push(s("w2-strength", "2026-11-27", "strength"));
  const ticked = matchPlan(
    withStrength,
    activities,
    [{ sessionId: "w1-strength", status: "done", activityIds: null }],
    TODAY,
  );
  const totals = runningTotals(weeklyCompletion(ticked, TODAY));

  it("keeps the first week as it is", () => {
    expect(totals[0].total).toEqual({ total: 4, due: 4, done: 3, partial: 1 });
  });

  it("adds each week to the weeks before it", () => {
    expect(totals[1].runs).toEqual({ total: 6, due: 4, done: 3, partial: 1 });
    expect(totals[1].strength).toEqual({ total: 2, due: 1, done: 1, partial: 0 });
    expect(totals[1].total).toEqual({ total: 8, due: 5, done: 4, partial: 1 });
    expect(totals[1].weekCommencing).toBe("2026-11-23");
  });

  it("ends on the season's figures", () => {
    const stats = seasonStats(ticked, TODAY);
    expect(totals[1].runs).toEqual(stats.runs);
    expect(totals[1].strength).toEqual(stats.strength);
  });
});

describe("weeklyDistance", () => {
  it("gives each week's planned and actual km", () => {
    expect(weeklyDistance(weeks, TODAY)).toEqual([
      {
        weekCommencing: "2026-11-16",
        weekEnding: "2026-11-22",
        plannedKm: 27,
        actualKm: 24.6,
      },
      {
        weekCommencing: "2026-11-23",
        weekEnding: "2026-11-29",
        plannedKm: 29,
        actualKm: 7.1,
      },
    ]);
  });

  it("has no actual km before a week starts", () => {
    expect(weeklyDistance(weeks, "2026-11-20")[1].actualKm).toBeNull();
  });

  it("adds up to the cumulative distance", () => {
    const points = cumulativeDistance(weeks, TODAY);
    const planned = weeklyDistance(weeks, TODAY).reduce((a, w) => a + w.plannedKm, 0);
    expect(planned).toBe(points[points.length - 1].expectedKm);
  });
});

describe("percentDone", () => {
  it("counts partly done sessions as done", () => {
    expect(percentDone({ total: 5, due: 4, done: 2, partial: 1 })).toBe(75);
  });

  it("is null when nothing is due", () => {
    expect(percentDone({ total: 2, due: 0, done: 0, partial: 0 })).toBeNull();
  });
});

describe("cumulativeDistance", () => {
  const points = cumulativeDistance(weeks, TODAY);

  it("has one point per day of the plan", () => {
    expect(points).toHaveLength(14);
    expect(points[0].date).toBe("2026-11-16");
    expect(points[13].date).toBe("2026-11-29");
  });

  it("adds planned km on each session's date", () => {
    expect(points[0].expectedKm).toBe(0);
    expect(points[1].expectedKm).toBe(7);
    expect(points[13].expectedKm).toBe(56);
  });

  it("adds actual km up to today, then stops", () => {
    const today = points.find((p) => p.date === TODAY);
    expect(today?.actualKm).toBe(31.7);
    expect(points.find((p) => p.date === "2026-11-26")?.actualKm).toBeNull();
  });
});

describe("best runs", () => {
  it("finds the fastest session of a type by average pace", () => {
    const best = fastestSession(weeks, "intervals");
    expect(best?.title).toBe("w2-intervals");
    expect(best?.paceSPerKm).toBeCloseTo(280, 0);
  });

  it("returns null when no session of that type has been run", () => {
    expect(fastestSession(weeks, "race")).toBeNull();
  });

  it("finds the longest run and names its session", () => {
    const longest = longestRun(weeks);
    expect(longest?.distanceKm).toBe(12.4);
    expect(longest?.title).toBe("w1-long");
  });
});

describe("seasonStats", () => {
  it("summarises distance to date and for the whole plan", () => {
    const stats = seasonStats(weeks, TODAY);
    expect(stats.actualToDateKm).toBe(31.7);
    expect(stats.expectedToDateKm).toBe(34);
    expect(stats.plannedTotalKm).toBe(56);
    expect(stats.fastestTempo?.title).toBe("w1-tempo");
  });

  it("copes with an empty plan", () => {
    const stats = seasonStats([], TODAY);
    expect(stats.distance).toEqual([]);
    expect(stats.longestRun).toBeNull();
    expect(stats.runs.total).toBe(0);
  });
});

describe("planned distance to date", () => {
  it("leaves out today's session until the day is over", () => {
    const stats = seasonStats(weeks, "2026-11-24");
    expect(stats.expectedToDateKm).toBe(27);
    expect(stats.actualToDateKm).toBe(31.7);
  });
});

describe("half marathons' worth", () => {
  it("converts km to half marathons", () => {
    expect(halfMarathons(42.195)).toBeCloseTo(2, 5);
  });

  it("totals time on feet for every run so far", () => {
    const stats = seasonStats(weeks, TODAY);
    const expected = activities.reduce((acc, a) => acc + a.movingTimeS, 0);
    expect(stats.timeOnFeetS).toBe(expected);
  });
});
