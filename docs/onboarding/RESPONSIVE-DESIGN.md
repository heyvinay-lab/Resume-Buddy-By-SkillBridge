# Onboarding Responsive Layout Architecture (`docs/onboarding/RESPONSIVE-DESIGN.md`)

## Shell Grid Contract (`OnboardingShell.tsx`)
`/onboarding` uses a 3-row CSS Grid container (`grid-rows-[auto_minmax(0,1fr)_auto]`):
- **Row 1 (`header`):** Intrinsic height (`auto`), `shrink-0` — never uses `position: fixed` or overlaid sticky positioning over scrolling inputs. Scrolled form cards remain strictly below `header.bottom`.
- **Row 2 (`main`):** Bounded `minmax(0, 1fr)` track (`overflow-hidden` on `lg:[@media(min-height:660px)]`), delegating independent vertical scrolling to `.form-panel` while keeping the `Fit Page` A4 document stage pinned beside it.
- **Row 3 (`footer`):** Contextual `OnboardingFooter` with `pb-[max(0.75rem,env(safe-area-inset-bottom))]` and `44px` minimum touch targets (`min-h-[44px]`).

## Breakpoint Behavior Matrix
| Class | Viewports Verified | Shell & Pane Behavior | Navigation Bar (`OnboardingHeader`) |
|---|---|---|---|
| **Small Phone** | `320x568`, `360x640`, `375x812`, `390x844`, `412x915` | Single column natural scroll (`min-h-[100dvh]`), sticky bottom footer with `Back \| Preview \| Next` (`OnboardingFullscreenPreviewDialog`), fullscreen bottom-sheet `AIReviewDialog`, `16px` input font (`text-base`) | Stage mode hides redundant center step label below `520px` & shortens `Skip` below `360px`; Guided mode compacts `BrandIdentity` wordmark `<460px` so centered `[Section · i of 6 ▾]` menu & right icons never overlap |
| **Short Mobile / Landscape** | `812x375` | Relaxed vertical document scroll (never traps keyboard/content) | Compact mobile header & `Preview` modal |
| **Tablet Portrait** | `768x1024` | Single-column comfortable centered form with fullscreen `Preview` button | Compact dropdown section switcher (`lg:hidden`) + full right buttons |
| **Short Laptop** | `1024x600` | `@media(min-height:660px)` guard intentionally keeps natural scroll active so the preview never squishes below readable height | Horizontal section pill bar (`lg:flex`) |
| **Standard Laptop & Desktop** | `1024x768`, `1280x720`, `1366x768`, `1440x900`, `1920x1080`, `2560x1440` | Locked `100dvh` bounded workspace (`scrollHeight <= viewportHeight`), `45fr / 55fr` independent scroll form & fixed `Fit Page` A4 stage | 3-column grid `[Brand] — [Section Pills + Review] — [Save Badge · Theme · Exit]` |

## Render Safety Note
`OnboardingFullscreenPreviewDialog` renders at `OnboardingStudio` root rather than inside the desktop-only `<aside className="hidden lg:flex">`, ensuring clicking `Preview` on viewports `<1024px` always mounts visibly.
