"use client"

import { Activity, Apple, Moon, ShieldCheck } from "lucide-react"
import { useHealthML } from "@/hooks/use-healthml"
import { api } from "@/lib/api"
import { number, Panel, percent, Remote } from "./sections-ui"

export function Recommendations() {
  const topics = [
    { title: "Regular movement", icon: Activity, text: "Build regular movement into your routine. Start with activities that fit your abilities and schedule." },
    { title: "Balanced eating", icon: Apple, text: "Choose a variety of nutritious foods and make sustainable changes to everyday meals." },
    { title: "Sleep habits", icon: Moon, text: "Aim for a consistent sleep schedule and a routine that gives you enough time to rest." },
    { title: "Tobacco avoidance", icon: ShieldCheck, text: "Avoid tobacco products. If you want to quit, a healthcare professional can help you find support." },
  ]
  return (
    <div className="space-y-4">
      <Panel>
        <p className="text-sm leading-relaxed">These general wellness topics apply independently of model results. Discuss individual health or laboratory concerns with a qualified healthcare professional.</p>
        <a href="https://www.cdc.gov/howrightnow/taking-care/index.html" className="mt-3 inline-block text-sm underline underline-offset-4">Read the CDC guide to taking care of your body</a>
      </Panel>
      <div className="grid gap-4 md:grid-cols-2">
        {topics.map(({ title, icon: Icon, text }) => (
          <Panel key={title} title={title}><Icon className="mb-3 size-5 text-primary" aria-hidden="true" /><p className="text-sm leading-relaxed text-muted-foreground">{text}</p></Panel>
        ))}
      </div>
    </div>
  )
}

const aboutData = async (signal: AbortSignal) => {
  const [dashboard, kidney] = await Promise.all([api.dashboard(signal), api.metrics("kidney", signal)])
  return { dashboard, kidney }
}

export function AboutModels() {
  const state = useHealthML(aboutData)
  return (
    <div className="space-y-4">
      <Panel title="How the benchmarks were built">
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
          <li>Prepare the dataset and save its partition indices before model selection.</li>
          <li>Fit preprocessing with the classifier inside its training pipeline.</li>
          <li>Compare the lifestyle candidates on a validation partition and the kidney candidates with cross-validation on the training partition.</li>
          <li>Evaluate the selected pipelines on their held-out partitions. Version each release and verify its SHA-256 checksum before loading.</li>
        </ol>
      </Panel>
      <Remote state={state}>{({ dashboard, kidney }) => (
        <div className="grid gap-4 xl:grid-cols-2">
          {dashboard.models.map(({ metadata, testing_samples }) => (
            <Panel key={metadata.id} title={metadata.dataset}>
              <p className="text-sm font-medium">{metadata.model_name} · v{metadata.model_version}</p>
              <p className="mt-2 text-sm">{metadata.components.join(", ")}{metadata.id === "kidney" ? " · equally weighted class probability estimates" : ""}</p>
              <p className="mt-3 text-sm text-muted-foreground">{metadata.dataset_info.preprocessing}</p>
              <p className="mt-3 text-sm text-muted-foreground">{metadata.dataset_info.limitations}</p>
              <p className="mt-3 text-sm">{number.format(testing_samples)} held-out records.</p>
              {metadata.id === "kidney" && <p className="mt-3 text-sm">The missingness-only model scored {percent(kidney.missingness_only_cv_accuracy)} in cross-validation, indicating that which measurements are available can act as a shortcut for the label. The small held-out benchmark gives limited evidence about performance in other settings.</p>}
              <a href={metadata.dataset_info.source_url} className="mt-4 inline-block text-sm underline underline-offset-4">{metadata.dataset_info.source}</a>
            </Panel>
          ))}
        </div>
      )}</Remote>
    </div>
  )
}
