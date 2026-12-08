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

Keys go in the environment or in user-level MCP config, never in the repo. `.gitignore` covers `.env` files; check `git diff --cached` before the first commit anyway.

## More than one model

A second model reviewing a round is the cheapest quality gain available. Codex CLI and Gemini CLI both read `AGENTS.md`, which sends them to the same rules. Ask for a review of `progress/round-N/` and have it write `<name>-review.md` there.
