"use client"

import type { ReactNode } from "react"
import { AlertCircle, LoaderCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { ModelId } from "@/lib/api"
import { cn } from "@/lib/utils"

export const number = new Intl.NumberFormat("en-US")
export const percent = (value?: number | null) => value == null ? "Not available" : `${(value * 100).toFixed(2)}%`

export function Panel({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-xl border bg-card p-4 sm:p-6", className)}>
      {title && <h2 className="mb-4 text-base font-semibold tracking-tight">{title}</h2>}
      {children}
    </section>
  )
}

export function Remote<T>({ state, children }: {
  state: { data?: T; error?: string; pending: boolean; retry: () => void }
  children: (data: T) => ReactNode
}) {
  if (state.data !== undefined) return children(state.data)
  return (
    <Panel>
      {state.pending ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <LoaderCircle className="size-4 motion-safe:animate-spin" /> Connecting to HealthML. The first request may take a moment.
        </p>
      ) : (
        <div className="space-y-3">
          <p role="alert" className="flex items-start gap-2 text-sm">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" /> {state.error}
          </p>
          <Button variant="outline" onClick={state.retry}>Try again</Button>
        </div>
      )}
    </Panel>
  )
}

export function ModelTabs({ value, onChange, kind = "dataset", children }: {
  value: ModelId; onChange: (model: ModelId) => void; kind?: "dataset" | "models"; children: ReactNode
}) {
  return (
    <Tabs value={value} onValueChange={id => onChange(id as ModelId)}>
      <TabsList aria-label={kind === "models" ? "Model analysis" : "Dataset"} className="grid h-auto w-full max-w-xl grid-cols-2">
        <TabsTrigger value="lifestyle" className="whitespace-normal text-center">
          {kind === "models" ? "Lifestyle Models" : "Lifestyle Health Dataset"}
        </TabsTrigger>
        <TabsTrigger value="kidney" className="whitespace-normal text-center">
          {kind === "models" ? "Kidney Models" : "Kidney Disease Dataset"}
        </TabsTrigger>
      </TabsList>
      <TabsContent value={value} className="mt-5">{children}</TabsContent>
    </Tabs>
  )
}
