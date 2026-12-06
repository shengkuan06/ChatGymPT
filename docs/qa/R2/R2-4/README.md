# R2-4 (Settings rows): PASS (layout notes for R2-5)

Playwright at 360x800 and 1280x800, 44/44 checks pass (results.json):
- 7 rows shown. Profile rename saves (storage + row value). Schedule time 09:00 -> 10:30 saves and the row shows 10:30. Session length 10 -> 5 re-runs the plan screen and saves; the row shows 5. Emergency contact rename saves. Telegram and Camera open, and Back returns to the list.
- Language -> 中文: while the plan loads, Back and the title are already Chinese (ui's fix). The plan screen, the settings list and Home are all Chinese, including the plan message (logic's L1 fix).
- No h-scroll, no clipped buttons, no tap target <64px on any Settings screen.
- Reminders re-scheduled on a schedule change: code-checked only (App.save calls applyReminders when the profile object changes). Local notifications can't be seen on the web build. NOT TESTED on device.
- BM language switch: not run (zh only). The same code path.

## vs Stitch 11._settings_phone (360), for R2-5
1. Header: we have a "Back" pill and a separate large "Settings" title. Stitch has a round back icon and the title on one row.
2. Stitch groups the rows into 3 cards (Profile/Schedule/Length | Contact/Telegram | Camera/Language) with dividers. We use one card with no dividers.
3. Row label "Schedule and reminders" wraps to 2 lines (Stitch: "Schedule"). Camera check has a 3-line subtitle (Stitch: none). The rows are taller as a result.
4. Telegram "Connected ✓" is green in Stitch (ours is grey text; not checked in the connected state).
Screenshots: 360x800/, 1280x800/.
