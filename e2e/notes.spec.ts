import { test, expect, type Browser, type Page } from "@playwright/test";

/** A fresh browser profile = a different person. */
async function person(browser: Browser, login?: string) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  if (login) await page.goto(`/api/auth/dev?login=${login}&next=/`);
  return page;
}

async function newNote(page: Page) {
  await page.goto("/new");
  await expect(page).toHaveURL(/\/n\/[\w-]+$/);
  await expect(page.getByRole("status")).toHaveText(/Saved|Live/);
  return page.url();
}

const body = (page: Page) => page.getByLabel("Note body");
const title = (page: Page) => page.getByLabel("Note title");

test("two people co-edit title and body, and see each other", async ({ browser }) => {
  const a = await person(browser);
  const b = await person(browser);
  const url = await newNote(a);
  await b.goto(url);

  await title(a).fill("Sprint planning");
  await expect(b.getByText(/is editing the title/)).toBeVisible(); // title has no in-text cursor
  await body(a).click();
  await expect(b.getByText(/is editing the title/)).toHaveCount(0);
  await a.keyboard.type("Hello from A. ");
  await body(b).click();
  await b.keyboard.press("End");
  await b.keyboard.type("And hello from B.");

  await expect(title(b)).toHaveValue("Sprint planning");
  await expect(body(a)).toContainText("Hello from A.");
  await expect(body(a)).toContainText("And hello from B.");
  await expect(body(b)).toContainText("Hello from A.");

  // Presence: each side sees one other avatar and a labelled remote caret.
  await expect(a.getByRole("list", { name: "People in this note" }).getByRole("listitem")).toHaveCount(1);
  await expect(a.locator(".collaboration-carets__label")).toHaveCount(1);
  await expect(a).toHaveTitle(/Sprint planning/);
});

test("slash commands, toolbar and Markdown export", async ({ browser }) => {
  const a = await person(browser);
  await newNote(a);
  await title(a).fill("Checklist");
  await body(a).click();

  await a.keyboard.type("/to-do");
  await expect(a.getByRole("listbox", { name: "Insert block" })).toBeVisible();
  await a.keyboard.press("Enter");
  await a.keyboard.type("Write tests");
  await expect(body(a).locator('ul[data-type="taskList"] li')).toHaveCount(1);
  await a.keyboard.press("Enter");
  await a.keyboard.press("Enter"); // leave the list

  await a.keyboard.type("/code");
  await a.keyboard.press("Enter");
  await a.keyboard.type("const x = 1;");
  await expect(body(a).locator("pre")).toContainText("const x = 1;");
  await expect(body(a).locator('pre [class^="hljs-"]').first()).toBeVisible(); // language auto-detected

  await body(a).locator("pre").click();
  await a.keyboard.press("Control+End");
  await a.getByRole("button", { name: "Insert table" }).click();
  await expect(body(a).locator("table")).toBeVisible();
  await expect(a.getByRole("button", { name: "Add row below" })).toBeVisible();

  await a.getByLabel("Export").click();
  const download = a.waitForEvent("download");
  await a.getByRole("button", { name: "Download Markdown" }).click();
  const file = await download;
  const md = await (await file.createReadStream()).toArray().then((c) => Buffer.concat(c).toString("utf8"));
  expect(file.suggestedFilename()).toBe("checklist.md");
  expect(md).toContain("# Checklist");
  expect(md).toMatch(/- \[ \] Write tests/);
  expect(md).toContain("const x = 1;");
  expect(md).toContain("|");
});

test("comments sync between people and can be resolved", async ({ browser }) => {
  const a = await person(browser);
  const b = await person(browser);
  const url = await newNote(a);
  await b.goto(url);

  await body(a).click();
  await a.keyboard.type("Ship on Friday");
  await a.keyboard.press("Shift+Home");
  await a.getByRole("button", { name: "Comment", exact: true }).click(); // selection bubble
  const panelA = a.getByRole("complementary", { name: "Comments" });
  await panelA.getByLabel("Comment", { exact: true }).fill("Is Friday realistic?");
  await panelA.getByRole("button", { name: "Comment", exact: true }).click();

  await expect(b.locator(".comment-mark")).toHaveText("Ship on Friday");
  await b.getByRole("button", { name: "Comments" }).click();
  const thread = b.getByRole("complementary", { name: "Comments" });
  await expect(thread).toContainText("Is Friday realistic?");
  await thread.getByLabel("Reply").fill("Yes if we cut scope");
  await thread.getByRole("button", { name: "Reply" }).click();
  await expect(a.getByRole("complementary", { name: "Comments" })).toContainText("Yes if we cut scope");

  await thread.getByRole("button", { name: "Resolve" }).click();
  await expect(a.locator(".comment-mark")).toHaveCount(0);
  await expect(thread).toContainText("1 resolved");
});

test("version history: save, preview and restore", async ({ browser }) => {
  const a = await person(browser);
  await newNote(a);
  await body(a).click();
  await a.keyboard.type("Original text");

  await a.getByRole("button", { name: "Version history" }).click();
  const panel = a.getByRole("complementary", { name: "Version history" });
  await panel.getByLabel("Version name").fill("First draft");
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(panel.getByRole("button", { name: /First draft/ })).toBeVisible();

  await body(a).click();
  await a.keyboard.press("Control+a");
  await a.keyboard.type("Completely rewritten");
  await expect(body(a)).toHaveText("Completely rewritten");

  await panel.getByRole("button", { name: /First draft/ }).click();
  await expect(a.getByText(/Viewing/)).toContainText("First draft");
  await expect(a.locator("main")).toContainText("Original text");
  await a.getByRole("button", { name: "Restore this version" }).click();

  await expect(body(a)).toHaveText("Original text");
  await expect(panel.getByRole("button", { name: /Before restoring First draft/ })).toBeVisible();
});

