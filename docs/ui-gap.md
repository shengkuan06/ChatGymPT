# Stitch redesign: gap report (STEP 1, no code changed)

Source: `stitch_gerak_elderly_exercise_tablet_app/` (17 tablet screens, `*_phone` ignored) and `gerak_design_system.md`.
Rules: `docs/redesign.md`. Nothing is built until lead says OK.

## 0. Mapping: Stitch screen -> our component

| Stitch screen | Our component (file) | Fit |
|---|---|---|
| 1 welcome | `Onboarding.tsx` id `welcome` (`ob.welcome.title/body`) | direct |
| 2a language | `Choice` id `language` (only `en`) | direct, 1 option instead of 4 (B) |
| 2b mobility | `Choice` id `mobility` (3 options, same wording) | direct; icon per option is new markup |
| 2c pain map | `MultiChoice` id `pain` (7 body chips + "No pain") | direct; Stitch is chips too, no body picture |
| 2d health check | `HealthCheck` (4 yes/no + disclaimer) | direct |
| 2e schedule | `Schedule` (native `<input type=time>` + 7 day toggles) | partial, see C-1 |
| 2f session length | `Minutes` (5/10/15, "suggested") | partial, see C-2 |
| 2g emergency contact | `Contact` (name, relationship, phone + phone hint) | direct |
| 2h family Telegram | `TelegramLink` (QR + open link + waiting/timeout/not set up) | partial, see A |
| 2i camera consent | `Onboarding` id `consent` (single "I agree") | direct |
| 2j camera setup | `CameraSetup` (video + status + Next) | partial, see C-3 |
| 3 plan ready | `PlanReady` (loading, message, list, button to Home) | partial, see C-4 |
| 4 home | `Home.tsx` | partial, see A and C-5 |
| 5 exercise intro | none (session goes straight to live) | NO equivalent, see C-6 |
| 6 live exercise | `ExerciseStep` + `PoseView` + `Controls` in `SessionScreen` | partial, see C-7 |
| 7 rest between | none (1.5 s pause, then next step) | NO equivalent, see C-6 |
| 8 session complete | `SessionScreen` `finished` branch | partial, see C-8 |
| 9 are you okay | `FallCheck.tsx` | partial, see C-9 |
| 10 help sent | `SessionScreen` `ended === 'help'` branch | partial, see A |
| 11 settings | `Settings.tsx` (Telegram only) | B |

Design tokens to implement once in `src/styles.css`: cream `#F6F2EC` / surface `#ECE7E0` / ink `#141312`, orange-amber gradient (progress, Start glow, rep counter only), red `#C62828` (Stop / pain and I need help only), success `#1B6E3A`; Newsreader headlines, Lato body (body >= 22px, buttons >= 24px, targets >= 64px), radii 28-36px squircles and pill buttons, dark theme for celebration and alert screens (Stitch 8, 9 use dark, 6 uses near-black), `prefers-reduced-motion` respected.

## A) Our functions/states with no Stitch design (design in the same style, do not drop)

Onboarding
- A1 Name (`id name`, text input, required, max 30)
- A2 Age band (3 choices)
- A3 Activity level (3 choices); A4 Usual exercise (multi-select, 7 chips); A5 Usual duration (5 choices). A4/A5 are skipped when activity is 0 days
- A6 Fallen in the past 12 months (yes/no)
- A7 Doctor-cleared screen (`doctor`: cleared / not yet), shown only after a yes in the health check
- A8 The onboarding progress dots ("Step n of 16"); Stitch has a different progress treatment; keep the dots, restyled
- Camera: idle ("Start camera"), starting, running ("I can see you" / not seen), blocked + Try again, no camera, model failed (`camera.*` keys)
- Telegram: connected + Next, timeout + try again, not set up (bot username missing) + skip, and the waiting state with the QR; Stitch only shows the waiting state without a QR
- Plan ready: loading state, and the AI message line `routine.message`

Session
- Live exercise: "sit still" baseline line, 60 s breathing step with seconds countdown (no reps), "I can't see you" warning, "let's move on" timeout (voice only today), camera preview with skeleton (`PoseView`) and camera error line, "Exercise n of total" progress, "I did it" button, `Controls` (Stop / I feel pain, I need help) must stay visible
- Stop/pain result screen ("Rest. If pain continues, please see a doctor." + Back to home)
- Help screen states: sending, sent, not sent ("please call {contact} now"), contact phone shown, call button
- Fall check: asking state, "told" + call button, told = not sent, 3-minute no-response ("Help is being contacted" only when the send succeeded, otherwise "couldn't send"), glad-you're-OK screen (after fall_possible was sent), alert-not-sent
- Home: save-failed error, reminders-off note, plan summary line, plan message, disclaimer footer, already-done-today status (`home.done_today`), Settings link

## B) In Stitch, we do NOT have (leave out of the UI)

- Languages: Bahasa Melayu, Chinese, Tamil cards on 2a (English only), and any language row in Settings
- Settings rows other than Telegram: Profile, Schedule and reminders, Session length, Emergency contact, Camera check, Language
- Stitch screen 9 "Preview 30 s alert state" toggle (a design annotation, not a feature)
- Home week row of 7 circles: ALLOWED exception (read-only, computed in `Home` from existing session logs). The same row on screen 8 (session complete) is NOT in the exception, see C-8
- Exercise-intro screen (5) and 20 s rest screen with Skip (7): need new session states and timing, see C-6 for the decision

