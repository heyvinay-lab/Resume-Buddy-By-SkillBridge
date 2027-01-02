# Wave 5 — Responsive & Cross-Viewport Matrix

**Date:** `2026-12-24`  
**Browser Engine Verified:** Playwright Chromium `1243` (Firefox & WebKit not installed locally; real physical iOS/Android hardware remains `NOT TESTED` / `BLOCKED`).

## 1. 18-Viewport × 6-Route × Light/Dark Matrix (`verify-w5-18vp.mjs`)
- **Viewports (18):** `320×568`, `360×800`, `375×667`, `390×844`, `412×915`, `430×932`, `480×800`, `640×900`, `768×1024`, `834×1112`, `1024×768`, `1152×720`, `1280×720`, `1366×768`, `1440×900`, `1536×864`, `1920×1080`, `2560×1440`.
- **Routes (6):** `/`, `/sign-in`, `/dashboard`, `/profile`, `/preview`, `/resumes/[id]`.
- **Stress Data:** Long resume title (`"Senior Principal Staff Distributed Systems Platform Engineer — Very Long Unbroken Resume Title Check 2026"`) and long email (`"very.long.email.address.for.overflow.check@example.test"`).
- **Result:** **`216/216` checks `PASS`, `0` horizontal overflows (`scrollWidth <= innerWidth`).**
- **Note on script console errors:** `verify-w5-18vp.mjs` logged 4 `401` responses solely because `/api/master-bank` wasn't mocked in the scratch script (zero runtime JS or hydration errors).

## 2. Simulated 200% Browser Zoom (`720×450`)
- Checked `/`, `/dashboard`, `/profile`, `/preview`, `/resumes/[id]`.
- **Result:** **`5/5` `PASS`, `0` horizontal overflows (`zoom200Overflows: []`).**

## 3. Baseline & Post-Edit Visual Capture Coverage (`capture-w5-visual.mjs`)
- `before/`: `59` screenshots (`0` overflows).
- `after/`: `59` screenshots + `13-studio-ai-fixed-1440-{light,dark}.png` (`0` overflows).
- Representative mobile inspections confirmed visually:
  - `resp-dashboard-360-light.png`: `44×44px` action buttons (`Edit`, `PDF`, `...`), full-width search bar, clean card spacing. Note: `Published` filter tab scrolls inside the filter container at `360px` (not page overflow).
  - `resp-preview-360-light.png`: restored dotted `.studio-desk-bg` behind centered A4 sheet, compact mobile toolbar (`Auto Fit | A4 | Settings | Fullscreen`).
  - `resp-profile-360-light.png`: single-column mobile form, clean bottom `Next section` card bar.
  - `resp-studio-360-light.png`: compact header, clean bottom 5-tab bar (`Edit`, `Design`, `AI`, `ATS`, `Preview`), keyboard-safe fields.

## 4. Not Tested / Limitations
- Firefox, WebKit/Safari, physical Android/iOS touch keyboards, hardware orientation switches, and screen readers (NVDA/VoiceOver/TalkBack) remain `NOT TESTED` / `BLOCKED`.
