# Plan: new exercises, categories, exercise library screen, easy → hard progression

Status: **approved, not started.** Do not build until the lead says go.

## Goal

1. Add the 26 new exercises (Otago balance/strength, 八段锦, 太极, dance, light weights) to the exercise library so the AI planner can pick them.
2. Add an **Exercises** screen that explains every exercise, filtered by **category** (Gentle / Balance / Tai chi & 八段锦 / Strength) and grouped by **level** (Easy / Medium / Hard).
3. Let elders **level up**: after exercising well for a while, the next difficulty unlocks.
4. Replace the one fixed routine with a **next-session plan** that rotates categories and adapts to what she did in recent sessions.

## Prerequisite

The 10 tai chi / 八段锦 / dance animations, the palm/fist rig (commit `e6ca0d5`) and the 8 light strength-training moves with dumbbell, ankle-weight and wall props (commit `dfb6946`) are on branch `claude/modest-ritchie-41c638`. Merge that branch into this one first; this branch only has the first 8 advanced animations.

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
| D6 | (7 Dec) **Categories and levels both stay.** Category = what kind of exercise (choice, variety); level = how hard (safety, progression). Every exercise has exactly one of each. |
| D7 | (7 Dec) Four categories: **Gentle** (seated basics), **Balance**, **Tai chi & 八段锦** (incl. dance), **Strength** (light weights). |
| D8 | (7 Dec) **One overall level**, not one per category: simpler for elders ("You're on Medium"). |
| D9 | (7 Dec) Weighted moves need equipment. Each exercise has an `equipment` field; the safety filter only offers weighted moves when the profile says she has that equipment. |
| D10 | (7 Dec) **Next-session plan** replaces the fixed routine: rebuilt in the background before each session. Code picks the focus categories (rotation); the AI picks exercises inside them. |
| D11 | (7 Dec) The AI also sees a **summary of recent sessions** (last 14 days, computed by code from the logs already on the phone) to vary moves and adjust reps. No name, phone or free text is sent. |
| D12 | (7 Dec) Level-ups need the **elder's confirmation** (Yes / Not now). A pain stop or fall alert drops one level automatically. The plan is rebuilt after any level change. |
| D13 | (7 Dec) **Seated-only users progress** through more reps (within `repsRange`) and seated weighted moves, since they can never unlock standing levels. |

## Exercise table

| Id | Category | Level | Position | Body | Tracking | Chair support | Equipment |
|---|---|---|---|---|---|---|---|
| breathing | – | – | seated | none | timed (warm-up 30 s / cool-down 60 s) | – | – |
| arm_raise | Gentle | 1 | seated | upper | rep (existing) | – | – |
| side_raise | Gentle | 1 | seated | upper | rep (existing) | – | – |
| bicep_curl | Gentle | 1 | seated | upper | rep (existing) | – | – |
| seated_march | Gentle | 1 | seated | lower | rep (existing) | – | – |
| knee_extension | Gentle | 1 | seated | lower | rep (existing) | – | – |
| chair_dance | Gentle | 1 | seated | whole | guided | – | – |
| sit_to_stand | Balance | 2 | standing | lower | rep (existing) | yes | – |
| calf_raise | Balance | 2 | standing | lower | rep (hip-rise, reuse sit_to_stand metric) | yes | – |
| mini_squat | Balance | 2 | standing | lower | rep (hip-drop, reuse sit_to_stand metric) | yes | – |
| side_leg_raise | Balance | 2 | standing | lower | rep (new: ankle sideways distance) | yes | – |
| standing_march | Balance | 2 | standing | lower | rep (reuse seated_march metric) | yes | – |
| weight_shift | Balance | 2 | standing | lower | hold | yes | – |
| tandem_stance | Balance | 3 | standing | lower | hold | yes | – |
| one_leg_stand | Balance | 3 | standing | lower | hold | yes | – |
| sit_to_stand_arms_crossed | Balance | 3 | standing | lower | rep (sit_to_stand metric) | – | – |
| baduanjin_sky | Tai chi | 2 | standing | whole | guided | – | – |
| baduanjin_heaven_earth | Tai chi | 2 | standing | whole | guided | – | – |
| baduanjin_look_back | Tai chi | 2 | standing | whole | guided | – | – |
| taichi_commence | Tai chi | 2 | standing | whole | guided | – | – |
| square_dance | Tai chi | 2 | standing | whole | guided | – | – |
| baduanjin_bow | Tai chi | 3 | standing | whole | guided | – | – |
| baduanjin_punch | Tai chi | 3 | standing | whole | guided | – | – |
| baduanjin_toe_bounce | Tai chi | 3 | standing | lower | guided | – | – |
| taichi_white_crane | Tai chi | 3 | standing | whole | guided | – | – |
| seated_press | Strength | 1 | seated | upper | rep (reuse arm_raise metric) | – | dumbbells |
| wall_pushup | Strength | 2 | standing | upper | guided | – | wall |
| hammer_curl | Strength | 2 | standing | upper | rep (reuse bicep_curl metric) | – | dumbbells |
| dumbbell_row | Strength | 2 | standing | upper | guided | yes | dumbbells |
| weighted_calf_raise | Strength | 2 | standing | lower | rep (calf_raise metric) | yes | dumbbells |
| ankle_hip_abduction | Strength | 2 | standing | lower | rep (side_leg_raise metric) | yes | ankle weights |
| weighted_sit_to_stand | Strength | 3 | standing | lower | rep (sit_to_stand metric) | – | dumbbells |
| farmer_carry | Strength | 3 | standing | whole | guided (walking; camera loses her) | – | dumbbells |

