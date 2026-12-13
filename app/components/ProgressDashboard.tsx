"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { formatKm, formatPace, formatShortDate, stravaUrl } from "@/lib/format";
import {
  describeSections,
  planSections,
  sectionAt,
  type PlanSection,
} from "@/lib/phases";
import { parseRaceTime, predictHalf, predictionSeries } from "@/lib/prediction";
import type { ProgressResponse } from "@/lib/progress";
import { ralphSays } from "@/lib/ralph";
import {
  halfMarathons,
  seasonStats,
  type BestRun,
  type DistancePoint,
  type SessionCounts,
  type WeekDistance,
} from "@/lib/stats";
import {
  CHART,
  PLOT_H,
  indexAt,
  niceAxis,
  niceStep,
  weekTicks,
  xAt,
  type ChartView,
} from "./chart";
import CompletionCard from "./CompletionCard";
import ErrorCard, { type ApiError } from "./ErrorCard";
import { useFestive } from "./Festive";
import PhaseMarks from "./PhaseMarks";
import PoweredByStrava from "./PoweredByStrava";
import PredictionCard from "./PredictionCard";
import RaccoonLogo from "./RaccoonLogo";
import WeeklyChart from "./WeeklyChart";

/** The progress page: runs and strength dials, cumulative distance and best runs. */
export default function ProgressDashboard() {
  const [data, setData] = useState<ProgressResponse | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ChartView>("cumulative");
  const festive = useFestive();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/progress", { cache: "no-store" });
      const body = await response.json();
      if (response.ok) {
        setData(body as ProgressResponse);
        setError(null);
      } else {
        setError(body as ApiError);
      }
    } catch {
      setError({ error: "network", message: "Couldn't load. Check your connection." });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!data && loading) {
    const loadingPage = <main className="page loading">Loading your progress…</main>;
    return loadingPage;
  }

  const header = (
    <header className="top">
      <Link href="/" className="back-link">
        ‹ This week
      </Link>
      <div className="top-row">
        <h1>How it’s going</h1>
        <Link href="/compare" className="button-quiet header-link">
          Compare
        </Link>
      </div>
    </header>
  );

  if (!data || !data.plan || data.weeks.length === 0) {
    const emptyPage = (
      <main className="page">
        {header}
        {error ? (
          <ErrorCard error={error} onRetry={load} />
        ) : (
          <section className="card empty">
            <p className="muted">Upload a plan to see your progress.</p>
          </section>
        )}
        <PoweredByStrava />
      </main>
    );
    return emptyPage;
  }

  const stats = seasonStats(data.weeks, data.today);
  const allRuns = [...data.earlierRuns, ...data.weeks.flatMap((w) => w.runs)];
  const predictions = predictionSeries(
    allRuns,
    data.weeks[0].weekCommencing,
    data.weeks[data.weeks.length - 1].weekEnding,
    data.today,
  );
  const sections = planSections(data.weeks);
  const dates = stats.distance.map((p) => p.date);
  const page = (
    <main className="page">
      {header}
      {error && <ErrorCard error={error} onRetry={load} />}

      <section className="ralph-says" aria-label="Ralph says">
        <RaccoonLogo size={64} />
        <p className="speech">{ralphSays(stats.runs, stats.strength, festive)}</p>
      </section>

      <div className={stats.strength.total > 0 ? "dials dials-pair" : "dials"}>
        <section className="card panel">
          <h2>Runs done</h2>
          <SessionDial counts={stats.runs} noun="runs" />
        </section>
        {stats.strength.total > 0 && (
          <section className="card panel">
            <h2>Strength done</h2>
            <SessionDial counts={stats.strength} noun="sessions" />
          </section>
        )}
      </div>

      <ViewSwitch view={view} onChange={setView} />

      <section className="card panel">
        <h2>Distance</h2>
        <DistanceSummary
          actual={stats.actualToDateKm}
          expected={stats.expectedToDateKm}
          total={stats.plannedTotalKm}
        />
        {view === "cumulative" ? (
          <DistanceChart
            points={stats.distance}
            today={data.today}
            sections={sections}
          />
        ) : (
          <WeeklyDistanceChart
            weeks={stats.weeklyDistance}
            dates={dates}
            today={data.today}
            sections={sections}
          />
        )}
      </section>

      <CompletionCard
        weeks={stats.weekly}
        dates={dates}
        today={data.today}
        sections={sections}
        view={view}
      />

      <PredictionCard
        current={predictHalf(allRuns, data.today)}
        points={predictions}
        today={data.today}
        sections={sections}
        goalS={parseRaceTime(data.plan.goalTime)}
        goalLabel={data.plan.goalTime}
      />

      <section className="bests" aria-label="Best runs">
        <BestTile label="Fastest intervals" best={stats.fastestIntervals} show="pace" />
        <BestTile label="Fastest tempo" best={stats.fastestTempo} show="pace" />
        <BestTile label="Longest run" best={stats.longestRun} show="distance" />
      </section>
      <p className="muted small bests-note">
        Interval and tempo paces are the average of the reps, picked out from your laps.
        Where no reps could be found, it&rsquo;s the whole run&rsquo;s pace.
      </p>

      <MedalCard
        actualKm={stats.actualToDateKm}
        plannedKm={stats.plannedTotalKm}
        timeOnFeetS={stats.timeOnFeetS}
      />

      <PoweredByStrava />
    </main>
  );
  return page;
}

