"use client"

import { useTheme } from "next-themes"
import {
  LayoutDashboard,
  Database,
  Activity,
  BookOpen,
  FlaskConical,
  BarChart3,
  LineChart,
  Heart,
  Sun,
  Moon,
  Menu,
  X,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { useState } from "react"

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "dataset", label: "Dataset Overview", icon: Database },
  { id: "lifestyle", label: "Lifestyle Analysis", icon: Activity },
  { id: "kidney", label: "Kidney Analysis", icon: FlaskConical },
  { id: "models", label: "Model Performance", icon: BarChart3 },
  { id: "analytics", label: "Analytics", icon: LineChart },
  { id: "recommendations", label: "Recommendations", icon: Heart },
  { id: "about", label: "About Models", icon: BookOpen },
] as const

export type SectionId = (typeof navItems)[number]["id"]

interface SidebarNavProps {
  activeSection: SectionId
  onNavigate: (section: SectionId) => void
}

export function SidebarNav({ activeSection, onNavigate }: SidebarNavProps) {
  const { resolvedTheme, setTheme } = useTheme()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div onKeyDown={event => { if (event.key === "Escape") setMobileOpen(false) }}>
      {/* Mobile toggle */}
      <Button
        variant="outline"
        size="icon"
        className="fixed left-4 top-4 z-50 bg-card lg:hidden"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={mobileOpen}
        aria-controls="dashboard-sidebar"
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </Button>

      {/* Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-foreground/20 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        id="dashboard-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col overflow-y-auto bg-sidebar text-sidebar-foreground motion-safe:transition-transform lg:visible lg:translate-x-0",
          mobileOpen ? "visible translate-x-0" : "invisible -translate-x-full"
        )}
      >
        {/* Logo area */}
        <div className="flex items-center gap-3 px-6 pb-6 pt-16 lg:py-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sidebar-primary">
            <Activity className="h-5 w-5 text-sidebar-primary-foreground" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-sidebar-foreground">
              HealthML 2.0
            </p>
            <p className="text-xs text-sidebar-foreground/60">
              Model benchmarks
            </p>
          </div>
        </div>

        {/* Divider */}
        <div className="mx-4 h-px bg-sidebar-border" />

        {/* Nav items */}
        <nav className="flex-1 px-3 py-4" aria-label="Main navigation">
          <ul className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = activeSection === item.id
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => {
                      onNavigate(item.id)
                      setMobileOpen(false)
                    }}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-sidebar-primary text-sidebar-primary-foreground"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        {/* Dark mode toggle */}
        <div className="mx-3 mb-4">
          <div className="h-px bg-sidebar-border mb-4" />
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <Sun className="hidden h-4 w-4 shrink-0 dark:block" />
            <Moon className="h-4 w-4 shrink-0 dark:hidden" />
            <span className="hidden dark:inline">Light mode</span>
            <span className="dark:hidden">Dark mode</span>
          </button>
        </div>
      </aside>
    </div>
  )
}
