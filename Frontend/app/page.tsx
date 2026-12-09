"use client"

import { useState } from "react"
import { SidebarNav, type SectionId } from "@/components/dashboard/sidebar-nav"
import { HealthMLDashboard } from "@/components/dashboard/healthml-dashboard"
import { AnalysisForm } from "@/components/dashboard/analysis-form"
import { AnalyticsExplorer, DatasetExplorer } from "@/components/dashboard/dataset-explorer"
import { PerformanceExplorer } from "@/components/dashboard/performance-explorer"
import { AboutModels, Recommendations } from "@/components/dashboard/model-documentation"

const sections = {
  dashboard: { title: "Dashboard", description: "Dataset coverage, model versions, and benchmark results.", component: HealthMLDashboard },
  dataset: { title: "Dataset Overview", description: "Source, class balance, features, and missing values.", component: DatasetExplorer },
  lifestyle: { title: "Lifestyle Analysis", description: "Explore the classification of self-reported condition history.", component: () => <AnalysisForm model="lifestyle" /> },
  kidney: { title: "Kidney Analysis", description: "Explore the CKD benchmark with 24 complete clinical inputs.", component: () => <AnalysisForm model="kidney" /> },
  models: { title: "Model Performance", description: "Compare candidates and inspect the independent holdout evaluations.", component: PerformanceExplorer },
  analytics: { title: "Analytics", description: "Explore aggregate distributions by dataset and cohort.", component: AnalyticsExplorer },
  recommendations: { title: "Recommendations", description: "General educational wellness information.", component: Recommendations },
  about: { title: "About Models", description: "Training workflows, data sources, and interpretation limits.", component: AboutModels },
} satisfies Record<SectionId, { title: string; description: string; component: React.ComponentType }>

export default function Page() {
  const [activeSection, setActiveSection] = useState<SectionId>("dashboard")
  const { title, description, component: Section } = sections[activeSection]

  return (
    <div className="min-h-screen bg-background">
      <SidebarNav activeSection={activeSection} onNavigate={section => { setActiveSection(section); window.scrollTo(0, 0) }} />
      <main className="min-w-0 lg:ml-64">
        <div className="mx-auto max-w-7xl px-4 pb-6 pt-5 sm:px-6 lg:px-8 lg:py-9">
          <header className="mb-6 min-h-10 pl-12 lg:pl-0">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </header>
          <Section />
          <footer className="mt-8 border-t pt-4 text-xs text-muted-foreground">HealthML 2.0 is intended for education and research.</footer>
        </div>
      </main>
    </div>
  )
}
