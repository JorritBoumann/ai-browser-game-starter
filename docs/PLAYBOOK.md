# Playbook

What building browser games with coding agents has taught so far. The rules in `CLAUDE.md` are the short form; this is the reasoning, so an agent or a person can judge the edge cases.

The lessons come from three games built this way: [Drone Dash](https://github.com/JorritBoumann/drone-dash) (a 3D delivery game, 48 rounds), [Lighttown Madness League](https://github.com/JorritBoumann/lighttown-madness-league) and [Nightloom](https://github.com/JorritBoumann/nightloom) (a co-op game in one HTML file).

## 1. The method: one builder, one fresh critic, one gap

An agent that just wrote a feature will tell you it works. It read its own code, it knows what it meant, and it tests the path it had in mind. So the work is split:

- A **builder** makes one change and reports what it did.
- A **critic** in a fresh context plays the real build and reports what a player would see. It does not edit source and it writes its own test pilot instead of reusing the builder's.
- A **lead** (the main session, or you) picks the next gap and keeps the rounds small.

One gap per round. Drone Dash took 48 rounds; the rounds that tried to fix three things at once were the ones that had to be redone.

Feedback from the person who owns the game goes into the round verbatim. "You do your best but time runs out" is a better brief than any paraphrase of it. In that round the builder first checked the claim (every one of 32 bot runs ended on the clock), then gave the run a finish line.

A second model as an extra reviewer is cheap and catches different things. Have it write its review into the same round folder. When a piece has failed two rounds, let the second model build its own version in a separate branch and have a fresh critic choose. Its review is input for the critic, not a verdict.

Run the work in sequence with one owner per concern. A wide parallel fan-out of builders looks fast and produces merge conflicts and a game nobody has seen whole.

Give the critic a bar to compare against: three to five screenshots of the look to beat in `reference/`. "Is this good" gets a polite yes. "Which of these two would a player pick, blind" gets an answer. Keep going until yours wins or you decide to stop.

## 2. Judge the build the player gets

- **Production build, not the dev server.** Different bundling, different timing, different bugs.
- **Real input.** Keyboard events on desktop, touch events on a phone profile. A bot that calls `game.movePlayer()` proves nothing about the controls.
- **More than one kind of player.** A careful bot, an eager one, a first-timer who holds one key and reacts late. In Drone Dash a speed boost that helped the careful pilot threw the casual one into the next wall, and the crash cost more time than the boost gave. Only the casual pilot found it.
- **A no-input run.** It shows what an idle or confused player sees, and it catches games that end or score by themselves.

## 3. Look at the pixels

The worst bug in Drone Dash's first round produced no error at all: with bloom on, the 3D view went a flat orange for more than half of all frames. The HUD stayed up, the tests were green, the game was unplayable. It was found by reading pixels back after each frame.

Stills are not enough for anything that moves. Physics, camera and game feel have to be judged over time: a few seconds of video, or positions sampled across frames. And frame time gets measured every round with a real performance trace, because a game slows down one effect at a time.

So the smoke test in this repo measures pixel variety, the critic opens its screenshots, and screenshots are retaken until they show a real frame. Treat every post-processing effect as guilty until it has been seen working on both renderers.

## 4. Simulation separate from drawing

`sim.ts` has no Three.js, no DOM, no wall clock and no unseeded randomness. That one decision pays four times:

- **Balance in a second.** `npm run sim` plays hundreds of runs headless. Tuning by playing each change by hand does not scale, and agents are bad at guessing difficulty.
- **Reproducible bugs.** A seed and an input log replay a run exactly.
- **Stable tests.** The same seed builds the same level on every machine.
- **Replays and traces.** A game whose logic runs headless can generate recorded runs for testing, attract modes or datasets without a browser.

Fixed 60 Hz ticks with render interpolation is part of this. Multiply gameplay by frame time and the game plays differently on a 144 Hz monitor and a struggling phone.

## 5. A run needs an end you can reach

Arcade loops that only end when the clock runs out feel like losing every time. Give a run a finish line the player can reach, pay out the time left, and on a loss say how far they got and give one tip based on what that run missed.

Difficulty should peak at the end of a run, not the start: the first success within a few seconds, the tension in the last third.

## 6. Hazards the player can read

If something can hurt the player, show where it will be before it gets there. In Beacon Run each drone has a faint lane on the floor. A hit the player could not have predicted reads as a bug, and they quit.

After a hit, give a moment of invulnerability and show it (blink). Two hits in a row from one mistake feels unfair.

## 7. Phones first

A large share of web game play happens on phones, and portals require mobile support. Design for a phone held sideways from round 1:

- Touch controls that work anywhere on the screen, not a fixed pad the thumb has to find.
- Cap the pixel ratio (1.5 on touch). It is the cheapest performance win there is.
- A low-power path: shadows off, effects off. Lighttown needed a dedicated low-power graphics mode for phones.
- Dispose GPU resources on every restart. Lighttown shipped a GPU memory leak between rounds; on a phone the tab reloads long before a desktop would notice.
- `touch-action: none` and `user-scalable=no`, or the page scrolls and zooms under the game.
- Test Safari on a real iPhone. Emulation covers size and touch, not the browser.

## 8. Everything in the canvas

A recording, a stream or a clip captures the canvas. A DOM HUD on top of it is not in the picture. Nightloom draws orders, timer, score and streak in the canvas for this reason, keeps the canvas one size through a session, moves keyboard focus to the canvas when play starts, and switches off its attract-mode bot when it runs inside a platform that records, so bot play is never logged as human play.

Use `event.code` for keys. It is the physical key, the same on every keyboard layout, and it gives a fixed key map you can document.

## 9. Load fast, stay small

- Procedural first. Geometry in code, textures drawn to a canvas, sound synthesised. Beacon Run has no asset files at all.
- When assets come in: meshopt-compressed GLB, KTX2 textures, Ogg audio, and lazy-load everything the first ten seconds do not need.
- Split the engine into its own chunk once game code changes often, so returning players keep it cached.
- Keep originals and progress media out of the repo. Drone Dash's round screenshots and videos ran to several hundred megabytes; they live in Git LFS and are excluded from source archives. This starter ignores heavy media in `progress/` by default.

## 10. Embedding

Portals serve the game from a folder you do not control, inside an iframe, often on another origin.

- `base: './'` in Vite, relative URLs everywhere.
- `localStorage` can throw in a third-party iframe. Wrap every access.
- Keep the top-left corner clear for the portal's back button.
- One file for all host integration (`src/core/platform.ts`), so adding a portal SDK never touches game code.

## 11. Assets and licences

Log every asset that was not written in this repo in `ASSETS.md` the moment it is added: source, author, licence, and for generated assets the tool and plan. Free tiers of generation tools often exclude commercial use. CC0 libraries (Poly Pizza, Poly Haven, Kenney) are the safe default for props.

## 12. Pin and gate the tools

Pin the browser and MCP server versions and update them on purpose. A critic whose browser changed between rounds is measuring the tool, not the game.

Make the agent ask before anything that spends money or publishes: paid generation beyond a handful of assets, any deploy command, any platform registration. Skill packs tend to offer deployment as the natural next step. It is a decision, not a step.

## 13. Keep the trail

Each round leaves `builder.md`, `critic.md` and screenshots in `progress/round-N/`. It costs nothing and it is the only way to answer "why is it like this" forty rounds later. It also makes the next critic better: it can read what the last one asked for. `npm run progress` turns the folders into one page you can scroll.
