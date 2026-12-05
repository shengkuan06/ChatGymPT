# Elderly Exercise Coach: Task List

Source of truth: `SPEC.md` (with `PRD.md` for scope). Types and cross-owner signatures: `docs/CONTRACT.md` (lead).
Final commit Mon 7 Dec before midnight (SPEC says "Sun", but 7 Dec 2026 is a Monday). Submit 8 Dec 12:00, no new commits.

**Legend.** `- [ ]` = lead ticks it when qa reports PASS. **[SAFETY]** = safety-critical: logic writes the SPEC §14 table tests FIRST (red), then the code, and qa confirms every listed case passes. Every task is about 30 min.
**Owners.** `logic` · `ui` · `qa` (writes only `docs/qa/`) · `HUMAN` (the real person, no code). Each file has exactly one owner. ui only *imports* logic modules and uses mock data matching `docs/CONTRACT.md` until the logic task it depends on is PASS.
**Priority.** Must F1–F8 before Should F9 (fall) and F10 (APK). Could F11–F13 only when everything else is PASS. v1 language is **English only** (`en`): the elder's main language is English (T-2 done). Ignore any `<L>`-only work below.
**Days.** SPEC §16 gives weekdays that don't match 2026 dates, so days are named by date. Day A = 5 Dec (SPEC Thu night + Fri scope, start now). Day B = 6 Dec (SPEC Sat scope). Day C = 7 Dec (SPEC Sun scope).
**Fixes.** Issues found in elder sessions become new tasks (next free ID), added by lead.

---

## Day A: 5 Dec (SPEC Thu night + Fri scope, do now)

