# Day B "Must" verification (T-39)

qa, 2026-12-05 ~03:45 (+08:00). Each line maps one SPEC §15 criterion to its evidence under `docs/qa/evidence/`. Unless a row says otherwise, checks ran on the shared working tree (dev server :5173, React StrictMode, synthetic camera) with HTTP mocked at `window.fetch` or a fake `fetch`. **No live LLM and no real Telegram were used** (blocked on HUMAN H-1, H-2, H-3, T-36).

Per-task verdicts and details: `docs/qa/day-a.md` (it also holds the Day B task rows T-29 to T-38).

## Verdict per criterion

| Criterion | Verdict | Evidence | What was shown |
|---|---|---|---|
| **F3**: LLM env unset or API failing → valid default routine within 10 s | **PASS** (dev + node) | `T-32/browser-results.json`, `T-31/check.txt` | Browser, env unset (dev has no `/api`, 404 in 11 ms): screen 16 shows the default plan at once, with no knee exercises for knee pain. Node, `buildRoutine` → real `handlePlan`: 503 / 429 / non-JSON / network error / non-allowed AI id → `source:'default'`; hanging server → default at 8,003 ms; a fetch that ignores abort → default at 10,001 ms (the 10 s deadline). |
| **F3 privacy**: `/api/plan` carries no name or phone | **PASS** | `T-32/browser-results.json` (captured body), `T-31/check.txt`, `T-29/check.txt` | Captured browser POST body = `ageBand, mobility, painAreas, activityLevel, usualExercise, usualDuration, level, sessionMinutes, language` + `allowed` (library fields). 12,960 profiles: no name, phone, contact, relationship, chatId, schedule, screening or fall field in any body. Server rejects any extra profile key with 400 and no LLM call, and rebuilds `allowed` from its own library (a phone number smuggled in an exercise name never reaches the LLM). |
| **F5**: ≤ 1 spoken cue per 5 s; range cues begin with praise | **PASS** (unit + fuzz) | `T-12/check.txt`, `T-12/recheck.txt`, `T-13/check.txt` | Fuzz over 200 simulated minutes: 2,289 cues, smallest gap 5,016 ms. Every `range_*` and the slow-down cue start with "Good!" (en.json). sit_up no longer fires on sit_to_stand. Real speech on the tablet = HUMAN. |
| **F6**: Stop ends the session immediately | **PASS** | `T-23/browser-results.json`, `T-23/stopped-rest-message.png`, `T-5/regression-fix-recheck.json` | Within 50 ms of the tap: speech cancelled, camera track `ended`, "Rest. If pain continues, please see a doctor." Log `stopped_pain` with finished steps only; no request sent (re-checked under T-38 with Telegram linked: 0 `/api` requests). |
| **F8**: Help delivers a Telegram message within 10 s | **PASS for the app side; delivery UNTESTED** | `T-38/browser-results.json`, `T-38/help-sent.png`, `T-34/recheck.txt`, `T-35/check.txt` | Tap → `POST /api/notify {type:'help'}` within 30 ms; client aborts at 8 s (so it resolves within 10 s); server sends the exact SPEC §9.2 help text; help alerts have their own rate-limit bucket, so 10 summaries can't block them. 502 or not linked → the screen says to call, with a `tel:` button. **Not shown:** a real message arriving in Telegram in < 10 s (T-40 / H-11). |
| **F7**: Completing a session delivers the summary to the linked chat | **PASS for the app side; delivery UNTESTED** | `T-38/browser-results.json`, `T-34/recheck.txt`, `T-37/browser-results.json` | Linking saves `telegramChatId` (mocked link API). A finished session sends exactly one `session_done {chatId, exercises: non-breathing count, minutes}`; the server renders the SPEC text word for word. **Not shown:** the summary arriving in a real chat (T-40 / H-11). |

## Defects found on Day B and their status

