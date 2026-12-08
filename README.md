# AI browser game starter

A small, complete 3D browser game, plus the setup that lets a coding agent turn it into your own game: rules, subagents, skills, tests and a round-by-round working method.

![Beacon Run, the game that ships with the starter](docs/screenshot.png)

The game is Beacon Run. You drive a rover around an arena and collect ten beacons before the clock runs out, while drones patrol the red lanes. It runs on desktop and on a phone held sideways, loads in under a megabyte, and uses no asset files.

The game is not the point. The point is that everything an agent needs to build a good game is already wired up, so the first prompt can be about your game and not about tooling.

## Quick start

You need Node.js 22.18 or later.

```bash
npm install
npm run dev          # http://127.0.0.1:5173
```

Then, in [Claude Code](https://claude.com/claude-code) from this folder:

```
Use the new-game skill. Build [GAME IDEA] on this starter.
Reference bar: the screenshots in reference/[name]/.
You are the lead. Split the game into the smallest pieces that can be judged on their own.
For each piece run the game-builder, then the game-critic in a fresh context.
Keep going until ours wins against the reference or I stop you.
```

Other agents (Codex, Gemini CLI) read `AGENTS.md` and follow the same rules.

## What is in the box

**A game built the way an agent can work on it**

- Rules separate from drawing. `src/game/sim.ts` is plain data and a `step()` function with no Three.js and no DOM, so it runs headless.
- `npm run sim` plays hundreds of seeded runs with a bot in about a second and prints the win rate. Difficulty is measured, not guessed.
- Seeded randomness. `?seed=42` gives the same arena every time, in the browser and in tests.
- Fixed 60 Hz simulation with render interpolation. The game plays the same on every display.
- Three.js r187 with one renderer: WebGPU where the browser has it, WebGL 2 everywhere else. `?renderer=webgl` forces the fallback.
- HUD, cards and touch stick drawn inside the game canvas. Keyboard and touch input. Pause on blur. Synthesised sound.
- One file for host integration (`src/core/platform.ts`): gameplay start and stop, session complete.

**A working method for the agent**

- `CLAUDE.md`: the rules, most of them traced to something that went wrong on an earlier game.
- Two subagents: `game-builder` makes one change, `game-critic` plays the production build in a fresh context and names the next biggest gap. The builder never grades its own work.
- Four skills: `new-game`, `game-round`, `portal-ready`, `refresh-stack`.
- `.mcp.json.example`: browser, 3D, pixel art, audio and Blender tools for the agent, pinned and reading keys from the environment. `.claude/settings.json` makes the agent ask before it deploys or spends.
- `progress/round-N/`: a written trail of every round, and `npm run progress` to see it on one page.

**Checks that catch what agents miss**

- `npm test`: Playwright on desktop and phone profiles against the production build. It checks that the canvas is not blank, that the loop runs, that a seed is deterministic, that the game pauses on blur, that both renderers work, that draw calls stay in budget, and that a bot can score with real keyboard and touch input.
- `npm run shoot`: screenshots of every game state on both profiles, for the critic to look at.
- `npm run size`: the first download against a budget.
- CI runs all of it on every push, then audits the built game with [browser-game-audit](https://github.com/JorritBoumann/browser-game-audit): a scored report on loading, phone support, embedding and pausing, and a failed build under 90.

**Notes that stay current**

- [`docs/PLAYBOOK.md`](docs/PLAYBOOK.md): what building games this way has taught, with the reasoning.
- [`docs/STACK.md`](docs/STACK.md): the state of browser game tech, dated, with sources.
- [`docs/TOOLS.md`](docs/TOOLS.md): browsers, skills and asset generators for the agent.
- [`docs/PUBLISHING.md`](docs/PUBLISHING.md): hosting, portals and their limits.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with the debug hooks on |
| `npm run build` | Typecheck and production build to `dist/` |
| `npm run sim -- 500` | Headless balance run over 500 seeds |
| `npm test` | Browser tests, desktop and phone |
| `npm run shoot -- progress/round-1/shots` | Screenshots of every state |
| `npm run size` | Download size against the budget |
| `npm run progress` | Builds `progress.html` from the round folders |
| `npm run check` | Build, balance run, size and tests |

The first `npm test` needs a browser: `npx playwright install chromium`. To use an installed Chrome instead, set `PW_CHANNEL=chrome`.

## Controls

| Action | Desktop | Phone |
| --- | --- | --- |
| Steer | W A S D or the arrow keys | Drag anywhere |
| Start, continue, play again | Enter or Space | Tap |
| Pause | Escape or P | Leave the tab |
| Sound on or off | M | |
| Restart | R | |

URL parameters: `seed=<number or text>` fixes the arena, `renderer=webgl` forces WebGL 2, `debug=1` adds `window.__GAME__` to a production build.

## How a round works

```
owner or last critic names one gap
        |
   game-builder        one change, builder.md
        |
   game-critic         fresh context, plays dist/ with real input, critic.md
        |
   commit and push     Round N: what the player gets
```

One gap per round. The critic's last line is the next round's brief.

## Where this comes from

I build browser games with AI agents, mostly Claude Code. This starter is the method behind [Drone Dash](https://github.com/JorritBoumann/drone-dash), [Lighttown Madness League](https://github.com/JorritBoumann/lighttown-madness-league) and [Nightloom](https://github.com/JorritBoumann/nightloom), cleaned up so a new game does not start from zero. Claude Code wrote the code here too.

I work on [Stateloop](https://stateloop.ai), where we pay browser game developers when their gameplay trains robots. The starter is useful without it. If you build something with it, you can add it at [creator.stateloop.ai](https://creator.stateloop.ai).

## Licence

MIT. Use it for anything.