- [x] **T-0** Scaffold. Owner: logic. Files: `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*.json`, `vercel.json`, `.env.example`, `.gitignore`, `src/types.ts` (CONTRACT §1, logic), plus the scaffold's first `index.html`, `src/main.tsx` and `src/App.tsx` (ui owns these three after this commit). Deps: none. SPEC §2, §13, §17.
  Done when: Vite + React + TS + Vitest are installed with exact pinned versions, including `@mediapipe/tasks-vision`. `npm ci && npm run build && npm test` exit 0 (one placeholder test). `.env.example` lists `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `TELEGRAM_BOT_TOKEN` and `VITE_TELEGRAM_BOT_USERNAME` with no values. `.env` is git-ignored. The work is committed, and logic has messaged ui.
- [ ] **T-1** Keys and accounts. Owner: HUMAN. Deps: none. SPEC §17.
  Done when: a Gemini API key, a Telegram bot token and username (from @BotFather), and a Vercel login are ready. Keep them off chat and out of git.
- [x] **T-2** Confirm the elder's facts (language = English; device details still pending). Owner: HUMAN. Deps: none. PRD §11.
  Done when: lead has the elder's main language `<L>`, the device model and Chrome version, and confirmation that they can sit unaided.
- [x] **T-3** Geometry helpers. Owner: logic. Files: `src/pose/geometry.ts`, `src/pose/geometry.test.ts`. Deps: T-0. SPEC §5, §8.1, §8.3, §14.
  Done when: `npm test` passes known-triangle tests for the angle at a joint (°), distance, midpoint, `torso` length (mid-shoulder to mid-hip), torso angle from vertical, and `visible(landmarks, indices)` with `visibility ≥ 0.5`.
- [x] **T-4** EMA smoothing. Owner: logic. Files: `src/pose/smooth.ts`, `src/pose/smooth.test.ts`. Deps: T-0. SPEC §8.1.
  Done when: tests show `s = 0.4·new + 0.6·prev` per coordinate, the first frame passes through unchanged, and `reset()` after the person is lost starts fresh.
- [x] **T-5** Camera and PoseLandmarker. Owner: ui. Files: `src/pose/camera.ts`, `src/pose/landmarker.ts`. Deps: T-0. SPEC §2, §8.1.
  Done when: the front camera opens at 640×480, and the lite model runs in `VIDEO` mode on the GPU delegate at ~15 fps (slow frames are skipped). `npm run build` passes. With the camera denied, the app shows a message instead of crashing (qa takes a Playwright screenshot).
- [x] **T-6** Stick figure and FPS readout. Owner: ui. Files: `src/session/PoseView.tsx`. Deps: T-3, T-4, T-5. SPEC §8.1.
  Done when: smoothed landmarks are drawn as a stick figure on a canvas over the mirrored video, and an fps number is visible in dev builds only.
- [x] **T-7** Dev-only landmark recorder. Owner: ui. Files: `src/session/LandmarkRecorder.tsx`. Deps: T-6. SPEC §14.
  Done when: in `npm run dev`, a button downloads the session's landmark JSON (no images). The button is absent from `npm run build` output (qa greps `dist/`).
- [ ] **T-8** Measure FPS on the elder's device. Owner: HUMAN. Deps: T-6, deployed or LAN URL. SPEC §15 F4, PRD §10.
  Done when: the fps on the elder's tablet is written down (target ≥ 12) and sent to lead.
- [x] **T-9** Exercise library data. Owner: logic. Files: `src/exercises/library.ts`, `src/exercises/library.test.ts`. Deps: T-0. SPEC §5, §7.1.
  Done when: the 7 entries match the SPEC §5 table (id, name, position, stresses, rest/count/target, L1/L2/L3 reps, `repsRange`, `secondsPerRep`, required landmark indices, alternating flag). A test asserts every threshold against the table.
- [x] **T-10** Per-frame metrics and baseline. Owner: logic. Files: `src/exercises/metrics.ts`, `src/exercises/tracker.ts`, `src/exercises/metrics.test.ts`, `src/exercises/tracker.test.ts`. Deps: T-3, T-9, T-11. SPEC §5.
  Done when: synthetic landmark tests cover each metric formula in §5 (y points down, values divided by torso), per-leg values for the alternating exercises, and the baseline as the median over the first 1.5s. `createTracker(def)` (CONTRACT §6.2) adds the visibility gate (`notVisibleMs`) and one rep counter per leg for alternating exercises.
- [x] **T-11** **[SAFETY]** Rep counter. Owner: logic. Files: `src/exercises/repCounter.ts`, `src/exercises/repCounter.test.ts`. Deps: T-9. SPEC §8.2, §14.
  Done when: the §14 tests are written FIRST: clean reps count, jitter around the threshold never double-counts, and partial reps (peak < count) don't count. Then the pure state machine passes them: REST→ACTIVE at `count`, ACTIVE→REST at `rest` emits `RepEvent{peak,durationMs}`, one counter per leg for alternating exercises, manual reps tracked separately, and "done" fires at the plan's reps or after 2× expected time. qa confirms every case passes.
- [x] **T-12** Cue engine. Owner: logic. Files: `src/exercises/cues.ts`, `src/exercises/cues.test.ts`. Deps: T-3, T-11. SPEC §8.3, §8.1, §14.
  Done when: tests show at most 1 cue per 5s cooldown, and priority safety (not visible for 2s) > form (lean > 20°) > range (peak < target) > tempo (< 1000 ms) > praise (every 3rd good rep). Range and tempo cues carry a praise prefix. Output is cue IDs only; the text lives in ui's i18n.
- [x] **T-13** i18n strings. Owner: ui. Files: `src/i18n/en.json`, `src/i18n/<L>.json`, `src/i18n/index.ts`. Deps: T-0, T-2 (mock cue IDs from CONTRACT until T-12). SPEC §4, §8.3, §12.
  Done when: every cue ID, onboarding question and the disclaimer has `en` and `<L>` text. A missing key falls back to `en` (a build-time check or a console error in dev).
- [x] **T-14** Voice output. Owner: ui. Files: `src/session/voice.ts`. Deps: T-13. SPEC §2, §8.3.
  Done when: `speak(cueId, lang)` uses `speechSynthesis` when a voice for `lang` exists, and otherwise plays `/audio/<lang>/<cueId>.mp3`. The onboarding question read-aloud uses it too.
- [x] **T-15** Local store `eec.v1`. Owner: ui. Files: `src/onboarding/store.ts`. Deps: T-0. SPEC §3.
  Done when: Profile, Routine and SessionLog[] are saved to and read from `localStorage['eec.v1']` with CONTRACT types, and data survives a reload (qa checks in Playwright).
- [x] **T-16** **[SAFETY]** Safety filter. Owner: logic. Files: `src/safety/filter.ts`, `src/safety/filter.test.ts`. Deps: T-9. SPEC §6, §14, §15 F2.
  Done when: the §14 table tests are written FIRST: knee pain removes `knee_extension` and `sit_to_stand`; screening "yes" without clearance gives gentle seated only {breathing, arm_raise, side_raise, bicep_curl} at level 1; a fall in the past 12 months gives seated only; `breathing` is always allowed; the level table covers every activity × ageBand. Fewer than 2 non-breathing exercises sets the "kept very gentle" flag. qa confirms every case passes.
- [x] **T-17** **[SAFETY]** Session length. Owner: logic. Files: `src/safety/sessionLength.ts`, `src/safety/sessionLength.test.ts`, `src/plan/duration.ts`, `src/plan/duration.test.ts`. Deps: T-9, T-16. SPEC §6.1, §14.
  Done when: the §14 table tests are written FIRST: usual 20–30 + 80+ → 10 (capped); usual 30+ + screening yes → 5; 0 days a week + usual 30+ → 5; options never exceed the cap; usual `none`/`<10` forces level 1. Then `estimateSeconds(items)` in `src/plan/duration.ts` = 60 + Σ(reps × secondsPerRep + 20) + 60 is tested. qa confirms every case passes.
- [x] **T-18** Default plan. Owner: logic. Files: `src/plan/defaultPlan.ts`, `src/plan/defaultPlan.test.ts`. Deps: T-16, T-17. SPEC §7.3, §6.
  Done when: tests show breathing → upper body → lower body → breathing, drawn only from `allowed`, with reps at the level's value, never over `sessionMinutes` + 1 min. (Lead, 5 Dec: the 6-exercise library can't fill 10/15 min without duplicates, so after trimming, reps rise step by step toward `repsRange` max while still within the cap. Screens show the real estimate, and a shorter plan is the safe direction.) The message comes from a fixed `en`/`<L>` template, and the gentle message is used when fewer than 2 non-breathing exercises are allowed.
- [x] **T-19** Onboarding shell + screens 1–7c. Owner: ui. Files: `src/onboarding/Onboarding.tsx`, `src/onboarding/screens/*` (screens 1–7c), `src/styles.css`. Deps: T-13, T-14, T-15. SPEC §4.
  Done when: there is one question per screen, tap targets are ≥ 64px, progress dots and a back button work, and each question is read aloud. Screen 2 shows only the v1 languages. 7b and 7c are skipped when 7 = 0. qa takes Playwright screenshots of each screen.
- [x] **T-20** Onboarding screens 8–12. Owner: ui. Files: `src/onboarding/screens/*` (8, 9, 9b, 10, 11, 12). Deps: T-19, T-17. SPEC §4, §6.1, §12.
  Done when: screen 9 shows the disclaimer, and 9b appears only when a screening answer is "yes". Screen 11 pre-selects `min(suggested, cap)` and hides options above the cap (from `sessionLength`). Screen 12 saves name, relationship and phone. qa checks the 80+ / screening-yes paths in Playwright.
- [x] **T-21** Onboarding screens 14–16 + home. Owner: ui. Files: `src/onboarding/screens/*` (14, 15, 16), `src/onboarding/Home.tsx`, `src/App.tsx`. Deps: T-20, T-6, T-16, T-18. SPEC §4, §11, §12.
  Done when: there is a consent screen, and camera setup shows a green check when all key points are visible. Screen 16 shows the routine built by `filter` → `defaultPlan` with `{name}` filled in on the device. Home shows one big Start button, "Today's exercise ✓ / not yet" and the footer disclaimer. A reload goes straight to home (F1 persistence).
- [x] **T-22** Session runner. Owner: ui. Files: `src/session/SessionScreen.tsx`, `src/session/ExerciseStep.tsx`. Deps: T-6, T-10, T-11, T-12, T-14, T-15. SPEC §6.2 (PRD), §8.1–§8.3, §5.
  Done when: the routine plays in order. The demo video is on one side and the camera with the stick figure on the other. The rep counter and cues run, and counting pauses when landmarks are not visible. The "I did it" button adds `manualReps`. Breathing is a 60s timer. A 1.5s "sit still" baseline runs before each exercise. A "Let's move on" timeout applies. "Well done!" appears at the end, and a SessionLog `completed` is saved.
- [x] **T-23** Stop / I feel pain. Owner: ui. Files: `src/session/Controls.tsx`. Deps: T-22. SPEC §8.4, §15 F6.
  Done when: the button is always visible during a session. A tap stops the camera and speech immediately, logs `stopped_pain`, and shows "Rest. If pain continues, please see a doctor." No alert is sent.
- [ ] **T-24** Record demo videos (+ cue audio if the tablet has no `<L>` voice). Owner: HUMAN. Deps: T-9, T-13. SPEC §5, §2.
  Done when: 6 mirrored 10–15s loops (`<id>.mp4`) are handed to ui, plus `<cueId>.mp3` files for `<L>` if needed.
- [ ] **T-25** Add media assets. Owner: ui. Files: `public/videos/*.mp4`, `public/audio/<L>/*.mp3`. Deps: T-24, T-22.
  Done when: every library exercise except breathing plays its video in the session, and the files total < 20 MB.
- [x] **T-26** First Vercel deploy. Owner: HUMAN. Deps: T-0, T-21, T-22, T-1. SPEC §16.
  Done when: `vercel` is logged in and deployed, the public URL loads the app, and the URL is sent to lead and qa.
- [x] **T-27** Day A verification. Owner: qa. Files: `docs/qa/day-a.md`. Deps: T-3…T-23, T-26.
  Done when: the report holds `npm test` output, Playwright screenshots of onboarding → home on the live URL, the F1 reload check, and PASS/FAIL per task. Camera checks are marked HUMAN.
- [ ] **T-28** Elder session #1 + accuracy. Owner: HUMAN. Deps: T-26, T-25. SPEC §15 F1, F4; §5 (knee_extension).
  Done when: the elder completes a session on the live link. Onboarding time is noted (< 5 min), and app vs manual count is noted for 20 reps per exercise. The decision to keep or drop `knee_extension` (≥ 80%) is sent to lead, and the landmark JSON is saved via T-7.

## Day B: 6 Dec (SPEC Sat scope). Must F3, F7, F8 first, then Should F9

- [x] **T-29** `POST /api/plan`. Owner: logic. Files: `api/plan.ts`, `api/plan.test.ts`. Deps: T-9. SPEC §7.1, §12, §17.
  Done when: tests with a mocked fetch show the body shape is validated (400 otherwise, and `name`/phone/contact fields are rejected). The call goes to `${LLM_BASE_URL}/chat/completions` asking for JSON, with an 8s timeout. A 429, timeout, missing env vars or bad JSON return `{error}`. No secret appears in the response.
- [x] **T-30** **[SAFETY]** Plan validator. Owner: logic. Files: `src/plan/validate.ts`, `src/plan/validate.test.ts`. Deps: T-16, T-17. SPEC §7.2, §14.
  Done when: the §14 tests are written FIRST and reject an unknown id, out-of-range reps, too many items (> 7) and a URL in the message. Also rejected: < 3 items, duplicates other than breathing at start and end, an estimated duration > sessionMinutes + 2, and a message > 200 chars. qa confirms every case passes.
- [x] **T-31** Plan client. Owner: logic. Files: `src/plan/client.ts`, `src/plan/client.test.ts`. Deps: T-29, T-30, T-18. SPEC §7, §15 F3.
  Done when: tests show the request holds only the §7.1 profile fields (no name, phone or contact). AI output goes through `validate`. Any failure, or no answer within 10s, returns the default plan with `source: 'default'`.
- [x] **T-32** Use the plan client in onboarding. Owner: ui. Files: `src/onboarding/screens/*` (16), `src/onboarding/Home.tsx`. Deps: T-31, T-21. SPEC §6.1 (PRD), §15 F3.
  Done when: screen 16 shows a loading state, then "{name}'s plan: N exercises, M minutes". With the LLM env vars unset, qa sees a valid default routine within 10s.
- [x] **T-33** `POST /api/telegram/link`. Owner: logic. Files: `api/telegram/link.ts`, `api/telegram/link.test.ts`. Deps: T-0. SPEC §9.1.
  Done when: tests with a mocked Bot API show it finds `/start <token>` in `getUpdates`, sends "Connected ✅ …{name}…" with a sanitised name (≤ 30 chars, no markup), and returns `{chatId}`. With no match it returns `{pending:true}`, and bad input returns 400.
- [x] **T-34** **[SAFETY]** `POST /api/notify` templates. Owner: logic. Files: `api/notify.ts`, `api/notify.test.ts`. Deps: T-0, T-2. SPEC §9.2.
  Done when: tests are written FIRST. Each of the 6 types (including `test`, CONTRACT §8.3) renders its fixed `en` and `<L>` template, and no client free text reaches Telegram. `name` is trimmed to 30 chars and stripped of markup. A non-integer `chatId`, unknown type or unknown lang returns 400. The 11th message per chatId per hour is refused. qa confirms every case passes.
- [x] **T-35** Notify client + QR dependency. Owner: logic. Files: `src/notify/telegram.ts`, `src/notify/telegram.test.ts`, `package.json`, `package-lock.json`. Deps: T-33, T-34. SPEC §9.1, §9.2.
  Done when: `newLinkToken()` returns `crypto.randomUUID()`, `telegramDeepLink(token)` builds the `t.me/<VITE_TELEGRAM_BOT_USERNAME>?start=<token>` URL, `waitForLink()` polls every 3s for up to 2 min, and `sendNotify(req)` resolves true/false without throwing (CONTRACT §7). Tests use fake timers. A pinned QR library is added for ui.
- [ ] **T-36** Bot + env vars on Vercel. Owner: HUMAN. Deps: T-1, T-29, T-33, T-34. SPEC §17.
  Done when: all 5 env vars are set in Vercel, the app is redeployed, and `/api/plan` returns a routine on the live URL (qa checks).
- [x] **T-37** Screen 13 Telegram link + Settings. Owner: ui. Files: `src/onboarding/screens/*` (13), `src/onboarding/Settings.tsx`. Deps: T-35. SPEC §4, §9.1.
  Done when: a QR code and an "Open Telegram" button appear, with a waiting state and a Skip option. On success `telegramChatId` is saved. Settings can connect it later. qa checks with the API mocked.
- [x] **T-38** Session summary + I need help. Owner: ui. Files: `src/session/SessionScreen.tsx`, `src/session/Controls.tsx`. Deps: T-35, T-23. SPEC §8.4, §9.2, §15 F7, F8.
  Done when: completing a session sends `session_done` (exercise count and minutes). "I need help" is always visible, sends `help` immediately, logs `help`, and shows the contact with a `tel:` button. When not linked, the screens still work and `alertNotSent: true` is logged.
- [x] **T-39** Day B Must verification. Owner: qa. Files: `docs/qa/day-b.md`. Deps: T-29…T-38.
  Done when: the report has evidence for F3 (env unset → default plan ≤ 10s), F5 (cue tests), F6 and F8 (Playwright with mocked notify), F7, and a network capture showing `/api/plan` carries no name or phone.
- [ ] **T-40** Elder session #2 + Telegram check. Owner: HUMAN. Deps: T-36, T-37, T-38. SPEC §15 F7, F8.
  Done when: the family links Telegram, the elder completes the session, and the summary arrives. A test "I need help" arrives within 10s. A native speaker checks the `<L>` cue and template text.
- [x] **T-41** **[SAFETY]** Fall detector. Owner: logic. Files: `src/fall/detector.ts`, `src/fall/detector.test.ts`. Deps: T-3, T-4. SPEC §10, §14.
  Done when: the §14 synthetic-trajectory tests are written FIRST: a real fall triggers; a fast sit-down does not (~0.6 torso drop, upright); bending to pick something up does not; walking out of frame normally does not. The pure detector implements C1, C2 or person lost, and C3 (or still missing for 10s), with baseline and torsoRef taken from the 3s before the drop. qa confirms every case passes.
- [x] **T-42** **[SAFETY]** Fall alert timeline. Owner: logic. Files: `src/fall/alertTimeline.ts`, `src/fall/alertTimeline.test.ts`. Deps: T-41. SPEC §10 (table).
  Done when: fake-clock tests are written FIRST: I'm OK before 30s sends nothing; no response at 30s sends `fall_possible`; I'm OK between 30s and 3 min sends `fall_ok` and logs `fall_false_alarm`; no response at 3 min sends `fall_no_response` and logs `fall_alert`; when not linked, no send and `alertNotSent`. qa confirms every case passes.
- [x] **T-43** "Are you okay?" screen. Owner: ui. Files: `src/session/FallCheck.tsx`, `src/session/SessionScreen.tsx`. Deps: T-41, T-42, T-38. SPEC §10, §15 F9.
  Done when: the detector runs during and between exercises. On a trigger the session pauses and a full-screen huge I'm OK button appears, with the voice asking every 5s for up to 3 min. After 30s it shows "We've let {contact} know" and a `tel:` button. qa checks with a stubbed trigger in dev and time sped up.
- [ ] **T-44** Staged falls. Owner: HUMAN. Deps: T-43, T-7. SPEC §10, §15 F9.
  Done when: a **team member only** (never the elder) does staged mat falls, fast sit-downs and bends. The results are noted, and landmark JSON for each is saved.
- [ ] **T-45** Replay recorded landmarks. Owner: logic. Files: `src/fall/fixtures/*.json`, `src/fall/replay.test.ts`. Deps: T-44, T-28. SPEC §14.
  Done when: recorded falls trigger and recorded sit-downs, bends and the elder's T-28 session do not, in `npm test`.
- [x] **T-46** F9 verification. Owner: qa. Files: `docs/qa/f9-fall.md`. Deps: T-41…T-45. (report written; F9 NOT DETERMINED until T-44/T-45 human runs)
  Done when: the report holds test output, screenshots of the stubbed trigger flow, and the T-44 human results, with PASS/FAIL against F9.

## Day C: 7 Dec (SPEC Sun scope). Should F10, then wrap-up

- [x] **T-47** Capacitor config. Owner: logic. Files: `package.json`, `package-lock.json`, `capacitor.config.ts`. Deps: T-0. SPEC §2, §11.
  Done when: pinned `@capacitor/core`, `@capacitor/android`, `@capacitor/cli` and `@capacitor/local-notifications` are added, `capacitor.config.ts` points at `dist`, and `npm run build` still passes.
- [x] **T-48** Android project + daily reminder. Owner: ui. Files: `android/`, `src/onboarding/reminders.ts`. Deps: T-47, T-15. SPEC §11, §15 F10.
  Done when: `npx cap add android && npx cap sync` succeed, and camera permission is in the manifest. Saving the profile reschedules a daily notification at `schedule.time` on `schedule.days`. On the web this does nothing.
- [ ] **T-49** APK on the device. Owner: HUMAN. Deps: T-48. SPEC §15 F10.
  Done when: the APK installs on the elder's device, the camera works in a session, and the reminder fires at the set time.
- [ ] **T-50** README. Owner: logic. Files: `README.md`. Deps: T-36. SPEC §16.
  Done when: it covers what the app is, the live URL, how to run it (`npm ci`, `npm run dev`, `npm test`), the env var names, and the privacy note (SPEC §12).
- [x] **T-51** Acceptance check F1–F10. Owner: qa. Files: `docs/qa/acceptance.md`. Deps: all tasks above. (first pass 5 Dec: no code FAIL; F1, F4, F7-F10 HUMAN-PENDING)
  Done when: each SPEC §15 criterion is PASS, FAIL or HUMAN-PENDING with linked evidence. Nothing untested is marked PASS.
- [ ] **T-52** Elder session #3 + proof + demo. Owner: HUMAN. Deps: T-51. PRD §8, SPEC §16.
  Done when: there have been ≥ 3 elder sessions on separate days. A photo, a quote and a Telegram screenshot are collected (phone number and chat details blurred). The 2-min demo video is recorded. The final commit is made before midnight on 7 Dec.

## Only if everything else PASS (Could)

- [ ] **T-53** F11 Weekly streak screen. Owner: ui. Files: `src/onboarding/Streak.tsx`. Deps: T-15. PRD §7.
  Done when: home links to a screen showing the days exercised this week from `sessions`.
- [ ] **T-54** F13 More languages. Owner: ui (`src/i18n/*.json`) + logic (`api/notify.ts` templates), as two separate commits. Deps: T-13, T-34. PRD §7.
  Done when: the extra languages have full keys and templates, and a native speaker has checked them (HUMAN).
- F12 Telegram daily reminder: **not planned**. It needs server storage and cron, which v1 rules out (SPEC §11, PRD §4).
- SPEC §6.1 progression prompt ("Ready for +2 reps?"): not in the PRD, so it is held here and not planned unless lead adds it.

## Review follow-ups (5 Dec security review; no CRITICAL/HIGH). Do after F9 is PASS
- [x] **T-55** Signed notify links (MEDIUM: anyone who guesses a chatId can send fake alerts). Owner: logic (api/, src/notify) then ui (store the secret). `/api/telegram/link` also returns `linkSig = HMAC-SHA256(chatId, TELEGRAM_BOT_TOKEN)`, and `/api/notify` requires a matching `sig`, otherwise 403. Needs a CONTRACT §7/§8 change from lead first. Done when the tests cover a valid sig, a wrong sig and a missing sig, and qa confirms.
- [x] **T-56** Hardening (LOW). Owner: logic. sanitizeName strips `@`, zero-width and bidi characters and applies NFKC before the URL test. `vercel.json` sets security headers (full CSP incl. `object-src 'none'`, `base-uri 'self'`, frame-ancestors, X-Content-Type-Options). Done when tests pass and qa sees the headers on the live URL.
- Not planned for v1: shared-storage rate limits and an IP limit on `/api/plan` (needs KV; the free-tier Gemini key caps the cost).
- [x] **T-57** Session honesty fixes (code review, MEDIUM, do now). Owner: ui. Files: `src/session/ExerciseStep.tsx`, `src/session/SessionScreen.tsx`, `src/session/runner.ts` (+test). (a) Pause the step clock while `document.hidden`, so a locked screen doesn't time every step out. (b) Send `session_done` and log `completed` only if total reps + manualReps > 0; otherwise log `stopped_user` and send nothing. (c) Pass `leanDeg` only when landmarks 11, 12, 23 and 24 are all `visible`, otherwise pass null (no false "sit up"). Done when unit tests cover (a)–(c) and qa confirms.
- [x] **T-58** `getUpdates` with `offset: -100` so linking still works when old updates pile up. Owner: logic. File: `api/telegram/link.ts` (+test). Fold it into T-56.

## Review follow-ups (5 Dec evening review of 963b857..HEAD; no CRITICAL/HIGH)
- [x] **F-7** Save the Telegram link the moment "Connected" shows (Settings, screen 13). Owner: ui.
- [x] **S-1** Pin CSP script-src/connect-src to the MediaPipe paths (vercel.json: logic; index.html: ui).
- [x] **S-2** `/api/telegram/link`: per-token limit, "Connected" sent at most once per token. Owner: logic.
- [x] **R-1** A fall in the finishTimer window double-counts that step after "I'm OK". Owner: ui (SessionScreen).
- [x] **R-2** Send `fall_ok` only if `fall_possible` was delivered. Owner: ui (FallCheck).
- [x] **R-3** [SAFETY, low] Detector: standing back up then leaving frame within 1 s can still trigger. Owner: logic.
- Noted, no action: full name in templates matches SPEC §9; signed links never expire / bot token as HMAC key (LOW); no exit after the 3-min fall alert (SPEC §10 says stay on the call button).
- [x] **F-8** Link limiter: add a global per-instance cap and prune expired entries (no full map copy per call). Owner: logic.
