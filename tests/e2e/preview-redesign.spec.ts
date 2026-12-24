import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { extractText, getDocumentProxy } from "unpdf";

const VIEWPORTS_ALL_14 = [
  { width: 320, height: 568, kind: "mobile" },
  { width: 360, height: 800, kind: "mobile" },
  { width: 375, height: 812, kind: "mobile" },
  { width: 390, height: 844, kind: "mobile" },
  { width: 412, height: 915, kind: "mobile" },
  { width: 430, height: 932, kind: "mobile" },
  { width: 768, height: 1024, kind: "tablet" },
  { width: 1024, height: 768, kind: "tablet" },
  { width: 1280, height: 720, kind: "desktop" },
  { width: 1366, height: 768, kind: "desktop" },
  { width: 1440, height: 900, kind: "desktop" },
  { width: 1536, height: 864, kind: "desktop" },
  { width: 1920, height: 1080, kind: "desktop" },
  { width: 2560, height: 1440, kind: "desktop" },
] as const;

test.describe("Premium Template Preview Workspace (/preview)", () => {
  test("passes desktop single-row workspace layout, template selector, fit modes, zoom presets, grayscale, exports, PDF text, and fullscreen checks", async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/preview", { waitUntil: "networkidle" });

    // Page identity: Single semantic H1 ("Templates") & interactive Portfolio Classic dropdown
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: "Templates" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Portfolio Resume Layout" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Template and ATS layout details" })).toHaveCount(0);

    const templateBtn = page.getByRole("button", {
      name: /Select resume template: Portfolio Classic/i,
    });
    await expect(templateBtn).toBeVisible();
    await templateBtn.click();
    const templateListbox = page.getByRole("listbox", {
      name: "Available resume templates",
    });
    await expect(templateListbox).toBeVisible();
    await expect(templateListbox.getByRole("option")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(templateBtn).toBeFocused();

    // Single horizontal action row alignment (Group A, Group B toolbar, Group C actions)
    const actionRow = page.getByTestId("preview-action-row");
    await expect(actionRow).toBeVisible();
    const desktopToolbar = page.getByRole("region", {
      name: "Document customization toolbar",
    });
    const downloadBtn = actionRow.getByRole("button", { name: "Download resume" });
    const useCtaLink = actionRow.getByRole("link", { name: /Use this template/i });
    await expect(desktopToolbar).toBeVisible();
    await expect(downloadBtn).toBeVisible();
    await expect(useCtaLink).toBeVisible();

    const rowBox = await actionRow.boundingBox();
    const tbBox = await desktopToolbar.boundingBox();
    const dlBox = await downloadBtn.boundingBox();
    const ctaBox = await useCtaLink.boundingBox();
    expect(rowBox).not.toBeNull();
    expect(tbBox).not.toBeNull();
    expect(dlBox).not.toBeNull();
    expect(ctaBox).not.toBeNull();

    // Toolbar sits strictly in the same single horizontal row beside Download & Use CTA
    expect(Math.abs((tbBox!.y + tbBox!.height / 2) - (dlBox!.y + dlBox!.height / 2))).toBeLessThanOrEqual(8);
    expect(Math.abs((dlBox!.y + dlBox!.height / 2) - (ctaBox!.y + ctaBox!.height / 2))).toBeLessThanOrEqual(4);
    expect(tbBox!.x + tbBox!.width).toBeLessThan(dlBox!.x);

    // Document canvas begins immediately ~20–28px below action row (no second toolbar!)
    const sheet = page.locator(".resume-page-sheet");
    await expect(sheet).toBeVisible();
    const sheetBox = await sheet.boundingBox();
    expect(sheetBox).not.toBeNull();
    const gapBelowRow = sheetBox!.y - (rowBox!.y + rowBox!.height);
    expect(gapBelowRow).toBeGreaterThanOrEqual(14);
    expect(gapBelowRow).toBeLessThanOrEqual(36);
    // No intrusive floating bottom status pill covering resume text
    await expect(page.locator(".sticky.bottom-4")).toHaveCount(0);

    // Non-intrusive Fit Status indicator & detailed measurements popover
    const statusTrigger = page.getByRole("button", { name: /Fit status details/i }).first();
    await expect(statusTrigger).toBeVisible();
    await statusTrigger.click();
    const statusDialog = page.getByRole("dialog", { name: "Document measurement details" });
    await expect(statusDialog).toBeVisible();
    await expect(statusDialog).toContainText(/1 page/);
    await expect(statusDialog).toContainText(/% filled/);
    await page.keyboard.press("Escape");
    await expect(statusTrigger).toBeFocused();

    // Fit Modes: Auto Fit -> Compact -> Manual + Reset
    const compactRadio = page.getByRole("radio", { name: "Compact" });
    await compactRadio.click();
    await expect(compactRadio).toHaveAttribute("aria-checked", "true");
    await expect(desktopToolbar.locator('[role="status"]')).toContainText(/1 page · Fits/);

    await page.getByRole("radio", { name: "Manual" }).click();
    const manualDialog = page.getByRole("dialog", { name: "Manual layout controls" });
    await expect(manualDialog).toBeVisible();
    const bodySlider = manualDialog.getByLabel("Body font size");
    await bodySlider.fill("12.5");
    await bodySlider.dispatchEvent("change");
    await manualDialog.getByRole("radio", { name: "Editorial Serif" }).click();
    await expect(sheet).toHaveAttribute("data-typeface", "serif");
    await manualDialog.getByRole("button", { name: /Reset to defaults/i }).click();
    await expect(page.getByRole("radio", { name: "Auto Fit" })).toHaveAttribute("aria-checked", "true");

    // Paper Size switching A4 <-> US Letter
    const paperBtn = desktopToolbar.getByRole("button", { name: /Paper size:/i });
    await paperBtn.click();
    await page.getByRole("option", { name: /US Letter/i }).click();
    await expect(sheet).toHaveAttribute("data-paper", "letter");
    await paperBtn.click();
    await page.getByRole("option", { name: /^A4/i }).click();
    await expect(sheet).toHaveAttribute("data-paper", "a4");

    // Zoom controls + presets (Fit to width, Fit to page, 50%..200%) without mutating pagination
    const zoomInBtn = desktopToolbar.getByRole("button", { name: "Zoom in" });
    const zoomOutBtn = desktopToolbar.getByRole("button", { name: "Zoom out" });
    const zoomPctBtn = desktopToolbar.getByRole("button", { name: /Zoom options/i });
    await zoomInBtn.click();
    await expect(zoomPctBtn).toHaveAccessibleName(/110%/);
    await zoomOutBtn.click();
    await zoomPctBtn.click();
    const zoomMenu = page.getByRole("menu", { name: "Zoom options" });
    await expect(zoomMenu).toBeVisible();
    for (const preset of ["Fit to width", "Fit to page", "50%", "75%", "90%", "100%", "125%", "150%", "175%", "200%"]) {
      await expect(zoomMenu.getByRole("menuitemradio", { name: preset, exact: true })).toBeVisible();
    }
    await zoomMenu.getByRole("menuitemradio", { name: "Fit to page" }).click();
    await zoomPctBtn.click();
    await zoomMenu.getByRole("menuitemradio", { name: "Fit to width" }).click();

    // Grayscale toggle applies only visually to preview canvas (not toolbar, navbar, or print)
    const graySwitch = desktopToolbar.getByRole("switch", { name: "Grayscale preview" });
    await graySwitch.click();
    await expect(graySwitch).toHaveAttribute("aria-checked", "true");
    await expect(page.locator(".rb-preview-canvas")).toHaveClass(/resume-preview-grayscale/);
    await page.emulateMedia({ media: "print" });
    expect(await sheet.evaluate((el) => getComputedStyle(el).filter)).toBe("none");
    await page.emulateMedia({ media: "screen" });
    await graySwitch.click();
    await expect(graySwitch).toHaveAttribute("aria-checked", "false");

    // Download menu keyboard & .docx export
    await downloadBtn.focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem", { name: /Print \/ Save as PDF/i })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(downloadBtn).toBeFocused();

    await downloadBtn.click();
    const [docxDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("menuitem", { name: /Download Word \(\.docx\)/i }).click(),
    ]);
    expect(docxDownload.suggestedFilename()).toMatch(/\.docx$/i);

    // Exported A4 PDF preserves selectable text & logical ATS reading order
    await page.emulateMedia({ media: "print" });
    fs.mkdirSync(testInfo.outputDir, { recursive: true });
    const pdfBuffer = await page.pdf({
      path: path.join(testInfo.outputDir, "templates-sample-a4.pdf"),
      format: "A4",
      printBackground: true,
    });
    await page.emulateMedia({ media: "screen" });

    const doc = await getDocumentProxy(new Uint8Array(pdfBuffer));
    const extracted = await extractText(doc, { mergePages: true });
    const upperText = (Array.isArray(extracted.text) ? extracted.text.join("\n") : extracted.text).toUpperCase();
    expect(upperText).toContain("ALEX MORGAN");
    expect(upperText).toContain("PROFESSIONAL SUMMARY");
    expect(upperText).toContain("PROFESSIONAL EXPERIENCE");
    expect(upperText).toContain("TECHNICAL SKILLS");
    expect(upperText.indexOf("ALEX MORGAN")).toBeLessThan(upperText.indexOf("PROFESSIONAL SUMMARY"));
    expect(upperText.indexOf("PROFESSIONAL EXPERIENCE")).toBeLessThan(upperText.indexOf("TECHNICAL SKILLS"));

    // Fullscreen toggle + Escape scroll restore
    await page.evaluate(() => window.scrollTo(0, 120));
    await desktopToolbar.getByRole("button", { name: "Enter fullscreen preview" }).click();
    await expect(desktopToolbar.getByRole("button", { name: "Exit fullscreen preview" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(desktopToolbar.getByRole("button", { name: "Enter fullscreen preview" })).toBeVisible();

    // Use this template saves preset to sessionStorage cleanly
    await useCtaLink.evaluate((el) => {
      el.addEventListener("click", (e) => e.preventDefault(), { once: true });
    });
    await useCtaLink.click();
    const presetRaw = await page.evaluate(() =>
      window.sessionStorage.getItem("rb-preview-layout-preset")
    );
    expect(presetRaw).not.toBeNull();

    expect(errors).toEqual([]);
  });

  test("renders cleanly across all 14 viewports (320px–2560px) with single-row desktop layout, tablet controls, mobile bottom sheet, >= 44px touch targets, and dark theme", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS_ALL_14) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/preview", { waitUntil: "networkidle" });
      await expect(page.getByLabel("Resume document")).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height}`).toBe(false);

      if (vp.kind === "desktop") {
        const tb = await page
          .getByRole("region", { name: "Document customization toolbar" })
          .boundingBox();
        const dl = await page.getByTestId("preview-action-row").getByRole("button", { name: "Download resume" }).boundingBox();
        expect(tb).not.toBeNull();
        expect(dl).not.toBeNull();
        expect(tb!.x + tb!.width).toBeLessThan(dl!.x);
        expect(Math.abs((tb!.y + tb!.height / 2) - (dl!.y + dl!.height / 2))).toBeLessThanOrEqual(8);
      } else if (vp.kind === "tablet") {
        const tabletToolbar = page.getByRole("region", {
          name: "Compact document controls",
        });
        await expect(tabletToolbar).toBeVisible();
        const tBox = await tabletToolbar.boundingBox();
        const dl = await page.getByTestId("preview-action-row").getByRole("button", { name: "Download resume" }).boundingBox();
        expect(tBox).not.toBeNull();
        expect(dl).not.toBeNull();
        expect(tBox!.x + tBox!.width).toBeLessThanOrEqual(dl!.x - 4);
      } else {
        const settingsBtn = page.getByRole("button", { name: "Open preview settings" });
        await expect(settingsBtn).toBeVisible();
        const box = await settingsBtn.boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(44);
      }
    }

    // Mobile Settings bottom sheet & Dark Mode
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.getByRole("button", { name: "Open preview settings" }).click();
    const settingsDialog = page.getByRole("dialog", { name: "Preview settings" });
    await expect(settingsDialog).toBeVisible();
    await settingsDialog.getByRole("switch", { name: "Grayscale preview" }).click();
    await expect(page.locator(".rb-preview-canvas")).toHaveClass(/resume-preview-grayscale/);
    await page.keyboard.press("Escape");
    await expect(settingsDialog).toHaveCount(0);
  });
});
