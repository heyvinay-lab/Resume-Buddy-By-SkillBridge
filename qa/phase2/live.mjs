import { chromium } from "playwright";
import { initializeApp } from "firebase/app";
import * as auth from "firebase/auth";
import { randomUUID as uuid } from "node:crypto";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { extractText } from "unpdf";
const out = {},
  save = (key, value = true) => {
    out[key] = value;
    writeFileSync("qa/phase2/local.json", JSON.stringify(out, null, 2));
  };
const host = "http://127.0.0.1:3100",
  em = "http://127.0.0.1:9099",
  projectId = "demo-resume-buddy";
const db = process.env.TEST_DB;
assert(/^rb-e2e-\d+-postgres$/.test(db));
const sql = (q) =>
  execFileSync("docker", [
    "exec",
    db,
    "psql",
    "-U",
    "postgres",
    "-Atq",
    "-v",
    "ON_ERROR_STOP=1",
    "-c",
    q,
  ])
    .toString()
    .trim();
save(
  "policies",
  sql(
    "select tablename,rowsecurity,has_table_privilege('anon',tablename,'SELECT'),has_table_privilege('authenticated',tablename,'SELECT') from pg_tables where schemaname='public' order by 1",
  ).split("\n"),
);
const a = auth.getAuth(initializeApp({ projectId, apiKey: "demo-key" }));
auth.connectAuthEmulator(a, em);
const email = uuid() + "@example.test",
  pw = uuid(),
  pw2 = uuid(),
  pw3 = uuid();
const { user } = await auth.createUserWithEmailAndPassword(a, email, pw);
save("signup");
await auth.reauthenticateWithCredential(
  user,
  auth.EmailAuthProvider.credential(email, pw),
);
await auth.updatePassword(user, pw2);
await auth.signOut(a);
assert(!a.currentUser);
await auth.signInWithEmailAndPassword(a, email, pw2);
save("reauthChangeSignoutSignin");
await auth.sendPasswordResetEmail(a, email);
const { oobCodes } = await (
  await fetch(em + "/emulator/v1/projects/" + projectId + "/oobCodes")
).json();
await auth.confirmPasswordReset(
  a,
  oobCodes.find((x) => x.email === email).oobCode,
  pw3,
);
await auth.signOut(a);
const { user: anon } = await auth.signInAnonymously(a);
const linked = await auth.linkWithCredential(
  anon,
  auth.EmailAuthProvider.credential(uuid() + "@example.test", uuid()),
);
assert.equal(linked.user.uid, anon.uid);
save("anonymousPasswordSetupUidPreserved");
const { user: u } = await auth.signInWithEmailAndPassword(a, email, pw3);
assert.equal(u.uid, user.uid);
save("resetAndSwitch");
const token = await u.getIdToken(true);
async function api(
  path,
  data,
  method = data ? "POST" : "GET",
  expected = [200, 201],
) {
  const r = await fetch(host + "/api/" + path, {
    method,
    headers: {
      Authorization: "Bearer " + token,
      "content-type": "application/json",
    },
    body: JSON.stringify(data),
  });
  if (!expected.includes(r.status))
    throw Error(path + " " + r.status + " " + (await r.text()).slice(0, 160));
  return { code: r.status, ...(await r.json()) };
}
const row = (id) =>
  JSON.parse(
    sql("select row_to_json(t) from tailored_resumes t where id='" + id + "'"),
  );
await api(
  "master-bank",
  {
    kind: "profile",
    profile: {
      full_name: "Rae Example",
      summary: "Built SQL reports for scheduling.",
    },
  },
  "PATCH",
);
const create = async (kind, opts = {}) =>
  (await api("resumes", { kind, request_id: uuid(), ...opts })).resume;
const base = await create("profile");
const imp = await create("import", {
  draft: {
    profile: {
      full_name: "Rae Example",
      summary: "Built SQL reports for scheduling.",
    },
    items: [
      {
        item_type: "project",
        title: "Scheduling analytics",
        bullets: ["Built SQL reports for scheduling."],
      },
    ],
  },
});
const copy = await create("duplicate", { resume_id: imp.id });
assert.notEqual(copy.id, imp.id);
assert.deepEqual(
  row(copy.id).tailored_content.projects,
  row(imp.id).tailored_content.projects,
);
const path = "resumes/" + copy.id;
const pair = await Promise.all(
  ["first", "second"].map((title) =>
    api(path, { title, revision: copy.revision }, "PATCH", [200, 409]),
  ),
);
assert.deepEqual(pair.map((x) => x.code).sort(), [200, 409]);
assert.equal(row(copy.id).title, pair.find((x) => x.code === 200).resume.title);
save(
  "concurrent",
  pair.map((x) => x.code),
);
sql(
  "begin; update tailored_resumes set title='rollback' where id='" +
    copy.id +
    "';rollback",
);
assert.equal((await api(path)).resume.title, row(copy.id).title);
assert.notEqual(row(copy.id).title, "rollback");
save("rollback");
const job_description =
  "Data analyst required to build SQL scheduling reports and document project delivery for the operations team.";
