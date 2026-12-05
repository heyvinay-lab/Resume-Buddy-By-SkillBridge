import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const emulator = process.env.E2E_AUTH_EMULATOR_URL || "http://127.0.0.1:9099";
const password = "local-resume-buddy-test-42";

async function account(request: APIRequestContext) {
  const email = `test-${randomUUID()}@example.test`;
  const response = await request.post(`${emulator}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    data: { email, password, returnSecureToken: true },
  });
  expect(response.ok()).toBeTruthy();
  const { idToken } = await response.json();
  return { email, headers: { Authorization: `Bearer ${idToken}` } };
}

async function signInWithEmailUi(page: Page, request: APIRequestContext) {
  const { email, headers } = await account(request);
  await page.goto("/sign-in?next=%2Fcreate%3Fmode%3Dblank");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In with Email" }).click();
  await expect(page.getByRole("button", { name: "Continue", exact: true })).toBeVisible();
  const creation = page.waitForResponse((res) => res.url().endsWith("/api/resumes") && res.request().method() === "POST");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const response = await creation;
  expect(response.status()).toBe(201);
  const { resume } = await response.json();
  await expect(page.getByLabel("Resume name")).toBeVisible();
  return { email, resume, headers };
}

test("homepage navigation, theme, and template preview at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /one permanent profile/i })).toBeVisible();
  await expect(page.getByRole("link", { name: "Create My Resume" })).toBeInViewport();
  await expect(page.getByText(/guest/i)).toHaveCount(0);
  await page.getByRole("button", { name: /color theme/i }).click();
  await page.getByRole("menuitemradio", { name: "Light" }).click();
  await page.getByRole("button", { name: /color theme/i }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  await expect(
    page
      .getByRole("navigation", { name: "Mobile marketing navigation" })
      .getByRole("link", { name: "Templates", exact: true })
  ).toHaveAttribute("href", "/preview");
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.goto("/preview?template=technical");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByRole("combobox", { name: "Select template" })).toHaveValue("technical");
  await expect(page.getByRole("combobox", { name: "Select template" }).locator("option")).toHaveCount(8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("authenticated member can edit, autosave, and preview on mobile", async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInWithEmailUi(page, request);
  await page.getByLabel("Resume name").fill("Test resume");
  await page.getByLabel("Full name").fill("Alex Browser");
  await expect(page.getByRole("status").filter({ hasText: "All changes saved" })).toBeVisible();
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.getByRole("region", { name: "Live resume preview" })).toContainText("Alex Browser");
  await page.reload();
  await expect(page.getByLabel("Resume name")).toHaveValue("Test resume");
});

test("editor and workspace actions fit the four review widths", async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 880 });
  await signInWithEmailUi(page, request);
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 880 });
    await expect(page.getByRole("group", { name: "Workspace view" })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Save as PDF" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (width < 640) {
      await page.getByRole("button", { name: "More editor actions" }).click();
      await page.getByRole("menuitem", { name: "Share & Publish" }).click();
    } else {
      await page.getByRole("button", { name: "Share", exact: true }).click();
    }
    const sharing = page.getByRole("dialog", { name: "Share resume" });
    await expect(sharing).toBeVisible();
    const bounds = await sharing.boundingBox();
    expect(bounds?.width).toBeLessThan(width);
    await page.keyboard.press("Escape");
    await expect(sharing).toBeHidden();
  }

  await page.getByText("Layout and typography").click();
  const templates = page.getByRole("combobox", { name: "Template", exact: true });
  await expect(templates.locator("option")).toHaveCount(8);
  await templates.selectOption("technical");
  await expect(page.getByRole("status").filter({ hasText: "All changes saved" })).toBeVisible();

  await page.getByRole("button", { name: "ATS & Gaps" }).click();
  await expect(page.getByRole("heading", { name: "Resume quality" })).toBeVisible();

  const preview = new URL(page.url());
  preview.searchParams.set("view", "preview");
  await page.goto(preview.href);
  await expect(page.getByRole("region", { name: "Live resume preview" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Editing controls" })).toBeHidden();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("region", { name: "Editing controls" })).toBeVisible();

  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Account Settings" }).click();
  await expect(page.getByRole("heading", { name: "Account Settings" })).toBeVisible();
});

test("owner isolation, fixed and live links, contact privacy, revocation, and account cleanup", async ({ page, request }) => {
  const owner = await account(request);
  const stranger = await account(request);
  const key = randomUUID();
  const created = await request.post("/api/resumes", { headers: owner.headers, data: { kind: "manual", request_id: key } });
  expect(created.status()).toBe(201);
  const { resume } = await created.json();
  const replay = await request.post("/api/resumes", { headers: owner.headers, data: { kind: "manual", request_id: key } });
  expect((await replay.json()).resume.id).toBe(resume.id);
  const path = `/api/resumes/${resume.id}`;
  expect((await request.get(path, { headers: stranger.headers })).status()).toBe(404);
  expect((await request.put(`${path}/publication`, { headers: stranger.headers, data: { action: "publish" } })).status()).toBe(404);

  const content = { ...resume.tailored_content, summary: "First public version",
    contact: { ...resume.tailored_content.contact, full_name: "Alex Recruiter", email: "owner-private@example.test" } };
  const saved = await request.patch(path, { headers: owner.headers, data: { revision: resume.revision, tailored_content: content } });
  expect(saved.status()).toBe(200);
  const { resume: updated } = await saved.json();
  expect((await request.patch(path, { headers: owner.headers, data: { revision: resume.revision, title: "Stale name" } })).status()).toBe(409);

  const publication = await request.put(`${path}/publication`, { headers: owner.headers, data: { action: "publish" } });
  expect(publication.status()).toBe(200);
  const { publication: result } = await publication.json();
  const url = `/r/${result.slug}`;
  await page.goto(url);
  await expect(page.getByText("First public version")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByRole("button", { name: "Save as PDF" })).toHaveCount(0);
  expect((await page.content()).includes("owner-private@example.test")).toBe(false);

  const second = await request.patch(path, { headers: owner.headers, data: { revision: updated.revision, tailored_content: { ...content, summary: "Second public version" } } });
  expect(second.ok()).toBeTruthy();
  await page.reload();
  await expect(page.getByText("First public version")).toBeVisible();
  const live = await request.put(`${path}/publication`, { headers: owner.headers, data: {
    action: "publish", settings: { mode: "live", pdf: true, index: false, contacts: ["full_name"] },
  } });
  expect(live.status()).toBe(200);
  await page.reload();
  await expect(page.getByText("Second public version")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save as PDF" })).toBeVisible();

  const revoked = await request.put(`${path}/publication`, { headers: owner.headers, data: { action: "revoke" } });
  expect(revoked.ok()).toBeTruthy();
  expect((await request.get(url)).status()).toBe(404);
  const republish = await request.put(`${path}/publication`, { headers: owner.headers, data: { action: "publish" } });
  const { publication: renewed } = await republish.json();
  expect(renewed.slug).not.toBe(result.slug);

  expect((await request.delete("/api/account", { headers: owner.headers, data: { confirmation: "DELETE" } })).status()).toBe(200);
  expect((await request.get(`/r/${renewed.slug}`)).status()).toBe(404);
  expect((await request.get(path, { headers: owner.headers })).status()).toBe(401);
});

test("public PDF preserves selectable text on one and multiple pages", async ({ page, request }) => {
  const owner = await account(request);
  const response = await request.post("/api/resumes", { headers: owner.headers, data: { kind: "manual", request_id: randomUUID(), template_id: "modern-professional" } });
  const { resume } = await response.json();
  const path = `/api/resumes/${resume.id}`;
  const save = async (revision: number, long: boolean) => {
    const experience = long ? Array.from({ length: 14 }, (_, index) => ({
      id: randomUUID(), user_id: resume.user_id, item_type: "experience", title: `Delivery project ${index + 1}`, subtitle: "Example Studio",
      location: null, start_date: null, end_date: null, is_current: false, metadata: {}, tags: [],
      bullets: Array.from({ length: 7 }, (_, bullet) => `Project ${index + 1} note ${bullet + 1}: reviewed requirements, coordinated delivery, and documented decisions for a team.`),
      sort_order: index, created_at: resume.created_at, updated_at: resume.updated_at,
    })) : [];
    const saved = await request.patch(path, { headers: owner.headers, data: { revision, tailored_content: {
      ...resume.tailored_content, contact: { ...resume.tailored_content.contact, full_name: "Alex Export" }, summary: "Complete PDF text", experience,
    } } });
    expect(saved.ok()).toBeTruthy();
    return (await saved.json()).resume;
  };
  const single = await save(resume.revision, false);
  const published = await request.put(`${path}/publication`, { headers: owner.headers, data: {
    action: "publish", settings: { mode: "live", pdf: true, index: false, contacts: ["full_name"] },
  } });
  const { publication } = await published.json();
  await page.goto(`/r/${publication.slug}`);
  await expect(page.getByText("Complete PDF text")).toBeVisible();
  const one = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  expect(execFileSync("pdfinfo", ["-"], { input: one }).toString()).toMatch(/Pages:\s+1\b/);
  expect(execFileSync("pdftotext", ["-", "-"], { input: one }).toString()).toContain("Complete PDF text");

  await save(single.revision, true);
  await page.reload();
  await expect(page.getByText(/Project 14 note 7/)).toBeVisible();
  const multi = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  expect(execFileSync("pdfinfo", ["-"], { input: multi }).toString()).toMatch(/Pages:\s+[2-9]\b/);
  expect(execFileSync("pdftotext", ["-", "-"], { input: multi }).toString()).toContain("Project 14 note 7");
});

test("profile edits and imported drafts stay independent", async ({ request }) => {
  const owner = await account(request);
  const headers = owner.headers;
  const bank = await request.patch("/api/master-bank", { headers, data: {
    kind: "profile", profile: { full_name: "Casey Profile", summary: "Career profile beginning." },
  } });
  expect(bank.status()).toBe(200);
  const fromProfile = await request.post("/api/resumes", { headers, data: { kind: "profile", request_id: randomUUID() } });
  expect(fromProfile.status()).toBe(201);
  const { resume } = await fromProfile.json();
  const importResponse = await request.post("/api/resumes", { headers, data: {
    kind: "import", request_id: randomUUID(), draft: {
      profile: { full_name: "Casey Profile", summary: "Imported alternate summary" },
      items: [{ item_type: "project", title: "Independent project" }],
    },
  } });
  expect(importResponse.status()).toBe(201);
  const { resume: imported } = await importResponse.json();
  expect(imported.tailored_content.projects[0].title).toBe("Independent project");
  const update = await request.patch(`/api/resumes/${resume.id}`, { headers, data: {
    revision: resume.revision, template_id: "technical", tailored_content: { ...resume.tailored_content, summary: "Draft-only wording" },
  } });
  expect(update.status()).toBe(200);
  expect((await update.json()).resume.template_id).toBe("technical");
  const profile = await request.get("/api/master-bank", { headers });
  expect((await profile.json()).profile.summary).toBe("Career profile beginning.");
});

test("retry-safe creation and guarded file and AI inputs return actionable errors", async ({ request }) => {
  const owner = await account(request);
  const headers = owner.headers;
  expect((await request.post("/api/resumes", { headers, data: "{broken" })).status()).toBe(400);
  expect((await request.post("/api/tailor", { headers, data: { job_description: "Too short" } })).status()).toBe(400);
  const upload = await request.post("/api/ingest-resume", { headers, multipart: {
    file: { name: "sample.png", mimeType: "image/png", buffer: Buffer.from("synthetic test content") },
  } });
  expect(upload.status()).toBe(415);
});

test("signed-out create CTA enforces sign-in, new user completes 3-beat onboarding, and skip avoids loops", async ({ page, request }) => {
  // 1. Signed-out visitor clicking Create My Resume redirects cleanly to Sign-In (zero guest UI)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByText(/guest/i)).toHaveCount(0);
  await page.getByRole("link", { name: "Create My Resume" }).click();
  await page.waitForURL(/\/sign-in\?next=%2Fcreate/);
  await expect(page.getByText(/guest/i)).toHaveCount(0);

  // 2. Brand-new user signing in without explicit blank mode lands directly in /onboarding
  const fresh = await account(request);
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(fresh.email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In with Email" }).click();
  await page.waitForURL(/\/onboarding$/);

  // Beat 1 -> Beat 2 -> Quick Spark -> Beat 3 -> Save & Launch My Studio
  await expect(page.getByRole("heading", { name: /build your profile once/i })).toBeVisible();
  await page.getByRole("button", { name: /Build My Profile/i }).click();
  await page.getByRole("button", { name: /Start fresh in 20 sec/i }).click();
  await page.getByLabel(/Full Name/i).fill("Jordan Story");
  await page.getByLabel(/Headline/i).fill("Software Engineer");
  await page.getByLabel(/Top Skills/i).fill("React, TypeScript");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: /See My Live Resume/i }).click();
  await page.getByRole("button", { name: /Save & Launch My Studio/i }).click();
  await page.waitForURL(/\/dashboard$/);
  await expect(page.getByText("Main Resume (Base)")).toBeVisible();

  // 3. Another new user clicking Skip for now stays on /dashboard across reloads (no loop)
  const skipper = await account(request);
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(skipper.email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In with Email" }).click();
  await page.waitForURL(/\/onboarding$/);
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.waitForURL(/\/dashboard$/);
  await page.reload();
  await expect(page).toHaveURL(/\/dashboard$/);
});
