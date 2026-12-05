# F-9 (WeekRow overflow, src/styles.css): FAIL

Date 2026-12-06. Tested with DevTools viewport emulation. Data: Tue and Thu completed (2 ticks).
Checked per screen: page scrollWidth == clientWidth, all 7 day cells inside the card, labels not overlapping, dot size.

| Width | Home | Streak | Session complete* | Settings |
|---|---|---|---|---|
| 320 | OK (dot 33px, closest labels 2-4px apart) | OK | **FAIL**: labels overlap ("MonTueWed"), dot 24px, ol overflows 4px | OK, padding 16px, no h-scroll |
| 375 | OK (Wed 1px wider than its cell, 9px clear of neighbours) | OK | Tight: 3 labels wider than their cells | OK, padding 18.8px |
| 502 | OK, dot 48px | OK, dot 48px | OK (dot 46px) | OK, padding 25px |
| 1280 | OK, dot 48px | OK, dot 48px | OK (dot 47px) | OK, padding 48px (unchanged) |

No horizontal page scroll at any width on any screen.

*The session-complete screen can't be reached without a camera session. I tested it by mounting the real `.week` markup inside `<main class="complete-screen">`. The `.week` width comes from that parent's CSS, not from its siblings, so this matches the real screen.

## Cause
`.complete-screen` (styles.css:172) keeps a fixed `padding: 48px` and uses `align-items: center`. At 320px that leaves the card 224px, which fits 7 cells of about 24px but not the labels (up to 40px each at 18.7px). Home and Settings got the padding clamp but complete-screen did not.
Suggested fix (ui's call): clamp the `.complete-screen` side padding like the other screens, and/or give `.complete-screen .week` `width: 100%`.

Evidence: 320-home.png, 320-settings.png, 320-complete-mock.png (the failure), 375-settings.png, 502-home.png, 1280-home.png, 1280-settings.png.

---
# Retry (complete-screen padding clamp + .week width min(100%,640px)): PASS

| Width | Session complete (mock) | Home |
|---|---|---|
| 320 | card 288px, dot 33px, closest labels 2px apart, no h-scroll | same as complete |
| 375 | card 338px, dot 39px, labels 9px apart, no h-scroll | same |
| 1280 | card 640px (capped), dot 48px, labels 25px apart, no h-scroll | card 1004px, dot 48px |

npm test 565/565. Evidence: retry-320-complete-mock.png, retry-1280-complete-mock.png.
Note: at 320px Mon/Tue/Wed/Thu have only 2px between them. They don't overlap but they're tight. The same holds on Home.
