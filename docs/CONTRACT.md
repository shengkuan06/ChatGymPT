# CONTRACT: shared types, API shapes, cross-owner signatures

Binding for every agent. SPEC.md wins if this file disagrees with it, so report any mismatch to **lead**.
To change anything here, message lead and wait for approval. Only lead edits this file.

Owners: **logic** writes everything marked `logic`, **ui** writes everything marked `ui`. The other agent only imports.

---

## 1. Data model (`src/types.ts`, owner: logic)

Copied from SPEC §3. Every module imports these from `src/types.ts` and never redeclares them.

```ts
export type Lang = 'ms' | 'en' | 'zh' | 'ta';
export type BodyArea = 'neck' | 'shoulder' | 'back' | 'hip' | 'knee' | 'ankle' | 'wrist';
export type AgeBand = '60-69' | '70-79' | '80+';
export type Mobility = 'independent' | 'aid' | 'seated_only';
export type ActivityLevel = 'none' | '1-2' | '3+';
export type UsualExercise = 'walking' | 'taichi' | 'dance' | 'stretching' | 'gardening' | 'swimming' | 'other';
export type UsualDuration = 'none' | '<10' | '10-20' | '20-30' | '30+';
export type SessionMinutes = 5 | 10 | 15;
export type Level = 1 | 2 | 3;

export interface Profile {
  name: string;                       // display only, NEVER sent to the AI
  language: Lang;
  ageBand: AgeBand;
  mobility: Mobility;
  painAreas: BodyArea[];
  activityLevel: ActivityLevel;       // days per week
  usualExercise: UsualExercise[];     // empty = none
  usualDuration: UsualDuration;       // minutes per time
  fellPast12m: boolean;
  screening: { heartCondition: boolean; chestPain: boolean; dizziness: boolean; recentSurgery: boolean };
  doctorCleared: boolean;
  schedule: { time: string /* 'HH:MM' */; days: number[] /* 0=Sun */ };
  sessionMinutes: SessionMinutes;
  emergencyContact: { name: string; relationship: string; phone: string; telegramChatId?: number; telegramLinkSig?: string /* T-55; a chatId without it counts as not linked */ };
  cameraConsent: boolean;
  equipment: ('dumbbells' | 'ankle_weights')[];  // plan D9; [] = none. Profiles saved before it are read as []
  createdAt: string;                  // ISO 8601
}

export interface RoutineItem { exerciseId: string; reps: number }

export interface Routine {
  items: RoutineItem[];
  message: string;                    // may contain '{name}', filled in on the device
  source: 'ai' | 'default';
  focus?: Category[];                 // plan 3c: categories of this session; missing on routines saved before it (rebuilt on open)
  createdAt: string;
}

export type EndedBy = 'completed' | 'stopped_pain' | 'stopped_user' | 'help' | 'fall_false_alarm' | 'fall_alert';

export interface SessionLog {
  date: string;                       // 'YYYY-MM-DD'
  startedAt: string; endedAt?: string;
  results: { exerciseId: string; reps: number; target: number; manualReps: number }[];
  endedBy: EndedBy;
  alertNotSent?: boolean;             // an alert was due but not delivered (Telegram not linked, or the send failed)
}

/** One MediaPipe pose landmark. x, y normalised 0..1, y points DOWN. */
export interface Landmark { x: number; y: number; z: number; visibility: number }
/** 33 landmarks in MediaPipe order, or null when no person is detected this frame. */
export type Pose = Landmark[] | null;
```

### 1.1 Storage (`src/onboarding/store.ts`, owner: ui)

localStorage key `eec.v1`, one JSON object:

```ts
export interface Progress { tier: Level; since: string; snoozedUntil?: string; dropped?: boolean } // plan 3b
export interface StoredState { profile?: Profile; routine?: Routine; sessions: SessionLog[]; progress?: Progress }
// sessions older than 90 days are dropped on save (plan 3a); missing progress = the profile's start tier
export function loadState(): StoredState;          // returns { sessions: [] } on missing or corrupt data
export function saveState(next: StoredState): void; // whole-object write
```

Nothing else writes `eec.v1`.

---

## 2. Exercise library (`src/exercises/library.ts`, owner: logic)

