# R2-6 final run (6 Dec): every screen, 6 sizes, vs Stitch

npm test: Tests 595 passed (595)
Walker (Playwright, Chrome, fake camera) at 360x800, 412x915, 800x1280, 1280x800, 1366x768, 1920x1080: onboarding (all screens) -> plan -> Home -> Streak -> Settings -> session (intro, live, fall check, rest, next intro, Complete) -> Help. PNG per screen in <size>/, numbers in metrics.json. Settings phone: settings-phone/ (en/ms/zh x 360/412, Telegram connected).
Related verdicts: R2-2 PASS (R2-2/), R2-3 PASS after L1-L4 fixes (R2-3/recheck/), R2-4 PASS (R2-4/).

## Measured, all sizes: PASS
- No horizontal scroll on any screen.
- No tap target <64px (the dev-only buttons are excluded).
- No clipped text. The flagged "Settings"/"Back" are the visually hidden accessible labels of the 64px round icon buttons (on purpose).
- Settings phone (en/ms/zh, 360/412): 3 cards, 7 rows, round back + title row, Telegram "Connected ✓" in green (rgb 27,107,53). Matches 11._settings_phone except arrows instead of chevrons.
- L4 fixed: the rep count sits inside the ring (BM + ZH 360).

## Open (minor)
| # | Where | Defect |
|---|---|---|
| V1 | Live, phone 360 (en/ms/zh) | The 104px rep ring overlaps the right end of the exercise-name pill by about 6px (pill text ends at x 214, ring starts at x 208). final/360-plus1-probe.png |
| V2 | Stop/Help, phone 360 | Labels wrap to 2 lines (EN/ZH) or 3 lines (BM). They fit, aren't clipped and don't overlap '+1'. ui accepted this, listed only for the record |
| V3 | Screen 7 / 9 vs Stitch | Exercise icon instead of the illustration; no "Asking again in 30 s" on the fall check (no such feature). ui listed both as known |

## NOT TESTED (needs a real device or key)
- Live states that need a real pose: sit-still baseline, cue bubble, finished-step card, breathing countdown. The fake camera only ever shows "I can't see you". Check on a phone with a person in frame.
- Reminders re-scheduled after a Settings change (local notifications, device only).
- AI plan message in BM/ZH (needs LLM_API_KEY). The default plan is verified in BM/ZH.
- Walker note: at 360 the walker timed out on '+1' once (it pressed during the step-finished transition). Reproduced by hand: '+1' is on top and clickable (probe), and Complete at 360 is covered by R2-2.

## V1 re-check after ui's column-gap change: NOT FIXED
Computed `.live-card` column-gap is still 10px (grid 182px 10px 104px), and the ring is at x 208-312 against the pill text box at x 32-224, before and after a dev-server restart. Cause: `.session-screen .exercise { gap: 10px }` (styles.css:195, specificity 0,2,0) beats the phone rule `.live-card { column-gap: 20px }` (styles.css:423, 0,1,0). Fix idea: `.session-screen .live-card { column-gap: 20px; }`. Evidence: 360-V1-recheck.png.
New, unannounced: an uncommitted `src/avatar3d/` (3D exercise demo, `div.avatar3d`) now renders inside the phone live card at x 32-214, y 261-361, over the camera view. It doesn't overlap the pill, status, cue bubble or buttons at 360, but it's not in redesign2.md and wasn't in any task report. Not reviewed.

## V1 re-check 2 (.session-screen .live-card gap): STILL OVERLAPS
The gap now computes as 20px (grid 172px 20px 104px). But the cream title pill (h1) is 192px wide (x 32-224) inside a 172px column: the unbreakable word "marching" plus 20px padding on each side can't shrink, so the pill runs across the gap and under the ring (ring x 208-312), about 16px of overlap. The ring also sits 16px left of its grid column (column 2 starts at x 224). 360-V1-fixed.png
Fix ideas: on the h1, `min-width: 0; overflow-wrap: anywhere;` and/or a smaller phone font/padding so the pill fits 172px. Also check what shifts the ring 16px left (a negative margin/translate?).

## V1 re-check 3 (ui fix 3): overlap FIXED, 1 new minor (V4)
18/18 combos OK: en/ms/zh x 360/412 x the longest names (breathing, bicep_curl, knee_extension). The ring sits at its column (x 224 at 360, 276 at 412), the gap between pill and ring is ≥20px, the count is inside the ring, and the status box starts below the pill/ring.
V4 (minor, ui): BM breathing at 360, the name "Pernafasan dalam (memanaskan badan / menyejukkan badan)" breaks MID-WORD ("memanask|an", "menyejukka|n"), so the ~14-char estimate didn't hold at this font. The 9999px pill radius also pushes 5 lines of text to the curved edges ("Pernafasan" touches the top-left curve). Ideas: a 24-28px radius when the pill wraps, smaller phone font/padding for long names, or `hyphens: auto` with lang="ms". 360-V1-ms-breathing.png

## V4 re-check (BM name shortened + 24px corners): FIXED
18/18 OK (en/ms/zh x 360/412 x breathing, bicep_curl, knee_extension), checked word by word with DOM ranges: no word splits across lines, the corner radius is 24px, the pill-to-ring gap is ≥20px, no text overflow. BM breathing at 360 is "Pernafasan dalam (pemanasan / penyejukan)" on 5 lines, clear of the corners (V4b-ms-360-breathing.png). Cosmetic only: the "/" sits alone on its own line there.
