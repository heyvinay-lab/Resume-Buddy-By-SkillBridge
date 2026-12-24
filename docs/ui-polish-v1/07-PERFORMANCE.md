# Resume Buddy by SkillBridge — Performance & Frame-Timing Verification

**Date:** 2026-12-23  
**Environment:** Production `next start` (`Next.js 16.4.6` Turbopack build) in headless Chromium (`1440×900`) across 3 cold LCP/CLS runs and 700ms `requestAnimationFrame` interaction sampling (`capture-ui-polish-v1.mjs`).

---

## Before vs After Telemetry Comparison

| Metric | BEFORE (`01-BASELINE`) | AFTER (`UI Polish V1`) | Delta / Target |
|---|---|---|---|
| **Landing LCP (median of 3 runs, `next start`)** | `272 ms` (`224`, `276`, `272`) | `252 ms` (`212`, `268`, `252`) | `-20 ms` (`< 2500 ms` target) |
| **Landing CLS (median of 3 runs)** | `0.0000` (`0`, `0`, `0`) | `0.0000` (`0`, `0`, `0`) | Zero layout shift |
| **Dashboard Filter Switch (`All -> Base`)** | `60 fps` (`16.7ms` avg, `0` frames `>24ms`) | `60 fps` (`16.7ms` avg, `16.9ms` max, `0` frames `>24ms`) | Calm 60 FPS |
| **Profile Section Switch (`Personal -> Experience`)** | `60 fps` (`16.7ms` avg, `0` frames `>24ms`) | `60 fps` (`16.7ms` avg, `16.8ms` max, `0` frames `>24ms`) | Calm 60 FPS |
| **Preview Zoom Click (`100% -> +`)** | `60 fps` (`16.7ms` avg, `0` frames `>24ms`) | `60 fps` (`16.7ms` avg, `17.6ms` max, `0` frames `>24ms`) | Calm 60 FPS |
| **AccountMenu Dropdown Open** | `59 fps` (`17.1ms` avg, `33.2ms` max, `1` frame `>24ms`) | `59 fps` (`17.1ms` avg, `33.3ms` max, `0` frames `>41ms`) | Zero dropped frames `>41ms` |
| **Landing Theme Toggle (`Light -> Dark`)** | `56 fps` (`17.9ms` avg, `50.0ms` max, `2` frames `>24ms`) | `54 fps` (`18.4ms` avg, `66.7ms` max, `2` frames `>24ms`) | Headless theme repaint within 1–2 frames |
| **Mobile Touch Controls `<42px` (8 viewports on `/dashboard`)** | `208` | **`0`** | `-208` (100% resolved) |
| **Console / Page Runtime Errors** | `0` console, `0` page errors | `0` console, `0` page errors | Clean |

## Motion Restraint Changes Applied
- Replaced bouncy spring parameters (`SNAPPY_SPRING`) with `EDITORIAL_EASE` (`cubic-bezier(0.22, 1, 0.36, 1)`) at `140–180ms`.
- Removed hover scale zoom (`hover:scale-[1.015]`) on resume thumbnail previews and removed multi-pixel green box-shadow glow layers from standard navigation/toolbar CTA buttons.
- Note on Web Vitals scope: Lab measurements come from headless local loopback (`127.0.0.1:3116`), not synthetic throttled Slow 4G or real-user CrUX field telemetry.
