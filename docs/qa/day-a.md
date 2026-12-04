# Day A verification (T-27, running log)

Method: `docs/qa/plan.md`. Evidence: `docs/qa/evidence/T-<n>/`. Browser = chrome-devtools MCP (no Playwright MCP connected).
Status: **PASS** = proven with evidence · **FAIL** · **UNTESTED** · **HUMAN** = needs real camera/device/person.

| Task | Verdict | Tree checked | Evidence | Notes |
|---|---|---|---|---|
| T-0 Scaffold | **PASS** | commit 909aaa7 (clean worktree) | `T-0/ci-build-test-clean.txt`, `T-0/types-vs-contract.diff` (empty) | Exact pins; 5 env names, empty; `.env` ignored. Logic says ui was messaged (not verifiable by qa). |
| T-9 Library | **PASS** | working tree (uncommitted) | `T-9/check.txt`, `T-9/recheck.txt`, `T-9/qa-t9-check.mts` | 85 independent checks vs SPEC §5 parsed from SPEC.md + CONTRACT §2. Re-checked after logic's deep-freeze fix: 14/14 pass, nested arrays frozen. |
| T-13 i18n | **PASS** | working tree (uncommitted) | `T-13/check.txt`, `T-13/qa-t13-check.mjs` | All 14 CONTRACT CueIds; range + slow_down start with "Good!"; disclaimer = SPEC §12 verbatim; all §4 questions/options. Browser: `ms` → en fallback, missing key → `console.error` + key returned. `<L>` N/A (English only). |
| T-5 Camera + landmarker | **PASS** (partly simulated) | working tree (uncommitted) | `T-5/test-build.txt`, `T-5/camera-denied-simulated.png`, `T-5/running-synthetic-stream.png`, `T-5/browser-results.json` | Code: 640×480 `user`, lite, VIDEO, GPU→CPU fallback, 15 fps skip. Denied (simulated `NotAllowedError`) → message + Try again, 0 console errors. Synthetic stream → model loads from CDN, GPU graph runs, "Please step into view". Real fps / person = HUMAN H-7; real permission prompt = HUMAN H-17. Layout re-check after ui's `max-height: 60vh` fix: status line at y 665–708 of 820, fully visible (`T-5/layout-recheck-1300x820.png`). |
| T-14 Voice | **FAIL** (one case) | working tree (uncommitted) | `T-14/test-build.txt`, `T-14/browser-results.json` | vitest 7/7, full suite 61/61, build ok. Browser with stubbed voices: en voice → `speechSynthesis` speaks "Very good!" at rate 0.9 ✓; only a zh voice → plays `/audio/en/range_arm_raise.mp3` ✓; `stopSpeech` cancels ✓. **Defect:** when `getVoices()` is empty, it still uses `speechSynthesis` and never falls back to the mp3. Done-when says mp3 whenever no voice exists, so a device with no TTS voices stays silent for every cue. This test browser itself reports 0 voices. Fix idea: when the list is empty, wait for `voiceschanged` (~1 s timeout) and then decide, or fall back on the utterance's `onerror`. |
| T-15 Store | **PASS** | working tree (uncommitted) | `T-15/test-build.txt`, `T-15/browser-results.json`, `T-15/garbage-reload-app-loads.png` | Save → reload → deep-equal. 5 corrupt values → `{sessions:[]}`. Caveat: App doesn't read the store yet, so the F1 reload check stays open until T-21. |

Not yet reported: T-3, T-4, T-6, T-7, T-10, T-11, T-12, T-14, T-16–T-23. HUMAN: T-1, T-8, T-24, T-26, T-28.
