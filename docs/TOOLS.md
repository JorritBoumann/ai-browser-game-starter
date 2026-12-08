# Tools for the agent

None of these are required. The starter runs with `npm install` and nothing else. Add a tool when a round needs it.

**Last checked: 8 December 2026.** Install commands change; the linked page wins over this file.

## A browser for the agent

The critic needs to play the game. Three options, in order of preference for a coding agent with a shell:

| Tool | Install | Use it for |
| --- | --- | --- |
| Playwright test runner | already a dev dependency | Repeatable checks: `npm test`, `npm run shoot`, and the critic's own pilot scripts |
| [Playwright CLI](https://playwright.dev/agent-cli/introduction) | `npm install -g @playwright/cli@latest` then `playwright-cli install --skills` | Exploring the running game by hand from the shell. Built for coding agents: state stays on disk, not in the context window |
| [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp) | in Claude Code: `/plugin marketplace add ChromeDevTools/chrome-devtools-mcp`, then `/plugin install chrome-devtools-mcp@chrome-devtools-plugins` | Performance traces, heap snapshots, network. Reach for it when a round is about frame time or memory |

The [Playwright MCP server](https://github.com/microsoft/playwright-mcp) (`claude mcp add playwright npx @playwright/mcp@latest`) does the same job as the CLI through MCP tools. It costs more context per task; use it where the agent has no shell.

Headless Chromium renders on the CPU unless it is the full browser build. `playwright.config.ts` selects the `chromium` channel for that reason. Frame-time numbers from a machine without a GPU mean nothing.

## Skills

- This repo ships four in `.claude/skills/`: `new-game`, `game-round`, `portal-ready`, `refresh-stack`.
- [threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) (MIT): a larger pack for Claude Code and Codex covering gameplay systems, graphics, UI, debugging and QA, plus asset generation through outside APIs. Install: `npx skills add majidmanzarpour/threejs-game-skills --skill '*' -a claude-code -g -y`. It pairs well with this starter: use its specialist skills inside the round loop here.
- [game-creator](https://github.com/opusgamelabs/game-creator) (MIT): a plugin with about thirty skills for Phaser and Three.js games, from design and QA to assets, audio, multiplayer and promo video. Install: `npx skills add playableintelligence/game-creator`. Useful for 2D work and for the steps around a game. Two cautions: some of its skills propose deploying or monetising as the next step, and this repo's rules say to ask first; and a game that uses its `@strudel/web` audio needs an AGPL-3.0-compatible licence.
- three.js publishes `llms.txt` documentation for AI tools (since r183). Point the agent at it, or at `node_modules/three/src`, before it writes against an API from memory.

## Generating assets

Only when a critic names art or audio as the biggest gap. Every generated asset goes in `ASSETS.md` with the tool and plan, because commercial rights depend on the plan.

| Kind | Tool | Notes |
| --- | --- | --- |
| 3D models | [Meshy MCP](https://github.com/meshy-dev/meshy-mcp-server) | `claude mcp add -s user meshy --env MESHY_API_KEY=... -- npx -y @meshy-ai/meshy-mcp-server`. Text or image to 3D, texturing, rigging |
| Pixel art, sprites | PixelLab, Retro Diffusion | Both have agent integrations; see their docs |
| Sound effects, music, voice | ElevenLabs | Synthesise simple effects in code first (`src/core/audio.ts`) |
| Cleanup, optimisation | Blender through an MCP server, `gltf-transform` on the command line | A Blender MCP server runs generated code inside Blender with no guard rails. Use it on a copy |
| Free, ready-made | Poly Pizza, Poly Haven, Kenney | CC0. Still log them |

Keys go in the shell environment, never in the repo. `.gitignore` covers `.env` files and `.mcp.json`; check `git diff --cached` before the first commit anyway.

### The whole set in one file

`.mcp.json.example` has all of the above wired up the way I run them: Playwright and Chrome DevTools pinned to a version, Meshy, PixelLab and Retro Diffusion reading their key from the environment, ElevenLabs signing in through OAuth, Blender through `uvx`. Copy it to `.mcp.json` and delete what you do not use. A server whose key is missing shows as failed in `/mcp`; ignore it until you add the key.

`.claude/settings.json` makes Claude Code ask before any ElevenLabs call and before any deploy command, even in auto mode, and keeps account connectors (mail, drive, calendar) out of a game project.

### Licence limits to know before you generate

| Tool | Free plan | Consequence |
| --- | --- | --- |
| Meshy | CC BY | Attribution required; upgrade or replace before a commercial release |
| ElevenLabs | Non-commercial, attribution | Not usable in a game that earns money |
| Poly Pizza, Poly Haven, Kenney | CC0 | Free for any use |

Plans change. Check the tool's own terms and write the plan into `ASSETS.md`.

## More than one model

A second model reviewing a round is the cheapest quality gain available. Claude stays the lead and the default builder; the others are extra critics and occasional rescue builders.

**Codex, on a ChatGPT plan.** The Codex plugin for Claude Code runs through the local Codex CLI login, so it needs no API key. Set it up once in a local Claude Code session: `/plugin marketplace add openai/codex-plugin-cc`, `/plugin install codex@openai-codex`, `/reload-plugins`, `/codex:setup`.

- After a build step, run `/codex:adversarial-review` with the critic's last gap as the focus. Feed what it finds to the critic.
- When a piece still fails after two rounds, run `/codex:rescue --background` on it in its own git branch and let a fresh critic compare the two versions.
- Leave the review gate off (`/codex:setup --enable-review-gate`). It can loop and use up the plan's limit.

**Gemini, for a visual second opinion.** Give it the latest screenshots and the reference images without saying which is which, and ask for a blind A/B and the single biggest gap. Worth doing when the same visual gap survives two rounds.

Any other agent with a shell reads `AGENTS.md`, which sends it to the same rules. Ask for a review of `progress/round-N/` and have it write `<name>-review.md` there.
