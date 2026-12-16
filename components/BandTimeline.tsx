"use client";

import { useMemo, type CSSProperties } from "react";
import { shortDate } from "@/lib/dates";
import { naira, nairaShort } from "@/lib/money";
import { buildTimeline, paceTimeline, type TimelineAdjustments } from "@/lib/timeline";
import type { ClassifiedTxn } from "@/lib/types";
import type { T } from "./i18n";
import { Reveal } from "./Reveal";

const W = 340;
const H = 200;
const PAD = { l: 8, r: 8, t: 14, b: 24 };
const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const DRAW_AT = 350; // ms after the card shows
const DRAW_MS = 1300; // matches .draw-line
const dl = (ms: number) => ({ "--delay": `${Math.round(ms)}ms` }) as CSSProperties;

function dayOfYear(iso: string): number {
  const y = +iso.slice(0, 4);
  return (Date.UTC(y, +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(y, 0, 1)) / 86_400_000;
}

/**
 * Running total of counted income through the year, with the level where tax starts
 * (₦800k at 0% plus your reliefs) and each higher band. Uses the statement's own dates,
 * before any projection to 12 months.
 */
// A paper-coloured outline behind chart labels keeps them readable where the income line crosses them.
const HALO = { stroke: "var(--color-receipt)", strokeWidth: 3, strokeLinejoin: "round" as const, paintOrder: "stroke" };

export default function BandTimeline({
  txns,
  reliefs,
  projectedFrom,
  yearTotal,
  adjust,
  who,
  t,
}: {
  txns: ClassifiedTxn[];
  reliefs: number;
  /** Months in the statement when the receipt projects to a full year, else null. */
  projectedFrom: number | null;
  /** The receipt's yearly income, used for the even pace when projecting. */
  yearTotal: number;
  /** PAYE / WHT / crypto cost basis adjustments so unprojected charts match Gross income. */
  adjust?: TimelineAdjustments;
  who: "you" | string;
  t: T;
}) {
  // A projected receipt gets a projected chart, so the two never disagree.
  const tl = useMemo(
    () =>
      projectedFrom
        ? paceTimeline(yearTotal, reliefs, Number((txns.find((x) => x.date)?.date ?? "2026").slice(0, 4)))
        : buildTimeline(txns, reliefs, adjust),
    [projectedFrom, yearTotal, reliefs, txns, adjust],
  );
  if (tl.points.length < 2) return null;

  const first = tl.thresholds[0];
  const max = Math.max(tl.total, first.at * 1.12) * 1.06;
  const w = W - PAD.l - PAD.r;
  const h = H - PAD.t - PAD.b;
  const x = (iso: string) => PAD.l + (Math.min(365, Math.max(0, dayOfYear(iso))) / 365) * w;
  // Square-root scale: the ₦800k-plus-reliefs zone stays visible next to a big year. The lines carry the real figures.
  const y = (v: number) => PAD.t + h - Math.sqrt(Math.max(0, v) / max) * h;

  let d = `M${PAD.l},${y(0)}`;
  let level = 0;
  for (const p of tl.points) {
    // An even pace is a straight line; real lines step up on the day money came in.
    d += tl.pace ? ` L${x(p.date).toFixed(1)} ${y(p.total).toFixed(1)}` : ` H${x(p.date).toFixed(1)} V${y(p.total).toFixed(1)}`;
    level = p.total;
  }
  d += ` H${x(tl.points[tl.points.length - 1].date).toFixed(1)}`;
  const area = `${d} V${y(0)} Z`;
  const visible = tl.thresholds.filter((th) => th.at < max);
  const cross = tl.crossings[0];
  const second = tl.crossings[1];
  const yours = who === "you";
  // When the drawing line reaches a date (the stroke follows the calendar left to right, near enough).
  const reach = (iso: string) => DRAW_AT + (Math.min(365, Math.max(0, dayOfYear(iso))) / 365) * DRAW_MS;

  return (
    <Reveal as="section" aria-labelledby="timeline" className="rounded-2xl border-2 border-ink/10 bg-receipt p-4">
      <p className="font-mono text-xs uppercase tracking-widest text-ink-3">{t("Your year, line by line")}</p>
      <h2 id="timeline" className="mt-1 font-display text-xl leading-tight font-extrabold">
        {cross
          ? tl.pace
            ? t("At this pace, the tax-free ₦800k runs out around {date}.", { date: shortDate(cross.date) })
            : t(yours ? "Your tax-free ₦800k ran out on {date}." : "{who}'s tax-free ₦800k ran out on {date}.", { date: shortDate(cross.date), who })
          : tl.pace
            ? t("At this pace, you stay under the tax-free ₦800k all year.")
            : t(yours ? "You stayed under the tax-free ₦800k all year." : "{who} stayed under the tax-free ₦800k all year.", { who })}
      </h2>
      <p className="mt-1 text-sm text-ink-2">
        {reliefs > 0
          ? t("₦800k at 0% plus {reliefs} of reliefs: tax starts once {total} has come in.", { reliefs: naira(reliefs), total: naira(first.at) })
          : t("Tax starts once ₦800k has come in.")}{" "}
        {cross && t("After that, each extra ₦1,000 cost ₦150.")}
        {second && ` ${t("From {date}, the 18% band.", { date: shortDate(second.date) })}`}
      </p>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-3 w-full"
        role="img"
        aria-label={t("Chart: counted income grows to {total} over the year; the tax-free level is {level}.", {
          total: naira(tl.total),
          level: naira(first.at),
        })}
      >
        <rect className="draw-fade" style={dl(100)} x={PAD.l} y={y(Math.min(first.at, max))} width={w} height={y(0) - y(Math.min(first.at, max))} fill="var(--color-naira-soft)" fillOpacity={0.7} />
        <text x={W - PAD.r - 4} y={y(0) - 6} fontSize="9" textAnchor="end" fill="var(--color-naira-2)" fontWeight="700" {...HALO}>
          {t("0% zone")}
        </text>
        {visible.map((th) => (
          <g key={th.rate}>
            <line className="draw-fade" style={dl(250)} x1={PAD.l} x2={W - PAD.r} y1={y(th.at)} y2={y(th.at)} stroke="var(--color-ink-3)" strokeDasharray="3 3" strokeWidth="1" />
            <text className="draw-fade" style={dl(250)} x={W - PAD.r - 2} y={y(th.at) - 3} fontSize="8.5" textAnchor="end" fill="var(--color-ink-2)" {...HALO}>
              {Math.round(th.rate * 100)}% {t("from")} {nairaShort(th.at)}
            </text>
          </g>
        ))}
        {/* fillOpacity, not opacity: the fade-in animates opacity. */}
        <path className="draw-fade" style={dl(1300)} d={area} fill="var(--color-ink)" fillOpacity={0.06} />
        {/* The year draws itself left to right; each band crossing pops as the line reaches it. */}
        <path className="draw-line" style={dl(DRAW_AT)} pathLength={1} d={d} fill="none" stroke="var(--color-ink)" strokeWidth="2" strokeLinejoin="round" />
        {tl.crossings
          .filter((c) => c.threshold < max)
          .map((c) => (
            <g key={c.rate}>
              <circle
                className="dot-pop"
                style={dl(reach(c.date))}
                cx={x(c.date)}
                cy={y(c.threshold)}
                r="4.5"
                fill="var(--color-stamp)"
                stroke="var(--color-receipt)"
                strokeWidth="1.5"
              />
              <text
                className="draw-fade"
                style={dl(reach(c.date))}
                x={Math.min(W - PAD.r - 30, x(c.date) + 6)}
                y={y(c.threshold) + 12}
                fontSize="9"
                fontWeight="700"
                fill="var(--color-stamp)"
                {...HALO}
              >
                {shortDate(c.date)}
              </text>
            </g>
          ))}
        <circle className="dot-pop" style={dl(DRAW_AT + DRAW_MS)} cx={x(tl.points[tl.points.length - 1].date)} cy={y(level)} r="3" fill="var(--color-ink)" />
        {MONTHS.map((m, i) => (
          <text key={i} x={PAD.l + ((i + 0.5) / 12) * w} y={H - 8} fontSize="8.5" textAnchor="middle" fill="var(--color-ink-3)">
            {m}
          </text>
        ))}
        <line x1={PAD.l} x2={W - PAD.r} y1={y(0)} y2={y(0)} stroke="var(--color-line)" strokeWidth="1.5" />
      </svg>
      {projectedFrom && (
        <p className="mt-1 text-xs text-ink-3">
          {projectedFrom === 1
            ? t("From 1 month of statements, spread evenly over the year like the receipt.")
            : t("From {n} months of statements, spread evenly over the year like the receipt.", { n: projectedFrom })}
        </p>
      )}
    </Reveal>
  );
}
