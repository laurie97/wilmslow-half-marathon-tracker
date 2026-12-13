"use client";

import { useState } from "react";
import { formatShortDate } from "@/lib/format";
import { describeSections, sectionAt, type PlanSection } from "@/lib/phases";
import { percentDone, type SessionCounts, type WeekCompletion } from "@/lib/stats";
import { CHART, PLOT_H, indexAt, weekTicks, xAt } from "./chart";
import PhaseMarks from "./PhaseMarks";

type SeriesKey = "total" | "runs" | "strength";

interface Series {
  key: SeriesKey;
  name: string;
  colour: string;
}

// Fixed colour slots: each line keeps its colour whichever lines are shown.
const SERIES: Series[] = [
  { key: "total", name: "Total", colour: "var(--series-1)" },
  { key: "runs", name: "Runs", colour: "var(--series-2)" },
  { key: "strength", name: "Strength", colour: "var(--series-3)" },
];
const Y_TICKS = [0, 25, 50, 75, 100];
const LABEL_GAP = 11;
const CHAR_W = 5.6; // rough width of a 10px character, for the end labels

interface Props {
  weeks: WeekCompletion[]; // one per week of the plan
  dates: string[]; // every day of the plan, for the shared x axis
  today: string;
  sections: PlanSection[]; // the plan's main phases, marked on the chart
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

/** Share of each week's due sessions done: all, runs and strength. */
export default function CompletionCard({ weeks, dates, today, sections }: Props) {
  const hasStrength = weeks.some((w) => w.strength.total > 0);
  // Without strength sessions the total is the runs line, so show that alone.
  const series = hasStrength ? SERIES : SERIES.filter((s) => s.key === "runs");
  const overall = percentDone(sumCounts(weeks.map((w) => w.total)));
  const measured = weeks.filter((w) => w.started && w.total.due > 0);
  const fullWeeks = measured.filter((w) => percentDone(w.total) === 100).length;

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
        <CompletionChart
          weeks={weeks}
          dates={dates}
          today={today}
          sections={sections}
          series={series}
        />
      )}
      <p className="muted small chart-note">
        Each week&rsquo;s sessions done, in full or partly, out of those due by today.
      </p>
    </section>
  );
  return card;
}

/** The week's percentage for one line, or null before the week or with none due. */
function weekValue(week: WeekCompletion, key: SeriesKey): number | null {
  const value = week.started ? percentDone(week[key]) : null;
  return value;
}

/** SVG path through the weeks with a value, joined across weeks with none due. */
function linePath(
  values: (number | null)[],
  x: (k: number) => number,
  y: (v: number) => number,
): string {
  const parts = values
    .map((v, k) => ({ v, k }))
    .filter((p): p is { v: number; k: number } => p.v !== null)
    .map((p, j) => `${j === 0 ? "M" : "L"} ${x(p.k).toFixed(1)} ${y(p.v).toFixed(1)}`);
  const path = parts.join(" ");
  return path;
}

/** Spreads label y positions apart so they don't overlap. */
function spreadLabels<T extends { y: number }>(labels: T[]): T[] {
  const sorted = [...labels].sort((a, b) => a.y - b.y);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].y - sorted[i - 1].y < LABEL_GAP) {
      sorted[i] = { ...sorted[i], y: sorted[i - 1].y + LABEL_GAP };
    }
  }
  return sorted;
}

