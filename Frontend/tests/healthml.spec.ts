import { expect, test, type Page } from "@playwright/test"
import type { AnalyticsData, ModelPerformance, PredictionResponse } from "../lib/api"

async function navigate(page: Page, section: string) {
  const menu = page.getByRole("button", { name: "Open navigation" })
  if (await menu.isVisible()) await menu.click()
  await page.getByRole("navigation").getByRole("button", { name: section, exact: true }).click()
  await expect(page.getByRole("heading", { name: section, level: 1 })).toBeVisible()
}

test("dashboard, dataset and evaluation are consistent with Django", async ({ page, request }) => {
  const api = "http://127.0.0.1:8000/api"
  await page.goto("/")
  await expect(page.getByText("API connected")).toBeVisible()
  await expect(page.getByText("320,195", { exact: true })).toBeVisible()
  await navigate(page, "Dataset Overview")
  await expect(page.getByRole("heading", { name: "Target definition" })).toBeVisible()
  await page.getByRole("tab", { name: "Kidney Disease Dataset" }).click()
  await expect(page.getByRole("heading", { name: "Model features and missing values" })).toBeVisible()
  await expect(page.getByRole("rowheader", { name: /Serum creatinine/ })).toBeVisible()

  await navigate(page, "Model Performance")
  for (const model of ["lifestyle", "kidney"] as const) {
    await page.getByRole("tab", { name: model === "kidney" ? "Kidney Models" : "Lifestyle Models" }).click()
    const response = await request.get(`${api}/${model}/metrics/`)
    const evaluation: ModelPerformance = await response.json()
    const matrix = page.getByRole("table", { name: /held-out test confusion matrix/i })
    for (const [index, label] of ["True negatives", "False positives", "False negatives", "True positives"].entries()) {
      const value = evaluation.confusion_matrix.flat()[index].toLocaleString("en-US")
      await expect(matrix.getByTitle(new RegExp(label))).toContainText(value)
    }
    await expect(page.getByRole("img", { name: /Held-out ROC curve/ })).toBeVisible()
    await expect(page.getByRole("img", { name: /Held-out precision–recall curve/ })).toBeVisible()
  }
  await expect(page.getByText("35 records · 24 Non-CKD · 11 CKD")).toBeVisible()
})

test("every aggregate chart renders on a tablet and responds to cohort filters", async ({ page, request }) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.goto("/")
  await navigate(page, "Analytics")
  for (const model of ["lifestyle", "kidney"] as const) {
    await page.getByRole("tab", { name: model === "kidney" ? "Kidney Disease Dataset" : "Lifestyle Health Dataset" }).click()
    const response = await request.get(`http://127.0.0.1:8000/api/${model}/analytics/`)
    const data: AnalyticsData = await response.json()
    for (const [index, cohort] of data.cohorts.entries()) {
      await page.getByLabel("Dataset cohort").selectOption(String(index))
      await expect(page.getByText(`${cohort.records.toLocaleString("en-US")} records in this cohort`)).toBeVisible()
      for (const chart of cohort.charts) {
        const graphic = page.getByRole("img", { name: chart.title, exact: true })
        await expect(graphic).toBeVisible()
        await expect(graphic.locator("svg.recharts-surface")).toBeVisible()
        await expect(graphic.locator(".recharts-xAxis .recharts-cartesian-axis-tick").first()).toBeVisible()
        await expect(graphic.locator(".recharts-yAxis .recharts-cartesian-axis-tick").first()).toBeVisible()
        const nonzeroRows = chart.rows.filter(row => row.value > 0)
        await expect(graphic.locator(".recharts-bar-rectangle path")).toHaveCount(nonzeroRows.length)
      }
    }
  }
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(820)
})

test("both forms submit synthetic fixtures to the actual model endpoints", async ({ page }) => {
  await page.goto("/")
  await navigate(page, "Lifestyle Analysis")
  await page.getByLabel("Height (cm)").fill("170")
  await page.getByLabel("Weight (kg)").fill("70")
  await expect(page.getByLabel("Calculated BMI")).toHaveText("24.22 kg/m²")
  for (const [id, value] of Object.entries({
    AgeCategory: "35-39", Sex: "Female", Smoking: "No", AlcoholDrinking: "No", PhysicalActivity: "Yes",
    DiffWalking: "No", GenHealth: "Good",
  })) await page.locator(`#measurement-${id}`).selectOption(value)
  for (const [id, value] of Object.entries({ SleepTime: 7, PhysicalHealth: 1, MentalHealth: 2 })) {
    await page.locator(`#measurement-${id}`).fill(String(value))
  }
  const lifestyle = page.waitForResponse(response => response.url().endsWith("/api/lifestyle/predict/") && response.request().method() === "POST")
  await page.getByRole("button", { name: "Run classification" }).click()
  const lifestyleResponse = await lifestyle
  expect(lifestyleResponse.status()).toBe(200)
  expect(lifestyleResponse.request().postDataJSON()).toMatchObject({ BMI: 70 / 1.7 ** 2 })
  expect(lifestyleResponse.request().postDataJSON()).not.toHaveProperty("height")
  await expect(page.getByRole("heading", { name: "Classification result" })).toBeVisible()
  await page.getByRole("button", { name: "Clear form" }).click()
  await expect(page.getByLabel("Height (cm)")).toHaveValue("")

  await navigate(page, "Kidney Analysis")
  for (const [id, value] of Object.entries({
    age: 45, bp: 75, bgr: 112, bu: 32, sc: 0.9, sod: 140, pot: 4.2, hemo: 13.8, pcv: 42, wc: 7600, rc: 4.7,
  })) await page.locator(`#measurement-${id}`).fill(String(value))
  for (const [id, value] of Object.entries({
    sg: "1.02", al: "0", su: "0", rbc: "normal", pc: "normal", pcc: "notpresent", ba: "notpresent",
    htn: "no", dm: "no", cad: "no", appet: "good", pe: "no", ane: "no",
  })) await page.locator(`#measurement-${id}`).selectOption(value)
  const kidney = page.waitForResponse(response => response.url().endsWith("/api/kidney/predict/") && response.request().method() === "POST")
  await page.getByRole("button", { name: "Run classification" }).click()
  const kidneyResponse = await kidney
  expect(kidneyResponse.status()).toBe(200)
  const classification: PredictionResponse = await kidneyResponse.json()
  await expect(page.getByRole("status").getByText(classification.classification, { exact: true })).toBeVisible()
})

test("mobile navigation and dark mode work when the backend is offline", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route("http://127.0.0.1:8000/api/**", route => route.abort())
  await page.goto("/")
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Could not connect")
  await page.getByRole("button", { name: "Open navigation" }).click()
  await page.getByRole("button", { name: "Dark mode" }).click()
  await expect(page.locator("html")).toHaveClass(/dark/)
  await page.getByRole("navigation").getByRole("button", { name: "Recommendations" }).click()
  await expect(page.getByRole("heading", { name: "Regular movement" })).toBeVisible()
  await navigate(page, "About Models")
  await expect(page.getByRole("heading", { name: "How the benchmarks were built" })).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})
