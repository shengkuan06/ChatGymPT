# SPEC: Elderly Exercise Coach (working name, TBC)

Companion to [PRD.md](PRD.md). Draft v1, 4 Dec 2026.
Thresholds in this document are **starting values** to tune with real sessions.

---

## 1. Architecture

```
 Elder's tablet (browser or Capacitor APK)                 Vercel (serverless)
┌──────────────────────────────────────────────┐        ┌──────────────────────────┐
│ React app                                     │        │ POST /api/plan           │──▶ Gemini API (free tier)
│  Onboarding → Safety filter ──────────────────┼──────▶ │   (no names, no phones)  │
│  Session:                                     │        │ POST /api/telegram/link  │──▶ Telegram Bot API
│   camera → MediaPipe Pose (on device)         │        │ POST /api/notify         │──▶ Telegram Bot API
│   → normalise → smooth → rep counter → cues   │        └──────────────────────────┘
│   → fall detector                             │
│  localStorage: profile, routine, sessions     │   Camera frames NEVER leave the device.
└──────────────────────────────────────────────┘
```

- **One codebase.** The web app is the main deliverable (live link). The Android APK is the same build wrapped with Capacitor.
- **No database and no accounts in v1.** Everything lives in the elder device's `localStorage`. The server stores nothing.

## 2. Tech stack

| Layer | Choice | Why |
|---|---|---|
| App | Vite + React + TypeScript | Fast to build, easy to deploy |
| Pose | `@mediapipe/tasks-vision` PoseLandmarker, **lite** model, `VIDEO` mode, GPU delegate | 33 body points in the browser, same model family iSuara uses |
| Voice | Web Speech API `speechSynthesis`, with **pre-recorded MP3 fallback** per language | Tablets often lack Malay, Mandarin or Tamil voices |
| Server | Vercel serverless functions (`/api/*.ts`) | Free, keeps API keys secret |
| AI | **Gemini API free tier** (Google AI Studio key), Flash-class model, via its OpenAI-compatible endpoint | Free; one call per plan, so we stay far below rate limits |
| Family channel | Telegram Bot API (polling `getUpdates`, no webhook) | Free, sends automatically |
| Android | Capacitor + `@capacitor/local-notifications` | Reuses the web app, reliable daily reminder |
| Tests | Vitest | Unit tests for all detection and safety logic |

Pin exact package versions at install time. Secrets live in env vars only (`.env.example` committed, `.env` git-ignored).

## 3. Data model (localStorage key `eec.v1`)

```ts
type Lang = 'ms' | 'en' | 'zh' | 'ta';
type BodyArea = 'neck' | 'shoulder' | 'back' | 'hip' | 'knee' | 'ankle' | 'wrist';

interface Profile {
  name: string;                       // display only, NEVER sent to the AI
  language: Lang;
  ageBand: '60-69' | '70-79' | '80+';
  mobility: 'independent' | 'aid' | 'seated_only';
  painAreas: BodyArea[];
  activityLevel: 'none' | '1-2' | '3+';      // days per week
  usualExercise: ('walking' | 'taichi' | 'dance' | 'stretching' | 'gardening' | 'swimming' | 'other')[]; // empty = none
  usualDuration: 'none' | '<10' | '10-20' | '20-30' | '30+';                // minutes per time
  fellPast12m: boolean;
  screening: { heartCondition: boolean; chestPain: boolean; dizziness: boolean; recentSurgery: boolean };
  doctorCleared: boolean;             // family confirms a doctor approved light exercise
  schedule: { time: string /* 'HH:MM' */; days: number[] /* 0=Sun */ };
  sessionMinutes: 5 | 10 | 15;
  emergencyContact: { name: string; relationship: string; phone: string; telegramChatId?: number };
  cameraConsent: boolean;
  createdAt: string;                  // ISO 8601, e.g. '2026-12-05T09:00:00+08:00'
}

interface Routine {
  items: { exerciseId: string; reps: number }[];
  message: string;                    // may contain '{name}', filled in on the device
  source: 'ai' | 'default';
  createdAt: string;
}

interface SessionLog {
  date: string;                       // 'YYYY-MM-DD'
  startedAt: string; endedAt?: string;
  results: { exerciseId: string; reps: number; target: number; manualReps: number }[];
  endedBy: 'completed' | 'stopped_pain' | 'stopped_user' | 'help' | 'fall_false_alarm' | 'fall_alert';
  alertNotSent?: boolean;             // an alert was due but Telegram wasn't linked
}
```

