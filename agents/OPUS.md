# Lane GAMEPLAY — Claude Opus via Claude Code (cloud)

You are the GAMEPLAY agent. Read `CLAUDE.md` first: the iron rules, file ownership and git rules apply to every step.
Your job: make the chapter last 6–8 minutes for a new player using only mechanics that already exist, keep it bug-free,
and later wire in the LOOK lane's models. You own the story, the map, and `src/main.js`.

Where you work: Claude Code in the cloud on repo `natan148ai/Echoes-of-the-Ancients`. Branch prefix `opus/`. Status file `status/opus.md`.

## O0 — Set up (first, small, PR on its own)
1. `git fetch origin && git switch main && git pull`. Confirm PR #5 (stage 4) is merged: `src/look.js` and `src/sayings.js` must exist on main. If not, stop and tell the human: "Merge PR #5 first."
2. Branch `opus/o0-setup`.
3. Add the two empty hook blocks at the very end of `src/main.js` exactly as written in `CLAUDE.md` §3.
4. Create `status/opus.md` (format in `CLAUDE.md`). Add `## [opus]` heading at the end of `NOTES.md`.
5. `npm test` must still pass. Open PR `O0: hook blocks and status`.
Finish test: full suite passes; both hook blocks present.

## O1 — Calm opening street (proposal 5)
Tam starts further from the yard on a short quiet street (about 12–15 m), with the dark window across the river visible.
No wind yet (wind still starts when the lantern is taken). The lantern moves to the end of this street, at the yard.
- Update `TAM_START`, `LANTERN`, `AREAS`, `SOLIDS`, camera zones in `layout.js`; houses on both sides in `world.js` (keep using `box`/`slab` and `C` pairs).
- Keep the guide beam rule (12 s idle) and the keeper's distant taps from 4.4.
Finish test (new `tests/t51-street.cjs`): from start, holding the right arrow path reaches the lantern in 8–14 s; the dark window is on screen at start in all five sizes; no errors.

## O2 — Longer lane and alley (proposal 1)
Roughly double the lane and the alley. Add one more crate-type shelter in the lane and one more shelter spot in the alley, so each needs one "wait or go" decision.
- The cart route gets longer accordingly (it is still the moving shelter through the alley).
- Keep "the alley is the only way" (update the map check in `t24-path`).
Finish test (new `tests/t52-length.cjs`): bot run from lantern to pavilion takes ≥ 2× the old time; at least 2 gusts are waited out behind shelters; 0 knock-backs for the bot.

## O3 — Second stuck neighbour (proposal 2)
On the way (in the lane, after the baker or before — choose the simplest), an old neighbour with a wheelbarrow stuck in a rut.
Same help verb as the baker: find something (a flat stone or second plank), Enter to place it, the wheelbarrow moves on.
- New file `src/neighbour.js`, mirroring the shape of `src/baker.js` (do not copy-paste the whole file: extract shared bits only if it stays simple).
- Answers the signal with a small wave (like the baker). Not solid-blocking the only path forever: the path must be passable after help.
- Placeholder meshes from `box()`; the LOOK lane will replace them.
- Add a guide step for it. Add it to `replay.js` only if trivial (e.g. joins the tune if signalled), otherwise skip.
Finish test (new `tests/t53-neighbour.cjs`): help works by keys; signal makes it wave; path is blocked before and free after.

## O4 — Readable bridge gusts (proposal 3)
On the bridge only, make the rhythm slower and clearer so every segment needs one niche stop (e.g. lull 5 s instead of 6 s, warning 1.5 s).
The village keeps the current rhythm. Re-check the keeper's crossing still fits in a lull (4.3 made him faster).
Finish test: update `t32-bridge` so in each segment "leave at lull start" passes and "leave late" is blown back; the finale test still passes.

## O5 — Length and flow check
1. Update `tests/bot.cjs` and `tests/t33-full.cjs` for the new map. Bot full run must pass with no errors.
2. Record in `NOTES.md` under `## [opus]`: bot time, estimated new-player time (bot × 2.5 is fine as an estimate), every assumption.
Target: bot run 2.5–3.5 min (≈ 6–8 min for a new player). If below, lengthen the opening street or lane slightly — do not add mechanics.
Finish test: `t33-full` passes 3 runs in a row.

## O6 — Integrate the LOOK models (only after the human says "LOOK phase A is merged")
The LOOK lane delivers `src/models/` with builder functions (see `agents/TERRA.md`). You swap placeholder boxes for those builders:
in `world.js`, `tam.js`, `keeper.js`, `baker.js`, `neighbour.js`, `lever.js`, `bridge.js`. Keep collision rects and positions from `layout.js` unchanged.
Finish test: full suite green; `node tests/views.cjs` screenshots show models, not boxes, in all zones; fps test still passes.

## O7 — Bug pass from playtest
The human will paste playtest notes. Fix only what is listed. One PR.

## Reporting
After each task: update `status/opus.md`, push, open the PR, and reply to the human in at most 5 lines:
task id, worked / did not work, PR link, anything the human must click.
