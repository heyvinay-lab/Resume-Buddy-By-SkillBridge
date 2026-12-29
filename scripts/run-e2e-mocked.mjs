/**
 * Repository-contained mocked Playwright E2E runner (zero secrets, zero live AI).
 * Starts the compiled Next.js production server on 127.0.0.1 (configurable via E2E_PORT)
 * and runs Playwright Chromium specs against it.
 *
 * Usage:
 *   node scripts/run-e2e-mocked.mjs
 *   node scripts/run-e2e-mocked.mjs tests/e2e/wave4-6-discard-watermark.spec.ts
 *   node scripts/run-e2e-mocked.mjs --repeat=5 tests/e2e/wave4-6-discard-watermark.spec.ts
 */

import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const rawArgs = process.argv.slice(2);
let repeatEach = 1;
const targetArgs = [];
for (const arg of rawArgs) {
  if (arg.startsWith("--repeat=")) {
    const parsed = Number(arg.slice("--repeat=".length));
    if (Number.isInteger(parsed) && parsed > 0 && parsed <= 20) {
      repeatEach = parsed;
    }
  } else {
    targetArgs.push(arg);
  }
}

const PORT = Number(process.env.E2E_PORT || 3114);
const BASE = `http://127.0.0.1:${PORT}`;
const chromeExec = [
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  path.join(process.env.LOCALAPPDATA || "", "ms-playwright", "chromium-1243", "chrome-win64", "chrome.exe"),
].find((p) => p && fs.existsSync(p));

const defaultSpecs = [
  "tests/e2e/auth-redesign.spec.ts",
  "tests/e2e/dashboard-layout.spec.ts",
  "tests/e2e/email-verification.spec.ts",
  "tests/e2e/help-redesign.spec.ts",
  "tests/e2e/job-fit-review.spec.ts",
  "tests/e2e/merged-published-resumes.spec.ts",
  "tests/e2e/onboarding-freelancer.spec.ts",
  "tests/e2e/pdf-export.spec.ts",
  "tests/e2e/performance-caching.spec.ts",
  "tests/e2e/preview-redesign.spec.ts",
  "tests/e2e/profile-redesign.spec.ts",
  "tests/e2e/public-trust-seo.spec.ts",
  "tests/e2e/settings-redesign.spec.ts",
  "tests/e2e/tailoring-engine.spec.ts",
  "tests/e2e/v1-onboarding.spec.ts",
  "tests/e2e/v1-stabilization.spec.ts",
  "tests/e2e/wave4-1-persistence.spec.ts",
  "tests/e2e/wave4-2-persistence.spec.ts",
  "tests/e2e/wave4-3-conflict-race.spec.ts",
  "tests/e2e/wave4-4-durability-p0.spec.ts",
  "tests/e2e/wave4-5-discard-p0.spec.ts",
  "tests/e2e/wave4-6-discard-watermark.spec.ts",
  "tests/e2e/wave4-7-session-generation.spec.ts",
];

const targetSpecs = targetArgs.length > 0 ? targetArgs : defaultSpecs;

if (!fs.existsSync(path.join(process.cwd(), ".next", "BUILD_ID"))) {
  console.error("Missing .next/BUILD_ID. Run `npm run build` before scripts/run-e2e-mocked.mjs.");
  process.exit(1);
}

const onboardingShotsDir = path.join(os.tmpdir(), "rb-e2e-onboarding-shots");
fs.mkdirSync(onboardingShotsDir, { recursive: true });

const srv = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(PORT)],
  { cwd: process.cwd(), env: { ...process.env, APP_URL: BASE }, stdio: ["ignore", "pipe", "pipe"] }
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitReady() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE}/`);
      if (r.ok) return;
    } catch {
      // retry until ready
    }
    await sleep(300);
  }
  throw new Error(`next start failed to become ready at ${BASE}`);
}

const pwArgs = [
  "node_modules/@playwright/test/cli.js",
  "test",
  ...targetSpecs,
  "--reporter=list",
  ...(repeatEach > 1 ? [`--repeat-each=${repeatEach}`] : []),
];

try {
  await waitReady();
  execFileSync(process.execPath, pwArgs, {
    cwd: process.cwd(),
    env: {
      ...process.env,
      E2E_BASE_URL: BASE,
      E2E_ONBOARDING_SHOTS_DIR: onboardingShotsDir,
      ...(chromeExec ? { PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH: chromeExec } : {}),
    },
    stdio: "inherit",
  });
} finally {
  srv.kill();
}
