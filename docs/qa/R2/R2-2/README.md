# R2-2 (session intro -> live -> rest 60 s -> next): PASS

Playwright (Chrome, fake camera) at 360x800 and 1280x800, 3-exercise routine. 62/62 checks pass (results.json). npm test: Tests 587 passed (587)
Checks: starts on intro; Simulate fall on intro and on rest opens the fall check, and I'm OK returns to an intro; I'm ready goes to live; reps done goes to rest; rest starts at 58-60 and counts down (58->55); paused while the tab is hidden (55->55); resumes when visible (55->52); Skip rest goes to the next intro; no rest after the last exercise; reaches Complete; Stop and Help are visible and work on both intro and rest. No h-scroll, no raw i18n keys, no tap target <64px (dev buttons excluded).
B5 re-check: no raw key on any session screen. Confirmed, it was mid-edit.

Note: an earlier run failed with "REST_SECONDS is not defined". Vite was serving a stale module, and restarting the dev server fixed it. Not an app bug.

## vs Stitch 7 phone (minor, R2-5)
- The ring fills up with elapsed time (a tiny arc at 58 s). Stitch shows the remaining time as a large orange arc.
- "Stop / I feel pain" and "I need help" wrap onto 2 lines at 360.
- Exercise icon instead of the illustration (ui says it's known).
Screenshots: 360x800/ and 1280x800/ (1-intro ... 9-help-from-rest).
