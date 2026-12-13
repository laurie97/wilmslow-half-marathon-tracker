"use client";

import { useState } from "react";
import { formatShortDate } from "@/lib/format";
import { describeSections, sectionAt, type PlanSection } from "@/lib/phases";
import { CHART, PLOT_H, indexAt, weekTicks, xAt } from "./chart";
import PhaseMarks from "./PhaseMarks";

const LABEL_GAP = 11;
const CHAR_W = 5.6; // rough width of a 10px character, for the end labels

export interface WeeklySeries {
  key: string;
  name: string;
  colour: string;
  values: (number | null)[]; // one per week of the plan; null for no point
  fractions?: ([number, number] | null)[]; // the counts behind each value, e.g. 4 of 5
  missing?: string; // tooltip text for a started week with no value
  endDot?: boolean; // a dot on the line's last point (default true)
  soFar?: number; // a week still under way: dashed into it, with a hollow dot
}

interface Props {
  weekStarts: string[]; // the Monday of each week of the plan
  dates: string[]; // every day of the plan, for the x axis shared with the daily charts
  today: string;
  sections: PlanSection[]; // the plan's main phases, marked with dotted lines
  series: WeeklySeries[]; // drawn with the first on top
  axis: { top: number; step: number };
  tick: (value: number) => string; // y axis labels
  format: (value: number) => string; // values in the tooltip, table and end labels
  label: string; // what the chart shows, for screen readers
  tableHeading: string;
  endLabels?: boolean; // name and latest value beside each line's end
  note?: string; // a line under the chart, above the table
}

/** SVG path through the weeks with a value, joined across weeks without one. */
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

/** The line split into its finished part and a dashed lead into a week still under way. */
function lineParts(
  values: (number | null)[],
  soFar: number | undefined,
  x: (k: number) => number,
  y: (v: number) => number,
): { solid: string; dashed: string } {
  const current = soFar !== undefined ? values[soFar] : null;
  if (soFar === undefined || current === null || current === undefined) {
    const whole = { solid: linePath(values, x, y), dashed: "" };
    return whole;
  }
  const finished = values.map((v, k) => (k < soFar ? v : null));
  const previous = lastIndex(finished);
  const lead =
    previous >= 0
      ? `M ${x(previous).toFixed(1)} ${y(finished[previous] ?? 0).toFixed(1)} L ${x(soFar).toFixed(1)} ${y(current).toFixed(1)}`
      : "";
  const parts = { solid: linePath(finished, x, y), dashed: lead };
  return parts;
}

