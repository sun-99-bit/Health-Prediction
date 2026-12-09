"use client"

import { useEffect, useState } from "react"

type Result<T> = { data: T; error?: never } | { data?: never; error: string }

export function useHealthML<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ attempt: number; load: typeof load; value: Result<T> }>()

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal).then(
      data => {
        if (!controller.signal.aborted) setResult({ load, attempt, value: { data } })
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ load, attempt, value: { error: error instanceof Error ? error.message : "Could not load data." } })
        }
      },
    )
    return () => controller.abort()
  }, [attempt, load])

  const current = result?.attempt === attempt && result.load === load ? result.value : undefined
  return { data: current?.data, error: current?.error, pending: !current, retry: () => setAttempt(value => value + 1) }
}
