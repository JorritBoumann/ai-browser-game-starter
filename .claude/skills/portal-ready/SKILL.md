---
name: portal-ready
description: Check the game against what web game portals and gameplay recorders require before it is published or submitted. Use before any release, upload or submission.
---

# Release check

Publishing needs the owner's clear yes. This skill only checks and reports. Write the result to `progress/release-check.md` as a table: item, pass or fail, evidence.

## First: run the audit

```bash
npm run build
npx --yes github:JorritBoumann/browser-game-audit dist --json > progress/audit.json
```

It needs a browser once: `npx playwright install chromium`. The audit covers most of the items below by measurement: first download, blank canvas, phone and touch, iframe on another origin, blocked storage, subfolder, pause and sound, errors, portal size limits. Every failed check in `audit.json` has an id, the numbers and what to do. Fix those first, then go through what a tool cannot see.

## Build

- [ ] `npm run check` passes on a clean clone (`npm ci`).
- [ ] `npm run size`: first download within the target portal's limit. See `docs/PUBLISHING.md` for current numbers; verify them on the portal's own page, they change.
- [ ] `dist/` works from a subfolder and inside an iframe on another origin. Test: serve `dist/` under `/some/path/` and embed it in a page on a different port.
- [ ] No request to a third party in the network log, unless the owner approved it.
- [ ] No debug hooks without `?debug=1`, no console noise, no source maps if the owner wants them out.

## Play

- [ ] Lands in gameplay within one input from load.
- [ ] Playable on a phone in landscape with touch only. Checked on a real phone, including Safari on iOS.
- [ ] Pauses when the tab is hidden or loses focus; sound stops with it.
- [ ] No text under the top-left corner. Nothing important within the safe-area insets.
- [ ] Runs on the WebGL 2 fallback (`?renderer=webgl`).
- [ ] Works with storage blocked (third-party iframe): no crash when `localStorage` throws.

## Hooks

- [ ] `gameplayStart()` fires when the player gets control, not at the menu. `gameplayStop()` fires on pause and on the results card.
- [ ] `sessionComplete()` fires once per run with the result.
- [ ] A portal SDK, if any, is called only from `src/core/platform.ts`.

## If gameplay will be recorded

- [ ] HUD, timer, score and results are drawn in the canvas.
- [ ] The canvas does not resize during a run.
- [ ] Keyboard focus is on the canvas when a run starts.
- [ ] Input uses `event.code`; the key map is listed in the README.
- [ ] No bot or attract-mode play while a human session is recorded.
- [ ] `?seed=` reproduces the run.

## Legal

- [ ] Every outside asset is in `ASSETS.md` with a licence that allows this use.
- [ ] No names, characters or art from other games.
- [ ] Content fits the portal's age rating.