Level 1 Easy / 2 Medium / 3 Hard. 32 exercises plus breathing: Gentle 6, Balance 9, Tai chi & 八段锦 9, Strength 8.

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
   - New fields on `ExerciseDef`: `tier: 1 | 2 | 3`, `category: 'gentle' | 'balance' | 'taichi' | 'strength'`, `equipment: 'none' | 'dumbbells' | 'ankle_weights' | 'wall'`, `tracking: 'rep' | 'hold' | 'guided'`, `needsSupport: boolean`, `benefit: 'balance' | 'strength' | 'mobility' | 'breathing'`.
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
   - **D9 equipment**: an exercise with `equipment` other than `none`/`wall` is allowed only if `profile.equipment` includes it.
   - `farmer_carry` (walking with weights) also needs `mobility === 'independent'`.
7. `src/plan/defaultPlan.ts`: include `body: 'whole'`; pick at most one exercise per body group from the highest allowed tier first, then fill. This keeps sessions varied instead of "first N in list order".
8. `api/plan.ts`
   - Raise the `allowed.length > 7` limit to 30 (**today any request with more than 7 allowed exercises is rejected, so users would silently always get the default plan**).
   - Prompt: "warm-up breathing 30 s, cool-down breathing 60 s; hold/guided items use reps 1 and count their timedSeconds."
   - Send `tier`, `category` and `tracking` with each allowed item (add them to `ALLOWED_KEYS`, still taken from the server library).
   - Prompt: "Mix at least two categories when possible; favour categories matching usualExercise (taichi → Tai chi & 八段锦, dance → Tai chi & 八段锦 dance moves)."
   - Profile adds `equipment` (enum list) to `PROFILE_KEYS`/`ENUMS`.
9. `src/plan/validate.ts`: hold/guided items must have reps 1 (same as breathing today).
10. `src/avatar3d/ExerciseAvatar.tsx`: the 3D avatar plays the matching `ADVANCED` animation for new ids (one id space).
11. i18n `en.json`, `ms.json`, `zh.json`: `exercise.<id>` names for all 26, plus `category.*` names. **The lead reviews every BM/ZH string.**
12. **D9 equipment question**
    - `src/types.ts` `Profile` gains `equipment: ('dumbbells' | 'ankle_weights')[]`, with a store migration default of `[]`.
    - Onboarding gets one multi-choice screen, "Do you have any of these at home?" (Light dumbbells / Ankle weights / None), reusing `MultiChoice`.
    - The same question goes in Settings.
    - `docs/CONTRACT.md` §1 gets the new field.
13. `defaultPlan.ts`: also try to cover two categories.

Tests: library (fields and frozen), filter (tier cap, seated-only, screening, fall, equipment, farmer_carry mobility), profile migration (equipment default), duration (30 s warm-up, timed item first is not a warm-up), validate (hold/guided reps 1), api plan (more than 7 allowed accepted), metrics for new rep ids, i18n completeness.

