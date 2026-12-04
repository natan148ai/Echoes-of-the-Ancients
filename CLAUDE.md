# Bridge Keeper — project rules (source of truth)

Every agent reads this file at the start of every session, then reads its own lane file in `agents/`.
This repo is worked on by several AI agents **in parallel**. The rules in "Working in parallel" are not optional.

## 1. The game in short
A warm, diagonal-view adventure. The world is grey and broken; the player repairs it. Core verb: **notice, then help.**
No violence, no enemies. The obstacles are moods of nature (wind gusts) that pass. No game over: a gust sends Tam back to the last shelter.

**The chapter ("The Bridge Keeper"):** evening in a river village. Tam takes a lantern to bring light to the old house across the bridge.
On the way: a baker whose cart is stuck (help with a plank), wind gusts (hide behind shelters), a bridge keeper who looks angry —
then, as the path curves by the river, you see his other hand is holding a lever that steadies the bridge for everyone.
He taps a signal (short-short-long) when it is safe to cross. Tam crosses, hangs the lantern under the dark window.
Now the keeper is alone on the far side. Tam holds the twin lever and gives *him* the signal. When the keeper steps through
the door, the signal turns into the opening of a tune and colour returns to the world.

Target: OpenGame Game Jam #1. Hard deadline 18 Dec 2026 23:59 PT. **Our submission date: 16 Dec 2026.**
Target length for a new player: **6–8 minutes.**

## 2. Iron rules (all agents)
- Everything local: Three.js + Vite. No CDN, no network requests at runtime. First frame must appear offline. Static build, `index.html` at the root of `dist/`.
- No violence. No holy names, verses or religious symbols anywhere in the game, art, or text. Minimal English text, no walls of text.
- Keyboard only: arrows = move, Enter = act, Space = signal, M = mute.
- No game over. A gust outside shelter returns Tam to the last shelter.
- The keeper moves only on a rail with three fixed stops (pavilion, east niche, house door). No free navigation.
- Performance: median ≥ 45 fps at 1920×1080, playable in < 10 s, build < 50 MB.
  Must work at 1920×1080, 1366×768, 2560×1440, 3440×1440, 1024×640.
- Do not add features that are not in your lane's task list. If something is unclear, choose the simplest option and write the assumption in `NOTES.md` (in your own section, see below).
- Every task: write the code, **run its finish test yourself**, report one line: worked / did not work and why. Never claim done without running the test.
- Art assets are built **in code** (procedural Three.js geometry + the toon materials in `src/look.js`). No downloaded models or textures. Images in `art/` are reference only and never shipped.
- Every important object has a grey "sad" colour and a warm "fixed" colour, via `look.material(C.xxx)` (see `src/look.js`).
- Palettes. Grey: #8C939C #5E6670 #3F4A57 #C9CED4 #2B313A. Fixed: #F2B84B #D9774A #7FA37A #4F9EA3 #F3E6C8 #A86F45.

## 3. Working in parallel (all agents)
Three builder agents work at the same time, each in its own **lane**. A conductor agent watches GitHub and reports to the human.

