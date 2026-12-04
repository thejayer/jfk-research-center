# Dealey Plaza render critic

In-frame geometry and view checks remain critic-owned in `tolerances.json`. Survey sightline checks (CE 884 table + CE 902 Z313) were added to `critic.mjs` for the survey-calibration GO and do not replace or weaken the in-frame checks. Existing P3s (zero-size/out-of-bounds picket boxes, `/98` denominator) are out of scope.

## Requirements

- A running server for the trajectory page, normally `JFK_DATA_SOURCE=mock npm run build && JFK_DATA_SOURCE=mock npm run start` (default base `http://localhost:3000`; override with `--base` or `PLAZA_CRITIC_BASE`).
- A Chromium build for `playwright-core`. Either install Playwright's Chromium (`npx playwright install chromium`) or point `EDGE_PATH` (or `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`) at a local Chrome/Edge/Chromium executable. WebGL runs headlessly through SwiftShader (`--use-angle=swiftshader --enable-unsafe-swiftshader`), so no GPU is needed.

## What it checks

- Page load waits for `domcontentloaded`, then for the canvas and for the `critic=1` hook to report the expected view with at least one render (scene ready). It does not wait for `networkidle`.
- Named object bounds (sniper-window bay, pedestal, stockade fence) against documented visual-estimate positions.
- Sightline checks: CE 884 rifle-window distance and depression for each transcribed Zapruder row, plus Z313 versus CE 902 (265.3 ft / 15°21′), including a live hook reading after selecting Z313. Passing those rows means the placement matches the Commission table, not that a shot occurred.
- Per view: eye placement, and direction checks on the camera's forward vector (for example, the Zapruder view must face east toward Elm).
- In-frame checks: named objects and Elm Street target points are projected to the canvas with the rendered camera matrices reported by the hook. Each must land inside the canvas and clear of DOM overlays (HUD cards, caption), whose rects are measured from the live page, and cover a minimum screen fraction. These checks do not test occlusion by scene geometry, so the screenshots still need a human look.
- Deep links, including the `pedestal` -> `zapruder` and `pergola` -> `knoll` aliases, unknown-value fallback, non-blank renders and console errors.

Outputs (`critic-results.json`, `fix-list.md`, canvas screenshots and `*-scene.png` shots that include the HUD) go to `artifacts/plaza-critic/` by default, which is gitignored. Positions and tolerances are documented visual estimates, not survey-calibrated values, and passing checks do not establish historical or forensic accuracy.