| Task | Defect | Status |
|---|---|---|
| T-30 | Bare-domain URLs ("Visit evil.com today") passed the plan-message check | Fixed, re-checked PASS |
| T-34 | Names could distort alerts (`$'`, `{minutes}`, newlines); fall alerts could be rate-limited | Fixed (one-pass render, whitespace collapse, URL/phone names → "Your family member", separate alert bucket), re-checked PASS |
| T-35 | `t.me/undefined` deep link when `VITE_TELEGRAM_BOT_USERNAME` was unset | Fixed (null link → "Telegram isn't set up yet"), re-checked PASS |
| T-5 / T-22 | Camera stream left running; then the fix stopped the camera from starting in dev | Fixed, re-checked PASS |
| CSP | MediaPipe's own usage log went to `odml.pa.googleapis.com` | Blocked with a connect-src CSP; model + HMR unaffected |

Open nits (not blocking): the help log's missing finished steps is fixed and re-checked (`T-38/nit1-recheck.json`); `alertNotSent` on a failed linked send is fixed and re-checked (`T-38/nit2-recheck.json`); dev StrictMode fires duplicate first requests (plan, link poll).

## T-41 / T-42 / T-43 fall detector, alert timeline, "Are you okay?" screen ([SAFETY])

| Task | Verdict | Evidence | What was shown |
|---|---|---|---|
| T-41 Fall detector | **PASS** with 2 findings (F-1 medium, F-2 low) | `T-41/qa-fall.check.test.ts`, `T-41/qa-fall.out.txt` | 23 qa-written checks (own trajectories, torso 0.25, 15 fps, 5 fps), all green. SPEC §14 cases: real fall → trigger ~10 s after the drop; fast sit-down 0.6 torso → no; sit-down to floor upright 1.1 torso → no (C2); bend to pick up (lean 80°, hip fixed) → no; deep squat 0.7 torso back up in 3 s → no; walk out of frame with no drop → no; fall then lost 10 s → trigger; gets up within 6 s → no; 3 s slow lie-down → no; drop 0.9 torso → no, 1.1 → yes. |
| T-42 Alert timeline | **PASS** | same file | 0–30 s nothing; `fall_possible` once at 30 s; `fall_no_response` + `fall_alert` at 180 s; OK at 10 s / 29.75 s → nothing sent; OK at 31 s / 179 s → `fall_ok` + `fall_false_alarm`; OK at 181 s → nothing. |
| T-43 Fall screen | **PASS** with 1 finding (F-3 medium) | `T-43/init.js`, `T-43/glad.png`, `T-43/no-response-3min.png` | Browser, dev, `?fallspeed=30`, stubbed camera + fetch + speech. Full-screen "Are you okay?", I'm OK button 420×359 px. OK before 30 s → back on the exercise, 0 notify, no log. 30 s → exactly one `fall_possible {chatId, lang, name}`, "We've let Sarah know" + `tel:+60123456789`. OK after → `fall_ok`, log `fall_false_alarm`, "Glad you're okay". 3 min → `fall_no_response`, log `fall_alert`, "Help is being contacted" + call button, no OK button, voice stops. No chat linked → same screens, "We couldn't send a message. Please call Sarah now.", 0 requests, both logs `alertNotSent:true`. Real time (1×): voice at 0, 5, 10 … 30 s; `fall_possible` at 30.0 s. Production build has no "Simulate fall" and `fallspeed` is inert (returns 1 when DEV is false). |

Findings:
- **F-1 (medium, safety, T-41)**: one glitch frame back at standing height after the drop clears the pending fall, so no alert is ever sent (probe: `single-glitch-frame trigger = false`). The rule "hip back above baseline + 0.8 torso → not a fall" fires on a single frame. Suggest: require it for ≥ 1 s, or clear on a median.
- **F-2 (low, T-41)**: if landmarks vanish during the fall itself (no drop frames seen), C1 never holds and nothing triggers (`vanish-during-fall = null`). This follows SPEC C1 literally; flagging as a known gap for H-12.
- **F-3 (medium, T-43)**: with no Telegram linked, the 3-minute screen still says "Help is being contacted" although nothing was sent (SPEC §10 text, but untrue here). Suggest showing only the "couldn't send, call now" line in that case.
- Dev-only: the first question is spoken twice at t=0 (StrictMode); at 1× the cadence is 5 s.
- Not tested: a failed send (502) at 30 s, `fall_ok` after a failed `fall_possible`, a real camera or real person (H-12).

