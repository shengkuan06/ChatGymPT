# T-46 F9 verification (fall detection)

**F9 (SPEC §15):** "Staged mat falls trigger 'Are you okay?'. Sitting down fast and bending do not. With no response, `fall_possible` arrives at ~30s and `fall_no_response` at 3 min. Pressing I'm OK between them sends `fall_ok`. Zero false alerts in real elder sessions."

**Overall: NOT DETERMINED.** Everything that can be shown without a person or a real Telegram chat passes. The staged real falls (T-44), the replay of recorded landmarks (T-45), real Telegram delivery and the zero-false-alerts clause are UNTESTED. Do not tick F9 until H-12 is done.

## What was shown (qa, independent)

| F9 clause | Verdict | Evidence |
|---|---|---|
| Fall trigger on synthetic hip trajectories | **PASS** (synthetic) | `evidence/T-41/qa-fall.check.test.ts`, `qa-fall.out.txt`, `qa-fall.recheck.txt`: 28 qa-written checks, all green. Real fall → trigger ~10 s after the drop (also at 5 fps, with breathing-scale jitter, falling out of frame). |
| Sitting down fast does not trigger | **PASS** (synthetic) | Sit-down 0.6 × torso upright → no; sit to the floor upright 1.1 × torso → no (C2). |
| Bending does not trigger | **PASS** (synthetic) | Bend to pick up (lean 80°, hip fixed) → no; deep squat 0.7 × torso and back up in 3 s → no. |
| Walking out of frame normally does not trigger | **PASS** (synthetic) | Landmarks vanish at the edge with no drop → no. |
| Edges | **PASS** | Drop 0.9 × torso → no, 1.1 → yes; 3 s slow lie-down → no; getting up within 6 s → no. |
| Glitch frames cannot cancel a real fall (F-1) | **PASS** after fix | One glitch frame at +4 s, a 0.5 s run, one at +9.9 s: still trigger. Up for ≥ 1 s → cleared. |
| "Are you okay?" full screen, huge I'm OK | **PASS** (dev, stubbed trigger) | `evidence/T-43/no-response-3min.png`, `glad.png`; I'm OK button 420 × 359 px. |
| `fall_possible` at ~30 s, once | **PASS** (stubbed network) | Real time (1×): sent at 30.0 s. 30× run: one request, body `{chatId, type, lang, name}`. |
| `fall_no_response` at 3 min | **PASS** (stubbed network) | 30× run: sent at 181 s fake time; log `fall_alert`; I'm OK gone, call button stays; "Help is being contacted" only when that send succeeded (F-3 re-check). |
| I'm OK between sends `fall_ok` | **PASS** (stubbed network) | I'm OK after 30 s → `fall_ok`, log `fall_false_alarm`. I'm OK before 30 s → nothing sent, back to the same exercise. |
| Not linked / send fails | **PASS** | No chat: 0 requests, "couldn't send, please call" + `tel:` button, log `alertNotSent`. 502 on every send: same. |
| Voice repeats the question every 5 s | **PASS** (stubbed speech) | Calls at 0, 5, 10 … 30 s (dev shows one extra at 0 s from StrictMode). Real speech = HUMAN. |
| Dev-only controls absent in production | **PASS** | `dist/` has no "Simulate fall"; `fallspeed` returns 1 when DEV is false. |

## Not shown

| Item | Status |
|---|---|
| **T-44** staged falls on a mat by a team member (real trigger, fast sit-down, bending) | **UNTESTED** (human, H-12) |
| **T-45** replay of recorded landmarks (`src/fall/replay.test.ts`, fixtures) | **UNTESTED** (needs T-44 recordings; not built) |
| A real Telegram message arriving at ~30 s, 3 min and for `fall_ok` | **UNTESTED** (H-11 / H-12; every send above was a stubbed `fetch`) |
| "Zero false alerts in real elder sessions" | **UNTESTED** (H-12; no real session data) |
| Detector fed by the real camera pipeline (PoseView → smoother → detector) | **UNTESTED** here; only synthetic poses and the dev "Simulate fall" button |

## Known gaps to watch in H-12

- **F-2:** if the body's landmarks vanish during the fall itself (no drop frames), nothing triggers (SPEC C1 literal). A fall that ends out of frame is covered only when the drop was seen first.
- Real MediaPipe smoothing and the thresholds (1.0 × torso, 60°, 0.8 × torso) are untested against real data; the camera angle decides whether a lying person's hips end up ≥ 0.8 torso lower.
- If the browser throttles timers (tab in background), the timeline can jump straight from 0 to 3 min and skip `fall_possible` (`fall_no_response` still goes out).
- On the APK, `/api/*` calls are relative and go to the app's own origin, so `fall_possible`, `fall_ok` and `fall_no_response` would not be delivered (see T-48 finding).

## Result

F9 clauses provable without people: PASS. F9 as a whole: **NOT DETERMINED** until T-44/T-45 and H-12 are done.
