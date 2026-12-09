"use client"

import { useCallback, useState } from "react"
import { useHealthML } from "@/hooks/use-healthml"
import { api, type ConfusionMatrix, type MetricName, type ModelId, type ModelMetadata } from "@/lib/api"
import { BenchmarkCurve, DistributionChart } from "./benchmark-charts"
import { ModelTabs, number, Panel, percent, Remote } from "./sections-ui"

const metrics: [MetricName, string][] = [
  ["accuracy", "Accuracy"], ["balanced_accuracy", "Balanced accuracy"], ["precision", "Precision"],
  ["recall", "Recall"], ["f1", "F1-score"], ["roc_auc", "ROC-AUC"], ["average_precision", "Average precision"],
]

function Matrix({ matrix, model }: { matrix: ConfusionMatrix; model: ModelMetadata }) {
  const labels = model.id === "kidney" ? [model.classes[0], model.classes[1]] : ["Negative", "Positive"]
  const names = [["True negatives", "False positives"], ["False negatives", "True positives"]]
  const maximum = Math.max(...matrix.flat(), 1)
  return (
    <Panel title="Held-out confusion matrix">
      <table className="w-full table-fixed border-separate text-center text-xs [border-spacing:4px] sm:text-sm">
        <caption className="sr-only">Held-out test confusion matrix for {model.model_name}. Rows show actual classes. Columns show predicted classes.</caption>
        <thead>
          <tr><td /><th colSpan={2} className="py-1 text-muted-foreground">Predicted class</th></tr>
          <tr><th scope="col" className="break-words text-muted-foreground">Actual class</th>{labels.map(label => <th key={label} scope="col">{label}</th>)}</tr>
        </thead>
        <tbody>
          {matrix.map((row, actual) => (
            <tr key={labels[actual]}>
              <th scope="row">{labels[actual]}</th>
              {row.map((value, predicted) => (
                <td key={labels[predicted]} tabIndex={0} title={`${names[actual][predicted]} · actual ${labels[actual]} · predicted ${labels[predicted]}`}
                  className="rounded-md border px-1 py-3 focus-visible:outline-primary"
                  style={{ backgroundColor: `hsl(var(--chart-1) / ${0.035 + 0.22 * value / maximum})` }}>
                  <span className="block text-lg font-semibold tabular-nums">{number.format(value)}</span>
                  <span className="block text-muted-foreground">{names[actual][predicted]}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  )
}

export function PerformanceExplorer() {
  const [model, setModel] = useState<ModelId>("lifestyle")
  const load = useCallback(async (signal: AbortSignal) => {
    const [metadata, evaluation] = await Promise.all([api.metadata(model, signal), api.metrics(model, signal)])
    return { metadata, evaluation }
  }, [model])
  const state = useHealthML(load)
  return (
    <ModelTabs value={model} onChange={setModel} kind="models">
      <Remote state={state}>{({ metadata, evaluation }) => {
        const interval = evaluation.accuracy_confidence_interval
        const audit = evaluation.complete_input_audit
        return (
          <div className="space-y-4">
            <Panel title={`${metadata.model_name} · v${metadata.model_version}`}>
              <p className="text-sm">{evaluation.selection_criterion}. {evaluation.split_method}</p>
              <dl className="mt-5 grid grid-cols-2 gap-4 text-sm md:grid-cols-3">
                {[
                  ["Training records", number.format(evaluation.training_samples)],
                  ["Validation records", evaluation.validation_samples == null ? "Not available" : number.format(evaluation.validation_samples)],
                  ["Held-out test records", number.format(evaluation.testing_samples)],
                  ["Model file size", `${metadata.model_size_mb.toFixed(3)} MiB`],
                  ["Training time", evaluation.training_seconds == null ? "Not available" : `${evaluation.training_seconds.toFixed(2)} s`],
                  ["Cross-validation accuracy", percent(evaluation.cross_validation_accuracy)],
                ].map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="mt-1 font-semibold tabular-nums">{value}</dd></div>)}
              </dl>
            </Panel>
            <div className="grid gap-4 xl:grid-cols-2">
              <Panel title="Benchmark metrics">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b text-muted-foreground"><tr><th className="pb-2">Metric</th><th className="pb-2 text-right">Validation</th><th className="pb-2 text-right">Held-out test</th></tr></thead>
                  <tbody className="divide-y">
                    {metrics.map(([key, label]) => <tr key={key}><th scope="row" className="py-2 pr-2 font-medium">{label}</th><td className="text-right tabular-nums">{percent(evaluation.validation_metrics?.[key])}</td><td className="text-right tabular-nums">{percent(evaluation.test_metrics[key])}</td></tr>)}
                  </tbody>
                </table>
                <p className="mt-4 text-sm text-muted-foreground">Wilson 95% interval for held-out accuracy {percent(interval.lower)}–{percent(interval.upper)}.</p>
              </Panel>
              <Matrix model={metadata} matrix={evaluation.confusion_matrix} />
            </div>
            <DistributionChart horizontal chart={{
              title: `${evaluation.comparison_stage} accuracy comparison`,
              unit: "percent",
              rows: evaluation.comparison.map(item => ({ label: item.model, value: item.accuracy * 100 })),
            }} />
            <div className="grid gap-4 xl:grid-cols-2">
              <BenchmarkCurve title="Held-out ROC curve" points={evaluation.curves.roc} x="False positive rate" y="True positive rate" />
              <BenchmarkCurve title="Held-out precision–recall curve" points={evaluation.curves.precision_recall} x="Recall" y="Precision" />
            </div>
            <Panel title="Interpretation and limitations">
              <p className="text-sm">{metadata.dataset_info.limitations}</p>
              {evaluation.missingness_only_cv_accuracy != null && <p className="mt-3 text-sm">A model using only which fields were missing achieved {percent(evaluation.missingness_only_cv_accuracy)} cross-validation accuracy. The missingness pattern itself carries class information in this dataset.</p>}
              {audit && (
                <div className="mt-4 border-t pt-4 text-sm">
                  <h3 className="font-semibold">Complete-input held-out subset</h3>
                  <p className="mt-2">{number.format(audit.samples)} records · {audit.class_distribution.map(item => `${item.value} ${item.label}`).join(" · ")}</p>
                  <p className="mt-1">Accuracy {percent(audit.test_metrics?.accuracy)}{audit.accuracy_confidence_interval && ` · Wilson 95% interval ${percent(audit.accuracy_confidence_interval.lower)}–${percent(audit.accuracy_confidence_interval.upper)}`}</p>
                  <p className="mt-1 text-muted-foreground">{audit.limitation}</p>
                </div>
              )}
            </Panel>
          </div>
        )
      }}</Remote>
    </ModelTabs>
  )
}
