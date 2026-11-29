// Groups a plan's weeks into the main training blocks (e.g. Base, Build,
// Race-specific) that the progress and compare charts mark with dotted lines.

import type { WeekResult } from "./types";

export interface PlanSection {
  name: string;
  start: string; // first day, YYYY-MM-DD (a Monday)
  end: string; // last day, YYYY-MM-DD (a Sunday)
}

export type PhaseWeek = Pick<
  WeekResult,
  "weekCommencing" | "weekEnding" | "phase" | "phaseName"
>;

// A phase this long or longer is a section of its own; shorter ones (Christmas,
// a deload week, the taper) belong to the section before them.
export const MIN_SECTION_WEEKS = 3;

interface PhaseRun extends PlanSection {
  phase: string;
  weeks: number;
}

/** The phase's name, or its id tidied up ("race_specific" -> "Race specific"). */
function phaseLabel(week: PhaseWeek): string {
  const phase = week.phase ?? "";
  const named = week.phaseName && week.phaseName !== phase ? week.phaseName : "";
  const words = (named || phase).replace(/_/g, " ").trim();
  const label = words.charAt(0).toUpperCase() + words.slice(1);
  return label;
}

/** Consecutive weeks of the same phase, as one run each. */
function phaseRuns(weeks: PhaseWeek[]): PhaseRun[] {
  const runs: PhaseRun[] = [];
  for (const week of weeks) {
    const last = runs[runs.length - 1];
    if (last && last.phase === (week.phase ?? "")) {
      last.end = week.weekEnding;
      last.weeks += 1;
    } else {
      runs.push({
        phase: week.phase ?? "",
        name: phaseLabel(week),
        start: week.weekCommencing,
        end: week.weekEnding,
        weeks: 1,
      });
    }
  }
  return runs;
}

/**
 * The plan's main sections, in order. A phase of at least MIN_SECTION_WEEKS
 * weeks starts a section (if no phase is that long, the longest phases do);
 * shorter phases join the section before them, or the first section if they
 * come before it. Empty when there are fewer than two sections to tell apart.
 */
export function planSections(weeks: PhaseWeek[]): PlanSection[] {
  const runs = phaseRuns(weeks);
  const named = runs.filter((r) => r.name !== "");
  const longest = Math.max(0, ...named.map((r) => r.weeks));
  const minWeeks = Math.min(MIN_SECTION_WEEKS, longest);
  const sections: PlanSection[] = [];
  let pendingStart: string | null = null;
  for (const run of runs) {
    const last = sections[sections.length - 1];
    const major = run.name !== "" && run.weeks >= minWeeks;
    if (major && last?.name !== run.name) {
      sections.push({ name: run.name, start: pendingStart ?? run.start, end: run.end });
      pendingStart = null;
    } else if (last) {
      last.end = run.end;
    } else {
      pendingStart = pendingStart ?? run.start;
    }
  }
  const result = sections.length >= 2 ? sections : [];
  return result;
}

/** The section a date falls in, if any. */
export function sectionAt(sections: PlanSection[], date: string): PlanSection | null {
  const section = sections.find((s) => s.start <= date && date <= s.end) ?? null;
  return section;
}

/** "Phases: Base from 16 Nov, Build from 4 Jan." for a chart's screen-reader label. */
export function describeSections(
  sections: PlanSection[],
  formatDate: (date: string) => string,
): string {
  if (sections.length === 0) {
    const none = "";
    return none;
  }
  const parts = sections.map((s) => `${s.name} from ${formatDate(s.start)}`);
  const text = ` Dotted lines mark the plan’s phases: ${parts.join(", ")}.`;
  return text;
}
