/**
 * Captures README screenshots from a running server:
 *   BASE_URL=http://localhost:3000 npx tsx scripts/screenshots.mts
 * Needs ALLOW_DEV_LOGIN=1 on the server (two demo users sign in).
 */
import { chromium, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = process.env.OUT_DIR ?? "docs";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

async function person(login: string, dark: boolean) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: dark ? "dark" : "light" });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/api/auth/dev?login=${login}&next=/`);
  return page;
}

const body = (p: Page) => p.getByLabel("Note body");

async function scene(dark: boolean) {
  const ana = await person("ana", dark);
  const ben = await person("ben", dark);
  await ana.goto(`${BASE}/new`);
  await ana.getByRole("status").filter({ hasText: "Saved" }).waitFor();
  await ben.goto(ana.url());

  // Ana makes it a link-editable note so Ben can join.
  await ana.getByLabel("Note title").fill("Q3 launch plan");
  await body(ana).click();
  const type = (p: Page, s: string) => p.keyboard.type(s, { delay: 4 });
  await type(ana, "## Goals\n");
  await type(ana, "Ship the public beta and onboard the first 50 teams. ");
  await ana.keyboard.press("Enter");
  await type(ana, "/to-do");
  await ana.keyboard.press("Enter");
  await type(ana, "Finalize pricing page\nRecord the demo video\nLoad test the sync server");
  await ana.keyboard.press("Enter");
  await ana.keyboard.press("Enter");
  await type(ana, "## Timeline\n");
  await ana.getByRole("button", { name: "Insert table" }).click();
  const cells = ["Milestone", "Owner", "Date", "Beta invite", "Ana", "Aug 4", "Public launch", "Ben", "Sep 15"];
  for (const [i, cell] of cells.entries()) {
    await type(ana, cell);
    if (i < cells.length - 1) await ana.keyboard.press("Tab");
  }
  await ana.keyboard.press("Control+End");
  await type(ana, "/code");
  await ana.keyboard.press("Enter");
  await type(ana, "await notes.share({ access: \"edit\" })");

  // Tick the first task, then Ben comments and types.
  await body(ana).locator('ul[data-type="taskList"] input').first().check();
  await body(ben).getByText("Ship the public beta").click();
  await ben.keyboard.press("End");
  await ben.keyboard.press("Shift+Home");
  await ben.getByRole("button", { name: "Comment", exact: true }).click();
  const panel = ben.getByRole("complementary", { name: "Comments" });
  await panel.getByLabel("Comment", { exact: true }).fill("Can we commit to 50? Last quarter we onboarded 32.");
  await panel.getByRole("button", { name: "Comment", exact: true }).click();
  await body(ana).getByText("Load test the sync server", { exact: true }).click();
  await ana.keyboard.press("End");
  await ana.mouse.move(0, 0);
  await ana.waitForTimeout(600);
  return { ana, ben };
}

const light = await scene(false);
await light.ana.screenshot({ path: `${OUT}/editor-light.png` });
await light.ben.screenshot({ path: `${OUT}/comments-light.png` });
await light.ana.getByRole("button", { name: "Version history" }).click();
await light.ana.getByRole("complementary", { name: "Version history" }).getByLabel("Version name").fill("Kickoff draft");
await light.ana.getByRole("button", { name: "Save", exact: true }).click();
await light.ana.waitForTimeout(500);
await light.ana.screenshot({ path: `${OUT}/history-light.png` });
await light.ana.getByRole("button", { name: "Share" }).click();
await light.ana.waitForTimeout(300);
await light.ana.screenshot({ path: `${OUT}/share-light.png` });
await light.ana.keyboard.press("Escape");
await light.ana.goto(BASE);
await light.ana.waitForTimeout(600);
await light.ana.screenshot({ path: `${OUT}/home-light.png` });

const dark = await scene(true);
await dark.ana.screenshot({ path: `${OUT}/editor-dark.png` });

await browser.close();
console.log(`Screenshots written to ${OUT}/`);
