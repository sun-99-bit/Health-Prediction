"use client"

import { Activity, Database, Layers3, Rows3 } from "lucide-react"
import { useHealthML } from "@/hooks/use-healthml"
import { api } from "@/lib/api"
import { number, Panel, percent, Remote } from "./sections-ui"

export function HealthMLDashboard() {
  const health = useHealthML(api.health)
  const dashboard = useHealthML(api.dashboard)
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
        <p className="flex items-center gap-2 text-sm font-medium" role="status">
          <Activity className="size-4 text-primary" /> API {health.pending ? "connecting" : health.error ? "unreachable" : "connected"}
        </p>
        {health.error && <button type="button" className="text-sm underline" onClick={() => { health.retry(); dashboard.retry() }}>Reconnect</button>}
      </div>
      <Remote state={dashboard}>{data => (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: "Available datasets", value: data.dataset_count, icon: Database },
              { label: "Records across both datasets", value: data.record_count, icon: Rows3 },
              { label: "Deployed pipelines", value: data.model_count, icon: Layers3 },
            ].map(({ label, value, icon: Icon }) => (
              <Panel key={label}>
                <Icon className="mb-3 size-5 text-primary" aria-hidden="true" />
                <p className="text-3xl font-semibold tabular-nums tracking-tight">{number.format(value)}</p>
                <p className="mt-1 text-sm text-muted-foreground">{label}</p>
              </Panel>
            ))}
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            {data.models.map(({ metadata, class_distribution, validation_accuracy, cross_validation_accuracy, testing_accuracy, testing_samples }) => (
              <Panel key={metadata.id} title={metadata.dataset}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-xl font-semibold tracking-tight">{metadata.model_name}</p>
                  <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium">v{metadata.model_version}</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{number.format(metadata.dataset_records)} records · {metadata.input_features} model inputs</p>
                <dl className="my-5 grid gap-3 border-y py-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">{validation_accuracy != null ? "Validation accuracy" : "Cross-validation accuracy"}</dt>
                    <dd className="mt-1 text-2xl font-semibold tabular-nums">{percent(validation_accuracy ?? cross_validation_accuracy)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Held-out test accuracy · {number.format(testing_samples)} records</dt>
                    <dd className="mt-1 text-2xl font-semibold tabular-nums">{percent(testing_accuracy)}</dd>
                  </div>
                </dl>
                <h3 className="mb-2 text-sm font-semibold">Dataset class distribution</h3>
                <div className="flex h-3 overflow-hidden rounded bg-muted" aria-hidden="true">
                  {class_distribution.map((row, index) => <div key={row.label} className={index === 0 ? "bg-chart-2" : "bg-chart-1"} style={{ width: percent(row.value / metadata.dataset_records) }} />)}
                </div>
                <ul className="mt-2 space-y-1 text-sm">
                  {class_distribution.map((row, index) => <li key={row.label} className="flex items-center gap-2"><span className={`size-2 shrink-0 rounded-full ${index === 0 ? "bg-chart-2" : "bg-chart-1"}`} />{row.label}<span className="ml-auto tabular-nums">{number.format(row.value)}</span></li>)}
                </ul>
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{metadata.dataset_info.limitations}</p>
                <a className="mt-3 inline-block text-sm underline underline-offset-4" href={metadata.dataset_info.source_url}>{metadata.dataset_info.source}</a>
              </Panel>
            ))}
          </div>
        </>
      )}</Remote>
    </div>
  )
}
