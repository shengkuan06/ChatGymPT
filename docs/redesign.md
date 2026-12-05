# Stitch redesign brief (owner: lead)

Goal: replace the app's visual design with the Google Stitch design WITHOUT losing any function.

Design source: `stitch_gerak_elderly_exercise_tablet_app/` (tablet screens; ignore `*_phone` folders) and
`stitch_gerak_elderly_exercise_tablet_app/gerak_design_system.md`. The HTML is a visual reference only:
rebuild it in our own React components and CSS. No Tailwind (CDN or package), no Google Fonts from the web
(the APK must work offline). Self-host Newsreader + Lato in `public/fonts` (woff2, with their OFL licence file).
Keep the CSP meta in index.html as it is (fonts are same-origin).

Baseline before the redesign: `npm test` = 565 passed. It must stay 565 passed (no test changes).

## Who does what
- ui does all the work. Allowed: `src/**/*.tsx` markup, `src/styles.css` (or new CSS files), `public/fonts/`,
  NEW keys in `src/i18n/en.json` (never rename or delete existing keys).
- LOCKED (no edits at all): `api/`, `src/safety`, `src/plan`, `src/exercises`, `src/fall`, `src/notify`,
  `src/pose`, `src/types.ts`, all `*.test.ts`, and the pure logic files in ui folders:
  `src/onboarding/store.ts`, `profile.ts`, `flow.ts`, `linkResult.ts`, `reminders.ts`,
  `src/session/runner.ts`, `fallSpeed.ts`, `fallSend.ts`, `voice.ts`, `src/i18n/index.ts`.
  If a locked file must change: stop and message lead; lead asks the human before approving.
- Keep every existing handler, prop, state and API call exactly as it is; only markup and styling change.

## Step 1: gap report first, no code
Map every Stitch tablet screen to our existing component, then write `docs/ui-gap.md` with 3 lists:
A) Our functions/states with no Stitch design. Design these in the same style, do not drop them:
   - Onboarding: name, age, activity level, usual exercise, usual duration, fallen in past 12 months,
     doctor-cleared screen (all feed the safety filter / session length)
   - Camera: starting, blocked + Try again, no camera, model failed
   - Plan ready loading; live exercise: "sit still" baseline, 60 s breathing countdown, can't-see-you warning,
     "let's move on"; stop/pain result screen
   - Help: sending / sent / not sent; fall check: 3-minute no-response state, glad-you're-OK, alert not sent;
     Home: save-failed error, reminders-off note, plan message, disclaimer footer;
     Telegram: connected / timeout / not set up
B) Things in Stitch we do NOT have. Do NOT build them; leave them out of the UI:
   - extra languages (English only), Settings items other than Telegram
     (Profile, Schedule, Session length, Language, Camera check)
   - EXCEPTION, allowed: the Home week row of 7 circles, computed read-only from existing session logs inside
     the Home component (no new storage, no logic-file changes)
C) Anything else missing or conflicting.
Then STOP and wait for lead's OK (the human approves).

## Step 2: build, one screen group at a time
Order: Home -> Session (intro, live, rest, complete, stop) -> Fall check + Help -> Onboarding -> Settings.
Accessibility is mandatory: body >= 22px, tap targets >= 64px, WCAG AA contrast, Stop / I feel pain /
I need help always visible during the session. After each group: npm test (565) + npm run build, then report
to lead and qa. lead commits each group as "style(ui): <group> Stitch redesign".

## Step 3: qa after each group
- npm test = 565 passed, npm run build passes.
- Playwright click-through of the group (and the full flow at the end: onboarding incl. the 7 questions and the
  doctor path, start a session, Stop/pain, I need help, finish a session, fall check). Screenshot every screen
  and state into `docs/qa/redesign/`.
- No request to fonts.googleapis.com, fonts.gstatic.com or any Tailwind CDN.
- `git diff --stat` for the group shows NO changes in locked files.
