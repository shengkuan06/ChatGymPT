# ChatGymPT

**An AI exercise coach for older people. It watches through the phone or tablet camera, counts every rep, speaks in their language, and tells the family on Telegram when they are done, or if they fall.**

**Live app:** https://ilmu-hackathon.vercel.app/
Built for ILMUcode: Jom Bina (YTL AI Labs), Dec 2026.

> This app supports gentle exercise. It is not medical advice. Stop if you feel pain, dizziness or chest discomfort.

---

## Why it exists

Older Malaysians need regular, gentle exercise, but:

1. **No one guides them.** They don't know which moves are safe for their knees or back.
2. **No one notices.** Their children work and can't tell whether Mum exercised today.
3. **Apps are hard.** Most fitness apps are built for young, tech-comfortable users.

ChatGymPT solves all three. The family sets it up once, and after that the elder only presses one big **Start** button.

## What makes it stand out

| | Feature | What it means for the elder and family |
|---|---|---|
| 🧠 | **AI plan made for them** | A few short onboarding questions: age, mobility, pain areas, falls, a health check and usual exercise. An LLM then builds a personal routine, using only exercises from our safe list. |
| 🧓 | **Exercises built for older bodies** | 34 exercises in 4 groups: gentle seated moves, chair-supported balance, **Chinese exercise (tai chi, Baduanjin)** and light **weight training** (dumbbells, ankle weights, wall push-ups). |
| 🧍 | **3D demo coach** | A 3D model that made with **Ilmu code**, shows every move on screen, so the elder just copies it. |
| 📷 | **Live camera coaching** | Body tracking with Google MediaPipe counts reps. It gives spoken cues like *"A little higher!"* in English, Malay, Mandarin or Tamil. |
| 🚨 | **Fall detection** | If the elder falls during a session, the app asks *"Are you okay?"* If there is no answer, the family gets a Telegram alert. |
| 📲 | **Family on Telegram** | A "Mum finished today ✅" message after each session, an **I need help** button, and fall alerts. |
| 🔓 | **No login** | No sign-up, no password, no email. Data stays on the elder's own phone. |

## How it works

```
 Family does onboarding ──▶ Safety filter (code) ──▶ LLM picks & orders exercises ──▶ Validator ──▶ Plan
                                                                (fallback: built-in default plan)

 Elder presses Start ──▶ 3D demo + camera ──▶ MediaPipe (on device) ──▶ rep counter, voice cues, fall detector
                                                                                     │
                                                                Telegram to family ◀─┘
```