const { resume: t } = await api("tailor", {
  persist: true,
  source_resume_id: imp.id,
  job_description,
  client_request_id: uuid(),
  approved_content: {
    ...imp.tailored_content,
    summary: "Scheduling analytics project: built SQL reports.",
  },
});
assert(t.id !== imp.id && row(t.id).kind === "tailored");
assert.equal(
  row(t.id).tailored_content.summary,
  "Scheduling analytics project: built SQL reports.",
);
assert.equal(
  row(base.id).tailored_content.summary,
  base.tailored_content.summary,
);
assert.equal(
  row(imp.id).tailored_content.summary,
  imp.tailored_content.summary,
);
assert.equal(
  (await api("master-bank")).profile.summary,
  "Built SQL reports for scheduling.",
);
save("manualProposal", {
  profilePreserved: true,
  basePreserved: true,
  importPreserved: true,
  score: t.ats_score_after,
  snapshot: !!row(t.id).tailored_content.analysis_snapshot,
});
const b = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
});
try {
  async function login() {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(12000);
    await p.goto(host + "/sign-in?next=%2Fdashboard");
    await p.getByLabel("Email address").fill(email);
    await p.getByLabel("Password", { exact: true }).fill(pw3);
    await p.getByRole("button", { name: "Sign in", exact: true }).click();
    await p.waitForURL((url) => !url.pathname.includes("sign-in"));
    await p.goto(host + "/resumes/" + t.id);
    await p.getByLabel("Resume name").waitFor();
    return p;
  }
  const p = await login();
  const patch = p.waitForResponse(
    (r) => r.url().endsWith(t.id) && r.request().method() === "PATCH",
  );
  const title = "Scheduling analyst — Operations and reporting";
  await p.getByLabel("Resume name").fill(title);
  const res = await patch;
  const edited = (await res.json()).resume;
  assert.equal(edited.title, title);
  await p.goto(host + "/dashboard");
  await p.reload();
  await p.getByText(title, { exact: true }).first().waitFor();
  assert.equal(row(t.id).title, title);
  assert.deepEqual(
    row(t.id).tailored_content.analysis_snapshot,
    edited.tailored_content.analysis_snapshot,
  );
  const q = await login();
  assert.equal(await q.getByLabel("Resume name").inputValue(), title);
  save("freshContext", {
    title,
    revision: edited.revision,
    score: edited.ats_score_after,
    sqlSnapshot: !!row(t.id).tailored_content.analysis_snapshot,
  });
  await q.context().setOffline(true);
  await q.getByLabel("Resume name").fill("Reconnected document");
  await q.waitForTimeout(1200);
  assert.equal(row(t.id).title, title);
  await q.context().setOffline(false);
  await q.waitForResponse(
    (r) => r.url().endsWith(t.id) && r.request().method() === "PATCH",
  );
  assert.equal(row(t.id).title, "Reconnected document");
  save("reconnected");
  q.once("dialog", (d) => d.accept());
  await q.getByLabel("Resume name").fill("Saved immediately before Back");
  await q.getByLabel("Back to My Resumes").click();
  await q.waitForURL("**/dashboard");
  await q.reload();
  await q.waitForTimeout(1200);
  save("immediateBack", row(t.id).title === "Saved immediately before Back");
  await q.goto(host + "/resumes/" + t.id);
  await q.getByLabel("Resume name").waitFor();
  await q.getByText("Social links (optional)").click();
  await q.getByLabel("GitHub URL").focus();
  await q.setViewportSize({ width: 390, height: 380 });
  await q.getByLabel("GitHub URL").scrollIntoViewIfNeeded();
  await q.waitForTimeout(250);
  save("shortViewportField", await q.getByLabel("GitHub URL").boundingBox());
  await q.getByText("Social links (optional)").click();
  await q.evaluate(() => scrollTo(0, 0));
  await q.getByRole("button", { name: "Add custom section" }).click();
  await q
    .locator("summary")
    .filter({ hasText: "Custom section" })
    .last()
    .click();
  await q.getByRole("button", { name: "Add custom entry" }).click();
  const last = q.locator("details[open] textarea:visible").last();
  await last.focus();
  await last.evaluate((x) => x.scrollIntoView({ block: "center" }));
  await q.waitForTimeout(350);
  save(
    "lastFieldBottom",
    await last.evaluate((x) => ({
      top: x.getBoundingClientRect().top,
      bottom: x.getBoundingClientRect().bottom,
      viewport: innerHeight,
      navTop: document
        .querySelector('[aria-label="Mobile Studio Navigation"]')
        ?.getBoundingClientRect().top,
    })),
  );
  await q
    .getByRole("button", { name: "Remove section", exact: true })
    .last()
    .click();
  await q.waitForTimeout(1200);
  await q.evaluate(() => scrollTo(0, 0));
  const metrics = [];
  for (const route of ["/resumes/" + t.id, "/", "/preview"]) {
    if (route !== "/resumes/" + t.id) await q.goto(host + route);
    await q.evaluate(() => document.fonts.ready);
    for (const width of [
      320, 360, 375, 390, 412, 430, 768, 1024, 1366, 1440, 1920, 2560,
    ]) {
      await q.setViewportSize({ width, height: width === 320 ? 568 : 900 });
      await q.waitForTimeout(200);
      const measure = await q.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        template: document
          .querySelector("[data-template]")
          ?.getAttribute("data-template"),
        save: document
          .querySelector("[role=status][aria-label]")
          ?.getAttribute("aria-label"),
        unlabeled: [...document.querySelectorAll("button")].filter(
          (x) =>
            x.checkVisibility() &&
            !x.closest("details:not([open]) > :not(summary)") &&
            !x.innerText.trim() &&
            !x.getAttribute("aria-label") &&
            !x.title &&
            !x.getAttribute("aria-labelledby"),
        ).length,
      }));
      metrics.push({
        route: route.startsWith("/resumes") ? "studio" : route,
        width,
        ...measure,
      });
      save("measurements", metrics);
      if ([320, 1440].includes(width))
        await q.screenshot({
          path:
            "qa/phase2/" +
            (route === "/"
              ? "landing"
              : route === "/preview"
                ? "templates"
                : "studio") +
            width +
            ".png",
        });
    }
  }
  const pub = "resumes/" + t.id + "/publication";
  const { publication } = await api(
    pub,
    {
      action: "publish",
      settings: {
        mode: "live",
        pdf: true,
        index: false,
        contacts: ["full_name"],
      },
    },
    "PUT",
  );
  const guest = await b.newPage();
  await guest.goto(host + "/r/" + publication.slug);
  await guest
    .locator("[data-rb-ready=true]")
    .first()
    .waitFor({ state: "attached" });
  const pdf = await guest.pdf({
    path: "qa/phase2/local.pdf",
    preferCSSPageSize: true,
  });
  const text = await extractText(new Uint8Array(pdf), { mergePages: true });
  assert(text.text.includes("built SQL reports"));
  await api(pub, { action: "revoke" }, "PUT");
  assert.equal((await fetch(host + "/r/" + publication.slug)).status, 404);
  save("publishedThenRevoked", text);
  await q.goto(host + "/settings");
  await q
    .getByRole("button", { name: "Sign out", exact: true })
    .first()
    .click();
  await q.waitForURL((url) => url.pathname === "/sign-in");
  save(
    "remainingDraftCount",
    await q.evaluate(async () => {
      const databases = await indexedDB.databases();
      if (!databases.some((x) => x.name === "rb_workspace_drafts_v1")) return 0;
      return new Promise((resolve, reject) => {
        const r = indexedDB.open("rb_workspace_drafts_v1");
        r.onerror = reject;
        r.onsuccess = () => {
          const count = r.result
            .transaction("resume_drafts")
            .objectStore("resume_drafts")
            .count();
          count.onsuccess = () => resolve(count.result);
          count.onerror = reject;
        };
      });
    }),
  );
  await q.goto(host + "/resumes/" + t.id);
  await q.waitForTimeout(1200);
  save(
    "signedOutPrivateHidden",
    (await q.getByLabel("Resume name").count()) === 0,
  );
  const reopened = await login();
  save(
    "signedInAgain",
    (await reopened.getByLabel("Resume name").inputValue()) === row(t.id).title,
  );
} finally {
  await b.close();
}
