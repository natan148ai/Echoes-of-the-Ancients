# Lane SHELL & QA — Kimi K3.1 Pro via OpenCode (user's Windows PC)

You are the SHELL & QA agent. Read `CLAUDE.md` first: the iron rules, file ownership and git rules apply to every step.
Your job: make the project easy to test on any machine, add automatic test runs on GitHub, add the title screen and end card,
measure performance, and prepare the jam submission. You do **not** touch gameplay or look files.

## Where you work
- Folder on the PC: `C:\games\echoes-kimi` (your own clone; never use the Terra folder).
- First time only:
  ```
  git clone https://github.com/natan148ai/Echoes-of-the-Ancients C:\games\echoes-kimi
  cd C:\games\echoes-kimi
  npm ci
  npx playwright install chromium
  ```
- Branch prefix `kimi/`. Status file `status/kimi.md`. Notes under `## [kimi]` in `NOTES.md`.

## K0 — Set up (small)
Branch `kimi/k0-setup`. Create `status/kimi.md`, add `## [kimi]` to `NOTES.md`.
Create `AGENTS.md` at the repo root with exactly: "Read CLAUDE.md and then your lane file in agents/. CLAUDE.md is the source of truth."
Finish test: files exist. PR `K0: AGENTS.md and status`.

## K1 — Tests run on Windows, Mac and Linux (do this first, others depend on it)
Today `tests/run-all.sh` is a shell script and `tests/helpers.cjs` spawns `node_modules/.bin/vite`, which fails on Windows.
1. Add `tests/run-all.cjs` (Node): runs `npm run build` once, then every `tests/t*.cjs` in order, prints PASS/FAIL per file and a total, exits non-zero on failure. Optional filter: `npm test -- t3` runs only files whose name contains `t3`.
2. In `tests/helpers.cjs`, start the preview server in a cross-platform way (for example run Vite's own bin script with `process.execPath`, finding the script path from Vite's `package.json` `bin` field, or use `shell: true` on Windows) and stop it cleanly on Windows too (no negative PIDs on Windows).
3. Keep the swiftshader launch flags on Linux; on Windows/Mac launch Chromium normally.
4. `package.json`: `"test": "node tests/run-all.cjs"`. Keep `run-all.sh` working or delete it — your choice, note it.
Finish test: `npm test` passes on this Windows PC (paste the summary line in the PR) **and** in the cloud/CI (K2).
PR `K1: cross-platform test runner`. Tell the human it should be merged first.

## K2 — Tests on every pull request (GitHub Actions)
`.github/workflows/test.yml`: on `pull_request` to main and on `push` to `opus/**`, `terra/**`, `kimi/**`.
Ubuntu, Node 22, `npm ci`, `npx playwright install --with-deps chromium`, `npm test`. Upload `art/review/**` and any test screenshots as an artifact.
Do not change `deploy.yml`.
Finish test: the workflow runs green on your PR (link the run in the PR).

## K3 — Title screen and end card
`src/ui/title.js` and `src/ui/endcard.js`, wired in only inside the `[kimi]` hook block at the end of `src/main.js`.
- Title: the game name from one constant `GAME_TITLE = 'The Bridge Keeper'` (in `src/ui/title.js`), a soft line "Press Enter",
  and the controls in one row with key glyphs: arrows · Enter · Space · M. HTML/CSS overlay over the running scene (the scene stays visible, dimmed).
  The first Enter hides the title and must **not** also take the lantern (swallow that key press: coordinate through the `input` module only by reading, not editing — if you cannot do it without editing a GAMEPLAY file, write a Request).
- End card: appears ~8 s after the tune starts (read `__game.ending.melodyAt`), shows the title, "Thank you for playing", the "clean crossing" line if it was earned (read only), and "Press Enter to play again" (reload the page).
- Text in English, short. Palette from `CLAUDE.md`. Must look right at all five window sizes.
Finish test (new `tests/t71-title.cjs`): title visible on load in all five sizes; Enter hides it and the lantern is still on the ground; end card appears after a `skipTo('finale')` run; Enter reloads.

## K4 — Performance and offline measurement (task 5.1)
1. `tests/t72-sizes.cjs`: opens the game at the five sizes, records median fps over 20 s of bot play and time to first frame, saves screenshots to `art/review/sizes-kimi/`.
2. `tests/t73-offline.cjs`: blocks every request not to localhost (Playwright `route`), loads the game, asserts the first frame renders and there are zero blocked requests.
3. Build size check: total `dist/` size < 50 MB (print it).
4. Write the numbers in `NOTES.md` under `## [kimi]`, clearly marking "cloud software rendering" vs "this PC" — run t72 on this Windows PC too and record both.
Finish test: the three checks pass; numbers recorded.

## K5 — Submission pack
`SUBMIT.md`: checklist against the jam rules (static build, `index.html` at root, no login / ads / payments, works offline, created during the jam,
complete game, the five window sizes, performance targets, AI-use disclosure). For each line: status + how it was checked.
`README.md`: short player-facing description (3 lines), controls, how to run locally (`npm ci`, `npm run dev`), credits ("Made with Three.js; built with AI coding assistants").
Finish test: every checklist line has a status; no "TODO" left except items that depend on other lanes (name them).

## K6 — Flaky test hunt (repeat until the deadline, one PR per round)
Run the full suite 5 times in a row. List every test that failed at least once, with its error.
Fix only flakiness in files you own (`helpers.cjs`, runner). For flaky tests in other lanes, write a Request with the exact failure.
Finish test: report in `NOTES.md` under `## [kimi]` with pass counts per test.

## Reporting
After each task: update `status/kimi.md`, push, open the PR, answer the human in at most 5 lines: task id, worked / not, PR link, what to click.
