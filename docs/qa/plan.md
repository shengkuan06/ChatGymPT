# QA plan: Day A (5 Dec)

Owner: qa. Rules: no PASS without saved evidence; anything not run is **UNTESTED**; anything that needs a real camera, device or person is **HUMAN** (tracked in `docs/human-tasks.md`).
Evidence lives in `docs/qa/evidence/T-<n>/` (test logs as `.txt`, screenshots as `.png`). Each verdict goes to lead + the owner as `PASS` / `FAIL` with exact findings.

**Browser tool.** No Playwright MCP server is connected in this session. Screenshots, console and network checks use the `chrome-devtools` MCP (same capability: navigate, click, emulate viewport, screenshot to file, evaluate script). If lead wants strict Playwright, someone has to connect it; until then chrome-devtools evidence counts.

**Every code task, always:** `git log` shows the commit · `npm ci && npm run build && npm test` exit 0 (log saved) · the task touched only its listed files (`git show --stat`) · types come from `src/types.ts`, not redeclared (grep).

## Per task

| Task | How I verify (Done when + SPEC §15) | Evidence |
|---|---|---|
| **T-0** Scaffold | Exact versions in `package.json` (no `^`/`~`), `@mediapipe/tasks-vision` + vitest present; `npm ci/build/test` exit 0; `.env.example` has the 5 names with empty values; `git check-ignore .env` hits; `src/types.ts` matches CONTRACT §1. Then I start `npm run dev` in my pane and send the URL to ui + logic. | `t0-ci-build-test.txt`, `t0-checks.txt` |
| **T-3** Geometry | Run its tests; read them to confirm known triangles exist for `angleDeg`, `dist`, `mid`, `torsoLength`, `leanFromVerticalDeg`, `visible` (incl. the 0.5 boundary). I add my own spot values in a scratch script (3-4-5, 90°, 180°, 45° lean). | test log + spot-check log |
| **T-4** EMA | Tests show 0.4/0.6 per x/y/z, visibility not smoothed, first frame unchanged, `push(null)`/`reset()` starts fresh. | test log |
| **T-5** Camera + landmarker | Code read: 640×480 `facingMode:'user'`, lite model, `VIDEO`, `GPU`, frame skip at ~15 fps. Browser with camera permission **denied** → friendly message, no blank page, no uncaught error in console. Real camera/fps = HUMAN. | `t5-camera-denied.png`, console dump |
| **T-6** Stick figure + FPS | Fake camera (`--use-fake-device-for-media-stream` if the devtools MCP allows; else UNTESTED) → canvas over mirrored video. FPS text in `npm run dev`, absent in build (`grep` in `dist/` + screenshot of preview). Real drawing on a person = HUMAN. | screenshots, grep |
| **T-7** Recorder | Dev: button exists, download is JSON of landmarks only (no image data). Build: `grep -ri "recorder\|LandmarkRecorder" dist/` finds nothing. | grep log, `t7-dev-button.png` |
| **T-9** Library | Diff the 7 entries field-by-field against SPEC §5 + CONTRACT §2 (`secondsPerRep`, `repsRange`, `body`, `requiredLandmarks`, alternating, needsBaseline) with my own independent table script. | diff log |
| **T-10** Metrics + tracker | Tests cover each §5 formula with y-down and ÷torso, per-leg values, baseline = median of first 1500 ms, `not_visible` + `notVisibleMs`. I feed one synthetic arm_raise stream myself and check reps. | test log + own stream log |
| **T-11** [SAFETY] Rep counter | Tests-first evidence (git order or logic's red log). Every §14 case passes: clean reps, jitter at threshold never double-counts, partial (peak < count) no rep, RepEvent `{peak,durationMs}`, per-leg counters, done at plan reps or 2× time. I add my own adversarial sequences (jitter exactly at `count`/`rest`). | test log, adversarial log |
| **T-12** Cues | ≤ 1 cue per 5000 ms; priority cant_see > sit_up > range > slow_down > praise; praise every 3rd good rep; output is CueId only. F5 text side checked at T-13. | test log |
| **T-13** i18n | Every CueId in CONTRACT §6.3, all onboarding strings and the disclaimer exist in `en.json` (script diff of keys); range/tempo texts start with praise (F5); missing key → `en` fallback (console error in dev). `<L>` skipped (English only). | key-diff log |
| **T-14** Voice | Code read + browser: stub `speechSynthesis.getVoices()` empty → request to `/audio/en/<cueId>.mp3` (network log). Real voice on tablet = HUMAN. | network log |
| **T-15** Store | In browser: write state via app, reload, `localStorage['eec.v1']` intact; corrupt the value → app loads with `{sessions:[]}`, no crash. | screenshots + JSON dump |
| **T-16** [SAFETY] Filter (F2) | Tests-first evidence. Every §14/§6 case: knee pain drops `knee_extension` + `sit_to_stand`; screening yes w/o clearance → only {breathing, arm_raise, side_raise, bicep_curl} at L1; fall → seated only; breathing always present; full activity × ageBand level table; `gentle` when < 2 non-breathing. Plus my own independent table of ~15 profiles. | test log + own table log |
| **T-17** [SAFETY] Session length | Tests-first evidence. 20–30 + 80+ → 10; 30+ + screening → 5; 0 days + 30+ → 5; options never > cap; `none`/`<10` → L1; `estimateSeconds` = 60 + Σ(reps×spr+20) + 60 (breathing as warm-up/cool-down). Own brute-force over all profile combos: `options.every(o => o <= cap)`. | test log + brute-force log |
| **T-18** Default plan | Order breathing → upper → lower → breathing, only from `allowed`, level reps, fits sessionMinutes ±1 min, gentle message when flagged. Brute-force all profiles × {5,10,15} through filter → defaultPlan → `estimateSeconds`. | brute-force log |
| **T-19** Onboarding 1–7c | Screenshot of every screen at tablet (800×1280) and mobile (375×667); tap targets ≥ 64 px measured via `getBoundingClientRect`; dots + back work; 7 = 0 skips 7b/7c; only `en` on screen 2; speak called per screen (stubbed `speechSynthesis.speak` count). | `t19-screen-<n>.png`, measurement log |
| **T-20** Onboarding 8–12 | Disclaimer on 9 matches SPEC §12; 9b only on a "yes"; 80+ path → screen 11 hides 15; screening yes (not cleared) → only 5; pre-select = min(suggested, cap); 12 saves contact to `eec.v1`. | screenshots per path |
| **T-21** 14–16 + home | Consent screen; 16 shows filter → defaultPlan routine with `{name}` filled; home: Start, "Today's exercise ✓ / not yet", footer disclaimer; **F1 reload** goes straight to home. Camera green check and onboarding < 5 min = HUMAN (H-7, H-10). | screenshots, reload check |
| **T-22** Session runner | With fake camera / stubbed landmarker: order, breathing 60 s timer, "I did it" adds `manualReps`, pause when not visible, "Let's move on", "Well done!", SessionLog `completed` saved. Real counting accuracy = HUMAN (H-8). | screenshots + saved log JSON |
| **T-23** Stop / pain (F6) | Button visible on every session step; tap → camera tracks `readyState === 'ended'`, `speechSynthesis.speaking === false`, log `stopped_pain`, rest message shown, **no** request to `/api/notify`. | screenshots + network log |
| **T-27** Day A report | Collects all of the above into `docs/qa/day-a.md`, with a live-URL run once T-26 is done. | — |

HUMAN tasks (T-1, T-8, T-24, T-26, T-28) are not mine to pass; I record what lead reports. Real-camera checks are already in `docs/human-tasks.md` (H-7, H-8, H-10, H-13); I add new ones as they come up.

## Doc notes for lead
1. SPEC §13 lists `ms/zh/ta.json`, but the tasks say English only, so I test `en` only.
2. For T-6 and T-7 ("absent from build"), any dev-only string left in `dist/` counts as FAIL.