Done when: tsc clean, all tests pass, an AI plan for a level-2 standing profile can contain a new exercise, and the session runs a guided and a hold item end to end.

## Phase 2: Exercises screen (categories + levels)

UI (new, follows the Stitch style of Settings/Streak):

- **Bottom tab bar** ("island", floating): Home · Exercises · Settings. It replaces the Settings pill on Home and is hidden during a session.
- **Library screen** `src/library/LibraryScreen.tsx`:
  - a row of category chips at the top: All · Gentle · Balance · Tai chi & 八段锦 · Strength
  - under the chips, Easy / Medium / Hard sections for the chosen category (empty sections hidden)
  - each card shows:
  - the exercise icon and name
  - a benefit chip (Balance / Strength / Mobility / Breathing)
  - Seated or Standing, plus "Hold a chair" when `needsSupport`
  - lock state: unlocked, or locked with progress such as "2 more good sessions"
  - an equipment chip ("Dumbbells") on weighted moves
- **Detail view** `src/library/ExerciseDetail.tsx`:
  - the looping 3D avatar (reuse `ExerciseAvatar`)
  - 3–4 short steps
  - "Good for" text
  - a safety note (e.g. "Stand beside a sturdy chair"; for weights, "Use light dumbbells, 0.5–2 kg, or water bottles")
  - if she has no dumbbells: a note that weighted moves appear in her plan once she ticks dumbbells in Settings
  - Locked exercises can be watched but not added.

New i18n keys: `library.*`, `exercise_desc.<id>.steps`, `exercise_desc.<id>.benefit`, `exercise_desc.<id>.safety` in 3 languages (lead review).

Tests: screen renders all tiers, locked state, detail opens.

## Phase 3: progression and the next-session plan

### 3a. Session history (already saved, needs a summary)

Every finished session is already saved on the phone in `eec.v1.sessions` (`SessionLog`: date, per-exercise reps / target / manualReps, `endedBy`). Nothing new is stored; it is summarised.

- **Trim**: keep only the last 90 days of `sessions` when saving (`store.ts`), so storage never grows without limit.
- New pure function `summariseHistory(sessions, today)` in `src/plan/history.ts` returns one row per exercise over the last 14 days:

```
recent: [
  { id: "seated_march",  times: 4, lastDaysAgo: 1, avgPct: 70,  struggled: true },
  { id: "arm_raise",     times: 5, lastDaysAgo: 1, avgPct: 100, struggled: false },
  { id: "baduanjin_sky", times: 1, lastDaysAgo: 6, avgPct: 100, struggled: false }
],
lastSessionEnded: "completed",
categoryLastDaysAgo: { gentle: 1, balance: 3, taichi: 6, strength: null }
```

- `avgPct` = (reps + manualReps) / target × 100, capped at 100.
- `struggled` = average under 80%, a "move on" timeout, or the session stopped during that exercise.
- Code does the maths (deterministic, testable); the AI only reads the result.

### 3b. Levels (unlock and drop back)

New pure module `src/plan/progression.ts`:

```
unlockedTier(profile, sessions): 1 | 2 | 3
progressToNext(profile, sessions): { goodSessions: number; needed: number } | null
```

- **Good session**: `endedBy === 'completed'` and the sum of reps + manualReps is at least 80% of the sum of targets.
- **Unlock next tier**: 6 good sessions within the last 14 days at the current tier, and no `stopped_pain` in that window.
- **Drop back one tier (D12)**: any `stopped_pain` or `fall_alert` session. Automatic, no question; Home shows "We've made it gentler for now".
- **Ceiling from the profile** (never exceeded):
  - seated-only, aid or screening flag → tier 1
  - `fellPast12m` → tier 2 until progressed
- **Confirmation (D12)**: when `unlockedTier` rises above the stored `acceptedTier`, Home shows the "You're ready for Medium!" card.
  - Yes: save `acceptedTier`, rebuild the plan immediately (PlanReady "Making your new plan…").
  - Not now: the card returns after 3 more good sessions or 7 days.
