import type { PlanSection } from "@/lib/phases";
import { CHART, PLOT_H } from "./chart";

const LABEL_Y = 15; // baseline of the phase names, in the band above the plot
const LINE_TOP = 5;
const CHAR_W = 5.6; // rough width of a 10px character, to drop names that won't fit

/**
 * Dotted lines between the plan's sections, with each section's name above the
 * plot. `dates` are the chart's daily points and `x` places the i-th of them.
 */
export default function PhaseMarks({
  sections,
  dates,
  x,
}: {
  sections: PlanSection[];
  dates: string[];
  x: (i: number) => number;
}) {
  const n = dates.length;
  const baseline = CHART.top + PLOT_H;
  const spans = sections
    .map((s) => {
      const from = dates.findIndex((d) => d >= s.start);
      const after = dates.findIndex((d) => d > s.end);
      const span = { name: s.name, from, to: (after === -1 ? n : after) - 1 };
      return span;
    })
    .filter((s) => s.from !== -1 && s.to >= s.from);
  const lines = new Set<number>();
  spans.forEach((s) => {
    if (s.from > 0) lines.add(s.from);
    if (s.to < n - 1) lines.add(s.to + 1);
  });

  const marks = (
    <g aria-hidden="true">
      {[...lines].map((i) => (
        <line
          key={i}
          x1={x(i)}
          x2={x(i)}
          y1={LINE_TOP}
          y2={baseline}
          className="phase-line"
        />
      ))}
      {spans.map((s) => {
        const width = x(s.to) - x(s.from);
        const fits = s.name.length * CHAR_W <= width - 6;
        const label = fits && (
          <text
            key={`${s.name}-${s.from}`}
            x={(x(s.from) + x(s.to)) / 2}
            y={LABEL_Y}
            className="phase-label"
            textAnchor="middle"
          >
            {s.name}
          </text>
        );
        return label;
      })}
    </g>
  );
  return marks;
}