### 1. Onboarding → personalised plan (LLM)
- One question per screen, with big buttons. A voice reads each question aloud.
- **Safety is handled by code, not by the AI.** A filter removes exercises that don't suit the person's pain areas, fall history or health-check answers. A "yes" on the health check limits the plan to gentle seated moves.
- The LLM (ILMU's **ilmu-mini-v3.3**, through an OpenAI-compatible API) **chooses and orders** exercises, using only the allowed list. It cannot invent exercises.
- The server checks the AI's answer before the app uses it:
  - it may use only allowed exercises
  - it must start and end with breathing
  - it must have 3 to 7 items
- If the AI fails or is down, the app uses a built-in default plan, so it always works.

### 2. Camera coaching (Google MediaPipe, plus our own harness and guardrails)
- Google's MediaPipe Pose Landmarker finds 33 body points about 15 times a second, **on the device**.
- Around the model we built our own layer:
  - smoothing, so shaky tracking doesn't cause miscounts
  - a tracker and thresholds tuned for each exercise
  - rep counting and posture cues
  - guardrails: counting stops and the screen says it can't see the person when they leave the frame, and they can stop for pain at any time
- A built-in landmark recorder captures body points from test sessions, so the team can tune the thresholds.

### 3. Fall detection
- The app watches hip movement during a session. A real fall triggers an alert. Sitting down fast or bending over does not.
- **The alert has two steps:** first a full-screen *"Are you okay?"* with a huge **I'm OK** button, then:
  - **10 s** with no answer: Telegram tells the family *"may have fallen"*
  - **1 min** with no answer: an urgent *"please go to them now"*
  - Pressing **I'm OK** sends *"false alarm"*.

### 4. Telegram
The family connects the bot by scanning a QR code or tapping a link. After that they get:
- a "finished" message after each session
- help requests
- fall alerts

## Tech stack

| Part | Choice | Why |
|---|---|---|
| Front end | React + Vite + TypeScript | Fast, and one code base for web and Android |
| Body tracking | Google MediaPipe Pose Landmarker (lite model, GPU with CPU fallback) | Runs on the device, so no video leaves the phone |
| 3D demo | three.js | A lightweight 3D model in the browser |
| AI plan | ILMU **ilmu-mini-v3.3** (OpenAI-compatible endpoint) | Called once to build the plan, never during exercise |
| Server | **Vercel** serverless functions (`/api`) | No server to manage, free to host |
| Android | **Capacitor** (`cap sync android`) | The APK loads the live Vercel site, so **every web update reaches the phone app automatically**, with no reinstall |
| Storage | The device's local storage, no database | **No login**: less friction for older users, and data stays on their phone |
| Alerts | Telegram Bot API | Families already use Telegram, so there is no extra app to install |

## Privacy by design

- **Camera frames never leave the device.** They are processed in memory, never uploaded or saved.
- The LLM receives only an anonymous profile: age range, mobility, pain areas, activity level, preferred session length and language. It gets no name and no phone number.
- The phone number and the Telegram chat ID stay in the device's storage.
- Telegram receives fixed message templates. The only personal detail in them is the name entered at setup, up to 30 characters.
- API keys exist only as server environment variables.

---

## Run it locally

Requires Node.js 24.

```bash
npm ci
npm run dev      # app at http://localhost:5173
npm test         # unit tests (Vitest)
npm run build    # type check + production build into dist/
```

`npm run dev` serves only the front end. Without `/api`:
- the app uses the default plan
- Telegram shows "not set up yet"

To run the API locally, use `npx vercel dev` with the environment variables below. The camera needs `localhost` or HTTPS.

## Environment variables

Copy `.env.example` to `.env` for local use. Never commit `.env`. In production, set these in Vercel's project settings.

| Name | Side | Purpose |
|---|---|---|
| `LLM_BASE_URL` | server | ILMU's OpenAI-compatible endpoint (if unset, the code falls back to Gemini's) |
| `LLM_API_KEY` | server, **secret** | ILMU API key. If unset, `/api/plan` returns 503 and the app uses the default plan |
| `LLM_MODEL` | server | `ilmu-mini-v3.3` |
| `TELEGRAM_BOT_TOKEN` | server, **secret** | From @BotFather. If unset, Telegram features are off and the app keeps working |
| `VITE_TELEGRAM_BOT_USERNAME` | client | Bot username for the connect link (not secret) |
| `CAP_SERVER_URL` | Android build only | The live https Vercel URL |

## Android app

The APK is the same web app, wrapped with Capacitor. It loads the live site, so:
- `/api` works
- web updates reach the phone without a new APK

```bash
npm run build
CAP_SERVER_URL=https://ilmu-hackathon.vercel.app npx cap sync android
npx cap open android        # build the APK in Android Studio
```

Two limits:
- Capacitor's docs say `server.url` is meant for live reload, not for production. We use it only for this demo APK.
- The APK needs a network connection to open.

## Project layout

```
src/
  onboarding/    question screens, profile store
  safety/        safety filter, session-length caps
  plan/          plan client, validator, default plan
  exercises/     exercise library, trackers, rep counter, cues
  pose/          camera + MediaPipe, smoothing
  avatar3d/      3D demo model and animations
  fall/          fall detector
  session/       live exercise screen
  notify/        Telegram client
api/             Vercel functions: plan.ts, notify.ts, telegram/link.ts
android/         Capacitor Android project
docs/            contract, tasks, QA reports
```

More detail: [PRD.md](PRD.md) (what and why) and [SPEC.md](SPEC.md) (how).