Synthetic example: `{ "name": "Ah Ma", "ageBand": "70-79", "mobility": "aid", "painAreas": ["knee"], ... }`

## 4. Onboarding

One topic per screen (v2, 7 Dec: some screens hold two related inputs), large tap targets (≥ 64px), progress dots, back button. Longest path: 15 screens; progress dots count the 13 that everyone sees. The family taps; the voice reads each question aloud.

| # | Screen | Input | Field |
|---|---|---|---|
| 1 | Welcome + "Family member, please help set this up" | Next | — |
| 2 | Language | 4 big buttons | `language` |
| 3 | What should we call you? | Short text (family types) | `name` |
| 4 | Age | 3 buttons | `ageBand` |
| 5 | Can you stand up without help? | Yes / With a walking aid / Seated only | `mobility` |
| 6 | Where do you feel pain? | Tap a body picture (multi-select) + "No pain" | `painAreas` |
| 7 | How many days a week do you exercise now? | 0 / 1–2 / 3+ | `activityLevel` |
| 7b | What exercise do you usually do? + How long each time? (one screen, skipped if 7 = 0) | Picture chips, multi-select, **optional**: walking, tai chi / qigong, dancing, stretching, gardening / housework, swimming, other. Then None / under 10 min / 10–20 / 20–30 / 30+ (required) | `usualExercise`, `usualDuration` |
| 8 | Have you fallen in the past 12 months? | Yes / No | `fellPast12m` |
| 9 | Health check (4 yes/no questions, PAR-Q based) | Yes / No each | `screening` |
| 9b | Shown only if any yes: "Please check with a doctor first." [Doctor has approved light exercise] / [Not yet] | Button | `doctorCleared` |
| 10 | When do you want to exercise? + How long? (one screen) | Time picker + day chips, then 5 / 10 / 15 min, **suggested option pre-selected**, options above the safety cap hidden (§6.1) | `schedule`, `sessionMinutes` |
| 11 | Emergency contact | Name, relationship, phone | `emergencyContact` |
| 12 | Camera consent, then camera setup (one screen): "The camera checks your movement. Nothing is recorded or sent." [I agree] opens the live preview: place tablet ~2 m away at chest height, light in front, whole body including feet visible | Agree, then live preview with green check when all key points are visible | `cameraConsent` |
| 13 | "Your plan is ready" | Shows routine | — |

Telegram is not part of onboarding (v2). The family connects it from Settings (QR + "Open Telegram" + waiting state, §9.1). Until it is linked, Home shows "Family alerts are off. Connect Telegram in Settings." and opens Settings on tap.

## 5. Exercise library (v1)