## C) Anything else missing or conflicting (need lead's decision unless noted)

- **C-1 Schedule time.** Stitch is a 12-hour stepper (08 : 30, +/-, AM/PM). Ours is a native 24-hour `<input type=time>` feeding `'HH:MM'`. A stepper changes the component's state handling and risks the saved format. Proposal: keep the native time input, restyled as a large pill. Day toggles become the S M T W T F S circles (labels come from `ob.schedule.day.N`; Stitch's single letters are ambiguous for screen readers, keep full names as `aria-label`).
- **C-2 Session length.** Stitch shows "3 / 5 / 7 gentle movements" under 5/10/15. The real count depends on the safety filter and plan, so it would be false. Proposal: omit that line, keep "{m} minutes" and "suggested".
- **C-3 Camera checklist.** Stitch shows three ticks (2 m away, light in front, feet visible). We only detect "person seen". Showing ticks would claim checks we do not run. Proposal: show them as plain tips (no ticks); the single live "I can see you / can't see you" status keeps its meaning.
- **C-4 Plan ready button.** Stitch says "Start now" but our handler (`onDone`) saves the plan and goes to Home. Proposal: keep behaviour, keep label `ob.plan.go_home` (or a new key "Go to home"). Per-exercise icons need a map by `exerciseId` (markup only, with a neutral fallback for unknown ids).
- **C-5 Home greeting.** Stitch says "Selamat pagi" (Malay, time-based). English only: keep `home.hello`, no time-of-day logic. Exercise chips per routine item need the same icon map. Home Start button gets the orange glow.
- **C-6 Exercise intro (5) and rest (7).** Neither exists in our flow. The live screen already shows the demo video, name and "sit still", and between steps there is a 1.5 s pause. A real 20 s rest with Skip and an intro with Back / "I'm ready" would change `SessionScreen`/`ExerciseStep` state and timing (and the fall detector keeps running between steps). Options: (a) skip both and restyle the existing 1.5 s pause as a brief "Well done" card, (b) lead approves new rest/intro states (state change, needs tests; today redesign.md forbids). **Recommendation: (a).**
- **C-7 Live exercise.** Stitch shows a spoken-cue caption ("Good! Lift your arms a little higher"). We speak cues but keep no caption state. A caption would need a small new `useState` in `ExerciseStep` set where `speak(cue)` is called (no logic change). Needs a yes. Also Stitch has no camera preview; we must keep `PoseView` (skeleton) visible and make room for it, and the dev-only "Simulate fall" button stays (dev builds only).
- **C-8 Session complete.** Stitch shows the week row and "Your family has been told". Our finished screen is always "Well done!" (even if every exercise had 0 reps and the log says stopped_user), and the `sendNotify` result is not kept in state. "Family told" is only true if linked and the send succeeded. Proposal: show the line only after a small new state records `sendNotify` resolving true; show the week row (read-only from logs) only if lead extends the allowed exception to this screen.
- **C-9 Fall check.** Stitch "Asking again in 30 s..." is wrong for us: the voice repeats every 5 s and 30 s is when the family is notified. Proposal: no countdown text (a "family is told in N s" line would need elapsed exposed as state; recommend omit). Stitch has two states (ask, then 30 s "We've let X know" + call + "I'm OK now"); ours has more (A). Dark theme applies, I'm OK stays huge and first in focus, no motion that hides the button.
- **C-10 Fonts.** Need Newsreader and Lato woff2 in `public/fonts` plus the OFL licence files. They are not in the repo; downloading them is a network step (from the official font repos) that I will only do when you say OK. No Google Fonts request at runtime.
- **C-11 Icons.** Stitch uses the Material Symbols web font from Google Fonts (not allowed: offline APK and CSP). Proposal: a small set of inline SVG icons (bolt, arrow forward/back, settings, check, call, send, lock, person, notifications, replay, plus per-exercise icons) in one `src/ui/Icons.tsx`, each with a visible text label as the design requires. New file, markup only.
- **C-12 Back button.** Stitch shows a Back arrow on every onboarding screen; we have it for step > 0 already (`setStep(step - 1)`). Keep as is, restyle.
- **C-13 Choice screens.** Stitch has a "Next" button on choice screens (2a, 2b, 2f); ours advance as soon as an option is tapped (`onPick`). Adding Next changes the handler flow. Proposal: keep tap-to-advance, show the selected state on press, no extra Next button.
- **C-14 Settings content.** Stitch lists 7 rows; only Telegram is real. Proposal: restyle the Telegram card + relink panel and the Back button only; no other rows (B).
- **C-15 Locked pure files.** Everything above can be done in `*.tsx`, `styles.css`, new `src/ui/*`, `public/fonts/`, and new `en.json` keys. I found no need to touch a locked file. C-7, C-8 and C-9 each add a tiny `useState` inside a `.tsx`; lead please confirm that counts as "markup only".
- **C-16 Testing note.** There are no component tests, so redesign safety rests on `npm test` staying at its baseline and on qa's click-through. `redesign.md` says 565; the last run I saw was 546 before other tasks landed, so re-check the baseline before group 1.

## Questions for lead (answer these and I can start with Home)

1. C-6: option (a) restyle the 1.5 s pause only (recommended), or approve new intro/rest states?
2. C-7 caption, C-8 "family told" state, week row on the complete screen: allowed?
3. C-1, C-2, C-3, C-4, C-13: OK with the proposals?
4. C-10: OK to download Newsreader + Lato (OFL) into `public/fonts` when step 2 starts?
