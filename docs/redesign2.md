# Redesign 2: every Stitch screen + phone layouts (owner: lead, approved by human 6 Dec)

Design source: `stitch_gerak_elderly_exercise_tablet_app/` — ALL folders, including `*_phone`.
Same rules as docs/redesign.md (own React + CSS, no Tailwind, no web fonts, CSP unchanged), except where this file overrides them.

## Human decisions
1. Languages: English + Bahasa Melayu (`ms`) + Chinese (`zh`). Tamil card stays hidden. Text must be checked by a native speaker before the demo (HUMAN, T-54).
2. Rest between exercises: 60 s with a Skip button (Stitch screen 7). Rest time counts INSIDE the chosen session minutes.
3. Session order: Home → [Intro (5) → Live (6) → Rest 60 s (7)] per exercise (no rest after the last) → Complete (8).
   Fall detection and "I need help" stay active on intro and rest.
4. Session complete (8): week row (read-only from session logs) + "Your family has been told" ONLY when sendNotify resolved true.
5. Settings (11): rows Profile, Schedule and reminders, Session length, Emergency contact, Telegram, Camera check, Language.
   Each row reuses the existing onboarding screen component to edit the saved profile. No new storage keys.
6. Phones (< 600px): follow the 9 `*_phone` designs exactly; screens without a phone design get their tablet design adapted.

## Tasks
- **R2-1 logic** — tests first, then: session plan includes 60 s rest between exercises (none after the last);
  estimateSeconds / sessionLength count rest inside the chosen minutes (drop exercises rather than overrun);
  `api/notify.ts` templates in ms + zh. Files: src/plan, src/safety, api/, tests. If src/session/runner.ts (ui-owned, locked) must change, write the exact change and send it to ui.
- **R2-2 ui** — runner/SessionScreen states intro → live → rest(60 s, Skip) → next; screens 5, 7, new parts of 8. Unlocks src/session/runner.ts for this task only (keep its existing tests passing; add tests for the new states).
- **R2-3 ui** — `src/i18n/ms.json` + `zh.json` with every key of en.json; LANGS = en, ms, zh; i18n test checks key parity.
- **R2-4 ui** — Settings rows (5 above).
- **R2-5 ui** — phone layer (`@media (max-width: 600px)`), then tablet/PC check of every screen.
- **R2-6 qa** — every screen at 360×800, 412×915, 800×1280, 1280×800, 1366×768, 1920×1080, side by side with Stitch:
  no horizontal scroll, no overlap/clipped text, tap targets ≥ 64px, language switch works, npm test green. Evidence in docs/qa/R2/.
