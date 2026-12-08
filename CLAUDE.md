# Rules for agents working in this repo

This repo is a small, complete browser game (Beacon Run) and the working method for turning it into a different, better game. Read this file fully before changing anything. `AGENTS.md` points here, so Codex, Gemini CLI and other agents follow the same rules.

## The goal

A game a stranger enjoys in the first 30 seconds, on a laptop and on a phone held sideways, that loads in about a second. Not a tech demo. Judge every change by what the player sees and feels.

## Commands

| Command | Use |
| --- | --- |
| `npm run dev` | Dev server on http://127.0.0.1:5173. Add `?debug=1` for the test hooks in a production build; they are always on in dev. |
| `npm run build` | Typecheck, then production build to `dist/`. |
| `npm run sim` | Headless balance run: a bot plays hundreds of seeded runs in Node in about a second. |
| `npm test` | Playwright against the production build: smoke, budgets, determinism, a bot playtest with real input, desktop and phone. |
| `npm run shoot -- progress/round-N/shots` | Screenshots of every state on desktop and phone, plus `report.json`. |
| `npm run size` | What a player downloads, against the budget. |
| `npm run progress` | Rebuilds `progress.html`: every round's reports and screenshots on one page. |
| `npm run check` | All of the above except screenshots. Run it before every commit. |

No GPU or no Playwright browser on the machine: `npx playwright install chromium`, or set `PW_CHANNEL=chrome` to use an installed Chrome.

## How the code is laid out

- `src/game/config.ts`: every tunable number. Change values here first.
- `src/game/sim.ts`: the rules. Plain data and a `step()` function. No Three.js, no DOM, no `Math.random`, no clock. It must keep running headless in Node.
- `src/game/view.ts`: draws a `World`. Reads state, never writes it.
- `src/ui/hud.ts`: the HUD and all cards, drawn into the game canvas.
- `src/core/`: renderer, fixed-step loop, input, audio, platform hooks, seeded RNG. Reusable across games.
- `src/main.ts`: wires it together and installs `window.__GAME__` (diagnostics, `seed()`, `setState()`).

Keep that split. It is what makes the game testable without a browser, reproducible from a seed, and restylable without touching the rules.

## The round loop

Work in rounds. One round is one change the player would notice. The `game-round` skill has the full procedure; the short version:

1. **Pick the single biggest gap.** From the last critic report, or from the owner's words. One gap per round.
2. **Build.** The `game-builder` subagent makes the change and writes `progress/round-N/builder.md`.
3. **Criticise.** The `game-critic` subagent, in a fresh context, plays the production build with real input and writes `progress/round-N/critic.md` with a verdict and the next biggest gap. The critic does not edit source.
4. **Commit and push** the round, pass or fail, with the reports.

The builder never grades its own work.

- **One owner per concern, in sequence.** A round with one builder beats five builders in parallel editing the same files. Fan out only for independent pieces.
- **A reference bar.** Put three to five screenshots of the look to beat in `reference/<game>/`. The critic compares blind: which would a player pick, and why. With no reference, name a genre bar and say so in the report.
- **Second models.** Another model (Codex, Gemini) is an extra critic, and a rescue builder when a piece still fails after two rounds: let it try in its own git branch, then have a fresh critic compare both versions and keep the better one. Its findings are input for the critic, never a pass or fail by themselves. Details in `docs/TOOLS.md`.

## Rules that came from real failures

These come from earlier games, and most of them cost at least one round there. `docs/PLAYBOOK.md` has the story behind each.