- Store `acceptedTier` in `StoredState` (`src/onboarding/store.ts`, key `eec.v1`; migration default 1).
- `filterExercises` uses `acceptedTier` as the tier cap.
- Exercises screen: newly unlocked cards show a "New" badge for 7 days.
- **Seated-only (D13)**: no tier change; progress shows as reps rising and seated weighted moves (e.g. seated_press when she has dumbbells). The level card says "Getting stronger" with her rep progress instead of a locked Medium.
- *(Optional)* Telegram note to the family on a level-up: "Mei Ling reached Medium!".

### 3c. Next-session plan (D10, D11)

Replaces "one routine built at onboarding".

1. **Focus (code)**: `nextFocus(history, allowed)` picks 1–2 categories for the next session: the allowed category done least recently (`categoryLastDaysAgo`), paired with a second one so each session mixes types. Over a week this rotates through every allowed category, and a missed day just continues the rotation.
2. **Exercises (AI)**: `/api/plan` gets the profile, `allowed` filtered to the focus categories, `focus`, and the `recent` summary. Prompt additions:
   - avoid repeating the exact moves of the last session when alternatives exist
   - raise reps by 1–2 (within repsRange) for exercises with `avgPct` 100 and not struggled
   - lower reps or choose a gentler move for `struggled` exercises
   - right after a level change, add at most one new-level exercise per session
3. **Validation (code)**: `validatePlan` unchanged in spirit; additionally every item must be in the focus categories (or breathing), reps within `repsRange`.
4. **Fallback (code)**: `defaultPlan` builds a plan for the same focus from `allowed` with level reps, so offline she always has a session.
5. **When it rebuilds** (in the background, keeping the old plan until the new one is ready):
   - right after a session ends (for the next one)
   - when the app opens and the stored plan is older than 24 h
   - after a level change or a Settings change (mobility, length, language, equipment)
6. **Home**: shows the focus as the title, e.g. "Today: Tai chi & Balance · 4 exercises", then the chips and Start as now.

Data changes:
- `Routine` gains `focus: Category[]` (types.ts, CONTRACT §1; old stored routines get `focus: []` and are rebuilt on next open).
- `/api/plan` body gains `focus` (enum list) and `recent` (validated server-side: known ids only, integers 0–100 / 0–90, booleans, `endedBy` enum; max 40 rows). CONTRACT §8.1.

Tests: `summariseHistory` (14-day window, avgPct cap, struggled rules), `nextFocus` (least recent first, missed days, seated-only), `progression` (unlock, no unlock with pain, drop back, ceiling, migration), API validation of `recent`/`focus`, `validatePlan` focus rule, `defaultPlan` per focus, store trim to 90 days.

## Phase 4: real rep counting for more moves (optional)

- Tune thresholds for calf_raise, mini_squat, standing_march, side_leg_raise and sit_to_stand_arms_crossed with recorded sessions (`LandmarkRecorder`).
- Consider hold-stability scoring (hip sway) for tandem_stance / one_leg_stand.

## Impact summary

| Area | Change |
|---|---|
| Changed files | `types.ts` (Profile.equipment), onboarding flow + Settings (equipment question), `library.ts`, `metrics.ts`, `cues.ts`, `filter.ts`, `defaultPlan.ts`, `duration.ts`, `validate.ts`, `api/plan.ts`, `ExerciseStep.tsx`, `runner.ts`, `ExerciseAvatar.tsx`, `App.tsx`, `Home.tsx`, `store.ts`, i18n × 3 |
| New code | `src/plan/progression.ts`, `src/plan/history.ts` (`summariseHistory`), `nextFocus` (+ tests) |
| New UI | `LibraryScreen.tsx` (category chips + level sections), `ExerciseDetail.tsx`, a level-up card on Home, bottom tab bar, onboarding equipment screen |
| Contract | `docs/CONTRACT.md` §1 (Profile.equipment, Routine.focus, StoredState.acceptedTier), §2 (ExerciseDef fields), §4.1 (30 s warm-up), §8.1 (allowed limit, `focus`, `recent`) need updating |
| Storage | `eec.v1`: sessions trimmed to 90 days; new `acceptedTier`; routine rebuilt per session |
| Unchanged | the LLM still only picks from `allowed`; all safety, levels and focus stay in code; history never leaves the phone except as the numeric summary |
