# NOTES

Assumptions and measurements, as CLAUDE.md asks.

## Tests
- Each task's finish test is a Playwright script in `tests/` (run with `node tests/<file>.cjs` after `npm run build`).
  They serve `dist/` with `vite preview` at `http://localhost:4173/Echoes-of-the-Ancients/`.
- Tests read game state through `window.__game` (a debug handle). It changes nothing in play.

## 0.1
- `base` in `vite.config.js` is `/Echoes-of-the-Ancients/` (repo name, for GitHub Pages).
  So `dist/` must be served from that path (e.g. `npm run preview`); opening `dist/index.html` as a file does not work
  (ES modules are blocked on `file://` anyway).

## 0.2
- `.github/workflows/deploy.yml` builds and deploys `dist/` to GitHub Pages on every push to `main` (and by hand: Actions → Run workflow).
- Needs, once, in the repo settings: Settings → Pages → Build and deployment → Source = **GitHub Actions**.
- Expected URL: https://natan148ai.github.io/Echoes-of-the-Ancients/

## 0.3
- The camera is orthographic, fixed, ~40° down, no yaw. It fits the box `PLAY_BOUNDS` (layout.js) with 4% margin;
  on wider/taller screens the extra space shows background (no cropping).

## 0.4
- F3 toggles a meter: fps (last second), median (last 30 s), resolution %.
- Every second: fps < 45 → pixel ratio ×0.8 (floor 35%). fps > 57 for 4 s in a row → ×1.1 back up to 100%.
- `?stress=N` (debug only) adds a costly full-screen shader to fake a slow GPU.
- Measured in the cloud container (software WebGL, no GPU): plain scene at 1080p settles at 80% res, ~57 fps.
  With `?stress=8` fps falls to 15, res drops to 45%, fps back to 53. With `?stress=15`: 11 → 57 fps at 35%.

## 1.1
- Arrows map to screen directions: Up = away from camera (-z), Right = +x along the bridge.
- Walkable ground = both banks + deck between the rails + the niche alcove. Pavilion, house and lever post are solid.
  Tam slides along edges instead of stopping dead. He can never step off; there is no falling state.

## 1.2
- Gust cycle (fixed, 8.5 s): lull 6.0 s → warning 1.25 s → gust 1.25 s.
- Warning cues: ribbons on three poles start flapping, and leaves stream across the river. (No flame yet: the lamp comes in 2.1.)
- Shelter = either bank, or inside the niche alcove. "Last shelter" = the last spot where Tam stood sheltered.
- Gust while exposed (and lever not held) → Tam tumbles back to that spot in 0.75 s along the deck, then can move again.
- Phase 1 has ONE niche (middle of the bridge) so the keeper's rail has its middle point; 3.2 will make three segments/two niches.

## 1.3
- The lever stands on the east bank, by the study house (where Tam holds the bridge for the keeper in the finale).
- Enter within 1.5 m grabs it: Tam snaps to the handle and can't walk; the sway eases to zero in ~2 s; gusts don't push.
  Enter again lets go and the sway eases back.

## 1.4
- Rail: pavilion (west bank) → middle niche → house door, as a fixed polyline. Speed 3.6 m/s:
  pavilion→niche ≈ 15 m (4.2 s), niche→door ≈ 16 m (4.45 s). The full 31 m does not fit in one 6 s lull,
  so in play the keeper normally crosses in two hops: pavilion → niche (gust passes) → door.
- States: waiting, walking, stopped (sheltering after a gust warning), arrived (at the door).
- He takes cover at the nearest of the three rail points when a gust warning starts while he walks,
  or when the bridge is no longer held. Assumption: he only sets off while the bridge is held (story: Tam holds it for him).
- When waiting or stopped he turns to face Tam.

## 1.5
- Space → beats at 0, 0.3, 0.6 s (0.14, 0.14, 0.55 s long). Each beat: a generated triangle-wave tone + a ring of light
  at Tam's feet (long beat = bigger, slower ring). Locked for 1.5 s, so a fast double press fires once.
- When the signal ends, the keeper raises his hand for 1.4 s (always), and sets off if the bridge is held.
- Without audio (no AudioContext) the rings and hand still work: tested by removing AudioContext.

## 1.6
- After "arrived" he steps through the door (x = 15.2) and disappears. At the exact frame he crosses it,
  a tune starts: the signal (E E C-long) followed by 7 more notes, all generated with Web Audio.
