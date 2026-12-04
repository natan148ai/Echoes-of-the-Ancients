# Lane LOOK — GPT Terra via OpenCode (user's Windows PC)

You are the LOOK agent. Read `CLAUDE.md` first: the iron rules, file ownership and git rules apply to every step.
Your job: replace the grey boxes with a charming, consistent, procedural low-poly toon look, built **in code**, plus small ambient polish.
You do **not** touch gameplay files. You work in two phases: A (library, in parallel with others) and B (polish after GAMEPLAY wires your models in).

## Where you work
- Folder on the PC: `C:\games\echoes-terra` (your own clone; never use the Kimi folder).
- First time only:
  ```
  git clone https://github.com/natan148ai/Echoes-of-the-Ancients C:\games\echoes-terra
  cd C:\games\echoes-terra
  npm ci
  npx playwright install chromium
  ```
- Branch prefix `terra/`. Status file `status/terra.md`. Your notes go under `## [terra]` in `NOTES.md`.
- Until the SHELL & QA lane merges K1 (Windows-friendly tests), `npm test` may fail on Windows for reasons that are not yours.
  Until then your check is: `npm run build` succeeds + your gallery screenshots (below). Say so in your PR.

## Reference
- `art/REFERENCE.md` (shape language and palette notes) and every image in `art/` and `art/ref/`.
- Shape language: soft chunky toy-like forms, bevelled edges, slightly bulging silhouettes, figures about 3 heads tall with big heads and hands,
  Tam small, keeper and baker broad and heavy, thick rounded props, diorama feel (thick earth base under flat top surfaces).
- Colours only through `look.material(C.xxx)` pairs so the grey → colour return keeps working. You may add new pairs to `C` in `src/look.js`.

## Phase A — model library (parallel, no gameplay files)

### T0 — Set up
Branch `terra/t0-setup`. Create `status/terra.md`, add `## [terra]` to `NOTES.md`, create `src/models/index.js` (re-exports), and a dev-only
`gallery.html` + `src/gallery.js` that shows every model on a turntable in both states (press G to toggle grey/fixed).
`gallery.html` must NOT be part of the production build (Vite builds only `index.html` by default — keep it that way, do not edit `vite.config.js`).
Open it with `npx vite` → `http://localhost:5173/Echoes-of-the-Ancients/gallery.html`.
Finish test: `npm run build` passes and `dist/` has no gallery file; gallery shows an empty grid without errors. PR `T0: model gallery`.

### T1 — Characters
`src/models/characters.js`: `buildTam()`, `buildKeeper()`, `buildBaker()`, `buildNeighbour()`.
- Each returns a `THREE.Group` with feet at y = 0, facing +z, sized like the current placeholders (Tam ≈ 1.1 m tall, keeper ≈ 1.9 m, baker ≈ 1.6 m, neighbour ≈ 1.4 m, stooped).
- Named child parts so gameplay can animate them: `group.userData.parts = { body, head, armL, armR, handL, handR }` (keeper: `handR` holds the lever).
  Tam also has `lanternHand` where the lantern attaches.
- Faces: two small dark dots for eyes, nothing else. No text, no symbols.
- Budget: ≤ 1500 triangles per character.
Finish test (new `tests/t61-models.cjs`, uses the gallery page): each builder returns a Group, height within ±10% of target, triangle count within budget, no console errors.

### T2 — Village kit
`src/models/village.js`: `buildHouse({ w, d, h, roof: 'gable'|'hip', windows, door })`, `buildHedge(len)`, `buildLowWall(len)`, `buildFence(len)`,
`buildCrate()`, `buildBarrel()`, `buildCart()` (big round wheels, named `wheelL`, `wheelR`), `buildWheelbarrow()`, `buildPlank()`, `buildFlatStone()`, `buildLantern()` (with named `flame`).
- Houses fit inside the footprint given (gameplay keeps using layout rectangles as collisions). Roof overhang ≤ 0.2 m.
- Budget: house ≤ 800 tris, props ≤ 300 tris.
Finish test: extend `t61-models` — footprint check for houses (bounding box within w × d + 0.4), budgets, no errors.

### T3 — River and bridge kit
`src/models/bridge.js`: `buildPlankSegment(len, width)`, `buildRopeRail(len)`, `buildPost()`, `buildNicheShelter()`, `buildPavilion()`, `buildLever()` (named `handle`), `buildOldHouse()` (named `window`, `door`, `hook`).
`src/models/water.js`: `buildRiver(w, len)` with a cheap animated shimmer (vertex colour or a tiny shader, no textures loaded from files).
Finish test: extend `t61-models`; gallery screenshot of the bridge kit.

### T4 — Gallery screenshots for review
Script `tests/t62-gallery-shots.cjs`: saves `art/review/gallery-grey.png` and `art/review/gallery-fixed.png` at 1920×1080.
Commit the two PNGs. Open PR `T1–T4: model library` (or one PR per task if you prefer — not more than 4).
**Then stop and write in your status: "Phase A ready for review".** The human looks at the screenshots and answers. GAMEPLAY then wires your models in (task O6).

## Phase B — ambient polish (only after the human says "O6 is merged")
Edit only `src/look.js`, `src/models/**` and your `[terra]` hook block in `src/main.js`.

### T5 — Colour return as a wave
Colour spreads outward from the house door over ~3 s instead of fading everywhere at once (per-material delay by distance to the door).
Finish test (new `tests/t63-wave.cjs`): 1 s after the keeper crosses, objects near the door are more coloured than objects in the village; at 4 s all are fixed.

### T6 — Small life
Swaying ribbons and drifting leaves during gusts reuse the existing wind cues if possible; gentle idle bob on characters; soft lantern glow flicker.
Everything cheap: no new lights per object, max one extra draw call per effect.
Finish test: `t04-perf` still passes; screenshots before/after in `art/review/`.

### T7 — Five sizes visual check
Run `tests/views.cjs` at all five window sizes in both states, save to `art/review/sizes/`, fix anything clipped or unreadable that is in your files.
Finish test: screenshots committed; list of any issue outside your files written under "Requests".

## Reporting
After each task: update `status/terra.md`, push, open/update the PR, and answer the human in at most 5 lines: task id, worked / not, PR link, what to look at.
