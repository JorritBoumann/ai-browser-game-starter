# Publishing

Run the `portal-ready` skill before any of this. Numbers below were **last checked on 8 December 2026**; the portal's own page wins.

## Static hosting

`npm run build` writes a static site to `dist/`. It uses relative paths, so it works from any folder: GitHub Pages, Netlify, Vercel, Cloudflare Pages, itch.io.

## Web game portals

| Portal | Size rule | Other |
| --- | --- | --- |
| [Poki](https://sdk.poki.com/new-requirements) | Target an initial download under 8 MB | Curated. Mobile and tablet support required. Poki SDK required; no other third-party services without consent |
| [CrazyGames](https://docs.crazygames.com/requirements/technical/) | Initial download 50 MB or less, 20 MB or less for the mobile homepage, 250 MB total, 1,500 files | Initial download is measured up to the first `gameplayStart` call. SDK needed for full launch and revenue share |

`src/core/platform.ts` has the hook points (`gameplayStart`, `gameplayStop`, `sessionComplete`) with the SDK calls sketched in comments. Add an SDK there and nowhere else.

What portals look for beyond the rules: straight into gameplay, a hook in the first ten seconds, works on a phone without rotating, loads on a mobile connection.

## Stateloop

[Stateloop](https://stateloop.ai) pays browser game developers when their gameplay trains robots. Add a game at [creator.stateloop.ai](https://creator.stateloop.ai).

This starter already does what a recorded game needs: HUD in the canvas, a fixed key map on `event.code`, focus on the canvas, pause on blur, seeded runs, and a `sessionComplete()` call at the end of each run that reaches `window.StateloopSession.complete()` when the game runs there.
