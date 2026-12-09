"use client"

import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts"
import type { CurvePoint, DataChart } from "@/lib/api"
import { number, Panel } from "./sections-ui"

const tooltipStyle = {
  color: "hsl(var(--foreground))",
  background: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: 8,
}
const axisColor = "hsl(var(--muted-foreground))"
const axisStyle = { fontSize: 11, fill: axisColor }
const teal = "hsl(var(--chart-1))"

export function DistributionChart({ chart, horizontal = false }: { chart: DataChart; horizontal?: boolean }) {
  const isPercent = chart.unit === "percent"
  const height = horizontal ? Math.max(160, chart.rows.length * 32 + 28) : 245
  const domain: [number, number | "auto"] = isPercent ? [0, 100] : [0, "auto"]
  const formatValue = (value: number) => isPercent ? `${value}%` : number.format(value)
  return (
    <Panel title={chart.title}>
      <div style={{ height }} role="img" aria-label={chart.title}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={chart.rows} layout={horizontal ? "vertical" : "horizontal"} margin={{ right: 12, top: 6 }}>
            <CartesianGrid stroke="hsl(var(--border))" vertical={horizontal} horizontal={!horizontal} />
            <XAxis
              type={horizontal ? "number" : "category"}
              dataKey={horizontal ? undefined : "label"}
              domain={horizontal ? domain : undefined}
              tick={axisStyle}
              tickFormatter={horizontal ? formatValue : undefined}
              minTickGap={8}
            />
            <YAxis
              type={horizontal ? "category" : "number"}
              dataKey={horizontal ? "label" : undefined}
              domain={horizontal ? undefined : domain}
              tick={axisStyle}
              width={horizontal ? 128 : 52}
              interval={horizontal ? 0 : undefined}
              tickFormatter={horizontal ? (label: string) => label.length > 19 ? `${label.slice(0, 18)}…` : label : formatValue}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              itemStyle={{ color: "hsl(var(--foreground))" }}
              cursor={{ fill: "hsl(var(--muted))", fillOpacity: 0.45 }}
              formatter={(value: number, _name, item) => {
                if (!isPercent) return [number.format(value), "Records"]
                const count = item.payload?.total
                return [`${value.toFixed(2)}%${count == null ? "" : ` of ${number.format(count)} records`}`, chart.title]
              }}
            />
            <Bar dataKey="value" fill={teal} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={34} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-xs text-muted-foreground">
        <summary className="cursor-pointer py-2">View chart values</summary>
        <table className="w-full text-left">
          <caption className="sr-only">{chart.title}</caption>
          <thead><tr><th className="py-1">Group</th><th>{isPercent ? "%" : "Records"}</th></tr></thead>
          <tbody>{chart.rows.map(row => (
            <tr key={row.label} className="border-t"><td className="py-1">{row.label}</td><td>{isPercent ? row.value.toFixed(2) : number.format(row.value)}</td></tr>
          ))}</tbody>
        </table>
      </details>
    </Panel>
  )
}

export function BenchmarkCurve({ title, points, x, y }: { title: string; points?: CurvePoint[]; x: string; y: string }) {
  return (
    <Panel title={title}>
      <p className="mb-2 text-xs text-muted-foreground">{y} by {x.toLowerCase()}</p>
      {points?.length ? (
        <div className="h-60" role="img" aria-label={`${title}, ${y} by ${x.toLowerCase()}`}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart data={points} margin={{ top: 8, right: 14, bottom: 12 }}>
              <CartesianGrid stroke="hsl(var(--border))" />
              <XAxis dataKey="x" name={x} type="number" domain={[0, 1]} tick={axisStyle} tickCount={6} />
              <YAxis dataKey="y" name={y} type="number" domain={[0, 1]} tick={axisStyle} width={34} tickCount={6} />
              <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: "hsl(var(--foreground))" }} labelFormatter={value => `${x} ${Number(value).toFixed(3)}`} formatter={(value: number) => [value.toFixed(3), y]} />
              <Line type="linear" dataKey="y" stroke={teal} strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : <p className="text-sm text-muted-foreground">Not available</p>}
    </Panel>
  )
}
