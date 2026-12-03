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
