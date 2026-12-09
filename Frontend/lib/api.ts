export type ModelId = "lifestyle" | "kidney"
type YesNo = "Yes" | "No"
type ClinicalYesNo = "yes" | "no"

export interface LifestyleInput {
  BMI: number
  SleepTime: number
  PhysicalHealth: number
  MentalHealth: number
  AgeCategory: string
  Sex: "Female" | "Male"
  Smoking: YesNo
  AlcoholDrinking: YesNo
  PhysicalActivity: YesNo
  DiffWalking: YesNo
  GenHealth: "Poor" | "Fair" | "Good" | "Very good" | "Excellent"
}

export interface KidneyInput {
  age: number
  bp: number
  sg: number
  al: number
  su: number
  rbc: "normal" | "abnormal"
  pc: "normal" | "abnormal"
  pcc: "present" | "notpresent"
  ba: "present" | "notpresent"
  bgr: number
  bu: number
  sc: number
  sod: number
  pot: number
  hemo: number
  pcv: number
  wc: number
  rc: number
  htn: ClinicalYesNo
  dm: ClinicalYesNo
  cad: ClinicalYesNo
  appet: "good" | "poor"
  pe: ClinicalYesNo
  ane: ClinicalYesNo
}

export interface PredictionResponse {
  success: true
  prediction: 0 | 1
  classification: string
  score: number
  score_class: string
  model_name: string
  model_version: string
  disclaimer: string
}

export interface FieldSchema {
  name: string
  label: string
  group: string
  help: string
  unit: string | null
  minimum: number | null
  maximum: number | null
  integer: boolean
  options: (string | number)[] | null
}

export interface ModelMetadata {
  id: ModelId
  model_name: string
  model_version: string
  model_size_mb: number
  model_sha256: string
  dataset: string
  dataset_records: number
  input_features: number
  features: string[]
  numeric_features: string[]
  categorical_features: string[]
  classes: Record<0 | 1, string>
  field_schema: FieldSchema[]
  components: string[]
  dataset_info: { source: string; source_url: string; target: string; limitations: string; preprocessing: string }
  disclaimer: string
}

export type ConfusionMatrix = [[number, number], [number, number]]
export type MetricName = "accuracy" | "balanced_accuracy" | "precision" | "recall" | "f1" | "roc_auc" | "average_precision"
export type Metrics = Partial<Record<MetricName, number | null>>
export interface CurvePoint { x: number; y: number }
export interface AccuracyInterval { lower: number; upper: number }

export interface ModelPerformance {
  training_samples: number
  testing_samples: number
  validation_samples?: number
  cross_validation_accuracy?: number
  validation_metrics?: Metrics
  test_metrics: Metrics
  training_seconds?: number
  confusion_matrix: ConfusionMatrix
  curves: { roc: CurvePoint[]; precision_recall: CurvePoint[] }
  comparison_stage: string
  comparison: ({ model: string; accuracy: number } & Metrics)[]
  split_method: string
  selection_criterion: string
  accuracy_confidence_interval: AccuracyInterval
  missingness_only_cv_accuracy?: number
  complete_input_audit?: {
    samples: number
    class_distribution: ChartRow[]
    test_metrics?: Metrics
    confusion_matrix?: ConfusionMatrix
    accuracy_confidence_interval?: AccuracyInterval
    limitation: string
  }
}

export interface ChartRow { label: string; value: number; total?: number }
export interface DataChart { title: string; unit: "count" | "percent"; rows: ChartRow[] }
export interface AnalyticsData {
  records: number
  original_columns: number
  class_distribution: ChartRow[]
  missing_values: ChartRow[]
  cohorts: { label: string; records: number; charts: DataChart[] }[]
}
export interface DashboardData {
  dataset_count: number
  model_count: number
  record_count: number
  models: {
    metadata: ModelMetadata
    validation_accuracy: number | null
    cross_validation_accuracy: number | null
    testing_accuracy: number
    testing_samples: number
    class_distribution: ChartRow[]
  }[]
}

const base = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "")

async function request<T>(path: string, signal?: AbortSignal, body?: LifestyleInput | KidneyInput): Promise<T> {
  const timeout = AbortSignal.timeout(body ? 65000 : 45000)
  let response: Response
  try {
    response = await fetch(`${base}/api/${path}/`, {
      method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      cache: "no-store",
      credentials: "omit",
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error(timeout.aborted
      ? "The HealthML API took too long to respond. The service may be starting. Try again."
      : "Could not connect to the HealthML API. Check the connection and try again.")
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.error ?? "The HealthML API is temporarily unavailable. Try again.")
  if (!data) throw new Error("The HealthML API returned an unreadable response.")
  return data as T
}

export const api = {
  health: (signal?: AbortSignal) => request<{ status: "ok" }>("health", signal),
  dashboard: (signal?: AbortSignal) => request<DashboardData>("dashboard", signal),
  metadata: (model: ModelId, signal?: AbortSignal) => request<ModelMetadata>(`${model}/model-info`, signal),
  metrics: (model: ModelId, signal?: AbortSignal) => request<ModelPerformance>(`${model}/metrics`, signal),
  analytics: (model: ModelId, signal?: AbortSignal) => request<AnalyticsData>(`${model}/analytics`, signal),
  predict: (...[model, body, signal]: ["lifestyle", LifestyleInput, AbortSignal?] | ["kidney", KidneyInput, AbortSignal?]) =>
    request<PredictionResponse>(`${model}/predict`, signal, body),
}
