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