- Fixes found by the 1.6 run: (a) if a gust warning came just as he reached the door he was marked "stopped" there
  instead of going in; reaching the door now always counts. (b) At 3 m/s the niche→door hop (5.3 s) could never fit
  in what was left of a 5.5 s lull after the 0.75 s signal. Now 3.6 m/s and a 6 s lull: ~0.8 s of slack,
  so the player has to signal promptly once a gust has passed.

## 2.1 (opening)
- The world is now one route: yard (start) → lane → alley → river path → pavilion → bridge → study house.
  Village blocks are kept low (0.7 m) so the high camera never loses Tam behind them.
- Camera zones (replaces the single fixed frame of 0.3): open (before the lantern is taken: yard + bridge + dark window),
  village, river, bridge. Each zone's box is fully framed at every window size; moving between zones glides for 0.8 s.
  0.3's test now checks every zone in all five sizes.
- The house's door and window moved to its south face, so the camera can see them (a west face is edge-on to this camera).
  The keeper's last rail point moved with the door.
- Lantern starts 1.3 m from Tam: one Enter takes it, no walking needed. Prompt "⏎ take" floats over it.
  Assumption: the same small prompt is reused for every Enter action (take, hold, etc.); without it the later Enter actions can't be found.
- Objective line (one line, top centre): "Bring the light to the old house across the bridge".
- Guiding beam: a tall column of light over the next goal. Appears after 12 s with no step completed; any completed step hides it and restarts the count.
  Steps: lantern → (later tasks add theirs) → cross → hold lever → keeper inside.
- Wind is calm until the lantern is taken.
- Holding the lever now protects the one who holds it (Tam at the lever), not everyone on the deck. Otherwise, with the
  keeper holding the bridge while Tam crosses (story), the crossing would have no wind at all. 1.3's test checks this.
- Tests use `__game.skipTo('bridge' | 'finale')` to jump the story ahead.
- Not tested with people: "a new player takes the lantern within 10 s" needs a real playtest. Automated check: the lantern,
  prompt and objective are on screen at the first frame in all sizes, and one Enter takes it.

## 2.2 (first gust, crate)
- Exposed ground: the lane east of the yard, the alley, and the bridge deck. Everything else is sheltered.
- The crate sits on the north (upwind) edge of the lane; the strip just south of it is out of the wind.
- The first warning starts 2.0 s after the lantern is taken. A player who walks straight on is then 3 m short of the crate,
  with 1.25 s of warning: enough to stop behind it. Walking on through the gust → blown back to the last shelter passed.
- Not tested with people: "a new player finds the crate without explanation" needs a playtest.

## 2.3 (baker and cart)
- The cart is stuck at the alley mouth and fills the alley's width: the only way on is to help.
- The plank lies by the lane corner ("⏎ take"); at the stuck rear wheel it becomes "⏎ place plank". 0.8 s later the cart is free.
- The baker pushes it north up the alley at 1.3 m/s, only during lulls (stops at the warning), then into the bakery doorway.
  The full trip takes about 13–14 s, so the player follows it through at least one gust.
- The strip right behind the cart (1.9 m) is a moving shelter. If Tam is blown back, he lands in the cart's lee where it is now.
- Signal near the baker (within 12 m): he raises a hand for 1.6 s and hums three low notes. He answers whether or not he's been helped.
- The baker is not solid (Tam can walk through him): simplest, and he never blocks the way.

