# Plan: new exercises, exercise library screen, easy → hard progression

Status: **approved, not started.** Do not build until the lead says go.

## Goal

1. Add the 18 new exercises (Otago balance/strength, 八段锦, 太极, dance) to the exercise library so the AI planner can pick them.
2. Add an **All exercises** screen that explains every exercise, grouped Easy / Medium / Hard.
3. Let elders **level up**: after exercising well for a while, the next difficulty unlocks.

## Prerequisite

The 10 newest animations (八段锦 ×6, 太极 ×2, square dance, chair dance) and the palm/fist rig (finger bones in `public/models/ahma.glb`) are **uncommitted in worktree `modest-ritchie-41c638`**. Commit them and merge into this branch first; this branch only has the first 8 advanced animations.

## How exercises flow today (unchanged principle)

`LIBRARY` (`src/exercises/library.ts`) is the single source of truth, bundled into both the app and the `/api/plan` Vercel function. There is no database.

profile → `filterExercises` (code-only safety, builds `allowed`) → `/api/plan` (LLM picks only from `allowed`) → `validatePlan` (rejects anything unsafe) → fallback `defaultPlan` on any failure.

Anything added to `LIBRARY` that passes the safety filter is offered to the LLM automatically. **The LLM never decides difficulty or unlocks; code does.**

## Decisions (lead, 6 Dec 2026)

| # | Decision |
|---|---|
| D1 | Warm-up breathing is **30 s** (was 60 s). Cool-down breathing stays 60 s. |
| D2 | Exercises carry a difficulty tier 1 Easy / 2 Medium / 3 Hard (table below). |
| D3 | Three tracking modes: `rep`, `hold`, `guided` (below). |
| D4 | Unlocking a tier needs the elder's confirmation; a pain stop drops back one tier. |
| D5 | Phases ship in order 1 → 4. |

## Exercise table

| Id | Tier | Position | Body | Tracking | Chair support |
|---|---|---|---|---|---|
| breathing | – | seated | none | timed (warm-up 30 s / cool-down 60 s) | – |
| arm_raise | 1 | seated | upper | rep (existing) | – |
| side_raise | 1 | seated | upper | rep (existing) | – |
| bicep_curl | 1 | seated | upper | rep (existing) | – |
| seated_march | 1 | seated | lower | rep (existing) | – |
| knee_extension | 1 | seated | lower | rep (existing) | – |
| chair_dance | 1 | seated | whole | guided | – |
| sit_to_stand | 2 | standing | lower | rep (existing) | yes |
| calf_raise | 2 | standing | lower | rep (hip-rise, reuse sit_to_stand metric) | yes |
| mini_squat | 2 | standing | lower | rep (hip-drop, reuse sit_to_stand metric) | yes |
| side_leg_raise | 2 | standing | lower | rep (new: ankle sideways distance) | yes |
| standing_march | 2 | standing | lower | rep (reuse seated_march metric) | yes |
| weight_shift | 2 | standing | lower | hold | yes |
| baduanjin_sky | 2 | standing | whole | guided | – |
| baduanjin_heaven_earth | 2 | standing | whole | guided | – |
| baduanjin_look_back | 2 | standing | whole | guided | – |
| taichi_commence | 2 | standing | whole | guided | – |
| square_dance | 2 | standing | whole | guided | – |
| tandem_stance | 3 | standing | lower | hold | yes |
| one_leg_stand | 3 | standing | lower | hold | yes |
| sit_to_stand_arms_crossed | 3 | standing | lower | rep (sit_to_stand metric) | – |
| baduanjin_bow | 3 | standing | whole | guided | – |
| baduanjin_punch | 3 | standing | whole | guided | – |
| baduanjin_toe_bounce | 3 | standing | lower | guided | – |
| taichi_white_crane | 3 | standing | whole | guided | – |

Stresses (body areas) per new exercise are filled in Phase 1 from the research report in `reports/`. Example: one_leg_stand → `['ankle','knee','hip']`, baduanjin_punch → `['knee','hip','wrist']`.

### Tracking modes

- **rep**: today's behaviour (baseline → metric → hysteresis rep counter → cues).
- **hold**: a timer that only runs while the required landmarks are visible and the hips stay level; it pauses and cues when she wobbles out of frame. Has `timedSeconds`.
- **guided**: follow the 3D avatar for `timedSeconds`, like breathing today. No rep counting; the "I did it" button still works.

---

## Phase 1: data model and fixes (the AI can pick new exercises)

Changes:

1. `src/exercises/library.ts`
   - Extend `ExerciseId` with the 18 new ids.
   - New fields on `ExerciseDef`: `tier: 1 | 2 | 3`, `tracking: 'rep' | 'hold' | 'guided'`, `needsSupport: boolean`, `benefit: 'balance' | 'strength' | 'mobility' | 'breathing'`.
   - `body` gains `'whole'`.
   - Rows for all 18 (timedSeconds for hold/guided, thresholds for rep).
2. `src/plan/duration.ts`
   - Fix the warm-up/cool-down check: use `exerciseId === 'breathing'`, not "any timed exercise".
   - **D1**: `WARM_UP_SECONDS = 30`. Add `itemSeconds(item, index, items)` that returns 30 s for a breathing item at index 0, 60 s for breathing elsewhere, `timedSeconds` for hold/guided, otherwise `reps × secondsPerRep`. Used by `estimateSeconds` and by the session.