test("sharing: private, view-only and owner controls", async ({ browser }) => {
  const alice = await person(browser, "alice");
  const bob = await person(browser, "bob");
  const anon = await person(browser);
  const url = await newNote(alice);
  await body(alice).click();
  await alice.keyboard.type("Alice's plan");

  // Private: nobody else gets in.
  await alice.getByRole("button", { name: "Share" }).click();
  await alice.getByRole("radio", { name: /Private/ }).click();
  await expect(alice.getByRole("radio", { name: /Private/ })).toHaveAttribute("aria-checked", "true");
  await alice.keyboard.press("Escape");

  await anon.goto(url);
  await expect(anon.getByRole("heading", { name: "This note is private" })).toBeVisible();
  await bob.goto(url);
  await expect(bob.getByRole("heading", { name: "You don't have access" })).toBeVisible();

  // View-only: Bob can read but not edit.
  await alice.getByRole("button", { name: "Share" }).click();
  await alice.getByRole("radio", { name: /can view/ }).click();
  await alice.keyboard.press("Escape");
  await bob.goto(url);
  await expect(body(bob)).toContainText("Alice's plan");
  await expect(bob.getByText(/View only · owned by Alice/)).toBeVisible();
  await expect(bob.getByRole("toolbar", { name: "Formatting" })).toHaveCount(0);
  await expect(body(bob)).toHaveAttribute("contenteditable", "false");

  // Bob can't change sharing; the dialog only explains it.
  await bob.getByRole("button", { name: "Share" }).click();
  await expect(bob.getByRole("radio")).toHaveCount(0);
  await expect(bob.getByText(/Alice owns this note/)).toBeVisible();

  // The owner's home page lists the note.
  await alice.goto("/");
  await expect(alice.getByRole("link", { name: /Untitled.*Owner/ })).toBeVisible();
});

test("theme toggle persists", async ({ browser }) => {
  const a = await person(browser);
  await a.goto("/");
  const html = a.locator("html");
  const wasDark = ((await html.getAttribute("class")) ?? "").includes("dark");
  await a.getByRole("button", { name: wasDark ? "Switch to light theme" : "Switch to dark theme" }).click();
  await a.reload();
  if (wasDark) await expect(html).not.toHaveClass(/dark/);
  else await expect(html).toHaveClass(/dark/);
});

test("your caret stays with your own words when someone types at the same spot", async ({ browser }) => {
  const a = await person(browser);
  const b = await person(browser);
  const url = await newNote(a);
  await b.goto(url);

  // Title (plain textarea with its own caret handling)
  await title(a).click();
  await a.keyboard.type("Hello", { delay: 20 });
  await expect(title(b)).toHaveValue("Hello");
  await title(b).click();
  await b.keyboard.press("End");
  await b.keyboard.type(" [B]", { delay: 20 });
  await expect(title(a)).toHaveValue("Hello [B]");
  await a.keyboard.type(" world", { delay: 20 });
  await expect(title(b)).toHaveValue("Hello world [B]");

  // Body (ProseMirror + Yjs)
  await body(a).click();
  await a.keyboard.type("Mine", { delay: 20 });
  await expect(body(b)).toContainText("Mine");
  await body(b).click();
  await b.keyboard.press("End");
  await b.keyboard.type(" theirs", { delay: 20 });
  await expect(body(a)).toContainText("Mine theirs");
  await a.keyboard.type(" too", { delay: 20 });
  // Read the paragraph without remote cursor name tags.
  const text = () =>
    body(b).locator("p").first().evaluate((el) => {
      const copy = el.cloneNode(true) as HTMLElement;
      copy.querySelectorAll(".collaboration-carets__caret").forEach((c) => c.remove());
      return copy.textContent;
    });
  await expect.poll(text).toBe("Mine too theirs");
});

test("the browser that created a note can delete it; others can't", async ({ browser }) => {
  const creator = await person(browser);
  const visitor = await person(browser);
  const url = await newNote(creator);
  await title(creator).fill("Throwaway");
  await expect(creator.getByRole("status")).toHaveText("Saved");

  // A visitor with the link can edit but gets no delete or sharing controls.
  await visitor.goto(url);
  await visitor.getByRole("button", { name: "Share" }).click();
  await expect(visitor.getByRole("button", { name: "Delete note" })).toHaveCount(0);
  await expect(visitor.getByText(/Only the person who created this note/)).toBeVisible();
  const status = await visitor.evaluate(async (u) => (await fetch(`/api/notes/${u.split("/").pop()}`, { method: "DELETE" })).status, url);
  expect(status).toBe(403);
  await visitor.goto("/");
  await expect(visitor.getByRole("button", { name: "Delete Throwaway" })).toHaveCount(0);

  // The creator deletes it from the home page list.
  await creator.goto("/");
  creator.once("dialog", (d) => d.accept());
  await creator.getByRole("button", { name: "Delete Throwaway" }).click();
  await expect(creator.getByRole("link", { name: /Throwaway/ })).toHaveCount(0);
  await visitor.goto(url);
  await expect(visitor.getByRole("heading", { name: "Note not found" })).toBeVisible();
});