// Runs and strength dials ---------------------------------------------------

const DIAL = { cx: 100, cy: 100, r: 80, width: 16 };

/** A point on the dial's half circle; f = 0 is the left end, 1 the right. */
function dialPoint(f: number, r = DIAL.r): [number, number] {
  const angle = Math.PI * (1 - f);
  const point: [number, number] = [
    DIAL.cx + r * Math.cos(angle),
    DIAL.cy - r * Math.sin(angle),
  ];
  return point;
}

/** SVG arc path along the dial from fraction `from` to `to`. */
function dialArc(from: number, to: number): string {
  const [x1, y1] = dialPoint(from);
  const [x2, y2] = dialPoint(to);
  const path = `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${DIAL.r} ${DIAL.r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  return path;
}

/**
 * Half-circle gauge: sessions done and partly done out of all planned, with a
 * tick for how many were due by today. `noun` is "runs" or "sessions".
 */
function SessionDial({ counts, noun }: { counts: SessionCounts; noun: string }) {
  const total = Math.max(counts.total, 1);
  const doneEnd = counts.done / total;
  const partialEnd = (counts.done + counts.partial) / total;
  const due = counts.due / total;
  const gap = 0.006; // 2px surface gap between segments
  const ran = counts.done + counts.partial;
  const [tickIn, tickOut] = [dialPoint(due, DIAL.r - 13), dialPoint(due, DIAL.r + 13)];
  const label = `${ran} of ${counts.total} planned ${noun} done (${counts.done} in full, ${counts.partial} partly). ${counts.due} were due by today.`;
  const pace = counts.due > 0 ? Math.round((ran / counts.due) * 100) : null;

  const dial = (
    <div className="dial">
      <svg viewBox="0 0 200 116" role="img" aria-label={label}>
        <path d={dialArc(0, 1)} className="dial-track" strokeWidth={DIAL.width} />
        {counts.done > 0 && (
          <path
            d={dialArc(0, doneEnd)}
            className="dial-done"
            strokeWidth={DIAL.width}
          />
        )}
        {counts.partial > 0 && (
          <path
            d={dialArc(
              Math.min(doneEnd + (counts.done > 0 ? gap : 0), partialEnd),
              partialEnd,
            )}
            className="dial-partial"
            strokeWidth={DIAL.width}
          />
        )}
        {counts.due > 0 && (
          <line
            x1={tickIn[0]}
            y1={tickIn[1]}
            x2={tickOut[0]}
            y2={tickOut[1]}
            className="dial-tick"
          />
        )}
        <text x={DIAL.cx} y={DIAL.cy - 14} className="dial-value" textAnchor="middle">
          {ran}/{counts.total}
        </text>
        <text x={DIAL.cx} y={DIAL.cy + 4} className="dial-caption" textAnchor="middle">
          {noun} done
        </text>
      </svg>
      <ul className="legend">
        <li>
          <span className="key key-done" />
          {counts.done} done
        </li>
        <li>
          <span className="key key-partial" />
          {counts.partial} partial
        </li>
        <li>
          <span className="key key-tick" />
          {counts.due} due by today
        </li>
      </ul>
      {pace !== null && (
        <p className="muted small center">
          {pace}% of the {noun} due so far done.
        </p>
      )}
    </div>
  );
  return dial;
}

// Cumulative or per week ----------------------------------------------------

const VIEWS: { value: ChartView; label: string }[] = [
  { value: "cumulative", label: "Cumulative" },
  { value: "weekly", label: "Per week" },
];

/** Switches the distance and sessions charts between running totals and each week. */
function ViewSwitch({
  view,
  onChange,
}: {
  view: ChartView;
  onChange: (view: ChartView) => void;
}) {
  const control = (
    <div className="view-switch">
      <span id="view-switch-label">Distance and sessions</span>
      <div className="segmented" role="radiogroup" aria-labelledby="view-switch-label">
        {VIEWS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={view === option.value}
            className={view === option.value ? "selected" : ""}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
  return control;
}

// Distance ----------------------------------------------------------------

/** "62.3 km of 70.0 km planned to date" with the gap either way. */
function DistanceSummary(props: { actual: number; expected: number; total: number }) {
  const diff = Math.round((props.actual - props.expected) * 10) / 10;
  const gap =
    diff === 0
      ? "right on plan"
      : `${Math.abs(diff).toFixed(1)} km ${diff > 0 ? "ahead" : "behind"}`;
  const summary = (
    <div className="distance-summary">
      <p>
        <strong className="figure">{props.actual.toFixed(1)}</strong> km run
      </p>
      <p className="muted small">
        {props.expected.toFixed(1)} km planned by today ({gap}) ·{" "}
        {props.total.toFixed(0)} km in the whole plan
      </p>
    </div>
  );
  return summary;
}

/** Cumulative km run against cumulative km planned, one point per day. */
function DistanceChart({
  points,
  today,
  sections,
}: {
  points: DistancePoint[];
  today: string;
  sections: PlanSection[];
}) {
  const [hover, setHover] = useState<number | null>(null);
  const n = points.length;
  const maxKm = Math.max(
    ...points.map((p) => Math.max(p.expectedKm, p.actualKm ?? 0)),
    1,
  );
  const step = niceStep(maxKm);
  const top = Math.ceil(maxKm / step) * step;
  const x = (i: number): number => xAt(i, n);
  const y = (km: number): number => CHART.top + PLOT_H - (km / top) * PLOT_H;
  const baseline = y(0);

  const expectedPath = points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${y(p.expectedKm).toFixed(1)}`,
    )
    .join(" ");
  const done = points.filter((p) => p.actualKm !== null);
  const lastDone = done.length - 1;
  const actualPath = done
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${y(p.actualKm ?? 0).toFixed(1)}`,
    )
    .join(" ");
  const actualArea =
    lastDone >= 0
      ? `${actualPath} L ${x(lastDone).toFixed(1)} ${baseline} L ${x(0)} ${baseline} Z`
      : "";

  const yTicks: number[] = [];
  for (let km = 0; km <= top + 1e-9; km += step) yTicks.push(km);
  const xTicks = weekTicks(points.map((p) => p.date));
  const todayIndex = points.findIndex((p) => p.date === today);

  /** Snaps the crosshair to the nearest day under the pointer. */
  const onMove = (event: React.PointerEvent<SVGSVGElement>): void => {
    setHover(indexAt(event, n));
  };
  const hovered = hover !== null ? points[hover] : null;
  const hoveredPhase = hovered ? sectionAt(sections, hovered.date) : null;
  const tipLeft = hover !== null ? (x(hover) / CHART.width) * 100 : 0;

  const chart = (
    <div className="chart">
      <ul className="legend">
        <li>
          <span className="line-key line-actual" />
          Run
        </li>
        <li>
          <span className="line-key line-expected" />
          Planned
        </li>
      </ul>
      <div className="chart-frame">
        <svg
          viewBox={`0 0 ${CHART.width} ${CHART.height}`}
          role="img"
          aria-label={`Cumulative distance run compared with the plan.${describeSections(sections, formatShortDate)}`}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {yTicks.map((km) => (
            <g key={km}>
              <line
                x1={CHART.left}
                x2={CHART.width - CHART.right}
                y1={y(km)}
                y2={y(km)}
                className="grid"
              />
              <text
                x={CHART.left - 6}
                y={y(km) + 3.5}
                className="tick"
                textAnchor="end"
              >
                {km}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text
              key={t.date}
              x={x(t.i)}
              y={CHART.height - 6}
              className="tick"
              textAnchor={t.i === 0 ? "start" : "middle"}
            >
              {formatShortDate(t.date)}
            </text>
          ))}
          <PhaseMarks sections={sections} dates={points.map((p) => p.date)} x={x} />
          {todayIndex >= 0 && (
            <g>
              <line
                x1={x(todayIndex)}
                x2={x(todayIndex)}
                y1={CHART.top}
                y2={baseline}
                className="today-line"
              />
              <text
                x={x(todayIndex) + (todayIndex > n * 0.8 ? -4 : 4)}
                y={CHART.top + 9}
                className="tick"
                textAnchor={todayIndex > n * 0.8 ? "end" : "start"}
              >
                Today
              </text>
            </g>
          )}
          <path d={expectedPath} className="line-expected-path" />
          {actualArea && <path d={actualArea} className="area-actual" />}
          {actualPath && <path d={actualPath} className="line-actual-path" />}
          {lastDone >= 0 && (
            <circle
              cx={x(lastDone)}
              cy={y(done[lastDone].actualKm ?? 0)}
              r={4.5}
              className="end-dot"
            />
          )}
          {hover !== null && hovered && (
            <g>
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={CHART.top}
                y2={baseline}
                className="crosshair"
              />
              {hovered.actualKm !== null && (
                <circle
                  cx={x(hover)}
                  cy={y(hovered.actualKm)}
                  r={4}
                  className="end-dot"
                />
              )}
              <circle
                cx={x(hover)}
                cy={y(hovered.expectedKm)}
                r={4}
                className="expected-dot"
              />
            </g>
          )}
        </svg>
        {hovered && (
          <div
            className="tooltip"
            style={{
              left: `${tipLeft}%`,
              transform: `translateX(${tipLeft > 60 ? "-105%" : "5%"})`,
            }}
          >
            <p className="tooltip-date">
              {formatShortDate(hovered.date)}
              {hoveredPhase && ` · ${hoveredPhase.name}`}
            </p>
            {hovered.actualKm !== null && (
              <p>
                <span className="line-key line-actual" />
                <strong>{hovered.actualKm.toFixed(1)} km</strong> run
              </p>
            )}
            <p>
              <span className="line-key line-expected" />
              <strong>{hovered.expectedKm.toFixed(1)} km</strong> planned
            </p>
          </div>
        )}
      </div>
      <DistanceTable points={points} />
    </div>
  );
  return chart;
}

/** "12.5 km" for the per-week chart's tooltip and table. */
function formatWeekKm(km: number): string {
  const text = `${km.toFixed(1)} km`;
  return text;
}

/** Km run each week against km planned that week. */
function WeeklyDistanceChart({
  weeks,
  dates,
  today,
  sections,
}: {
  weeks: WeekDistance[];
  dates: string[];
  today: string;
  sections: PlanSection[];
}) {
  const maxKm = Math.max(...weeks.map((w) => Math.max(w.plannedKm, w.actualKm ?? 0)));
  // This week's km is only what's been run so far.
  const current = weeks.findIndex(
    (w) => w.weekCommencing <= today && today <= w.weekEnding,
  );
  const chart = (
    <WeeklyChart
      weekStarts={weeks.map((w) => w.weekCommencing)}
      dates={dates}
      today={today}
      sections={sections}
      series={[
        {
          key: "run",
          name: "Run",
          colour: "var(--accent)",
          values: weeks.map((w) => w.actualKm),
          missing: "Not run yet",
          soFar: current >= 0 ? current : undefined,
        },
        {
          key: "planned",
          name: "Planned",
          colour: "var(--expected)",
          values: weeks.map((w) => w.plannedKm),
          endDot: false,
        },
      ]}
      axis={niceAxis(maxKm)}
      tick={(km) => `${km}`}
      format={formatWeekKm}
      label="Distance run each week compared with the plan."
      tableHeading="Distance each week"
      note={current >= 0 ? "Dashed: this week so far." : undefined}
    />
  );
  return chart;
}

/** The chart's figures at the end of each week, for reading without hovering. */
function DistanceTable({ points }: { points: DistancePoint[] }) {
  const weekEnds = points.filter((_, i) => i % 7 === 6);
  const table = (
    <details className="chart-table">
      <summary>Show as a table</summary>
      <table>
        <thead>
          <tr>
            <th>Week ending</th>
            <th>Run</th>
            <th>Planned</th>
          </tr>
        </thead>
        <tbody>
          {weekEnds.map((p) => (
            <tr key={p.date}>
              <td>{formatShortDate(p.date)}</td>
              <td>{p.actualKm === null ? "–" : `${p.actualKm.toFixed(1)} km`}</td>
              <td>{p.expectedKm.toFixed(1)} km</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
  return table;
}

// Best runs ---------------------------------------------------------------

/** One record: the headline figure, the session and a View on Strava link. */
function BestTile({
  label,
  best,
  show,
}: {
  label: string;
  best: BestRun | null;
  show: "pace" | "distance";
}) {
  const roundedKm = Math.round((best?.distanceKm ?? 0) * 10) / 10;
  const pace = best ? formatPace(best.movingTimeS, best.distanceKm) : "";
  const tile = (
    <article className="card best">
      <p className="best-label">{label}</p>
      {best ? (
        <>
          <p className="best-value">{show === "pace" ? pace : formatKm(roundedKm)}</p>
          <p className="best-title">{best.title}</p>
          <p className="muted small">
            {formatShortDate(best.date)} ·{" "}
            {show === "pace"
              ? `${best.repCount !== null ? `${best.repCount} reps, ` : "whole run, "}${formatKm(roundedKm)}`
              : pace}
          </p>
          <a
            className="view-on-strava"
            href={stravaUrl(best.activities[0].id)}
            target="_blank"
            rel="noopener noreferrer"
          >
            View on Strava
          </a>
        </>
      ) : (
        <p className="muted small">Nothing run yet</p>
      )}
    </article>
  );
  return tile;
}

// Half marathons' worth -----------------------------------------------------

const MEDAL_LIMIT = 40; // beyond this, the row would be too long to read

/** "6 h 12 min" from seconds. */
function formatHours(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const text =
    minutes < 60
      ? `${minutes} min`
      : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  return text;
}

/** One medal, filled from the bottom up by `fill` (0-1). */
function Medal({ fill, id }: { fill: number; id: string }) {
  const clipTop = 33 - 20 * fill; // the disc spans y = 13 to 33
  const medal = (
    <svg viewBox="0 0 32 36" className="medal" aria-hidden="true">
      <path d="M9 1 L14 13 L18 13 L23 1 Z" className="medal-ribbon" />
      <circle cx="16" cy="23" r="10" className="medal-empty" />
      {fill > 0 && (
        <>
          <clipPath id={id}>
            <rect x="0" y={clipTop} width="32" height={36 - clipTop} />
          </clipPath>
          <circle
            cx="16"
            cy="23"
            r="10"
            className="medal-gold"
            clipPath={`url(#${id})`}
          />
        </>
      )}
      {fill >= 1 && (
        <path
          d="M16 17.5 l1.7 3.4 3.7 .5 -2.7 2.6 .7 3.7 -3.4 -1.8 -3.4 1.8 .7 -3.7 -2.7 -2.6 3.7 -.5 z"
          className="medal-star"
        />
      )}
    </svg>
  );
  return medal;
}

