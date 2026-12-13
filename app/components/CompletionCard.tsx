"use client";

import type { PlanSection } from "@/lib/phases";
import {
  percentDone,
  runningTotals,
  type SessionCounts,
  type WeekCompletion,
} from "@/lib/stats";
import type { ChartView } from "./chart";
import WeeklyChart, { type WeeklySeries } from "./WeeklyChart";

type SeriesKey = "total" | "runs" | "strength";

// Fixed colour slots: each line keeps its colour whichever lines are shown.
const SERIES: { key: SeriesKey; name: string; colour: string }[] = [
  { key: "total", name: "Total", colour: "var(--series-1)" },
  { key: "runs", name: "Runs", colour: "var(--series-2)" },
  { key: "strength", name: "Strength", colour: "var(--series-3)" },
];
const PERCENT_AXIS = { top: 100, step: 25 };

interface Props {
  weeks: WeekCompletion[]; // one per week of the plan
  dates: string[]; // every day of the plan, for the shared x axis
  today: string;
  sections: PlanSection[]; // the plan's main phases, marked on the chart
  view: ChartView; // running totals, or each week on its own
}

/** Adds up the counts of several weeks. */
function sumCounts(counts: SessionCounts[]): SessionCounts {
  const sum = counts.reduce(
    (acc, c) => ({
      total: acc.total + c.total,
      due: acc.due + c.due,
      done: acc.done + c.done,
      partial: acc.partial + c.partial,
    }),
    { total: 0, due: 0, done: 0, partial: 0 },
  );
  return sum;
}

/** "80%" from a percentage. */
function formatPercent(percent: number): string {
  const text = `${Math.round(percent)}%`;
  return text;
}

/** Share of due sessions done, week by week: all, runs and strength. */
export default function CompletionCard({ weeks, dates, today, sections, view }: Props) {
  const hasStrength = weeks.some((w) => w.strength.total > 0);
  // Without strength sessions the total is the runs line, so show that alone.
  const shownSeries = hasStrength ? SERIES : SERIES.filter((s) => s.key === "runs");
  const overall = percentDone(sumCounts(weeks.map((w) => w.total)));
  const measured = weeks.filter((w) => w.started && w.total.due > 0);
  const fullWeeks = measured.filter((w) => percentDone(w.total) === 100).length;
  const cumulative = view === "cumulative";
  const shown = cumulative ? runningTotals(weeks) : weeks;
  const series: WeeklySeries[] = shownSeries.map((s) => {
    const counted = (w: WeekCompletion): boolean => w.started && w[s.key].due > 0;
    const line: WeeklySeries = {
      ...s,
      values: shown.map((w) => (w.started ? percentDone(w[s.key]) : null)),
      fractions: shown.map((w) =>
        counted(w) ? [w[s.key].done + w[s.key].partial, w[s.key].due] : null,
      ),
      missing: `No ${s.name.toLowerCase()} due${cumulative ? " yet" : ""}`,
    };
    return line;
  });

  const card = (
    <section className="card panel">
      <h2>Sessions done by week</h2>
      {overall !== null ? (
        <div className="distance-summary">
          <p>
            <strong className="figure">{formatPercent(overall)}</strong> of sessions due
            so far done
          </p>
          <p className="muted small">
            Everything due done in {fullWeeks} of {measured.length}{" "}
            {measured.length === 1 ? "week" : "weeks"}.
          </p>
        </div>
      ) : (
        <p className="muted small prediction-empty">No sessions due yet.</p>
      )}
      {measured.length > 0 && (
        <WeeklyChart
          key={view}
          weekStarts={weeks.map((w) => w.weekCommencing)}
          dates={dates}
          today={today}
          sections={sections}
          series={series}
          axis={PERCENT_AXIS}
          tick={(v) => `${v}%`}
          format={formatPercent}
          label={
            cumulative
              ? "Share of the sessions due so far that were done, at each week of the plan."
              : "Share of each week’s due sessions that were done."
          }
          tableHeading={
            cumulative ? "Sessions done so far, by week" : "Sessions done each week"
          }
          endLabels
        />
      )}
      <p className="muted small chart-note">
        {cumulative
          ? "Sessions done so far, in full or partly, out of all those due up to each week."
          : "Each week’s sessions done, in full or partly, out of those due by today."}
      </p>
    </section>
  );
  return card;
}