```ts
export type ExerciseId = 'breathing' | 'arm_raise' | 'side_raise' | 'bicep_curl'
  | 'seated_march' | 'knee_extension' | 'sit_to_stand' | 'side_bend' | 'wall_push_up'
  | /* 25 more: see docs/exercise-progression-plan.md, exercise table */ ...;

export interface ExerciseDef {
  id: ExerciseId;
  name: string;                         // English name from SPEC §5
  position: 'seated' | 'standing';
  stresses: BodyArea[];
  body: 'upper' | 'lower' | 'whole' | 'none';  // default-plan ordering (§7.3): upper → whole → lower
  tier: 1 | 2 | 3;                      // difficulty; capped by the profile level (plan Phase 1)
  category: 'gentle' | 'balance' | 'taichi' | 'strength';
  equipment: 'none' | 'dumbbells' | 'ankle_weights' | 'wall';
  tracking: 'rep' | 'hold' | 'guided';  // hold: timer pauses while out of view; guided: follow the avatar
  needsSupport: boolean;                // hold a chair
  timedSeconds?: number;                // set exactly when tracking is hold or guided (breathing included)
  rest: number; count: number; target: number;   // SPEC §5 thresholds (0 for breathing)
  reps: [number, number, number];       // L1 / L2 / L3
  repsRange: [number, number];          // [L1 reps, L3 reps], e.g. arm_raise [6, 10] (SPEC §7.1)
  secondsPerRep: number;                // see table below
  alternating: boolean;                 // seated_march, knee_extension, side_bend (one counter per side)
  needsBaseline: boolean;               // seated_march, knee_extension, sit_to_stand, side_bend
  requiredLandmarks: number[];          // MediaPipe indices for the visibility gate
  anySideLandmarks?: number[][];        // when set, at least one group must also be visible (wall_push_up, side-on camera)
  visibilityHint: 'arms' | 'legs';      // which "I can't see your ..." cue to use
}

export const LIBRARY: readonly ExerciseDef[];
export function getExercise(id: string): ExerciseDef | undefined;
```

Breathing, hold and guided items count as `reps: 1` in a routine. The first breathing (warm-up) lasts 30 s, any other 60 s; hold/guided last `timedSeconds`.

