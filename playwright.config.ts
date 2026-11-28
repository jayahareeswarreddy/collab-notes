import { defineConfig } from "@playwright/test";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PORT = 3210;

export default defineConfig({
  testDir: "e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    viewport: { width: 1280, height: 800 },
  },
  // Production build + the real combined server, with a throwaway database.
  webServer: {
    command: "npx tsx server/index.ts",
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      NODE_ENV: "production",
      PORT: String(PORT),
      DATA_DIR: join(tmpdir(), `collab-notes-e2e-${Date.now()}`),
      AUTH_SECRET: "e2e-secret-not-for-production",
      ALLOW_DEV_LOGIN: "1",
    },
  },
});