/** One line per kind of session, a point per week, with a crosshair tooltip. */
function CompletionChart({
  weeks,
  dates,
  today,
  sections,
  series,
}: Props & { series: Series[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const n = dates.length;
  // Each week's point sits mid-week (Thursday) on the plan's daily x axis.
  const mids = weeks.map((w) => Math.max(dates.indexOf(w.weekCommencing), 0) + 3);
  const xDay = (i: number): number => xAt(i, n);
  const x = (k: number): number => xDay(mids[k]);
  const y = (v: number): number => CHART.top + PLOT_H - (v / 100) * PLOT_H;
  const baseline = y(0);

  const lines = series.map((s) => {
    const values = weeks.map((w) => weekValue(w, s.key));
    const end = values.reduce<number>((last, v, k) => (v !== null ? k : last), -1);
    const line = { ...s, values, end };
    return line;
  });
  const ends = lines.filter((l) => l.end >= 0);
  // End labels in one column beside the latest point, on its left if the
  // right-hand side has no room.
  const spread = spreadLabels(
    ends.map((l) => ({
      key: l.key,
      text: `${l.name} ${formatPercent(l.values[l.end] ?? 0)}`,
      y: y(l.values[l.end] ?? 0) + 3.5,
    })),
  );
  const overflow = Math.max((spread[spread.length - 1]?.y ?? 0) - (baseline - 2), 0);
  const labels = spread.map((l) => ({ ...l, y: l.y - overflow }));
  const column = Math.max(CHART.left, ...ends.map((l) => x(l.end)));
  const widest = Math.max(0, ...labels.map((l) => l.text.length * CHAR_W));
  const flip = column + 8 + widest > CHART.width;
  const labelX = flip ? column - 8 : column + 8;
  const xTicks = weekTicks(dates);
  const todayIndex = dates.indexOf(today);

  /** Snaps the crosshair to the week nearest the pointer. */
  const onMove = (event: React.PointerEvent<SVGSVGElement>): void => {
    const day = indexAt(event, n);
    const nearest = mids.reduce(
      (best, mid, k) => (Math.abs(mid - day) < Math.abs(mids[best] - day) ? k : best),
      0,
    );
    setHover(nearest);
  };
  const hovered = hover !== null ? weeks[hover] : null;
  const hoveredPhase = hovered ? sectionAt(sections, hovered.weekCommencing) : null;
  const tipLeft = hover !== null ? (x(hover) / CHART.width) * 100 : 0;
  const latest = ends.map((l) => `${l.name} ${formatPercent(l.values[l.end] ?? 0)}`);
  const label = `Share of each week’s due sessions done, by week. Latest week: ${latest.join(", ")}.${describeSections(sections, formatShortDate)}`;

  const chart = (
    <div className="chart">
      <ul className="legend">
        {series.map((s) => (
          <li key={s.key}>
            <span className="line-key" style={{ background: s.colour }} />
            {s.name}
          </li>
        ))}
      </ul>
      <div className="chart-frame">
        <svg
          viewBox={`0 0 ${CHART.width} ${CHART.height}`}
          role="img"
          aria-label={label}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {Y_TICKS.map((v) => (
            <g key={v}>
              <line
                x1={CHART.left}
                x2={CHART.width - CHART.right}
                y1={y(v)}
                y2={y(v)}
                className="grid"
              />
              <text x={CHART.left - 6} y={y(v) + 3.5} className="tick" textAnchor="end">
                {v}%
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text
              key={t.date}
              x={xDay(t.i)}
              y={CHART.height - 6}
              className="tick"
              textAnchor={t.i === 0 ? "start" : "middle"}
            >
              {formatShortDate(t.date)}
            </text>
          ))}
          <PhaseMarks sections={sections} dates={dates} x={xDay} />
          {todayIndex >= 0 && (
            <g>
              <line
                x1={xDay(todayIndex)}
                x2={xDay(todayIndex)}
                y1={CHART.top}
                y2={baseline}
                className="today-line"
              />
              <text
                x={xDay(todayIndex) + (todayIndex > n * 0.8 ? -4 : 4)}
                y={baseline - 4}
                className="tick"
                textAnchor={todayIndex > n * 0.8 ? "end" : "start"}
              >
                Today
              </text>
            </g>
          )}
          {/* Total last, on top: it lies between the other two. */}
          {[...lines].reverse().map((l) => (
            <path
              key={l.key}
              d={linePath(l.values, x, y)}
              className="compare-line"
              style={{ stroke: l.colour }}
            />
          ))}
          {[...ends].reverse().map((l) => (
            <circle
              key={l.key}
              cx={x(l.end)}
              cy={y(l.values[l.end] ?? 0)}
              r={4}
              className="compare-dot"
              style={{ fill: l.colour }}
            />
          ))}
          {hover === null &&
            labels.map((l) => {
              const text = (
                <text
                  key={l.key}
                  x={labelX}
                  y={l.y}
                  className="line-label halo"
                  textAnchor={flip ? "end" : "start"}
                >
                  {l.text}
                </text>
              );
              return text;
            })}
          {hover !== null && (
            <g>
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={CHART.top}
                y2={baseline}
                className="crosshair"
              />
              {[...lines].reverse().map((l) => {
                const v = l.values[hover];
                const dot = v !== null && (
                  <circle
                    key={l.key}
                    cx={x(hover)}
                    cy={y(v)}
                    r={4}
                    className="compare-dot"
                    style={{ fill: l.colour }}
                  />
                );
                return dot;
              })}
            </g>
          )}
        </svg>
        {hovered && hover !== null && (
          <div
            className="tooltip"
            style={{
              left: `${tipLeft}%`,
              transform: `translateX(${tipLeft > 60 ? "-105%" : "5%"})`,
            }}
          >
            <p className="tooltip-date">
              Week of {formatShortDate(hovered.weekCommencing)}
              {hoveredPhase && ` · ${hoveredPhase.name}`}
            </p>
            {!hovered.started ? (
              <p className="muted">Not started yet</p>
            ) : (
              lines.map((l) => {
                const counts = hovered[l.key];
                const v = l.values[hover];
                const row = (
                  <p key={l.key}>
                    <span className="line-key" style={{ background: l.colour }} />
                    {v !== null ? (
                      <>
                        <strong>{formatPercent(v)}</strong> {l.name.toLowerCase()} ·{" "}
                        {counts.done + counts.partial} of {counts.due}
                      </>
                    ) : (
                      <span className="muted">No {l.name.toLowerCase()} due</span>
                    )}
                  </p>
                );
                return row;
              })
            )}
          </div>
        )}
      </div>
      <CompletionTable weeks={weeks} series={series} />
    </div>
  );
  return chart;
}

/** "80% (4/5)" for one week and kind, or a dash when none were due. */
function tableCell(counts: SessionCounts): string {
  const percent = percentDone(counts);
  const text =
    percent === null
      ? "–"
      : `${formatPercent(percent)} (${counts.done + counts.partial}/${counts.due})`;
  return text;
}

/** Each started week's figures, for reading without hovering. */
function CompletionTable({
  weeks,
  series,
}: {
  weeks: WeekCompletion[];
  series: Series[];
}) {
  const started = weeks.filter((w) => w.started);
  const table = (
    <details className="chart-table">
      <summary>Show as a table</summary>
      <table>
        <caption className="visually-hidden">Sessions done by week</caption>
        <thead>
          <tr>
            <th>Week of</th>
            {series.map((s) => (
              <th key={s.key}>{s.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {started.map((w) => (
            <tr key={w.weekCommencing}>
              <td>{formatShortDate(w.weekCommencing)}</td>
              {series.map((s) => (
                <td key={s.key}>{tableCell(w[s.key])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
  return table;
}