`secondsPerRep` (lead decision, because SPEC gives only arm_raise = 4; tune after elder session #1):
`arm_raise` 4 · `side_raise` 4 · `bicep_curl` 3 · `seated_march` 2 · `knee_extension` 4 · `sit_to_stand` 5 · `side_bend` 4 · `wall_push_up` 4 · `breathing` n/a (timed 60s).

There is no floor push-up, and none may be added: unsafe at 60–90, and getting down to the floor would trigger the fall detector.

---

## 3. Safety (owner: logic)

### 3.1 `src/safety/filter.ts` (SPEC §6)

```ts
export interface SafetyResult {
  allowed: ExerciseDef[];   // always includes breathing
  level: Level;             // includes the SPEC §6.1 rule: usualDuration 'none' | '<10' → 1
  screeningFlag: boolean;   // any(screening) && !doctorCleared
  seatedOnly: boolean;
  gentle: boolean;          // < 2 non-breathing exercises left → "We've kept today very gentle."
}
export function filterExercises(profile: Profile): SafetyResult;
```

### 3.2 `src/safety/sessionLength.ts` (SPEC §6.1)

```ts
export interface SessionLengthResult {
  suggested: SessionMinutes;
  cap: SessionMinutes;
  options: SessionMinutes[];          // [5, 10, 15] filtered to ≤ cap
  defaultMinutes: SessionMinutes;     // min(suggested, cap)
}
export function sessionLength(p: Pick<Profile,
  'usualDuration' | 'activityLevel' | 'ageBand' | 'fellPast12m' | 'screening' | 'doctorCleared'>): SessionLengthResult;
```

Onboarding screen 11 shows only `options` with `defaultMinutes` pre-selected.

---

## 4. Planning (owner: logic)

### 4.1 `src/plan/duration.ts`

```ts
/** Σ itemSeconds + 60s rest between consecutive items; a missing warm-up (30s) / cool-down (60s) is still added. */
export function estimateSeconds(items: RoutineItem[]): number;
/** Breathing first 30s (plan D1), other breathing 60s, hold/guided timedSeconds, else reps × secondsPerRep. */
export function itemSeconds(item: RoutineItem, index: number): number;
```

### 4.2 `src/plan/defaultPlan.ts` (SPEC §7.3)

```ts
export function defaultPlan(safety: SafetyResult, sessionMinutes: SessionMinutes, lang: Lang): Routine;
// breathing → upper → lower → breathing, reps = level reps, trimmed to sessionMinutes ±1 min
// and to at most 6 non-breathing items. While over either limit, side_bend / wall_push_up (last in upper)
// are dropped first, so plans from the original seven exercises are unchanged.
// message from a fixed per-language template; may contain '{name}'. source = 'default'.
```

### 4.3 `src/plan/validate.ts` (SPEC §7.2)

```ts
export function validatePlan(ai: unknown, allowed: ExerciseDef[], sessionMinutes: SessionMinutes): Routine | null;
// Returns a Routine with source 'ai' when every rule passes, otherwise null.
// Rules: ids ∈ allowed; no duplicates except breathing at first and last; 3–7 items;
// reps ∈ repsRange (breathing: reps === 1); estimateSeconds ≤ (sessionMinutes + 2) × 60;
// message is a string ≤ 200 chars with no URL: rejects /https?:\/\/|www\./i and bare domains
// /\b[a-z0-9-]+\.[a-z]{2,}\b/i (over-matching is safe: it falls back to the default plan).
```

### 4.4 `src/plan/client.ts`

```ts
/** filterExercises → POST /api/plan (8s abort) → validatePlan → defaultPlan on any failure.
 *  Never rejects. Resolves within 10s. Sends no name, phone or free text. */
export function buildRoutine(profile: Profile): Promise<Routine>;
```

---

## 5. Pose math (owner: logic)

### 5.1 `src/pose/smooth.ts` (SPEC §8.1 step 4)

```ts
export interface Smoother { push(pose: Pose): Pose; reset(): void }
export function createSmoother(alpha?: number /* default 0.4 */): Smoother;
// s = alpha × new + (1 − alpha) × prev, per x/y/z. visibility passes through unsmoothed.
// push(null) resets and returns null.
```

### 5.2 `src/pose/geometry.ts`

```ts
export interface Pt { x: number; y: number }
export function dist(a: Pt, b: Pt): number;
export function mid(a: Pt, b: Pt): Pt;
export function angleDeg(a: Pt, vertex: Pt, c: Pt): number;   // 0..180
export function torsoLength(pose: Landmark[]): number;         // mid-shoulder → mid-hip
export function leanFromVerticalDeg(pose: Landmark[]): number; // mid-shoulder → mid-hip line, 0 = upright
export function visible(pose: Landmark[], idx: number[], min?: number /* 0.5 */): boolean;
```

---

## 6. Session logic (owner: logic)

### 6.1 `src/exercises/repCounter.ts` (SPEC §8.2, pure)

```ts
export interface RepCounterState { phase: 'REST' | 'ACTIVE'; reps: number; peak: number; startMs: number }
export interface RepEvent { peak: number; durationMs: number }
export const initialRepState: RepCounterState;
export function stepRepCounter(
  s: RepCounterState, metric: number, tMs: number, th: { rest: number; count: number },
): { state: RepCounterState; event?: RepEvent };

/** SPEC §8.2 end rule, called by ui each frame. 'reps' when reps + manualReps ≥ targetReps;
 *  'timeout' when elapsedMs ≥ 2 × targetReps × secondsPerRep × 1000 ("Let's move on").
 *  For side_bend and wall_push_up ui passes elapsedMs minus a 20 s setup grace.
 *  Breathing: 'reps' once elapsedMs ≥ timedSeconds × 1000, never 'timeout'. */
export function exerciseDone(o: {
  reps: number; manualReps: number; targetReps: number; elapsedMs: number; def: ExerciseDef;
}): 'reps' | 'timeout' | null;
```

### 6.2 `src/exercises/tracker.ts` (metric + baseline + visibility gate + alternating legs)

```ts
export type TrackerStatus = 'baseline' | 'counting' | 'not_visible';
export interface TrackerOutput {
  status: TrackerStatus;
  reps: number;                 // detected reps (manual reps are tracked by ui separately)
  metric: number | null;
  event?: RepEvent;             // set on the frame a rep completes
  notVisibleMs: number;         // how long the required landmarks have been hidden
}
export interface Tracker { push(pose: Pose /* already smoothed */, tMs: number): TrackerOutput }
export function createTracker(def: ExerciseDef): Tracker;
// Baseline = median of the metric's base value (a Y, or side_bend's resting lean) over the first 1500 ms (status 'baseline').
// Alternating exercises run one stepRepCounter per leg (per side for side_bend); reps = sum.
// Visibility gate: requiredLandmarks all visible AND (no anySideLandmarks OR any one group visible).
```

### 6.3 `src/exercises/cues.ts` (SPEC §8.3)

```ts
export type CueId =
  | 'cant_see_arms' | 'cant_see_legs' | 'sit_up' | 'slow_down' | 'move_on'
  | 'range_arm_raise' | 'range_side_raise' | 'range_bicep_curl'
  | 'range_seated_march' | 'range_knee_extension' | 'range_sit_to_stand'
  | 'range_side_bend' | 'range_wall_push_up'
  | 'praise_1' | 'praise_2' | 'praise_3';

export interface CueState { lastSpokenMs: number; goodReps: number; praiseIdx: number }
export const initialCueState: CueState;
export interface CueInput {
  tMs: number;
  def: ExerciseDef;
  notVisibleMs: number;         // from TrackerOutput
  leanDeg: number | null;       // from leanFromVerticalDeg
  event?: RepEvent;
}
export function nextCue(s: CueState, input: CueInput): { state: CueState; cue?: CueId };
// Priority: cant_see (notVisibleMs ≥ 2000) > sit_up (lean > 20°) > range (peak < target)
// > slow_down (durationMs < 1000) > praise (every 3rd good rep). Max one cue per 5000 ms.
```

The cue **text** lives in `src/i18n/<lang>.json` (owner: ui) under key `cue.<CueId>`. Range and tempo texts begin with praise ("Good! ...").
Audio fallback: `/public/audio/<lang>/<CueId>.mp3` (owner: ui / HUMAN recordings).

### 6.4 `src/fall/detector.ts` (SPEC §10, pure over a stream)

```ts
export interface FallDetector { push(pose: Pose /* smoothed */, tMs: number): { triggered: boolean } }
export function createFallDetector(): FallDetector;
// triggered becomes true once (C1 && (C2 || person lost) && C3) and stays true until a new detector is made.
```

### 6.5 `src/fall/alertTimeline.ts` (SPEC §10 table)

```ts
export type FallAlertAction = 'none' | 'send_fall_possible' | 'send_fall_ok' | 'send_fall_no_response';
export interface FallAlertState { possibleSent: boolean; noResponseSent: boolean; resolved: boolean }
export const initialFallAlertState: FallAlertState;
export function stepFallAlert(
  s: FallAlertState, elapsedMs: number, okPressed: boolean,
): { state: FallAlertState; action: FallAlertAction; endedBy?: EndedBy };
// ok before 30s → none (resume, no message). 30s with no ok → send_fall_possible.
// ok between 30s and 3 min → send_fall_ok, endedBy 'fall_false_alarm'.
// 3 min with no ok → send_fall_no_response, endedBy 'fall_alert'.
```

---

## 7. Notifications client (`src/notify/telegram.ts`, owner: logic)

```ts
export type NotifyType = 'session_done' | 'help' | 'fall_possible' | 'fall_ok' | 'fall_no_response' | 'test';
export interface NotifyRequest {
  chatId: number; sig: string /* T-55: linkSig from /api/telegram/link */; type: NotifyType; lang: Lang; name: string;
  data?: { exercises: number; minutes: number };
}
/** Never throws. Returns false when the chat is not linked (no chatId or no sig) or the request fails; sends nothing then. */
export function sendNotify(req: NotifyRequest): Promise<boolean>;

export function newLinkToken(): string;                       // crypto.randomUUID()
/** https://t.me/<VITE_TELEGRAM_BOT_USERNAME>?start=<token>, or null when the username is unset
 *  (ui then shows "Telegram isn't set up yet" + Skip, never a t.me/undefined link). */
export function telegramDeepLink(token: string): string | null;
/** Polls POST /api/telegram/link every 3s for up to 2 min. Resolves { chatId, linkSig }, or null on timeout/abort. */
export function waitForLink(token: string, name: string, signal?: AbortSignal): Promise<{ chatId: number; linkSig: string } | null>;
```

---

## 8. HTTP API (owner: logic, `api/`)

All endpoints: `POST`, JSON body, JSON response. Other methods → `405`. Invalid body → `400 { "error": "..." }`.
Errors never echo secrets or upstream response bodies.

### 8.1 `POST /api/plan` (SPEC §7.1)

Request:
```ts
interface PlanRequest {
  profile: {
    ageBand: AgeBand; mobility: Mobility; painAreas: BodyArea[];
    activityLevel: ActivityLevel; usualExercise: UsualExercise[]; usualDuration: UsualDuration;
    level: Level; sessionMinutes: SessionMinutes; language: Lang;
  };
  allowed: { id: ExerciseId; name: string; stresses: BodyArea[]; repsRange: [number, number]; secondsPerRep: number }[]; // 1–40 items
}
// The server forwards library data only, adding tier, category, tracking and timedSeconds (hold/guided) per item.
// Optional (plan 3c): focus: Category[]; recent: { id; times 1–90; lastDaysAgo 0–90; avgPct 0–100; struggled: boolean }[] (≤ 40, known ids only).
```
Response `200`:
```ts
interface PlanResponse { routine: { id: string; reps: number }[]; message: string }
```
Error (`400` / `502` / `503` when LLM env is unset / `504` on 8s timeout / `429` passthrough): `{ "error": string }`.
`allowed` holds 1 to `LIBRARY.length` entries.
The server rejects any extra profile key (so `name`, `phone`, free text cannot be forwarded).

### 8.2 `POST /api/telegram/link` (SPEC §9.1)

Request: `{ token: string /* UUID v4 */, name: string }`
Response `200`: `{ chatId: number, linkSig: string }` when found (T-55: `linkSig` = base64url HMAC-SHA256 of `String(chatId)` keyed with `TELEGRAM_BOT_TOKEN`) (and the "Connected ✅" message is sent), or `{ pending: true }` when not found yet.
Errors: `400` bad token, `503` when `TELEGRAM_BOT_TOKEN` is unset.

### 8.3 `POST /api/notify` (SPEC §9.2)

Request: `NotifyRequest` (§7 above). `chatId` must be an integer; `type` and `lang` must be in their enums; `name` trimmed to 30 chars and stripped of `<>&*_[]\`` markup.
Response `200`: `{ ok: true }`. Errors: `400` invalid, `403` when `sig` is missing or does not match HMAC(chatId) (constant-time compare, checked before the rate limit and before any Telegram call), `429` over 10 messages per chatId per hour (per instance), `502` Telegram failure, `503` token unset.
Message text comes only from fixed server templates per `type` × `lang`. No client free text.
`test` template (SPEC has none; lead decision): "✅ Test message: you will get exercise updates about {name} here."
SPEC §10's log value `alert_not_sent` means the `SessionLog.alertNotSent = true` field (§1). There is no separate enum value.

---

## 9. Environment variables (owner: logic, `.env.example`)

| Name | Side | Default / note |
|---|---|---|
| `LLM_BASE_URL` | server | `https://generativelanguage.googleapis.com/v1beta/openai` |
| `LLM_API_KEY` | server | secret, unset → `/api/plan` returns 503 → default plan |
| `LLM_MODEL` | server | a current Gemini Flash model |
| `TELEGRAM_BOT_TOKEN` | server | secret, unset → 503, app keeps working |
| `VITE_TELEGRAM_BOT_USERNAME` | client | not secret |
| `VITE_APK_URL` | client | link to the APK on the landing page; unset → `/downloads/chatgympt.apk`, empty → "coming soon" |
| `CAP_SERVER_URL` | build (`npx cap sync`) | not secret; https Vercel URL the APK loads, so relative `/api/*` works (F-4) |
