# Redesign group 1 (Home) — qa Step 3 — PASS
Tree: working copy, uncommitted (Home.tsx, styles.css, en.json + new src/ui, public/fonts). Viewport 800x1280, dev server.
- `npm test`: 565 passed (35 files). `npm run build`: ok.
- Locked files: `git diff --stat` = only src/i18n/en.json (+8 lines, additions only, no key renamed/removed), src/onboarding/Home.tsx, src/styles.css. No *.test.ts, api/, safety/plan/exercises/fall/notify/pose, types.ts or logic files changed. Home.tsx still reads `doneToday/fillName/planExercises/planMinutes` from the unchanged profile.ts.
- Fonts: only same-origin `/fonts/*.woff2` (Newsreader, Lato 400/700) loaded; document.fonts all `loaded`; 0 external requests in the network list; grep of dist, src, public, index.html for fonts.googleapis / fonts.gstatic / tailwind = none. Build CSS references `/fonts/...`; dist/fonts has the 3 woff2 + 2 OFL licences.
- Body 22 px; smallest text 22 px (chips, day labels, status, footer); headings 39.6/44 px.
- Tap targets: Start 609x96, Settings 68 px high (192 wide). Week circles are not controls (48 px, read-only).
- Contrast (computed): body/heading text 9.3-17.1:1, "Not yet" pill 13.9, footer 8.8, "Done" pill dark green on pale green > 9, error note #8E1B1B on #FDECEC ~7.8, Start ink #141312 on the orange→amber gradient ≥ 6.5 (worst point #FF6A00). All ≥ AA 4.5.
- Behaviour: Settings opens (Back 64 px, Telegram button 72 px) and Back returns Home; Start opens the session (breathing, Stop/I need help visible). Reload keeps state (F1).
- Week row (read-only): sessions Mon completed, Tue stopped_pain, Wed help, Thu completed + stopped_user, Fri fall_alert, Sat(today) fall_false_alarm, Sun stopped_user → "Days done this week: 2 of 7", only Mon and Thu "done"; today still "Not yet". With Mon/Wed/Sat completed → "3 of 7", status "Done". Each circle has aria-label "<day>: done/not done"; today underlined.
- Save-failed: with `localStorage.setItem('eec.v1')` throwing, Start → Stop → Back to home shows the red note (role=alert) "This device could not save the setup…". Reminders-off: native Capacitor stubbed with permission 'denied' → note (role=status) "Reminders are off…". Disclaimer footer present (SPEC §12 text) in every state.
- Screenshots: 01-normal.png, 02-week-mixed-endings.png, 03-done-today.png, 04-save-failed.png, 05-reminders-off.png.
- Nits (not failures): week row is left-aligned and leaves the right ~25% of its card empty; Start stays active when "Done" (unchanged behaviour); the session screen after Start still has the old styling (next group).
