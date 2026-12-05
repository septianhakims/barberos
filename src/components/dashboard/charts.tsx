"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { formatRupiah } from "@/lib/format";

/**
 * Single-series charts in the brand brass. Specs: bars ≤ 24px with a 4px
 * rounded data end, 2px lines with a ~10% area wash, hairline recessive grid,
 * one value axis, hover tooltip on every mark, text in text tokens (never the
 * series color). Every chart has a table view on the page (Reports).
 */

type ValueFormat = "rupiah" | "count";

const fmt = (format: ValueFormat, v: number) => (format === "rupiah" ? formatRupiah(v) : v.toLocaleString("id-ID"));

/** Compact axis ticks: 0 / 500K / 1,5 jt. */
const compact = (format: ValueFormat, v: number) => {
  if (format === "count") return v.toLocaleString("id-ID");
  if (v >= 1_000_000) return `${(v / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (v >= 1_000) return `${Math.round(v / 1_000)}K`;
  return String(v);
};

const AXIS = { stroke: "var(--muted-foreground)", fontSize: 11, tickLine: false, axisLine: false } as const;

function ChartTooltip({ active, payload, label, format, valueLabel }: TooltipContentProps<number, string> & { format: ValueFormat; valueLabel: string }) {
  if (!active || !payload?.length) return null;
  const value = Number(payload[0].value ?? 0);
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="text-sm font-semibold text-foreground tabular-nums">{fmt(format, value)}</p>
      <p className="mt-0.5 flex items-center gap-2 text-muted-foreground">
        <span aria-hidden className="h-0.5 w-3 rounded-full bg-primary" />
        {valueLabel} · {label}
      </p>
    </div>
  );
}

export function TrendChart({
  data,
  format,
  valueLabel,
  height = 260,
}: {
  data: { label: string; value: number }[];
  format: ValueFormat;
  valueLabel: string;
  height?: number;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeWidth={1} />
          <XAxis dataKey="label" {...AXIS} minTickGap={24} />
          <YAxis {...AXIS} width={52} tickFormatter={(v: number) => compact(format, v)} allowDecimals={false} />
          <Tooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
            content={(props) => <ChartTooltip {...(props as TooltipContentProps<number, string>)} format={format} valueLabel={valueLabel} />}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="var(--primary)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="var(--primary)"
            fillOpacity={0.1}
            activeDot={{ r: 5, fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 2 }}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Horizontal ranking bars with the value at the tip. */
export function RankBars({
  data,
  format,
  valueLabel,
}: {
  data: { label: string; value: number }[];
  format: ValueFormat;
  valueLabel: string;
}) {
  const height = Math.max(120, data.length * 40 + 16);
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 96, bottom: 4, left: 0 }} barCategoryGap={8}>
          <XAxis type="number" hide domain={[0, "dataMax"]} />
          <YAxis type="category" dataKey="label" {...AXIS} width={128} tick={{ fill: "var(--foreground)", fontSize: 12 }} />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.4 }}
            content={(props) => <ChartTooltip {...(props as TooltipContentProps<number, string>)} format={format} valueLabel={valueLabel} />}
          />
          <Bar dataKey="value" fill="var(--primary)" barSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}>
            <LabelList
              dataKey="value"
              position="right"
              offset={8}
              className="fill-muted-foreground"
              fontSize={12}
              formatter={(v: unknown) => fmt(format, Number(v))}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
