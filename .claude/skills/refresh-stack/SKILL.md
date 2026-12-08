---
name: refresh-stack
description: Re-check docs/STACK.md and docs/PUBLISHING.md against the current state of browser game development and update them. Use when asked to refresh, update or re-check the stack notes, and before starting a new game if the notes are more than a month old.
---

# Refresh the stack notes

Browser game tech moves monthly. `docs/STACK.md` and `docs/PUBLISHING.md` are dated snapshots, and an agent's training data is older still. This skill keeps them honest.

1. Read both files and note the "Last checked" date.
2. Check each of these against a primary source (release notes, official docs, the portal's own requirements page), not a blog summary:
   - Latest three.js release and what it removed, renamed or deprecated since the installed version. Compare with `package.json`.
   - WebGPU support per browser and platform.
   - Latest Vite, TypeScript, Playwright major versions against `package.json`.
   - Phaser, PixiJS, Rapier: latest major versions.
   - Initial download and file limits for Poki, CrazyGames and any portal the owner targets.
   - Current recommended way to give a coding agent a browser (Playwright CLI, Playwright MCP, Chrome DevTools MCP).
3. Update the files. Every fact keeps a date and a link. Remove what you could not confirm instead of leaving it.
4. If a dependency is more than two minor versions behind, propose the upgrade as its own round: bump, `npm run check`, screenshots before and after on both renderers. three.js upgrades go at most a few releases at a time, reading the migration guide for each.
5. If a rule in `CLAUDE.md` is now wrong, fix it in the same commit and say so in the commit message.

Report what changed in five lines or fewer.
