# HUMAN-ONLY tasks

Agents never fake these. Each line says who it unblocks. Tick when done.

## Facts only you know (needed now)
- [x] **H-0** (language = English; device model, Chrome version and seated ability still open) Tell lead the elder's main language (`ms`, `zh` or `ta`; it is `<L>` in tasks.md), the device model and Chrome version, and whether they can sit unaided. This sets the second v1 language (tasks T-2).

## Keys and accounts (needed by Sat 6 Dec; the app works without them using the default plan)
- [ ] **H-1** Create a Gemini API key in Google AI Studio and pick the current Flash model name. Put `LLM_API_KEY`, `LLM_MODEL` in local `.env` (never commit) and in Vercel env vars. Unblocks the AI plan (F3, SPEC §7.1).
- [ ] **H-2** Create the Telegram bot with @BotFather. Put `TELEGRAM_BOT_TOKEN` in `.env` + Vercel, and `VITE_TELEGRAM_BOT_USERNAME` in `.env` + Vercel. Unblocks F7, F8 and F9 alerts.
- [ ] **H-3** Log in to Vercel (`vercel login`), link the project and do the first deploy. Share the live URL with lead. Unblocks the "live link" goal (SPEC §16, Fri).

## Media (needed for F4/F5 polish; the app shows a placeholder until they exist)
- [ ] **H-4** Record the demo videos for the 7 exercises: 10–15s loop, mirrored, landscape → `public/videos/<exerciseId>.mp4` (ids in CONTRACT §2). Get consent from whoever appears in them.
- [ ] **H-5** (likely not needed: English TTS exists on Android Chrome) Record cue audio MP3s for the elder's language + English → `public/audio/<lang>/<CueId>.mp3` (ids in CONTRACT §6.3). This is only needed if the tablet has no TTS voice for that language.
- [ ] **H-6** (not needed for v1: English only) A native speaker checks the non-English text in `src/i18n/<lang>.json` (cues, onboarding, message templates in `api/notify.ts` and the default-plan message).

## Real device and real people
- [ ] **H-7** Open the live link on the **elder's device**: camera works, and the fps on screen is ≥ 12 (F4). Report the fps to lead.
- [ ] **H-8** Rep accuracy: do 20 reps per exercise in the elder's routine and compare the app count to a manual count (target ≥ 80%, PRD §8). If `knee_extension` can't reach 80%, tell lead so it gets dropped (SPEC §5).
- [ ] **H-9** Elder sessions #1, #2 and #3 on separate days (5, 6 and 7 Dec), with the family present. Note any confusion or pain.
- [ ] **H-10** Family onboarding timed at under 5 min on the elder's device, and the profile is still there after a reload (F1).
- [ ] **H-11** Link the family's Telegram for real and confirm that the session summary, a "help" message and a test message arrive within 10s (F6/F7/F8).
- [ ] **H-12** Staged falls on a mat by a **team member only, never the elder**. Check that a real fall triggers "Are you okay?", a fast sit-down and bending over don't, and that `fall_possible` arrives at ~30s, `fall_no_response` at 3 min and `fall_ok` when "I'm OK" is pressed in between (F9).
- [ ] **H-17** (added by qa) On the elder's device, tap "Start camera" and press **Block** on Chrome's camera prompt: the screen should say "The camera is blocked…" with a Try again button, not a blank page. Then allow it and check "I can see you ✓" appears with the elder in view, and the green stick figure follows their arms and legs (mirrored like a mirror). qa could only simulate these (T-5 camera, T-6 synthetic pose).
- [ ] **H-18** (added by qa) Fix the Gemini quota/model for `/api/plan` on the live site: check quota in Google AI Studio, use a fast Flash model in `LLM_MODEL`, then tell qa. qa then runs one call: expect 200 with a routine and message, the routine passing the validator, and the message on screen 16. Until then the app uses the default plan.
- [ ] **H-13** Optional: record a dev-only landmark JSON (no images) from H-8/H-12 so qa can replay real data in tests (SPEC §14).

## Android (Should, only if the web app is done)
- [ ] **H-14** Install Android Studio/SDK, build the APK and install it on the elder's device. Check that the camera works in the APK and that the daily reminder fires at the set time (F10).

## Submission
- [ ] **H-15** Proof: a photo or screenshot of the elder exercising, a quote from the elder and a Telegram summary screenshot. Blur the phone number and chat details.
- [ ] **H-16** The 2-minute demo video, then submit by Mon 8 Dec 12:00 (final commit Sun 7 Dec before midnight).
