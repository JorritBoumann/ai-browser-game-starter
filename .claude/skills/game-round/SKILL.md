---
name: game-round
description: Run one build-and-critique round on the game. Use when asked to improve, fix, polish or continue the game, or to "do a round".
---

# One round

A round closes one gap the player would notice. Do not batch several gaps into one round: when two things change at once, nobody can tell which one helped.

1. **Find the round number.** Look in `progress/` for the highest `round-N`. This round is N+1. Create `progress/round-(N+1)/`.
2. **Name the gap.** In order of priority: what the owner just said, the "single biggest gap" from the last `critic.md`, a failing `npm run check`. Write it down in one or two sentences as the player experiences it. If the owner gave feedback, quote it exactly.
3. **Build.** Start the `game-builder` subagent with the gap and the round folder. It writes `builder.md`.
4. **Criticise.** Start the `game-critic` subagent in a fresh context with only the round folder. It writes `critic.md`. Never let the builder's context do the critique.
5. **Second opinion (optional).** When the round is about feel or looks, or the same gap has survived two rounds, ask another model to review as described in `AGENTS.md` and `docs/TOOLS.md`. If a piece has failed twice, let the second model build its own version in a separate git branch and have a fresh critic pick the better one.
6. **Decide.** PASS: commit and push. FAIL with a small fix: one fix pass by the builder, one recheck by a fresh critic, then commit either way. Do not loop more than once inside a round; a round that still fails becomes the gap for the next round.
7. Run `npm run progress` to rebuild `progress.html`.
8. **Commit and push** with a message of the form `Round N: <what the player gets>`. Include the reports. Screenshots go in `progress/round-N/`; large media stays out of git (see `.gitignore`).
9. **Tell the owner** in three lines: what changed for the player, the verdict, the next biggest gap.

Stop and ask before anything on the "do not, without a clear yes" list in `CLAUDE.md`.