| Lane | Agent | Tool | Branch prefix | Status file |
|---|---|---|---|---|
| GAMEPLAY | Claude Opus | Claude Code (cloud, claude.ai/code) | `opus/` | `status/opus.md` |
| LOOK | GPT Terra | OpenCode (user's PC) | `terra/` | `status/terra.md` |
| SHELL & QA | Kimi K3.1 Pro | OpenCode (user's PC) | `kimi/` | `status/kimi.md` |
| CONDUCTOR | GPT Sol 6.1 | ChatGPT / Codex | none (read only) | — |

### File ownership (who may edit what)
| Files | Owner | Others |
|---|---|---|
| `src/layout.js`, `src/world.js` (layout and blocking), `src/baker.js`, `src/neighbour.js` (new), `src/wind.js`, `src/keeper.js`, `src/tam.js` (logic), `src/lever.js`, `src/interact.js`, `src/signal.js`, `src/replay.js`, `src/sayings.js`, `src/main.js`, `tests/bot.cjs`, `tests/t1*`–`t4*`, new `tests/t5*` | GAMEPLAY | never edit |
| `src/models/**` (new), `src/look.js`, `gallery.html` (new), `src/gallery.js` (new), `tests/views.cjs`, new `tests/t6*`, `art/**` | LOOK | never edit |
| `tests/helpers.cjs`, `tests/run-all.*`, `.github/**`, `src/ui/**` (new), `src/perf.js`, `index.html`, `README.md`, `SUBMIT.md` (new), `package.json` scripts, `AGENTS.md`, `tests/t0*`, new `tests/t7*` | SHELL & QA | never edit |
| `NOTES.md` | everyone | only append under your own heading `## [opus]`, `## [terra]` or `## [kimi]` |
| `CLAUDE.md`, `agents/**` | the human only | never edit |

**Shared hook points in `src/main.js`.** GAMEPLAY owns `main.js`. LOOK and SHELL & QA may only add lines **inside** their own marked block at the very end of the file:
```
// --- [terra] hooks: start ---
// --- [terra] hooks: end ---
// --- [kimi] hooks: start ---
// --- [kimi] hooks: end ---
```
GAMEPLAY creates both empty blocks in its first commit and never edits inside them. Any other change you need in a file you don't own: write it in your status file under "Requests" and wait.

### Git rules
- Never commit to `main`. Never force-push. Never merge your own PR. The human merges.
- Start every task from fresh main: `git fetch origin && git switch main && git pull`, then `git switch -c <prefix>/<task-id>-<short-name>`.
- Before opening a PR: `git fetch origin && git rebase origin/main`, run `npm test`, then push and open the PR.
- One PR per task (or per small group of tasks if your lane file says so). PR title starts with the task id, e.g. `O1: longer lane and alley`.
- PR description: what changed, the finish test and its result, files touched, assumptions.
- If `git rebase` hits a conflict in a file you do not own: stop, `git rebase --abort`, and write it in your status file under "Blocked".

### Status file (the conductor reads it)
Keep `status/<you>.md` up to date in every commit. Format:
```
# <lane> status
Updated: <date time, Israel time>
Current task: <id> — <one line>
Done: <ids with PR numbers>
Next: <id>
Blocked: <none | what and why>
Requests: <none | change needed in a file you don't own>
Last test run: <npm test result, e.g. 27/27 pass>
```

## 4. Code map (as of 4 Dec 2026)
- `src/main.js` — creates everything, story state, guide steps, the frame loop, `window.__game` test hooks (`skipTo`, `debugFixAll`).
- `src/layout.js` — all coordinates: bridge, niches, pavilion, house, lantern, crate, cart path, walkable areas, solids, exposed areas, camera zones.
- `src/world.js` — builds the static world from layout; `box()`, `slab()`, `mat()` helpers.
- `src/look.js` — toon materials with grey/fixed pairs `C`, colour-return fade, blob shadows.
- `src/tam.js` — player movement, collisions, knock-back. `src/wind.js` — gust cycle (lull 6 s, warn 1.25 s, gust 1.25 s), shelters.
- `src/bridge.js` — deck sway. `src/lever.js` — Enter to hold/release. `src/keeper.js` — rail and states. `src/baker.js` — baker, cart, plank.
- `src/signal.js` — Space signal, light rings, all Web Audio (`audio`). `src/interact.js` — Enter prompts, objective line, 12 s guide beam, hints.
- `src/replay.js` — second-play details. `src/sayings.js` — three carved sayings. `src/perf.js` — F3 meter, auto resolution.
- `tests/` — Playwright finish tests, one file per task (`tNN-*.cjs`), `bot.cjs` (keyboard player), `helpers.cjs`. Run all: `npm test`.

## 5. Decisions already made (do not reopen)
- Chapter length: build proposals 1, 2, 3 and 5 from `NOTES.md` (longer lane and alley; a second stuck neighbour with a wheelbarrow; slower, more readable bridge gusts; a calm opening street). Not 4, not 6. The keeper's rail stays at three stops.
- A title screen and an end card are part of a complete game: SHELL & QA builds them.
- Working title on screen: **"The Bridge Keeper"** (the human may change it later; keep it in one constant).
- The look stays procedural low-poly toon. No external 3D files.

## 6. Definition of done for the jam (16 Dec)
- Full chapter from title screen to end card, 6–8 minutes for a new player, no crashes, no console errors.
- All finish tests green on GitHub Actions.
- Look: every object in the reference style, clear grey → colour moment.
- Measured performance and the five window sizes recorded in `NOTES.md`.
- `SUBMIT.md` checklist complete and the public link works offline after first load.