### Re-checks after fixes

| Item | Verdict | Evidence | What was shown |
|---|---|---|---|
| T-43 F-3 ("Help is being contacted" only when sent) | **PASS** | browser, `?fallspeed=30`, stubbed fetch/camera | Linked + send ok: "We've let Sarah know" + "Help is being contacted", calls `fall_possible`, `fall_no_response`. Linked + 502 on every send: only "We couldn't send a message. Please call Sarah now." + call button, no "contacted", log `fall_alert` `alertNotSent:true` (this also covers the previously untested failed-send case). Not linked: same "couldn't send" text, log `alertNotSent:true`. |
| T-47 Capacitor config | **PASS** | `capacitor.config.ts`, `npx cap config` | `appId com.elderlyexercisecoach.app`, `appName Elderly Exercise Coach`, `webDir dist`. Build ok, suite 490/490. Versions pinned exactly (core/android/cli 9.1.0, local-notifications 9.0.0). No key/secret/token patterns in config or package.json; only `.env.example` is tracked. Note: the npm audit "high" (tar, dev-only via @capacitor/cli) is logic's report; not re-run by qa. |
| T-41 F-1 (glitch frame) | **PASS** | `T-41/qa-fall.recheck.txt` | 28/28 qa checks. One glitch frame at +4 s, 0.5 s of glitch frames, and a glitch at +9.9 s: all still trigger. Genuinely up for 1.5 s (≥ 1 s) → cleared, no trigger. Low/high flicker with no 1 s run → still triggers. All earlier trajectories still behave. |
| T-48 Android project + reminder | **PASS with findings** (device = HUMAN T-49) | `T-48/qa-reminders.check.test.ts`, `.out.txt` | Review: `android/` has `CAMERA` permission + optional camera feature, `INTERNET`, the local-notifications plugin wired in `capacitor.settings.gradle`/`capacitor.build.gradle`, applicationId = namespace = `com.elderlyexercisecoach.app`. 3 qa checks: Sun=0..Sat=6 → Capacitor weekday 1..7, ids 100..106, hour/minute parsed; duplicate/out-of-range days dropped; bad time or no days → none; repeats weekly via `on`. `scheduleReminders` does nothing on the web, never throws, cancels its 7 ids first. Git: `git status --porcelain --untracked-files=all android` shows 53 files, none under `build/`, `.gradle/`, no `local.properties`, `*.apk`, `*.aab` or keystore; `git check-ignore` confirms build/, .gradle (via android/.gitignore), local.properties, `*.apk` and the synced `assets/public` are ignored. No secrets in `android/`. **Findings:** **F-4 (high for the APK):** `fetch('/api/notify' \| '/api/plan' \| '/api/telegram/link')` are relative, so inside the APK they hit the app's own origin; help/fall alerts, the plan call and Telegram linking cannot work there, and the CSP `connect-src 'self'` would also block an absolute Vercel URL. Needs an API base URL + CSP + server CORS. **F-5 (low):** if the notification permission is denied, nothing is scheduled and the user is not told; reminders are only scheduled when the profile is saved, not at app start. Not tested: a real device (T-49), the permission prompt, delivery time. |

## Not covered here (needs HUMAN or deploy)

- Live Gemini call and the Vercel function shape (`export default { fetch }`): T-36 live check.
- Real Telegram delivery time for help (< 10 s) and the summary: T-40 / H-11.
- Real camera, real reps, real speech on the elder's tablet: H-7, H-8, H-17.
