/**
 * Records two side-by-side browser windows co-editing a note and turns the
 * recording into docs/demo.gif (needs ffmpeg on PATH and a server with
 * ALLOW_DEV_LOGIN=1):
 *   BASE_URL=http://localhost:3000 npx tsx scripts/demo-gif.mts
 */
import { chromium, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = process.env.OUT ?? "docs/demo.gif";
const size = { width: 720, height: 560 };
const tmp = mkdtempSync(join(tmpdir(), "demo-gif-"));

const browser = await chromium.launch();
async function person(login: string, dir: string) {
  const ctx = await browser.newContext({ viewport: size, recordVideo: { dir: join(tmp, dir), size } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/api/auth/dev?login=${login}&next=/`);
  return { ctx, page };
}

const ana = await person("ana", "a");
const ben = await person("ben", "b");
const t0 = Date.now();

await ana.page.goto(`${BASE}/new`);
await ana.page.getByRole("status").filter({ hasText: "Saved" }).waitFor();
await ben.page.goto(ana.page.url());
await ben.page.getByRole("status").filter({ hasText: "Saved" }).waitFor();
const startOffset = (Date.now() - t0) / 1000; // trim the loading part

const body = (p: Page) => p.getByLabel("Note body");
const type = (p: Page, s: string) => p.keyboard.type(s, { delay: 45 });
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

await ana.page.getByLabel("Note title").click();
await type(ana.page, "Team offsite");
await body(ana.page).click();
await type(ana.page, "/to-do");
await ana.page.keyboard.press("Enter");
await type(ana.page, "Book the venue");

// Ben joins in on a new line once Ana's first task reaches him.
await body(ben.page).locator("li p", { hasText: "Book the venue" }).waitFor();
await body(ben.page).click();
await ben.page.keyboard.press("Control+End");
await ben.page.keyboard.press("Enter");
await Promise.all([type(ben.page, "Plan the agenda"), pause(300).then(() => ana.page.keyboard.press("Home"))]);
await ben.page.keyboard.press("Enter");
await type(ben.page, "Order lunch");
await pause(400);

await body(ana.page).locator('ul[data-type="taskList"] input').first().check();
await pause(500);

// Ben comments on Ana's line.
await body(ben.page).locator("li p", { hasText: "Book the venue" }).click({ clickCount: 3 });
await pause(300);
await ben.page.getByRole("button", { name: "Comment", exact: true }).click();
const panel = ben.page.getByRole("complementary", { name: "Comments" });
await panel.getByLabel("Comment", { exact: true }).pressSequentially("Lisbon or Porto?", { delay: 45 });
await panel.getByRole("button", { name: "Comment", exact: true }).click();
await pause(400);
await ana.page.getByRole("button", { name: "Comments" }).click();
await pause(1800);

await ana.ctx.close();
await ben.ctx.close();
await browser.close();

const video = (d: string) => join(tmp, d, readdirSync(join(tmp, d))[0]);
execFileSync("ffmpeg", [
  "-y", "-loglevel", "error",
  "-ss", String(startOffset), "-i", video("a"),
  "-ss", String(startOffset), "-i", video("b"),
  "-filter_complex",
  "[0:v][1:v]hstack=inputs=2,fps=12,scale=1080:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4",
  OUT,
]);
rmSync(tmp, { recursive: true, force: true });
console.log(`Wrote ${OUT}`);
