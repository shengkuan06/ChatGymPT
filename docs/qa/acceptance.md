# T-51 Acceptance check F1-F10 (SPEC §15)

Checked against HEAD `d0d38a8` plus logic's uncommitted F-8, on the running dev server (http://localhost:5173), 2026-12-05. Suite 543/543, `tsc` clean, `npm run build` ok.
Rule used: PASS only where evidence shows the criterion itself. Anything that needs the elder's device, a real camera, a real person, a real Telegram chat or the deployed URL is **HUMAN-PENDING**, even when its app side is proven. Nothing untested is marked PASS.

| # | Criterion | Verdict | Evidence | What is and is not shown |
|---|---|---|---|---|
| **F1** | Family completes onboarding in < 5 min on the elder's device; profile persists after reload | **HUMAN-PENDING** (H-10) | `T-19/*.png`, `T-20/*.png`, `T-21/home-after-reload-F1.png`, `T-51/regression-walk.json` | Shown: all 16 screens work end to end today (one question per screen, Next disabled until answered, plan screen, Home), and the profile survives a reload (T-21). A scripted walk takes about 25 s of machine time. Not shown: a person's time on the elder's tablet. |
| **F2** | Every `safety/filter` table test passes; AI output can never include an exercise outside `allowed` | **PASS** | `T-16/check.txt`, `T-29/check.txt`, `T-30/check.txt`, `T-31/check.txt` | 29 filter tests + 85 independent library checks; `/api/plan` rebuilds `allowed` server-side and the validator rejects unknown ids, out-of-range reps, too many items, URLs (including bare domains). Live Gemini call not made, but the guarantee is enforced in code after the call. |
| **F3** | LLM env unset or API failing → valid default routine within 10 s | **PASS** | `T-32/browser-results.json`, `T-31/check.txt`, `T-18/check.txt` | Env unset (dev 404 in 11 ms) shows the default plan at once with no knee exercises for knee pain; 503 / 429 / non-JSON / network error / hanging server → default at ≤ 10,001 ms. |
| **F4** | ≥ 12 fps on the elder's device; rep count within 80% of manual | **HUMAN-PENDING** (H-7, H-8) | `T-6/recheck-fps-top-right.png`, `T-10/check.txt`, `T-11/check.txt`, `T-51/regression-walk.json` | Shown: counters on synthetic poses (3 raises = 3 reps; hidden wrists not counted; jitter does not double count), and 14-15 fps on this PC with a canvas stream. Not shown: the elder's device fps and real-person accuracy. |
| **F5** | ≤ 1 spoken cue per 5 s; range cues begin with praise | **PASS** (cue engine + text); real speech on the tablet = H-8 | `T-12/check.txt`, `T-12/recheck.txt`, `T-13/check.txt`, `T-14` | Fuzz over 200 simulated minutes: 2,289 cues, smallest gap 5,016 ms; every `range_*` and the slow-down cue begin with "Good!". Not shown: real `speechSynthesis` on the elder's tablet. |
| **F6** | Stop ends the session immediately | **PASS** | `T-23/browser-results.json`, `T-23/stopped-rest-message.png`, `T-5/regression-fix-recheck.json` | Within 50 ms: speech cancelled, camera track ended, "Rest. If pain continues, please see a doctor.", log `stopped_pain`, no request sent. |
| **F6/F8** | Help delivers a Telegram message within 10 s | **HUMAN-PENDING** (H-11, T-40) | `T-38/browser-results.json`, `T-38/help-sent.png`, `T-55/qa-sig.out.txt` | Shown: tap → signed `POST /api/notify {type:'help'}` within 30 ms; client aborts at 8 s; server sends the exact SPEC text; help has its own rate-limit bucket; not linked / no sig / 502 → "couldn't send, please call" + `tel:` button + `alertNotSent`. Not shown: a real message arriving in Telegram in < 10 s. |
| **F7** | Completing a session delivers the summary to the linked chat | **HUMAN-PENDING** (H-11) | `T-38/browser-results.json`, `T-34/check.txt`, `T-51/regression-walk.json` | Shown: a finished session (re-run today on HEAD) sends exactly one signed `session_done {exercises, minutes}`; the server renders the SPEC text word for word. Not shown: arrival in a real chat. |
| **F9** | Staged falls trigger "Are you okay?"; sit-down and bending do not; `fall_possible` ~30 s, `fall_no_response` 3 min, `fall_ok` on I'm OK; zero false alerts in real sessions | **HUMAN-PENDING** (H-12, T-44, T-45) | `f9-fall.md`, `T-41/qa-fall.r3-recheck.txt`, `T-43/*.png` | Shown: 35 independent detector checks (SPEC §14 cases, F-1 glitch frames, R-3 stand-up-then-leave) and the full alert flow with stubbed network: `fall_possible` at 30.0 s, `fall_ok` only if `fall_possible` arrived, `fall_no_response` at 3 min, logs correct. Not shown: real falls, real Telegram delivery, the zero-false-alert clause. |
| **F10** | The APK installs, camera works, reminder fires at the set time | **HUMAN-PENDING** (T-49, H-14) | `T-48/qa-reminders.out.txt`, `T-48` rows in `day-b.md` | Shown: `android/` project (CAMERA permission, plugin wired, app id), weekday mapping Sun0 → 1 … Sat6 → 7 and ids 100-106, denied-permission notice, `CAP_SERVER_URL` handling, git ignores build output. Not shown: an APK was never built or installed (no Android SDK here), no camera in the APK, no notification fired. |

