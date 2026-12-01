// Copy-and-paste text for a Strava activity description: the session at the
// average pace achieved on the reps, then each rep's pace (pure, unit-tested).
//
// Example:
//   4 x 1.2 km @ 4:39/km
//   Reps: 4:36 · 4:38 · 4:40 · 4:42

import { paceClock } from "./format";
import type { RepSummary } from "./reps";
import type { PlanSession } from "./types";

/**
 * The session line, e.g. "8 x 400 m @ 4:07/km": the title with any planned
 * pace swapped for the average pace achieved on the reps.
 */
export function sessionLine(session: PlanSession, reps: RepSummary): string {
  const title = session.title.split("@")[0].trim();
  const line = `${title} @ ${paceClock(reps.paceSPerKm)}/km`;
  return line;
}

/** The full text to paste into Strava: the session, then each rep's pace. */
export function stravaText(session: PlanSession, reps: RepSummary): string {
  const splits = reps.laps.map((lap) =>
    paceClock(lap.movingTimeS / (lap.distanceM / 1000)),
  );
  const lines = [sessionLine(session, reps), `Reps: ${splits.join(" · ")}`];
  const text = lines.join("\n");
  return text;
}
