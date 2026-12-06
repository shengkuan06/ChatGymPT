# R2 baseline (6 Dec, before R2-5), commit 2fdc864 + R2-1/R2-2 work in progress

How: Playwright (Chrome, fake camera) walks onboarding -> plan -> Home -> Streak -> Settings -> session -> fall check (dev button) -> help, at 360x800, 412x915, 800x1280, 1280x800, 1366x768 and 1920x1080. Full-page PNGs are in `<size>/`, measurements in `metrics.json`. Stitch renders are in `../stitch/` (phone at 360, tablet at 1280).
Caveat: R2-2 landed during the run, so the session screens are mixed (412 and 1280 timed out mid-session, 1366 and 1920 have no session shots). Session-complete was not reached at any size. I re-test those under R2-2.

## Measured (all sizes)
- No horizontal scroll on any screen at any size.
- No real tap target under 64px. Only the dev-only buttons (Download landmarks 48px, Simulate fall 37px) are smaller.
- False alarms I checked and dropped: (a) a sticky "Next"/"Go to home" shown over list items. That's a full-page capture artefact, and the list's end padding clears the button. (b) "What should we call you?" flagged as clipped, but it displays fine on screen.

## Defects to fix in R2-5
| # | Where | Size | Defect | Evidence |
|---|---|---|---|---|
| B1 | Onboarding progress dots | 360, 412 | 19 dots wrap to 3 rows beside Back and look broken. Stitch phone onboarding has no such row | 360x800/ob-05-*.png |
| B2 | Home | 360 | Doesn't match 4._home_phone: Settings is a full-width pill under the title (Stitch: round gear icon top-right); "Not yet" sits on its own line (Stitch: same row as the title); exercises are 1-column tall cards (Stitch: 2-column compact chips); week card has no "N days this week" title above the dots (Stitch has one) | 360x800/home.png vs stitch/4._home_phone.png |
| B3 | Session live | 360, 412 | "0 of 8" rep counter is clipped (overflow hidden). The status text "I can't see your arms…" sits on top of the Stop/Help buttons | 412x915/session-*.png |
| B4 | Session live | 1280 | The dev "Simulate fall" button overlaps the exercise title (dev-only, low) | 1280x800/session-2-*.png |
| B5 | Session (while R2-2 was in progress) | 360 | Raw key `session.ready` shown. Probably mid-edit, re-checked in R2-2 | 360x800/session-2-*.png |
| B6 | Desktop 1366/1920 | wide | Home etc. stay at about 1000px centred. Fine, but the week row leaves a large empty middle at 1920 | 1920x1080/home.png |

Not yet compared side by side: screens 5, 7, 8 and 11 (covered in the R2-2 and R2-4 tests) and the onboarding 2a–2j tablet designs (to be done in R2-6).