3. `src/session/ExerciseStep.tsx` / `runner.ts`: the timed countdown uses `itemSeconds` (so the first breathing step runs 30 s), and the `hold` / `guided` modes (hold pauses its timer while `not_visible`).
4. `src/exercises/metrics.ts`: `baseYs` / `metricValues` cases for the rep-mode new ids (reuse existing formulas; `side_leg_raise` is new).
5. `src/exercises/cues.ts`: `range_<id>` cues for rep-mode new ids; hold/guided only use visibility and praise cues.
6. `src/safety/filter.ts`
   - `allowed` = existing rules **and** `tier <= unlockedTier` (Phase 3; until then the profile `level` acts as the tier cap).
   - Screening flag or seated-only: tier 1 seated only (unchanged behaviour).
   - `fellPast12m`: no tier 3 until unlocked through Phase 3 progress.
7. `src/plan/defaultPlan.ts`: include `body: 'whole'`; pick at most one exercise per body group from the highest allowed tier first, then fill. This keeps sessions varied instead of "first N in list order".
8. `api/plan.ts`
   - Raise the `allowed.length > 7` limit to 30 (**today any request with more than 7 allowed exercises is rejected, so users would silently always get the default plan**).
   - Prompt: "warm-up breathing 30 s, cool-down breathing 60 s; hold/guided items use reps 1 and count their timedSeconds."
   - Send `tier` and `tracking` with each allowed item (add them to `ALLOWED_KEYS`, still taken from the server library).
9. `src/plan/validate.ts`: hold/guided items must have reps 1 (same as breathing today).
10. `src/avatar3d/ExerciseAvatar.tsx`: the 3D avatar plays the matching `ADVANCED` animation for new ids (one id space).
11. i18n `en.json`, `ms.json`, `zh.json`: `exercise.<id>` names for all 18. **The lead reviews every BM/ZH string.**

Tests: library (fields and frozen), filter (tier cap, seated-only, screening, fall), duration (30 s warm-up, timed item first is not a warm-up), validate (hold/guided reps 1), api plan (more than 7 allowed accepted), metrics for new rep ids, i18n completeness.

Done when: tsc clean, all tests pass, an AI plan for a level-2 standing profile can contain a new exercise, and the session runs a guided and a hold item end to end.

## Phase 2: All exercises screen

UI (new, follows the Stitch style of Settings/Streak):

- **Home**: new pill button "All exercises" next to Settings → `view: 'library'` in `App.tsx`.
- **Library screen** `src/library/LibraryScreen.tsx`: three sections Easy / Medium / Hard. Each card shows:
  - the exercise icon and name
  - a benefit chip (Balance / Strength / Mobility / Breathing)
  - Seated or Standing, plus "Hold a chair" when `needsSupport`
  - lock state: unlocked, or locked with progress such as "2 more good sessions"
- **Detail view** `src/library/ExerciseDetail.tsx`:
  - the looping 3D avatar (reuse `ExerciseAvatar`)
  - 3–4 short steps
  - "Good for" text
  - a safety note (e.g. "Stand beside a sturdy chair")
  - Locked exercises can be watched but not added.

New i18n keys: `library.*`, `exercise_desc.<id>.steps`, `exercise_desc.<id>.benefit`, `exercise_desc.<id>.safety` in 3 languages (lead review).

Tests: screen renders all tiers, locked state, detail opens.

## Phase 3: progression (easy → hard)

New pure module `src/plan/progression.ts`:

```
unlockedTier(profile, sessions): 1 | 2 | 3
progressToNext(profile, sessions): { goodSessions: number; needed: number } | null
```

- **Good session**: `endedBy === 'completed'` and the sum of reps + manualReps is at least 80% of the sum of targets.
- **Unlock next tier**: 6 good sessions within the last 14 days at the current tier, and no `stopped_pain` in that window.
- **Drop back one tier**: any `stopped_pain` or `fall_alert` session.
- **Ceiling from the profile** (never exceeded):
  - seated-only, aid or screening flag → tier 1
  - `fellPast12m` → tier 2 until progressed
- **Confirmation (D4)**: when `unlockedTier` rises above the stored `acceptedTier`, Home shows a "Ready for harder exercises?" card with Yes / Not now. Store `acceptedTier` in `StoredState` (`src/onboarding/store.ts`, key `eec.v1`; add a migration default of 1).
- `filterExercises` uses `acceptedTier` as the tier cap.

Tests: unlock, no unlock with pain, drop back, profile ceiling, 14-day window, migration of old stored state.

## Phase 4: real rep counting for more moves (optional)

- Tune thresholds for calf_raise, mini_squat, standing_march, side_leg_raise and sit_to_stand_arms_crossed with recorded sessions (`LandmarkRecorder`).
- Consider hold-stability scoring (hip sway) for tandem_stance / one_leg_stand.

## Impact summary

| Area | Change |
|---|---|
| Changed files | `library.ts`, `metrics.ts`, `cues.ts`, `filter.ts`, `defaultPlan.ts`, `duration.ts`, `validate.ts`, `api/plan.ts`, `ExerciseStep.tsx`, `runner.ts`, `ExerciseAvatar.tsx`, `App.tsx`, `Home.tsx`, `store.ts`, i18n × 3 |
| New code | `src/plan/progression.ts` (+ tests) |
| New UI | `LibraryScreen.tsx`, `ExerciseDetail.tsx`, a level-up card on Home |
| Contract | `docs/CONTRACT.md` §2 (ExerciseDef fields), §4.1 (30 s warm-up), §8.1 (allowed limit) need updating |
| Unchanged | the LLM still only picks from `allowed`; all safety stays in code |