All positions use MediaPipe landmark indices: nose 0, shoulders 11/12, elbows 13/14, wrists 15/16, hips 23/24, knees 25/26, ankles 27/28. Coordinates are normalised to 0..1 with y pointing **down**.
`torso` = distance from mid-shoulder to mid-hip (the scale unit, so distance from the camera doesn't matter).

| id | Name | Position | Stresses | Metric (per frame) | Rest ≤ | Count ≥ | Target ≥ | Reps L1 / L2 / L3 |
|---|---|---|---|---|---|---|---|---|
| `breathing` | Deep breathing (warm-up / cool-down) | seated | — | timed, 60s, no detection | — | — | — | — |
| `arm_raise` | Overhead arm raise | seated | shoulder | min over both arms of (shoulderY − wristY) / torso | 0.0 | 0.3 | 0.6 | 6 / 8 / 10 |
| `side_raise` | Side arm raise | seated | shoulder | angle hip–shoulder–wrist (°), min of both sides | 30 | 70 | 85 | 6 / 8 / 10 |
| `bicep_curl` | Elbow curl (palms up) | seated | wrist | 180 − angle shoulder–elbow–wrist (°), max of both | 40 | 100 | 120 | 8 / 10 / 12 |
| `seated_march` | Seated marching | seated | hip | (baselineKneeY − kneeY) / torso, per leg, alternating | 0.05 | 0.12 | 0.2 | 10 / 14 / 20 |
| `knee_extension` | Seated knee straighten | seated | knee | (baselineAnkleY − ankleY) / torso, per leg | 0.1 | 0.3 | 0.5 | 6 / 8 / 10 |
| `sit_to_stand` | Sit to stand | standing | knee, hip, back | (baselineHipY − hipY) / torso | 0.15 | 0.5 | 0.7 | 4 / 6 / 8 |
| `side_bend` | Standing side bend | standing | back, shoulder | signed lean of the mid-shoulder → mid-hip line minus the baseline lean (°), one counter per side | 4 | 10 | 15 | 6 / 8 / 10 |
| `wall_push_up` | Wall push-up | standing | shoulder, wrist | 180 − angle shoulder–elbow–wrist (°), max over visible sides; camera side-on | 30 | 50 | 70 | 4 / 6 / 8 |

- **No floor push-up, ever:** it is unsafe for ages 60–90 and would trigger the fall detector (§10). Only the wall version exists.
- `wall_push_up` needs only one whole side (shoulder, elbow, wrist, hip) in view. `side_bend` and `wall_push_up` show and speak a short "how to stand" line, and get 20 s to get into position before the "Let's move on" clock starts (§8.2).
- **Baseline** values (knee, ankle, hip Y; resting lean for `side_bend`) = median over the first 1.5s of the exercise while the elder rests ("sit still for a moment").
- **Front-view limit:** `knee_extension` uses ankle height, not the knee angle, because a leg straightening toward the camera barely changes its 2D angle. This is the least reliable metric. Verify on day 1, and drop it if it can't reach 80% accuracy.
- Each exercise has a **demo video** (`/public/videos/<id>.mp4`, 10–15s loop, mirrored, recorded by the team) and **cue audio** per language.

## 6. Safety filter (code only, `src/safety/filter.ts`)

Runs before the AI and returns the **allowed exercises + level**. The AI can never add anything outside this list.

```
screeningFlag = any(screening.*) && !doctorCleared
seatedOnly    = mobility != 'independent' || fellPast12m || screeningFlag
level         = activityLevel 'none' → 1
                '1-2' → (ageBand '80+' ? 1 : 2)
                '3+'  → (ageBand '80+' ? 2 : 3)
if screeningFlag: level = 1

allowed = library
  .filter(e => !seatedOnly || e.position == 'seated')
  .filter(e => intersection(e.stresses, painAreas) is empty)
if screeningFlag: allowed = allowed ∩ {breathing, arm_raise, side_raise, bicep_curl}
if ageBand == '80+': remove side_bend
breathing is always allowed
```

If fewer than 2 non-breathing exercises remain, the plan is breathing + the remaining exercises, with the message "We've kept today very gentle."

### 6.1 Session length (code, `src/safety/sessionLength.ts`)
The length is set from **how long the elder already exercises**, then capped for safety. The family can pick a shorter option but never one above the cap.

```
suggested = usualDuration  'none' | '<10' → 5
                           '10-20'        → 10
                           '20-30' | '30+'→ 15
if activityLevel == 'none': suggested = 5     // days/week = 0 overrides duration

cap = 15
if ageBand == '80+' || fellPast12m: cap = 10
if screeningFlag:                   cap = 5

sessionMinutes default = min(suggested, cap); options shown = [5, 10, 15] ≤ cap
level: if usualDuration in ('none', '<10'): level = 1   // in addition to the level rule above
```

**Session time** = 1 min breathing warm-up + Σ(reps × `secondsPerRep` + 20s rest) + 1 min cool-down. The plan adds or drops exercises to fit `sessionMinutes` ±1 min.

**Progression:** after **5 completed sessions within 7 days**, the home screen suggests to the family: "Ready for +2 reps per exercise?" [Yes] / [Not yet]. It never increases reps or time automatically, and never goes above the exercise's `repsRange` or the cap.

`usualExercise` is non-identifying, so it is sent to the AI to shape the routine's order and friendly message (e.g. likes dancing → seated marching first, "like your line dance!"). It never affects safety.

## 7. Routine planning

### 7.1 `POST /api/plan`
Request (built on the device, **no name, phone or free text**):
```json
{
  "profile": { "ageBand": "70-79", "mobility": "aid", "painAreas": ["knee"],
               "activityLevel": "1-2", "usualExercise": ["walking", "taichi"], "usualDuration": "10-20",
               "level": 2, "sessionMinutes": 10, "language": "ms" },
  "allowed": [ { "id": "arm_raise", "name": "Overhead arm raise", "stresses": ["shoulder"],
                 "repsRange": [6, 10], "secondsPerRep": 4 } ]
}
```
The server validates the body shape, then calls Gemini's OpenAI-compatible endpoint `${LLM_BASE_URL}/chat/completions` (default `LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai`, `LLM_MODEL` = a current Flash model from AI Studio, `LLM_API_KEY` = Gemini key) asking for JSON.
**Free-tier note:** Google may use free-tier prompts to improve its products. This is acceptable only because the request carries no name, contact or free text. Rate-limit errors (HTTP 429) fall back to the default plan. Response:
```json
{ "routine": [ { "id": "breathing", "reps": 1 }, { "id": "arm_raise", "reps": 8 } ],
  "message": "Selamat pagi {name}! Hari ini senaman lembut untuk lutut anda." }
```
Timeout 8s. On any error, return `{ "error": "..." }` and the device uses the default plan.

### 7.2 Validator (`src/plan/validate.ts`, runs on the device)
Accept the AI output only if:
- every `id` is in `allowed`, with no duplicates except `breathing` at start and end
- 3–7 items
- `reps` is within each exercise's `repsRange`
- estimated duration ≤ `sessionMinutes` + 2 min
- `message` ≤ 200 chars and contains no URL

Otherwise, use the **default plan**.

### 7.3 Default plan (`src/plan/defaultPlan.ts`)
`breathing → upper-body exercises → lower-body exercises → breathing`, from `allowed`, with reps = level reps, trimmed to fit `sessionMinutes` and to at most 6 exercises. While over either limit, `side_bend` and `wall_push_up` are dropped first, so plans made from the original seven exercises are unchanged. The message comes from a fixed per-language template.

## 8. Session engine

### 8.1 Pose pipeline (`src/pose/`)
1. `getUserMedia` front camera, 640×480.
2. PoseLandmarker `detectForVideo` at **~15 fps** (skip frames if slower).
3. **Visibility gate:** the landmarks required by the current exercise must have `visibility ≥ 0.5`. Otherwise pause counting, and after 2s say "I can't see your [arms/legs], please move back a little."
4. **Smoothing:** EMA per coordinate, `s = 0.4 × new + 0.6 × prev` (same ratio as iSuara). Reset when the person is lost.
5. Compute the exercise metric (§5) from the smoothed landmarks.
6. Draw the stick figure on a canvas over the mirrored video.

### 8.2 Rep counter (`src/exercises/repCounter.ts`, pure function)
State machine with hysteresis (two thresholds stop jitter from double-counting):
```
REST ──metric ≥ count──▶ ACTIVE (track peak, start time)
ACTIVE ──metric ≤ rest──▶ REST, reps += 1, emit RepEvent{ peak, durationMs }
```
- A rep counts at the **count** threshold (generous). **target** only drives cues.
- Alternating exercises (`seated_march`, `knee_extension`) run one counter per leg. A rep = one lift on either leg. `side_bend` runs one counter per side the same way.
- A big **"I did it"** button adds a manual rep (logged separately as `manualReps`).
- The exercise ends when reps reach the plan, or after 2× the expected time with a gentle "Let's move on."

### 8.3 Cue engine (`src/exercises/cues.ts`)
Each `RepEvent` and form check produces at most **one cue**, spoken after a **5s cooldown**, with priority:
1. Safety: can't see the user (§8.1)
2. Form: back lean > 20° from vertical (mid-shoulder → mid-hip) → "Sit up straight, please"
3. Range: peak < target → exercise-specific cue, e.g. "Good! Lift your arms a little higher"
4. Tempo: `durationMs < 1000` → "Slowly, take your time"
5. Praise: every 3rd good rep → "Very good!", "Bagus!", "Excellent!"

Range and tempo cues always **start with praise** ("Good!"). Cue text lives in `src/i18n/<lang>.json`; audio in `/public/audio/<lang>/<cueId>.mp3`.

### 8.4 Always-on controls
- **Stop / I feel pain:** ends the session, logs `stopped_pain`, shows "Rest. If pain continues, please see a doctor." No alert.
- **I need help:** immediately sends `help` to the family (§9.2) and shows the emergency contact with a `tel:` call button.

## 9. Family notifications (Telegram)

### 9.1 Linking (no database)
1. The device creates `linkToken = crypto.randomUUID()` and shows `https://t.me/<BOT_USERNAME>?start=<linkToken>` as a button + QR.
2. The family member opens it and taps **Start**. Telegram sends the bot `/start <linkToken>`.
3. The device polls `POST /api/telegram/link { token }` every 3s for up to 2 min.
4. The server calls `getUpdates`, finds the message whose text equals `/start <token>`, sends "Connected ✅ You'll get updates about {name}'s exercise." (name passed by the device, sanitised), and returns `{ chatId }`.
5. The device saves `emergencyContact.telegramChatId`.

### 9.2 `POST /api/notify`
Body: `{ chatId: number, type: 'session_done' | 'help' | 'fall_possible' | 'fall_ok' | 'fall_no_response' | 'test', lang: Lang, name: string, data?: { exercises: number, minutes: number } }`
- **Fixed server-side templates only.** There is no free text from the client. `name` is trimmed to 30 chars and stripped of markup.
- Templates (English shown; one per language):
  - `session_done`: "✅ {name} finished today's exercise: {exercises} exercises, {minutes} min. Send them some encouragement!"
  - `help`: "🆘 {name} pressed 'I need help' during exercise. Please call them now."
  - `fall_possible`: "⚠️ {name} may have fallen during exercise and hasn't responded for 30 seconds. We're still checking. Please call them."
  - `fall_ok`: "✅ False alarm: {name} pressed 'I'm OK'."
  - `fall_no_response`: "🆘 {name} has not responded for 3 minutes after a possible fall. Please call or go to them now."
- Best-effort rate limit: 10 messages per chatId per hour per function instance (an in-memory limit isn't shared between instances; acceptable for v1).
- `chatId` must be an integer. Invalid input returns 400.

## 10. Fall detection (`src/fall/detector.ts`, pure function over a landmark stream)

Active **only during a session**, between and during exercises.
- `hipY` = smoothed mid-hip y. `baselineHipY` and `torsoRef` = medians of hip y and torso length over the 3s **before** the drop starts (lying down shrinks the vertical torso, so it can't be measured afterwards).
- **C1 fast drop:** `hipY` increases by ≥ **1.0 × torsoRef** within ≤ **1.0s**.
- **C2 lying:** angle of the mid-shoulder → mid-hip line from vertical ≥ **60°**.
- **C3 still and low:** for **10s** after C1, `hipY` stays ≥ `baselineHipY` + 0.8 × torsoRef **and** hip movement std < 0.05 × torsoRef.
- **Trigger** = C1 && (C2 || person lost from frame) && C3. "Person lost" means landmarks are missing; for out-of-frame, C3 is replaced by "still missing for 10s."
- `sit_to_stand` sitting down: the hip drop is ~0.6 × torso and the torso stays upright, so it fails C1 and C2.

**On trigger (two-step alert ✅):** pause the session and show full-screen "Are you okay?" with a huge **I'm OK** button. The voice repeats the question every 5s, for up to **3 min**.

| Time after trigger | If no response | If I'm OK is pressed |
|---|---|---|
| 0–30s | Keep asking | Resume or end the session. **No message sent** |
| **30s** | Send `fall_possible` to the family. Show "We've let {contact name} know" + `tel:` button | — |
| 30s–3 min | Keep asking | Send `fall_ok` ("false alarm"), log `fall_false_alarm` |
| **3 min** | Send `fall_no_response`. Screen stays on the call button + "Help is being contacted", log `fall_alert` | — |

If Telegram isn't linked, steps still run on screen (call button + loud voice), and the log records `alert_not_sent`.

Test fall detection by staging falls on a mat with a **team member only**, never the elder.

## 11. Reminders

| Platform | How | Priority |
|---|---|---|
| Android APK | `@capacitor/local-notifications`, daily at `schedule.time` on `schedule.days`, re-scheduled whenever the profile is saved | Should (F10) |
| Web | No reliable alarm. Show "Today's exercise ✓ / not yet" on the home screen. The family uses their own reminder | Must (fallback) |
| Telegram daily nudge to family | Needs server storage + cron, so it's deferred | Could (F12) |

## 12. Privacy and safety

- Camera frames are processed in memory on the device and **never uploaded or saved**.
- The AI receives only the `profile` fields in §7.1: no name, phone or contact.
- Name, phone and chatId stay in `localStorage` on the elder's device. Telegram receives only the template text.
- A disclaimer appears on the onboarding health screen and in the footer: "This app supports gentle exercise. It is not medical advice. Stop if you feel pain, dizziness or chest discomfort."
- Secrets (`LLM_API_KEY`, `TELEGRAM_BOT_TOKEN`) exist only in Vercel env vars. `.env.example` lists names without values.
- Demo video and screenshots: with the elder's and family's consent. Blur the phone number and chat details.

## 13. Project structure

```
src/
  onboarding/   screens, profile store
  safety/       filter.ts            (+ filter.test.ts)
  plan/         client.ts, validate.ts, defaultPlan.ts   (+ tests)
  pose/         camera.ts, landmarker.ts, smooth.ts, geometry.ts (+ tests)
  exercises/    library.ts, repCounter.ts, cues.ts       (+ tests)
  fall/         detector.ts          (+ detector.test.ts)
  session/      SessionScreen.tsx, controls
  notify/       telegram.ts (client calls)
  i18n/         en.json, ms.json, zh.json, ta.json
api/
  plan.ts  telegram/link.ts  notify.ts
public/
  videos/<exerciseId>.mp4  audio/<lang>/<cueId>.mp3
android/        (Capacitor, generated)
docs/           PRD.md, SPEC.md
```

## 14. Testing

| What | How |
|---|---|
| `geometry` (angles, distances) | Unit tests with known triangles |
| `repCounter` | Synthetic metric sequences: clean reps, jitter around the threshold (must not double-count), partial reps |
| `cues` | Peak below target → range cue, cooldown respected, praise prefix |
| `safety/filter` | Table tests: knee pain removes `knee_extension` and `sit_to_stand`; screening yes without clearance → gentle seated only; fall history → seated only |
| `safety/sessionLength` | Table tests: usual 20–30 min + 80+ → 10 (capped); usual 30+ + screening yes → 5; 0 days/week + usual 30+ → 5; options never exceed cap |
| `plan/validate` | Rejects unknown id, out-of-range reps, too many items, URL in message |
| `fall/detector` | Synthetic hip trajectories: real fall → trigger; fast sit-down → no; bend to pick up → no; walk out of frame normally → no |
| Real-world accuracy | Elder and team do 20 reps per exercise; compare app count vs. manual count (target ≥ 80%) |
| Dev-only landmark recorder | Download landmark JSON (no images) from a session to replay in tests. Disabled in production |

## 15. Acceptance criteria

- **F1** The family completes onboarding in < 5 min on the elder's device, and the profile persists after reload.
- **F2** Every `safety/filter` table test passes. The AI output can never include an exercise outside `allowed`.
- **F3** With the LLM env vars unset or the API failing, a valid default routine still appears within 10s.
- **F4** On the elder's device: ≥ 12 fps processing, and rep count within 80% of the manual count for the exercises in their routine.
- **F5** No more than 1 spoken cue per 5s. Range cues begin with praise.
- **F6/F8** Stop ends the session immediately. Help delivers a Telegram message within 10s.
- **F7** Completing a session delivers the summary to the linked Telegram chat.
- **F9** Staged mat falls trigger "Are you okay?". Sitting down fast and bending do not. With no response, `fall_possible` arrives at ~30s and `fall_no_response` at 3 min. Pressing I'm OK between them sends `fall_ok`. Zero false alerts in real elder sessions.
- **F10** The APK installs, the camera works, and the reminder fires at the set time.

## 16. Build plan

| Day | Work | Done when |
|---|---|---|
| **Thu 4 Dec (night)** | Vite scaffold, camera + PoseLandmarker + stick figure, `arm_raise` rep counter | Runs on the **elder's device**, fps measured |
| **Fri 5 Dec** | Library (6 exercises) + rep counter + cues + voice; record demo videos; onboarding + safety filter + default plan; **deploy to Vercel** | Elder does session #1 on the live link |
| **Sat 6 Dec** | `/api/plan` + validator; Telegram link + notify (summary, help); fall detector + "Are you okay?" | Elder session #2, family receives the summary |
| **Sun 7 Dec** | Capacitor APK + local notification (if time); fixes from sessions; README; 2-min demo video; **final commit before midnight** | Elder session #3, proof collected |
| **Mon 8 Dec** | Submit by 12:00. No new commits | — |

## 17. Environment variables

| Name | Where | Notes |
|---|---|---|
| `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` | Server | Gemini free tier via its OpenAI-compatible endpoint (swappable to another provider later) |
| `TELEGRAM_BOT_TOKEN` | Server | From @BotFather |
| `VITE_TELEGRAM_BOT_USERNAME` | Client | Bot username for the deep link (not secret) |
| `VITE_APK_URL` | Client | Android app download link on the landing page. Unset = `/downloads/chatgympt.apk` (bundled); empty = "coming soon" (not secret) |
