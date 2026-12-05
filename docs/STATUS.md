# STATUS (lead) — 5 Dec 2026, end of session

All work is committed and pushed (GitHub `shengkuan06/ChatGymPT`, branch `master`). Live: https://ilmu-hackathon.vercel.app/
Tests: `npm test` = 565 passed; `npm run build` ok.

## Done (qa PASS, committed)
- Must F1–F8 code, F9 fall detection code (T-41/42/43 + fixes), F10 Android code (T-47/48 + F-4/F-5).
- Security follow-ups T-55..T-58, S-1, S-2, R-1..R-3, F-7, F-8, N-1. Evening code + security review: no CRITICAL/HIGH.
- T-26 Vercel deploy, T-27 live check PASS (LLM_MODEL = `gemini-3.5-flash-lite`; 2.5-flash-lite is retired for new keys).
- T-50 README (bot username still a placeholder). T-51 acceptance first pass: no code FAIL.
- APK built locally once (debug), synced with `CAP_SERVER_URL=https://ilmu-hackathon.vercel.app`. Not yet tested on a device.
- Stitch redesign: all 5 groups done (docs/redesign.md, docs/ui-gap.md, docs/qa/redesign/SUMMARY.md).

## Open — HUMAN
- T-36 Telegram bot + env vars (`TELEGRAM_BOT_TOKEN`, `VITE_TELEGRAM_BOT_USERNAME`, then redeploy). Blocks F7/F8 real delivery, T-56 live QR.
- T-49 install the APK on the tablet and test camera + reminder + AI plan.
- T-44/T-45 staged falls + recorded landmarks (F9 NOT DETERMINED until then).
- T-8 FPS on the tablet, T-24/T-25 demo videos, T-28/T-40/T-52 elder sessions + 2-min demo. Deadline Sun 7 Dec before midnight.

## Open — agents
- After T-36: qa live check of Telegram link + signed notify; logic fills bot username in README.
- After T-44/T-28: logic T-45 replay tests; qa F9 final.
- Could (only if all else PASS): T-53 streak, T-54 languages.

## Notes
- `android/gradle/gradle-daemon-jvm.properties` is deliberately NOT committed (Android Studio generated it, pins Java 25).
- Java 21 for Gradle is set in `%USERPROFILE%\.gradle\gradle.properties` (`org.gradle.java.installations.paths`).
- qa must not run `npm ci` or `git worktree remove --force` (it once emptied node_modules).
