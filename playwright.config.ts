import { defineConfig, devices } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const databaseDir = process.env.QUICKOPS_E2E_DIR ?? mkdtempSync(join(tmpdir(), "quickops-e2e-"));
process.env.QUICKOPS_E2E_DIR = databaseDir;
const baseURL = "http://127.0.0.1:3187";

export default defineConfig({
  testDir: "./tests/browser",
  globalTeardown: "./tests/browser/cleanup.ts",
  use: { ...devices["Desktop Chrome"], baseURL },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3187",
    url: baseURL,
    env: { QUICKOPS_E2E: "1", DATABASE_PATH: join(databaseDir, "queue.db") },
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