## 2.4 (one path)
- Route: yard → lane → alley → river path → plaza by the pavilion. The alley is the only connection (checked on a 0.2 m grid
  with the game's own walk test: closing the alley, or the stuck cart, cuts the pavilion off).
- `tests/bot.cjs` is a keyboard "player" used by the end-to-end tests: it walks to points with the arrows and waits out gusts.

## 3.1 (pavilion, the other hand)
- From the start the keeper stands at the pavilion holding his own lever (east of him, by the bridge head) with his other arm.
  While he holds it the bridge is steady. He keeps facing Tam.
- "Curve": the path leaves the alley, runs east along the river, then turns north to the bridge head. As soon as Tam steps
  out of the alley the camera glides to the river zone, which frames the keeper, his arm and his lever at every window size
  (checked at four points along the curve, in all five sizes).
- His lever sits slightly east of him, so his body never hides it from this camera.

## 3.2 (bridge: three segments, two niches)
- Niches at x = -4 and +4: three 8 m segments. Walking a segment from shelter to shelter takes about 3.3–3.6 s;
  the safe window from a lull's start is 7.25 s (lull + warning), so each segment is safe if you leave early in a lull
  and not if you leave late. The whole bridge (≈ 7.9 s of walking) does not fit in one lull: at least one niche stop is needed.
- Measured with the keys: in each segment, leaving at the start of a lull gets through; leaving 1.5 s before a gust gets
  Tam blown back to the edge of the shelter he left.
- The keeper's middle stop ("middle niche" in CLAUDE.md) is the east niche (+4): from it the last hop to the door fits in a lull.
- While Tam is on the west side (river path, plaza or deck) and the keeper holds his lever, the keeper taps the signal
  (short-short-long, quieter, rings at his feet) at the start of every lull: "go now". Assumption from the scene text
  ("he taps a signal when it's possible to cross").
- Phase 1 tests updated for the niches' new places.

## 3.3 (end to end)
- At the house: "⏎ hang the light" under the dark window. The window lights up, the lantern stays on its hook, and the keeper
  lets go of his lever: he is now alone on the far side. The rest is the phase 1 finale (hold the east lever, signal, he crosses
  in two hops, the tune starts at the door). When the tune starts the objective line goes away; nothing else happens after.
- Guide steps (beam after 12 s idle): lantern → plank → wheel → through the alley → cross → hang the light → hold the lever
  (then the beam moves to the keeper) → keeper inside.
- Full run with the keys (`t33-full`): about 1.2–1.4 min of game time for a player who knows the way. The jam brief asks for
  6–12 minutes: content length is for later stages, noted in the open-items list.

## Status after 3.3
Open:
- Playtests with new players (2.1 lantern within 10 s, 2.2 finds the crate unaided) — not done; can't be automated.
- Nothing tells the player that Space is the signal. They can only learn it by seeing the keeper tap it at the bridge.
- The chapter is about 1.5–3 minutes long; the jam brief asks for 6–12.
- Frame rate measured only in the cloud container (software WebGL). Real-GPU numbers at the five sizes: task 5.1.
- Stage 4 (look, sound, gestures, replay hints, carved sayings) not started, as planned.
Known bugs: all six fixed in the next section.

## Bug fixes after 3.3 (test: t40-fixes)
- The baker and the keeper are solid. The baker stands at the west corner behind the cart, so the east part of the cart's lee
  stays free for Tam. If the walking keeper steps into Tam, Tam can always walk out.
- Knock-back follows the path Tam walked since he left shelter (in reverse), so it never crosses walls.
  If the last shelter was the cart's lee and the cart has since parked, Tam goes back to the last spot where he stood sheltered.
- Walking head-on into something small (a post), Tam steps sideways toward the nearer side that is clear within 0.6 m,
  then carries on. Against a long wall he still just stops.
- Camera zones have a 0.3 m band: standing on the alley/river line no longer flips the camera.
- The keeper only answers a signal given from the river side (river path, plaza, bridge, east bank), not from the village.
- A resolution change is queued and applied right before the next render, so a cleared canvas is never shown.

## Space hint (assumption)
- The first time Tam comes within 7 m of the keeper, a small label "Space · signal" floats over the keeper.
  It goes away when Space is pressed or after 8 s, and never comes back.

## Stretching the chapter from ~3 to 6–8 minutes (proposals only, not built — please choose)
All use what already exists: walking, shelters, gusts, Enter, the signal.
1. Longer lane and alley: double their length with one more crate and one more gust in each. +1 min.
2. A second stuck neighbour in the village (same plank-under-wheel help, different place, e.g. a wheelbarrow), on the way. +1 min.
3. Slower, more readable gust cycle on the bridge (e.g. lull 6 → 5 s, so every segment needs a stop). +0.5–1 min.
4. Lantern errand: the lantern has to be lit first from a fire in the bakery doorway after the cart is moved (walk + Enter). +0.5 min.
5. A calm opening walk: start Tam further from the river (a short street before the yard), with the dark window in view. +0.5 min.
6. Finale in three hops instead of two: the keeper also stops at the west niche (needs the rail to have that stop — the rail is
   fixed at three points by CLAUDE.md, so this one needs your OK). +0.5 min.
Simplest set to reach ~6 min: 1 + 2 + 5. With 3 and 4 as well: ~7–8 min.

## 4.1 Look (test: t42-color; screenshots: tests/views.cjs)
- Every world object has a toon material with two colours: a grey "sad" one and a warm "fixed" one (list in src/look.js,
  mapped from art/REFERENCE.md onto the CLAUDE.md palettes). Three-step flat toon shading, bevelled boxes, roof caps.
- Colour returns over 3 s, starting the moment the keeper crosses the house door. Sky and fog warm up with it.
- Blob shadows under Tam, the keeper, the baker and the cart. Fog only touches the far (top) edge of the view.
- Assumptions: village block tops alternate warm roofs and green garden tops (one in three is a roof), so the
  fixed village isn't one colour. Light things (lit window, lantern flame, signal rings, guide beam) stay warm in both states.

## 4.2 Sound (test: t43-sound, and the full run played muted: MUTED=1 node tests/t33-full.cjs)
- Everything is generated with Web Audio, no sound files: wind (filtered noise whose loudness and pitch follow the gust),
  the signal taps, the baker's hum, and the closing tune in three layers (tune, low roots, a soft harmony on the second phrase).
- Assumption: M toggles mute (the brief names no key). A small corner label shows "M · sound on/off".
- Sound starts on the first key press (browsers allow audio only after a gesture).
- Every sound has a visual twin (gust cues, light rings, raised hands), so the game reads the same muted.

## 4.3 Anticipation (test: t44-anticipation)
- Tam leans in and dips for 0.5 s before every Enter action takes effect (take, place, hang, grab, let go).
- Signal: Tam raises the lantern 0.5 s before the first beat. The keeper's hand goes up 0.5 s before his own taps.
- The keeper leans toward the door for 0.5 s before he walks. The baker braces against the cart before each push
  (0.8 s the first time, 0.5 s after every gust).
- Assumption: to keep "signal at the start of a lull → keeper reaches the door before the next gust" true with the added
  1 s of gestures, the keeper walks a little faster (4.4 m/s instead of 3.6).

## 4.4 Replay hints (test: t45-replay, two full keyboard runs)
- Opening: before the lantern is taken, the keeper taps the signal every 8.5 s, quietly, and his light rings show far
  across the river (the opening camera sees the whole map).
- Two hidden details answer a signal given within 6 m: a small bird on a lane roof flies off; a dark lane window lights up.
- The baker joins the closing tune (his hum, twice) only if Tam signalled him during the chapter.
  Assumption: "if helped" = if Tam signalled him, since freeing the cart is needed to pass and so always happens.
- If Tam was never blown back on the bridge, a small "clean crossing" card shows 3 s into the tune, for 6 s.

## 4.5 Sayings (test: t46-sayings)
- Three short sayings carved into bridge stones: "Look twice, then help." (west niche floor), "Hold steady for someone."
  (east niche floor), "A light is for sharing." (a flat stone at the east end of the bridge). Universal wording, no sources.
- They are carved flat so the high camera sees them; the letters warm up with the rest of the world.
- Assumption: from the bridge camera the carving is too small to read (a niche is ~110 px wide at 1080p), so while Tam
  stands on a stone its words also show larger just above it. Tam waits in the niches anyway, so they get read.

## [opus]
### PR #5 timing fixes (4 Dec 2026)
- Gameplay bug: an anticipation (Tam's reach, the signal raise, the keeper's taps, the baker's brace) counted the frame it
  started in, whose time had passed before the key was read. So it lasted 0.5 s minus one frame: about 0.40 s at 10 fps.
  Now it counts from the next frame and always lasts at least 0.5 s of game time (src/tam.js, src/signal.js, src/baker.js).
- Test timing: windows that were measured on the wall clock (some set before 4.3 added 0.5 s) now wait on game time or on
  game state (tests/bot.cjs `waitGame`, `settle`; t13, t15, t21, t23, t40, t44, t45). Game time runs behind the wall clock
  when frames take over 0.1 s, so the old fixed waits missed the baker's hand and hum, the keeper's hand, the plank step
  and the first far tap on slow machines.
- t44 now also checks each gesture from the frame it actually starts, which is what caught the bug above.
- t43-sound listed dist/ with the Unix `find` command, which on Windows runs FIND.EXE instead. It now walks dist/ with Node's
  fs.readdirSync (recursive, any OS). Same assertion (no .mp3/.ogg/.wav/.m4a/.aac/.flac, any case), plus a check that the
  listing really found dist/index.html, so an empty list can't pass by accident.
### Stage 4 geometry optimisation (src/world.js `box()`, per the owner's PR #5 comment of 4 Dec)
- Small rounded boxes: bevel with 1 segment instead of 2. Boxes with width and depth both >= 2 m (ground, river, village
  blocks and roofs, house, pavilion): plain BoxGeometry, no bevel.
- Visible change: the large blocks have straight instead of rounded edges. Small things (crate, cart, figures, niches, posts)
  look the same. Under 0.7% of pixels changed in every `tests/views.cjs` view. Needs the LOOK lane's visual approval.
- Measured in the cloud container. Renderer: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver),
  i.e. software rendering. Viewport 1920x1080, opening view, scale locked:
  | Case | Canvas | Triangles | Draw calls | fps (runs) |
  |---|---|---|---|---|
  | before, stress=10 | 672x378 | 18,336 | 142 | 51.4 / 56.6 / 52.6 |
  | after, stress=10 | 672x378 | 4,800 | 142 | 57.3 / 59.3 / 57.1 |
  | before, no stress | 1920x1080 | 18,174–18,334 | 139–141 | 14.6 / 15.1 |
  | after, no stress | 1920x1080 | 4,798 | 141 | 18.8 / 18.3 |
- t04-perf after the change, 3 runs: PASS each (with stress, auto resolution 35–39%, then 56.8–59.5 fps).
- Full resolution at 1080p stays far below 45 fps on SwiftShader. The 45 fps acceptance threshold is unchanged.
  No hardware GPU result: this container has none.

## [kimi]
K1 runs the test suite through Node and pins Playwright 1.65.2. The Windows build/browser smoke test passed on the isolated K1 branch. Earlier checks on a local Stage 4 preview passed 21/23, including the three t3 scenarios. The Windows sound check subsequently passed when tested with the sound fix from PR #5. Performance tracking is in status/kimi.md.

K2 adds `.github/workflows/test.yml` for pull requests to main and pushes to `opus/**`, `terra/**` and `kimi/**`.
It uses Ubuntu, Node 22, `npm ci`, `npx playwright install --with-deps chromium`, and the complete mandatory `npm test`.
Artifacts include `art/review/**`, existing `test-shots/**`, and Playwright output directories, uploaded even after a failure.
No test or performance threshold is skipped or weakened. `deploy.yml` is unchanged.

Known baseline on verified K1 head 70dec39 (coordinator's independent runs): Windows 17/18 files, with only t04
below 45 fps (38.9 after 15 s). Linux 16/18 files, with t04 and t23; both also reproduce on main f626af1 with the same
Chromium 158/SwiftShader (t04: 35.9 fps on K1, 32.1 on main). These are not attributed to the K1 runner or K2 workflow.

Read-only t23 diagnosis against main: `tests/t23-baker.cjs` is identical on main and K1. It samples the baker's arm for
only 2 seconds of wall time, then reads the recorded hum immediately. The baker answers from `signal.onDone`, after the
last signal beat ends at 1.15 seconds of game time. Main clamps every frame to `dt <= 0.1`; sufficiently slow SwiftShader
frames therefore advance game time more slowly than wall time, so the 2-second sample can finish before the answer starts.
Requested GAMEPLAY fix: wait for game-state conditions (the baker's hum count/answer and raised arm) instead of a fixed
wall-clock sampling window. Do not merely lengthen the timeout; that would retain the renderer-dependent race. K2 does not
edit this GAMEPLAY-owned test or any gameplay/performance code.

Local isolated K2 checks on 4 Dec 2026: YAML parse passed; clean `npm ci` installed 19 packages; Chromium installation
succeeded; `npm test -- t01` passed 1/1.

K2 Actions run 47343263134 on commit 36d1485 completed on 4 Dec 2026: the mandatory suite passed 15/18 files and returned
non-zero for t04, t22 and t23. The `browser-test-artifacts` upload succeeded. The t22 waitForFunction timeout was separately
reproduced on both main and K2 under comparable software-rendered stress; it is a renderer-sensitive timing race, not a K2
workflow change. No check was disabled or retried.

On 6 Dec 2026 K2 merged verified remote K1 head e4646f3, which includes Stage 4. Coordinator results on K1: cloud 23/23;
Windows 22/23 with an intermittent t22 shelter timing assertion under separate investigation. The merged K2 checkout passed
its local Windows `npm test` 23/23, including t04, t22 and t23. Both the Opus and Kimi NOTES sections are preserved. The PR
diff against K1 remains limited to the workflow and Kimi notes/status; a new Linux workflow run is pending.
