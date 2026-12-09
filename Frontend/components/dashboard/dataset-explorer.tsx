"use client"

import { useCallback, useState } from "react"
import { useHealthML } from "@/hooks/use-healthml"
import { api, type ModelId } from "@/lib/api"
import { DistributionChart } from "./benchmark-charts"
import { ModelTabs, number, Panel, Remote } from "./sections-ui"

export function DatasetExplorer() {
  const [model, setModel] = useState<ModelId>("lifestyle")
  const load = useCallback(async (signal: AbortSignal) => {
    const [metadata, analytics] = await Promise.all([api.metadata(model, signal), api.analytics(model, signal)])
    return { metadata, analytics }
  }, [model])
  const state = useHealthML(load)
  return (
    <ModelTabs value={model} onChange={setModel}>
      <Remote state={state}>{({ metadata, analytics }) => (
        <div className="space-y-4">
          <Panel title={metadata.dataset}>
            <a className="text-sm underline underline-offset-4" href={metadata.dataset_info.source_url}>{metadata.dataset_info.source}</a>
            <dl className="my-5 grid grid-cols-2 gap-4 border-y py-4 lg:grid-cols-5">
              {[
                ["Records", analytics.records],
                ["Original CSV columns", analytics.original_columns],
                ["Model inputs", metadata.input_features],
                ["Numerical inputs", metadata.numeric_features.length],
                ["Categorical inputs", metadata.categorical_features.length],
              ].map(([label, value]) => <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{number.format(Number(value))}</dd></div>)}
            </dl>
            <h3 className="font-semibold">Target definition</h3>
            <p className="mt-1 text-sm leading-relaxed">{metadata.dataset_info.target}</p>
            <h3 className="mt-4 font-semibold">Limitations</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{metadata.dataset_info.limitations}</p>
          </Panel>
          <div className="grid gap-4 xl:grid-cols-2">
            <Panel title="Class distribution">
              <dl className="divide-y text-sm">
                {analytics.class_distribution.map(row => <div className="flex items-center justify-between gap-3 py-2" key={row.label}><dt>{row.label}</dt><dd className="tabular-nums">{number.format(row.value)}</dd></div>)}
              </dl>
            </Panel>
            <Panel title="Synthetic example inputs">
              <p className="mb-2 text-sm text-muted-foreground">An illustrative excerpt showing the format of a few model fields.</p>
              <dl className="divide-y text-sm">
                {(model === "lifestyle" ? [["Age group", "35–39"], ["BMI", "24.5 kg/m²"], ["Poor mental health days", "2"]]
                  : [["Urine specific gravity", "1.020"], ["Serum creatinine", "0.9 mg/dL"], ["Packed cell volume", "42%"]])
                  .map(([key, value]) => <div key={key} className="flex justify-between gap-3 py-2"><dt>{key}</dt><dd>{value}</dd></div>)}
              </dl>
            </Panel>
          </div>
          <Panel title="Model features and missing values">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead className="border-b text-xs text-muted-foreground"><tr><th className="py-2">Feature</th><th className="py-2">Description</th><th className="py-2 text-right">Missing</th></tr></thead>
                <tbody className="divide-y">
                  {metadata.field_schema.map(field => (
                    <tr key={field.name}>
                      <th scope="row" className="py-2 pr-3 font-medium">{field.label}<span className="block font-mono text-xs text-muted-foreground">{field.name}</span></th>
                      <td className="py-2 pr-3 text-muted-foreground">{field.help}</td>
                      <td className="py-2 text-right tabular-nums">{number.format(analytics.missing_values.find(row => row.label === field.name)?.value ?? 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}</Remote>
    </ModelTabs>
  )
}

function CohortCharts({ data }: { data: Awaited<ReturnType<typeof api.analytics>> }) {
  const [index, setIndex] = useState(0)
  const cohort = data.cohorts[index]
  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-wrap items-end gap-4">
          <label className="grid gap-1 text-sm font-medium">
            Dataset cohort
            <select value={index} onChange={event => setIndex(Number(event.target.value))} className="rounded-md border bg-background px-3 py-2">
              {data.cohorts.map((item, option) => <option key={item.label} value={option}>{item.label}</option>)}
            </select>
          </label>
          <p className="pb-2 text-sm text-muted-foreground">{number.format(cohort.records)} records in this cohort</p>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Measurement distributions count available values. Range bins include the lower bound.</p>
      </Panel>
      <div className="grid gap-4 xl:grid-cols-2">
        {cohort.charts.map(chart => <DistributionChart key={chart.title} chart={chart} horizontal={chart.title.startsWith("Missing")} />)}
      </div>
    </div>
  )
}

export function AnalyticsExplorer() {
  const [model, setModel] = useState<ModelId>("lifestyle")
  const load = useCallback((signal: AbortSignal) => api.analytics(model, signal), [model])
  const state = useHealthML(load)
  return <ModelTabs value={model} onChange={setModel}><Remote state={state}>{data => <CohortCharts key={model} data={data} />}</Remote></ModelTabs>
}
