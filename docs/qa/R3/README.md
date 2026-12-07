# R3: app screens matched to the Stitch export, plus a button check

The Stitch source is `stitch_gerak_elderly_exercise_tablet_app/`; the landing page `code.html` is left out, as the user asked. Reference PNGs are in `docs/qa/R2/stitch/`. Screenshots were taken with Playwright against the dev server. Sizes: tablet 1280x800 (`1280x800/`) and phones 412x915 and 360x780.

## Screens

| Stitch | App screen | Shot | Layout/colour match | Buttons clicked (result) |
|---|---|---|---|---|
| 1 welcome | Onboarding welcome | 01 | yes | Get started (pass) |
| 2a language | Language | 02 | yes | 3 options, Next (pass) |
| – | Name / age / activity / usual / duration / fall / doctor (app-only) | 03,04,07–10 | same card style | options, Next, Back (pass) |
| 2b mobility | Mobility | 05 | yes | 3 cards, Next (pass) |
| 2c pain map | Pain | 06 | yes | chips, No pain, Next (pass) |
| 2d health | Health check | 11 | yes | Yes/No per row, Next (pass) |
| 2e schedule | Schedule | 12 | yes | − / +, AM/PM, 7 days, Next (pass) |
| 2f length | Minutes | 13 | yes | cards, Next (pass) |
| 2g contact | Contact | 14 | yes | Next is disabled until the form is valid (pass) |
| 2h Telegram | Telegram | 15 | yes | Open Telegram, Skip / Next, Try again (pass) |
| 2i consent | Camera consent | 16 | yes | I agree (pass) |
| 2j camera | Camera setup | 17 | yes | Start camera, Create my plan (pass) |
| 3 plan ready | Plan ready | 18 | yes | Go to home (pass) |
| 4 home | Home | 20 | yes | Settings, Start, week row → streak (pass) |
| – | Streak | 21 | cream style | Back (pass) |
| 11 settings | Settings | 22 | yes | all 7 rows open their screen; Back (pass) |
| 5 intro | Exercise intro | 23 | yes | Back (first step only), I'm ready (pass) |
| 6 live | Live exercise | 24, 25 | yes | I did it +1 (count went up; 8 taps finished the step), Stop, Help (pass) |
| 7 rest | Rest | 26 | yes | Skip rest → next intro (pass) |
| 8 complete | Session complete | 30 | yes | Back to home (pass) |
| 9 fall check | Are you okay? | 27 | yes | I'm OK → session resumes (pass) |
| 10 help | Help sent / not sent | 28 | yes | Call (`tel:` link checked), Back to home (pass) |
| – | Stop / pain result | 29 | card style | Back to home (pass) |

Phones: home, settings, intro, live and help were checked at 412 and 360 wide, with no sideways scroll. Console: 0 errors during the walk. Tests: 598 passed. `npm run build`: OK.

## Deliberate differences from Stitch

- On intro and rest, the Stop and Help bar stays visible, for safety.
- The camera is hidden on intro and rest but keeps running, so fall detection still works.
- The 3D avatar or demo video sits in the Stitch illustration slot, because the app has no illustrations.
- Only 3 languages: Tamil is not in the app.
- Stitch-only fake states are skipped: the "Asking again in 30 s" countdown and the "Preview alert" button.
- The live camera could not be tested for real. Headless Chrome has no camera, so pose counting, cue bubbles and real fall detection need a person in front of a device.
