"use client"

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import { FlaskConical, LoaderCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useHealthML } from "@/hooks/use-healthml"
import { api, type FieldSchema, type KidneyInput, type LifestyleInput, type ModelId, type ModelMetadata, type PredictionResponse } from "@/lib/api"
import { Panel, percent, Remote } from "./sections-ui"

const inputClass = "w-full rounded-md border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

function Field({ field }: { field: FieldSchema }) {
  const id = `measurement-${field.name}`
  function optionLabel(value: string | number) {
    if (field.name === "sg") return Number(value).toFixed(3)
    if (value === "notpresent") return "Not present"
    const text = String(value)
    return text.charAt(0).toUpperCase() + text.slice(1)
  }
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {field.label}{field.unit && <span className="text-muted-foreground"> ({field.unit})</span>}
      </label>
      {field.options ? (
        <select id={id} name={field.name} required defaultValue="" aria-describedby={`${id}-help`} className={inputClass}>
          <option value="" disabled>Select an option</option>
          {field.options.map(value => <option key={value} value={value}>{optionLabel(value)}</option>)}
        </select>
      ) : (
        <input id={id} name={field.name} type="number" required min={field.minimum ?? undefined} max={field.maximum ?? undefined}
          step={field.integer ? 1 : "any"} aria-describedby={`${id}-help`} className={inputClass} />
      )}
      <p id={`${id}-help`} className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{field.help}</p>
    </div>
  )
}

function PredictionForm({ metadata }: { metadata: ModelMetadata }) {
  const [height, setHeight] = useState("")
  const [weight, setWeight] = useState("")
  const [result, setResult] = useState<PredictionResponse>()
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const pending = useRef<AbortController | null>(null)
  const lifestyle = metadata.id === "lifestyle"
  const bmi = Number(height) > 0 && Number(weight) > 0 ? Number(weight) / (Number(height) / 100) ** 2 : null
  const groups = [...new Set(metadata.field_schema.map(field => field.group))]

  useEffect(() => () => pending.current?.abort(), [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    setResult(undefined)
    setError(undefined)
    const form = new FormData(event.currentTarget)
    const bmiField = metadata.field_schema.find(field => field.name === "BMI")
    if (lifestyle && (bmi == null || bmi < (bmiField?.minimum ?? 0) || bmi > (bmiField?.maximum ?? Infinity))) {
      setError(`Calculated BMI must be between ${bmiField?.minimum} and ${bmiField?.maximum} kg/m².`)
      return
    }
    const input = Object.fromEntries(metadata.features.map(name => {
      const value = form.get(name)
      return [name, name === "BMI" ? bmi : metadata.numeric_features.includes(name) ? Number(value) : value]
    }))
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    try {
      const response = lifestyle
        ? await api.predict("lifestyle", input as unknown as LifestyleInput, controller.signal)
        : await api.predict("kidney", input as unknown as KidneyInput, controller.signal)
      if (!controller.signal.aborted) setResult(response)
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Classification failed.")
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex items-start gap-3">
          <FlaskConical className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-medium">{metadata.model_name} <span className="text-sm text-muted-foreground">v{metadata.model_version}</span></p>
            <p className="mt-1 text-sm text-muted-foreground">{metadata.disclaimer} Use synthetic measurements for demonstrations.</p>
          </div>
        </div>
      </Panel>
      <form className="space-y-4" autoComplete="off" onSubmit={submit} onReset={() => {
        setResult(undefined)
        setError(undefined)
        setHeight("")
        setWeight("")
      }}>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          {groups.map(group => (
            <fieldset key={group} className="min-w-0 rounded-xl border bg-card p-4 sm:p-6">
              <legend className="px-2 text-sm font-semibold">{group}</legend>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {metadata.field_schema.filter(field => field.group === group).map(field => field.name === "BMI" ? (
                  <div key={field.name} className="grid gap-4 sm:col-span-2 sm:grid-cols-2 xl:col-span-3 xl:grid-cols-3">
                    <label className="block text-sm font-medium">
                      Height (cm)
                      <input type="number" className={`mt-1.5 ${inputClass}`} min={50} max={250} step="any" required value={height} onChange={event => setHeight(event.target.value)} />
                    </label>
                    <label className="block text-sm font-medium">
                      Weight (kg)
                      <input type="number" className={`mt-1.5 ${inputClass}`} min={10} max={500} step="any" required value={weight} onChange={event => setWeight(event.target.value)} />
                    </label>
                    <div className="rounded-md bg-muted p-3 text-sm">
                      <p className="font-medium">Calculated BMI</p>
                      <output className="mt-1 block tabular-nums" aria-label="Calculated BMI">{bmi == null ? "Enter height and weight" : `${bmi.toFixed(2)} kg/m²`}</output>
                    </div>
                  </div>
                ) : <Field key={field.name} field={field} />)}
              </div>
            </fieldset>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button type="submit">{busy && <LoaderCircle className="motion-safe:animate-spin" />}{busy ? "Classifying…" : "Run classification"}</Button>
            <Button type="reset" variant="outline">Clear form</Button>
          </div>
        </fieldset>
      </form>
      {busy && <p className="text-sm text-muted-foreground" role="status">Waiting for the model. A cold start may take a moment.</p>}
      {error && <p className="rounded-md border border-destructive p-3 text-sm" role="alert">{error}</p>}
      {result && (
        <Panel title="Classification result">
          <div role="status" className="space-y-2">
            <p className="text-xl font-semibold">{result.classification}</p>
            <p className="text-sm">Model score for {result.score_class.toLowerCase()} <strong className="tabular-nums">{percent(result.score)}</strong></p>
            <p className="text-sm text-muted-foreground">{result.model_name} · v{result.model_version}</p>
            <p className="text-sm text-muted-foreground">{result.disclaimer}</p>
          </div>
        </Panel>
      )}
    </div>
  )
}

export function AnalysisForm({ model }: { model: ModelId }) {
  const load = useCallback((signal: AbortSignal) => api.metadata(model, signal), [model])
  const state = useHealthML(load)
  return <Remote state={state}>{data => <PredictionForm key={data.id} metadata={data} />}</Remote>
}
