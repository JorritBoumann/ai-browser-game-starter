# Progress

One folder per round: `round-1/`, `round-2/`, and so on. Each holds:

- `builder.md`: what changed and why, from the builder.
- `critic.md`: verdict, runs, findings and the next biggest gap, from a fresh critic.
- `shots/`: screenshots from `npm run shoot -- progress/round-N/shots`.
- `critic/`: the critic's own test scripts and logs.
- `<model>-review.md`: second opinions, when asked for.

`npm run progress` builds `progress.html` from these folders: all rounds on one page, newest first.

Reports and small screenshots are committed. Video, audio and raw captures are ignored by git; if you want to keep them, use Git LFS.