/** Index of the last non-null value, or -1. */
function lastIndex(values: (number | null)[]): number {
  const index = values.reduce<number>((last, v, k) => (v !== null ? k : last), -1);
  return index;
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

/**
 * Lines with one point per week, mid-week on the plan's daily x axis so the
 * phase lines and date ticks match the daily charts. Crosshair tooltip and a
 * table view.
 */
export default function WeeklyChart(props: Props) {
  const { weekStarts, dates, today, sections, series, axis, format } = props;
  const [hover, setHover] = useState<number | null>(null);
  const n = dates.length;
  const mids = weekStarts.map((w) => Math.max(dates.indexOf(w), 0) + 3);
  const xDay = (i: number): number => xAt(i, n);
  const x = (k: number): number => xDay(mids[k]);
  const y = (v: number): number => CHART.top + PLOT_H - (v / axis.top) * PLOT_H;
  const baseline = y(0);

  const yTicks: number[] = [];
  for (let v = 0; v <= axis.top + 1e-9; v += axis.step) yTicks.push(v);
  const xTicks = weekTicks(dates);
  const todayIndex = dates.indexOf(today);
  const lines = series.map((s) => ({ ...s, end: lastIndex(s.values) }));
  const ends = lines.filter((l) => l.end >= 0);
  const drawOrder = [...lines].reverse();

  // End labels in one column beside the latest point, on its left if the
  // right-hand side has no room.
  const spread = spreadLabels(
    ends.map((l) => ({
      key: l.key,
      text: `${l.name} ${format(l.values[l.end] ?? 0)}`,
      y: y(l.values[l.end] ?? 0) + 3.5,
    })),
  );
  const overflow = Math.max((spread[spread.length - 1]?.y ?? 0) - (baseline - 2), 0);
  const labels = props.endLabels
    ? spread.map((l) => ({ ...l, y: l.y - overflow }))
    : [];
  const column = Math.max(CHART.left, ...ends.map((l) => x(l.end)));
  const widest = Math.max(0, ...labels.map((l) => l.text.length * CHAR_W));
  const flip = column + 8 + widest > CHART.width;
  const labelX = flip ? column - 8 : column + 8;

  /** Snaps the crosshair to the week nearest the pointer. */
  const onMove = (event: React.PointerEvent<SVGSVGElement>): void => {
    const day = indexAt(event, n);
    const nearest = mids.reduce(
      (best, mid, k) => (Math.abs(mid - day) < Math.abs(mids[best] - day) ? k : best),
      0,
    );
    setHover(nearest);
  };
  const hoveredPhase = hover !== null ? sectionAt(sections, weekStarts[hover]) : null;
  const hoveredEmpty = hover !== null && lines.every((l) => l.values[hover] === null);
  const tipLeft = hover !== null ? (x(hover) / CHART.width) * 100 : 0;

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
          aria-label={`${props.label}${describeSections(sections, formatShortDate)}`}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {yTicks.map((v) => (
            <g key={v}>
              <line
                x1={CHART.left}
                x2={CHART.width - CHART.right}
                y1={y(v)}
                y2={y(v)}
                className="grid"
              />
              <text x={CHART.left - 6} y={y(v) + 3.5} className="tick" textAnchor="end">
                {props.tick(v)}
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
          {drawOrder.map((l) => {
            const parts = lineParts(l.values, l.soFar, x, y);
            const path = (
              <g key={l.key}>
                <path
                  d={parts.solid}
                  className="compare-line"
                  style={{ stroke: l.colour }}
                />
                {parts.dashed && (
                  <path
                    d={parts.dashed}
                    className="compare-line so-far"
                    style={{ stroke: l.colour }}
                  />
                )}
              </g>
            );
            return path;
          })}
          {drawOrder
            .filter((l) => l.end >= 0 && l.endDot !== false)
            .map((l) => {
              const open = l.end === l.soFar;
              const dot = (
                <circle
                  key={l.key}
                  cx={x(l.end)}
                  cy={y(l.values[l.end] ?? 0)}
                  r={4}
                  className={open ? "so-far-dot" : "compare-dot"}
                  style={open ? { stroke: l.colour } : { fill: l.colour }}
                />
              );
              return dot;
            })}
          {hover === null &&
            labels.map((l) => (
              <text
                key={l.key}
                x={labelX}
                y={l.y}
                className="line-label halo"
                textAnchor={flip ? "end" : "start"}
              >
                {l.text}
              </text>
            ))}
          {hover !== null && (
            <g>
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={CHART.top}
                y2={baseline}
                className="crosshair"
              />
              {drawOrder.map((l) => {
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
        {hover !== null && (
          <div
            className="tooltip"
            style={{
              left: `${tipLeft}%`,
              transform: `translateX(${tipLeft > 60 ? "-105%" : "5%"})`,
            }}
          >
            <p className="tooltip-date">
              Week of {formatShortDate(weekStarts[hover])}
              {hoveredPhase && ` · ${hoveredPhase.name}`}
            </p>
            {hoveredEmpty ? (
              <p className="muted">Not started yet</p>
            ) : (
              lines.map((l) => {
                const v = l.values[hover];
                const fraction = l.fractions?.[hover] ?? null;
                const row = (
                  <p key={l.key}>
                    <span className="line-key" style={{ background: l.colour }} />
                    {v !== null ? (
                      <>
                        <strong>{format(v)}</strong> {l.name.toLowerCase()}
                        {hover === l.soFar && " so far"}
                        {fraction && ` · ${fraction[0]} of ${fraction[1]}`}
                      </>
                    ) : (
                      <span className="muted">{l.missing ?? "–"}</span>
                    )}
                  </p>
                );
                return row;
              })
            )}
          </div>
        )}
      </div>
      {props.note && <p className="muted small chart-axis-note">{props.note}</p>}
      <WeeklyTable
        weekStarts={weekStarts}
        series={series}
        format={format}
        heading={props.tableHeading}
      />
    </div>
  );
  return chart;
}

/** Every week with a value, for reading without hovering. */
function WeeklyTable(props: {
  weekStarts: string[];
  series: WeeklySeries[];
  format: (value: number) => string;
  heading: string;
}) {
  const rows = props.weekStarts
    .map((date, k) => ({ date, k }))
    .filter(({ k }) => props.series.some((s) => s.values[k] !== null));

  /** "80% (4/5)", or a dash for no value. */
  const cell = (s: WeeklySeries, k: number): string => {
    const v = s.values[k];
    const fraction = s.fractions?.[k] ?? null;
    const text =
      v === null
        ? "–"
        : `${props.format(v)}${fraction ? ` (${fraction[0]}/${fraction[1]})` : ""}`;
    return text;
  };

  const table = (
    <details className="chart-table">
      <summary>Show as a table</summary>
      <table>
        <caption className="visually-hidden">{props.heading}</caption>
        <thead>
          <tr>
            <th>Week of</th>
            {props.series.map((s) => (
              <th key={s.key}>{s.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ date, k }) => (
            <tr key={date}>
              <td>{formatShortDate(date)}</td>
              {props.series.map((s) => (
                <td key={s.key}>{cell(s, k)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
  return table;
}
