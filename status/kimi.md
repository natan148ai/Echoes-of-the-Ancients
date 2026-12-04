# SHELL & QA status
Updated: 2026-12-04 14:30 Israel time
Current task: K2 — mandatory GitHub Actions browser tests; workflow prepared locally, push/CI verification pending
Done: K1 implementation is on draft PR #7 at verified head 70dec39; not merged
Next: K2 workflow run, then K3 only after K2 is complete
Blocked: Coordinator baseline is Windows 17/18 (t04 only) and Linux 16/18 (t04 and t23); both Linux failures also reproduce on main f626af1, so mandatory K2 CI is expected to remain red until those baseline issues are fixed
Requests: GAMEPLAY (Opus): t23-baker.cjs samples for 2 seconds of wall time, but the answer occurs after 1.15 seconds of clamped game time; wait for baker hum/arm game-state conditions rather than using a fixed wall-time window on slow SwiftShader
Last test run: Isolated K2 clean npm ci and Chromium install passed; YAML parse passed; npm test -- t01 passed 1/1. Full suite and Linux workflow not run locally
