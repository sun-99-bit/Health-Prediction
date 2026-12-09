import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  timeout: 60_000,
  use: { baseURL: "http://127.0.0.1:3000", channel: process.env.HEALTHML_BROWSER },
  webServer: [
    {
      command: `"${process.env.HEALTHML_PYTHON || "python"}" -B manage.py runserver 127.0.0.1:8000 --noreload`,
      cwd: "../Backend",
      url: "http://127.0.0.1:8000/api/health/",
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "pnpm start --hostname 127.0.0.1",
      url: "http://127.0.0.1:3000",
      reuseExistingServer: !process.env.CI,
    },
  ],
})
