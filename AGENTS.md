# Agent instructions

The rules for this repo are in [CLAUDE.md](CLAUDE.md). Read that file first and follow it; it applies to every coding agent, not only Claude Code.

Quick start for an agent with a shell:

```bash
npm install
npm run check     # build, balance run, size budget, browser tests
```

If you are asked for a second opinion on a round, act as the critic described in `.claude/agents/game-critic.md`: play the production build with real input, do not edit source, and write your report next to the others in `progress/round-N/` as `<your-name>-review.md`.
