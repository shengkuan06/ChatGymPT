# T-53 (F11 weekly streak screen): PASS

Date 2026-12-06 (Sun). Week = Mon 30 Nov to Sun 6 Dec. Viewport 502px wide (Chrome's minimum). Dev server at localhost:5173. `npm test`: 565/565 pass.

| Step | Result | Evidence |
|---|---|---|
| Home with sessions=[] shows a 'This week' button | yes | 1-home-empty.png |
| Tap it: Streak screen, 0 of 7, no ticks | yes | 2-streak-empty.png |
| Back returns to Home | yes (main.home-screen) | a11y snapshot |
| Seeded: 29 Nov completed (last week), 1 Dec completed, 3 Dec completed, 4 Dec stopped_user | Tue and Thu ticked, 2 of 7. Last week and stopped_user not counted | 3-streak-2-done.png |
| Back again | Home, same ticks | 4-back-home-2-done.png |

## Note (pre-existing, does not block)
WeekRow overflows at 502px: the `ol` is 456px inside a 391px card, so Sun is clipped and there's a horizontal scrollbar (document 544 > 502). Home shows the same thing, so it comes from WeekRow/CSS, not T-53. Not checked at 360px.
