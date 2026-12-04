# SHELL & QA status
Updated: 2026-12-04, Israel time
Current task: K1 - cross-platform test runner, ready for review.
Next: K2 - GitHub Actions.
Checks: npm test -- t01 passed on this branch on Windows. With the runner on the local Stage 4 preview, npm ci, Chromium install and the t01 and t3 filters passed. Full preview run: 21/23. The updated PR #5 sound check passed separately on Windows. The measured Windows headless renderer used SwiftShader and reached 27.5 fps in the stress test. Full-suite results on this isolated branch and CI remain to be verified.
