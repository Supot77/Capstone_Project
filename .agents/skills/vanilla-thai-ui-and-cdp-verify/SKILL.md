---
name: vanilla-thai-ui-and-cdp-verify
description: >-
  Implementation guardrails and Headless Chrome CDP verification workflow for
  zero-build Vanilla HTML/CSS/JS + Tailwind CDN Thai web applications. Use when
  building, auditing, or fixing non-framework web UIs, Thai search/IME inputs,
  accessible modals, status steppers, offline fallbacks, or running automated
  Windows Chrome CDP UI/mobile/offline checks without Playwright.
---

# Vanilla Thai Web UI & Chrome CDP Verification

Apply these patterns alongside `ui-ux-pro-max` when building or fixing Vanilla
HTML/CSS/ES-Module web apps for Thai working-age and mobile users.

## 1. Vanilla JS State, Routing & Thai IME Rules

- **Preserve Thai IME on live search/filter:** Never replace `<input>` ancestors
  via full-view `innerHTML` or force `setSelectionRange(length, length)` inside
  an `input` handler. Update only the sibling results container (e.g. `tbody` or
  list wrapper) in-place, guard `compositionstart` / `compositionend` /
  `e.isComposing`, and debounce ~120ms.
- **Keep SPA Back/Forward & F5 working:** Mirror view, role, and key filter/item
  params to `window.location.hash` using `history.pushState` (new views),
  `history.replaceState` (sub-selection), `popstate`, and `hashchange`.
- **Offline CDN resilience:** Whenever using `https://cdn.tailwindcss.com`,
  include a minimal local `css/offline-fallback.css` triggered by both `<script
  onerror="...">` and an inline `!window.tailwind` guard so on-site demos stay
  readable without internet.

## 2. Ergonomics, Accessibility & Thai Visual Clarity

- **WCAG AA contrast (≥ 4.5:1):** Avoid `text-slate-400` on white or `slate-50`
  surfaces (`~2.5:1`); use `text-slate-600` or darker for captions, empty-cell
  labels, nav section headers, and future step labels.
- **Minimum 44px touch targets everywhere:** Enforce `min-height: 44px` on all
  buttons, `<select>`, `<input>`, `<summary>` disclosures, quick-sample chips,
  and modal form controls; add `touch-action: manipulation` and `100dvh`.
- **Modal focus & scroll safety:** Lock background scroll (`overflow-hidden`),
  focus the first form input or close button (not the outer dialog box), trap
  `Tab`/`Shift+Tab`, close on `Escape`, and on close check
  `lastTriggerEl.isConnected` before restoring focus (fallback to `#main-content`
  if a save re-rendered the DOM).
- **Sticky header clearance:** Set CSS `scroll-padding-top` to exceed the tallest
  sticky header + mobile search/role banner height.
- **Persistent inline ARIA validation:** Never report form validation failures
  solely via auto-dismissing toasts. Show persistent errors near the field with
  `role="alert"`, `aria-invalid="true"`, and `aria-describedby`, focus the
  invalid input, and clear errors on `input`/`change`.
- **Real-time conditional warnings & destructive guards:** Keep safety/hazard
  banners synchronized in the DOM on controlling `<select>` changes, and require
  a confirmation modal (with reason input when needed) before major state locks
  or form-clear actions.
- **Honest visual encodings:**
  - Separate distinct quota buckets (e.g., Houses vs. Dorm rooms) with
    `role="progressbar"` instead of pooling totals that hide a 100%-full bucket.
  - Keep optional pause states (`ON_HOLD`) as a conditional badge/branch rather
    than a numbered milestone before `COMPLETED`.
  - Keep 1 Primary CTA per surface (use subdued tonal `.tab-pill` for filters)
    and avoid pinning desktop toasts over bottom-right card buttons.
  - Hide admin-only metrics/hints and cross-unit search examples when viewing as
    a restricted role (`RESIDENT`).

## 3. Windows Chrome CDP Verification (No Playwright Required)

On Windows PowerShell 5.1 (no `&&` chaining; use `; if ($LASTEXITCODE -eq 0)`):

1. Serve the static folder via `node:http` with `Cache-Control: no-store`.
2. Launch Chrome headless with `--remote-debugging-port` and a fresh
   `--user-data-dir`, then connect via Node v24 built-in `WebSocket` + `fetch`.
3. Enable `Network.setCacheDisabled({ cacheDisabled: true })` and clear
   `localStorage` before asserting.
4. Verify in one automated run:
   - Zero console/runtime errors and zero horizontal overflow at `1440×900` and
     `375×812`.
   - Zero visible interactive controls `< 44px` (including inside modals and
     `<summary>`).
   - Zero `text-slate-400` nodes; valid `aria-current="page"`,
     `role="tab"`/`aria-selected`, `role="menuitemradio"`, `role="progressbar"`,
     and `role="alert"`.
   - Search `<input>` DOM node identity + `document.activeElement` remain intact
     during `input` filtering (Thai IME safety).
   - `history.back()` and `Page.reload` preserve view/role from URL hash.
   - `Network.setBlockedURLs` blocking Tailwind CDN activates
     `offline-fallback.css` cleanly with zero overflow.
5. Capture screenshots and inspect them directly via `read_file`.
