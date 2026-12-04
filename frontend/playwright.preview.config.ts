import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const outputDir =
  process.env.PLAYWRIGHT_OUTPUT_DIR || path.join(os.tmpdir(), "pechka-preview-test-results");
const htmlOutputDir =
  process.env.PLAYWRIGHT_HTML_OUTPUT_DIR || path.join(os.tmpdir(), "pechka-preview-report");

export default defineConfig({
  testDir: "./e2e-preview",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: {
    timeout: 15_000,
  },
  outputDir,
  reporter: [["list"], ["html", { outputFolder: htmlOutputDir, open: "never" }]],
  use: {
    baseURL: process.env.PREVIEW_BASE_URL,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "off",
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || undefined,
    },
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],
});
