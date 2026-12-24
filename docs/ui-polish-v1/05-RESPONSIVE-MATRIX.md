# Resume Buddy by SkillBridge — Responsive, Zoom & Edge-Case Matrix

**Date:** 2026-12-23  
**Browser Engine:** Headless Chromium against production `next start` (`Next.js 16.4.6`). Physical iOS/Android phones and WebKit were not tested here (tracked in [`09-KNOWN-ISSUES.md`](09-KNOWN-ISSUES.md)).

---

## 1. Full 17-Viewport Dashboard Matrix (`/dashboard`)

| Width × Height | Category | Horizontal Overflow (`px`) | Small Mobile Controls (`<42px`) | Status |
|---|---|---|---|---|
| `320 × 568` | Mobile | `0` | `0` | **PASS** |
| `360 × 640` | Mobile | `0` | `0` | **PASS** |
| `360 × 800` | Mobile | `0` | `0` | **PASS** |
| `375 × 667` | Mobile | `0` | `0` | **PASS** |
| `390 × 844` | Mobile | `0` | `0` | **PASS** |
| `393 × 852` | Mobile | `0` | `0` | **PASS** |
| `412 × 915` | Mobile | `0` | `0` | **PASS** |
| `430 × 932` | Mobile | `0` | `0` | **PASS** |
| `768 × 1024` | Tablet | `0` | `0` | **PASS** |
| `820 × 1180` | Tablet | `0` | `0` | **PASS** |
| `1024 × 1366` | Tablet | `0` | `0` | **PASS** |
| `1280 × 720` | Laptop | `0` | `0` | **PASS** |
| `1366 × 768` | Laptop | `0` | `0` | **PASS** |
| `1440 × 900` | Laptop | `0` | `0` | **PASS** |
| `1536 × 864` | Laptop | `0` | `0` | **PASS** |
| `1920 × 1080` | Desktop | `0` | `0` | **PASS** |
| `2560 × 1440` | Desktop | `0` | `0` | **PASS** |

---

## 2. Multi-Route Responsive & Signed-In Corner Pill Check (`/`, `/preview`, `/profile`)

| Route | Tested Widths (`px`) | Overflow (`px`) | Signed-In Corner Switcher Count | Status |
|---|---|---|---|---|
| `/` | `320, 390, 768, 1280, 1440` | `0` on all 5 | `0` (signed in); `1` (signed out) | **PASS** |
| `/preview` | `320, 390, 768, 1280, 1440` | `0` on all 5 | `0` (signed in); `1` (signed out) | **PASS** |
| `/profile` | `320, 390, 768, 1280, 1440` | `0` on all 5 | `0` | **PASS** |

Additional `/preview` toolbar geometry verification (`after/report.json`):
- `1280 × 800`: `overflow: 0`, `toolbarHeight: 54px`, `hasLayoutLabel: true` (`Layout fits`)
- `1366 × 800`: `overflow: 0`, `toolbarHeight: 54px`, `hasLayoutLabel: true` (`Layout fits`)
- `1440 × 800`: `overflow: 0`, `toolbarHeight: 54px`, `hasLayoutLabel: true` (`Layout fits`)

---

## 3. Stress & Hard Edge Cases (`after/report.json`)

| Scenario | Verified Condition | Observed Result | Status |
|---|---|---|---|
| **50 Dashboard Resume Cards + 100-char Title** | `1440×900` (`50` `<article>` cards rendered) | `overflow: 0` | **PASS** |
| **50 Dashboard Resume Cards (Mobile)** | `390×844` | `overflow: 0` | **PASS** |
| **Long Unbroken Token + 50 Skills + 15 Projects (`/resumes/[id]`)** | `1440×900` (`SkillToken50` & `Project #15` visible) | `overflow: 0` | **PASS** |
| **Multi-Page Selectable Print PDF** | Print CSS A4 export on 50-skill / 15-project fixture | `pages: 4`, `7,637` selectable text characters, candidate name preserved | **PASS** |
| **200% Browser Zoom / Root Font Scaling** | `720×450` viewport + `documentElement.style.fontSize = "200%"` | `overflow: 0` | **PASS** |
| **Sample 1-Page A4 PDF (`/preview`)** | Print CSS A4 export | `pages: 1`, `904` selectable characters, `"ALEX MORGAN"` verified | **PASS** |
| **Blank `displayName` Account Menu** | `displayName: ""`, `email: "temp@example.test"` | Displays `"Member account"`, `emailOccurrences: 1` (no duplicate email) | **PASS** |