/** Distance run so far, counted in half marathons, as a row of medals. */
function MedalCard(props: {
  actualKm: number;
  plannedKm: number;
  timeOnFeetS: number;
}) {
  const done = halfMarathons(props.actualKm);
  const planned = halfMarathons(props.plannedKm);
  const slots = Math.min(Math.ceil(Math.max(done, planned, 1)), MEDAL_LIMIT);
  const whole = Math.floor(done);
  const label = `${done.toFixed(1)} half marathons run so far, of ${planned.toFixed(1)} in the whole plan.`;
  const card = (
    <section className="card panel medals-card">
      <h2>Half marathons’ worth</h2>
      <p>
        <strong className="figure">{done.toFixed(1)}</strong> half marathons run
      </p>
      <p className="muted small">
        {whole > 0
          ? `That’s the Wilmslow Half ${whole === 1 ? "once" : whole === 2 ? "twice" : `${whole} times`} over`
          : `${Math.round(done * 100)}% of the way to your first one`}
        , in {formatHours(props.timeOnFeetS)} on your feet. The whole plan adds up to{" "}
        {planned.toFixed(1)}.
      </p>
      <div className="medals" role="img" aria-label={label}>
        {Array.from({ length: slots }, (_, i) => (
          <Medal key={i} id={`medal-${i}`} fill={Math.min(Math.max(done - i, 0), 1)} />
        ))}
      </div>
    </section>
  );
  return card;
}