## Regression walk today (HEAD + F-8)

- **Onboarding 1-16** (`T-51/regression-walk.json`): every screen reached and advanced; the health screen's Next stays disabled until all four questions are answered; screen 13 shows "Telegram isn't set up yet" with Skip when no bot username is configured (expected in dev); screen 15 shows the fps and "Please step into view" with a blank canvas; screen 16 shows the plan (5 exercises, 6 minutes).
- **Full session with synthetic landmarks:** arm raise x 3 with the pose source patched → "1 of 3", "2 of 3", "3 of 3", "Well done!", log `completed` with the result, one signed `session_done {exercises:1, minutes:1}`; spoken lines "Sit still…", a praise cue, "Well done!".
- **Other flows re-run this session on HEAD:** fall screen (30×), R-1 resume, R-2 `fall_ok` rules, linking in Settings (F-7), CSP session under the exact `vercel.json` headers (S-1), link rate limit (S-2/F-8 recheck: 20,000 random tokens → 120 Telegram calls, 0.04 ms/request).

## Findings

No FAIL found in code at this HEAD. Open items, none blocking an acceptance verdict:

| ID | Item | Owner | Note |
|---|---|---|---|
| N-1 | Progress dots say "of 18" on steps 1-7 and "of 16" from step 8 | ui | **Resolved, PASS** (5027bb9, verified by qa). |
| N-2 | Dev-only: first spoken question repeats at t=0 and `getUserMedia` opens twice (StrictMode) | ui | Dev only; not in the production build. |
| N-3 | Legacy devices with a chat id but no signature must reconnect Telegram | lead | By design (T-55); Settings says "not connected". |
| N-4 | 3-minute fall screen has no exit except reload | ui | SPEC says it stays on the call button; confirm intent. |
| N-5 | `/api` flood on one instance can use the 120/min link budget and delay real linking | logic | Documented trade-off of F-8; app retries for 2 min. |
| N-6 | README live URL and bot username are placeholders | lead | Fill after T-26 / H-2. |

## HUMAN checklist behind the pending rows

H-7 and H-8 (F4), H-10 (F1), H-11 (F6/F7/F8), H-12 plus T-44/T-45 (F9), T-49 / H-14 (F10), H-2/H-3 and T-26/T-36 (accounts, deploy, live Gemini call, real `curl -I` headers).

## Summary

PASS: F2, F3, F5 (logic), F6. HUMAN-PENDING: F1, F4, F6/F8 delivery, F7, F9, F10. FAIL: none. Nothing in the pending rows should be ticked until the named human task is done.