1. **Judge the production build, with real input.** Not the dev server, not by calling game functions. Keyboard events on desktop, touch events on the phone profile.
2. **Look at pixels.** A WebGL game can render a flat colour with no error anywhere. Open the screenshots. The smoke test checks pixel variety for this reason; do not weaken it.
3. **A run must be winnable and losable.** After any change to `config.ts` run `npm run sim`. A careful bot that cannot win means a new player cannot either. A bot that always wins with time to spare means there is no tension.
4. **Everything random takes the seed.** `?seed=` must reproduce a run. No `Math.random()` outside `parseSeed`.
5. **The simulation runs at a fixed 60 ticks per second.** Never multiply gameplay by frame time. Rendering interpolates.
6. **The HUD lives in the canvas.** Anything outside the canvas is missing from a clip, a stream or a recording.
7. **Pause on blur and on hidden tab, drop held keys on blur.** The clock never runs while the player cannot see the game.
8. **Use `event.code`, not `event.key`.** Layout-independent, and a stable key map.
9. **Relative URLs only** (`base: './'`). Portals serve the game from a subfolder inside an iframe.
10. **Dispose what you replace.** Geometry, materials and textures of a dropped view leak GPU memory until the tab dies. Phones kill the tab first.
11. **Hazards must be readable in advance.** If the player could not have seen it coming, it reads as a bug.
12. **End a run on a card with a next step**: the result, one tip based on what went wrong, the seed, and how to play again. A short input lockout stops the held key from skipping it.
13. **Leave the top-left corner clear.** Portals put a back button there.
14. **One Playwright worker.** Parallel WebGL contexts fight for the GPU and timed tests flake.
15. **Judge motion in motion.** Physics, camera and feel cannot be judged from stills. Record a few seconds or sample positions over time.
16. **Measure frame time every round**, on a machine with a GPU, with a performance trace. A slow frame creeps in one effect at a time.
17. **Pin the tools.** Browser and MCP server versions are pinned and updated on purpose, so a round's result is not changed by a tool update.

## Budgets

| | Desktop | Phone |
| --- | --- | --- |
| Frame rate | 60 fps on a mid-range laptop | 60 fps on a mid-range phone, 30 at worst |
| Draw calls | 200 | 120 |
| Triangles | 500k | 200k |
| Pixel ratio cap | 2 | 1.5 |
| First download | 5 MB uncompressed (`npm run size`) | same |

Share geometry and materials. More than about 20 copies of a thing is an `InstancedMesh`. Shadows are off on touch devices by default.

## Three.js: do not trust your memory

The installed version is in `package.json` (r187 when this was written). The API moves every release, and training data lags.

- Import from `three/webgpu`, never mix it with imports from `three`. `WebGPURenderer` uses WebGPU where available and falls back to WebGL 2. Test both: `?renderer=webgl` forces the fallback.
- Having `navigator.gpu` does not mean WebGPU works. Keep the checks in `src/core/renderer.ts` (software adapter, failed start, lost device) and the test in `tests/webgpu.spec.ts`.
- Custom shaders are TSL (`three/tsl`). `ShaderMaterial`, `RawShaderMaterial` and `onBeforeCompile` do not work on `WebGPURenderer`.
- Post-processing is `RenderPipeline` (the old name `PostProcessing` is deprecated). `Clock` is deprecated in favour of `Timer`. `PCFSoftShadowMap` is gone.
- Before using an API you have not used in this repo, read it in `node_modules/three/src` or the official docs. three.js publishes `llms.txt` docs for this purpose.
- `docs/STACK.md` lists what changed recently and when it was last checked.

## Assets

Procedural first: geometry in code, textures drawn to a canvas, sound synthesised. Bring in a generated or downloaded asset only when a critic names art or audio as the biggest gap. Then:

- Log every outside asset in `ASSETS.md` with source, author, licence and the tool or prompt that made it. No entry, no commit.
- Check the licence allows commercial use. Free tiers of generation tools often do not: for example Meshy's free plan is CC BY and ElevenLabs' free plan is non-commercial with attribution. Log the plan, and replace free-tier assets before a commercial release.
- Models as meshopt-compressed GLB, textures as KTX2, audio as Ogg or MP3. Lazy-load anything not needed for the first ten seconds.
- Never commit an API key. Keys live in the shell environment; `.mcp.json` reads them from there and is git-ignored anyway. Before every commit, search `git diff --cached` for key shapes (`msy_`, `rdpk-`, `sk-`, `Bearer `).

## Legal line

Study how other games work. Never copy their code, art, names or characters. No trademarked titles in the game name or its description.

## Do not, without the owner's clear yes

- Publish or deploy the game anywhere, register it on a platform, or make a private repo public. Some skill packs suggest deploying as a default next step; do not follow that without a yes.
- Add a portal SDK, ads, analytics or any network request to a third party.
- Spend paid generation credits beyond a handful of assets.
- Weaken or delete a test to get a round to pass.
