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

## Not covered here (needs HUMAN or deploy)

- Live Gemini call and the Vercel function shape (`export default { fetch }`): T-36 live check.
- Real Telegram delivery time for help (< 10 s) and the summary: T-40 / H-11.
- Real camera, real reps, real speech on the elder's tablet: H-7, H-8, H-17.
