# 🏋️ ChatGymPT

**An AI exercise coach for older people. It watches through the phone or tablet camera, counts every rep, speaks in their language, and tells the family on Telegram when they are done, or if they fall.**

[![Live demo](https://img.shields.io/badge/Live%20demo-ilmu--hackathon.vercel.app-success?logo=vercel)](https://ilmu-hackathon.vercel.app/)
![React](https://img.shields.io/badge/React-TypeScript-3178C6?logo=typescript&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![MediaPipe](https://img.shields.io/badge/Google-MediaPipe-4285F4?logo=google&logoColor=white)
![three.js](https://img.shields.io/badge/three.js-000000?logo=threedotjs&logoColor=white)
![Blender](https://img.shields.io/badge/Blender-E87D0D?logo=blender&logoColor=white)
![Android Studio](https://img.shields.io/badge/Android%20Studio-3DDC84?logo=androidstudio&logoColor=white)
![ILMU GLM](https://img.shields.io/badge/LLM-ILMU%20GLM-7B2FF7)
![Telegram](https://img.shields.io/badge/Telegram-Bot-26A5E4?logo=telegram&logoColor=white)
![Tests](https://img.shields.io/badge/tests-Vitest-6E9F18?logo=vitest&logoColor=white)

**▶️ Try it:** https://ilmu-hackathon.vercel.app/

<!-- DEMO VIDEO: on GitHub, edit this file, drag "video demo (for GitHub).mp4" onto this line, and keep the
https://github.com/user-attachments/assets/... line GitHub inserts. It shows as a video player. -->



https://github.com/user-attachments/assets/834fdd9b-5e1e-4372-bbd2-47153c3f9922




We built ChatGymPT for ILMUcode: Jom Bina (YTL AI Labs), Dec 2026. It is a React + TypeScript web app that also ships as an Android app. Google MediaPipe tracks the body on the device, an LLM builds each person's plan, and a 3D coach made with Blender and three.js shows every move. We built it for older users first, so every screen has one big button, large text and a voice that reads aloud. It runs best on a tablet or phone propped up so the whole body is in view.

> This app supports gentle exercise. It is not medical advice. Stop if you feel pain, dizziness or chest discomfort.

---

## 📑 Contents

- [🎬 Demo](#-demo)
- [💡 Why it exists](#-why-it-exists)
- [🦄 Features](#-features)
- [👵 How to use it](#-how-to-use-it)
- [⚙️ How it works](#️-how-it-works)
- [📦 Tech stack](#-tech-stack)
- [🛠️ The process](#️-the-process)
- [📚 What we learned](#-what-we-learned)
- [🔒 Privacy by design](#-privacy-by-design)
- [⚠️ Known limitations](#️-known-limitations)
- [👥 Team](#-team)
- [🧑‍💻 Run it yourself](#-run-it-yourself)

## 🎬 Demo

| Video | What it shows |
|---|---|
| [Full walkthrough](https://drive.google.com/file/d/1pbbEYxGutCp0J70b-C40k7Cpdwr6cIWd/view) | The whole app from start to finish |
| [Onboarding → plan → workout](https://drive.google.com/file/d/1vrQ-GeVmrdM25bzOlMrbO7gGc54qe25a/view) | Onboarding questions, the personal plan, a full workout, the 3D demos and levelling up |
| [Fall detection](https://drive.google.com/file/d/1SNKG6sbPTZgMAy1BYbIawgDh-qohXZeW/view) | A fall, the "Are you okay?" screen, and the alert to the family |
| [Connecting Telegram](https://drive.google.com/file/d/1nvzEOgdYZVd1R05VORwsSrWLyyikTgOw/view) | The family links the bot in a few taps |
| [Telegram messages](https://drive.google.com/file/d/1OPaRrvB52a8YbNBBh7OSr9wcDK4EvkJt/view) | What the family receives |

## 💡 Why it exists

Older Malaysians need regular, gentle exercise, but:

1. **No one guides them.** They don't know which moves are safe for their knees or back.
2. **No one notices.** Their children work and can't tell whether Mum exercised today.
3. **Apps are hard.** Most fitness apps are built for young, tech-comfortable users.

ChatGymPT solves all three. The family sets it up once, and after that the elder only presses one big **Start** button.

## 🦄 Features

| | Feature | What it means for the elder and family |
|---|---|---|
| 🧠 | **AI plan made for them** | A few short onboarding questions: age, mobility, pain areas, falls, a health check and usual exercise. An LLM then builds a personal routine, using only exercises from our safe list. |
| 🧓 | **Exercises built for older bodies** | 34 exercises in 4 groups: gentle seated moves, chair-supported balance, **Chinese exercise (tai chi, Baduanjin)** and light **weight training** (dumbbells, ankle weights, wall push-ups). |
| 🧍 | **3D demo coach** | A 3D coach, built with Blender and three.js, shows every move on screen, so the elder just copies it. |
| 📷 | **Live camera coaching** | Body tracking with Google MediaPipe counts reps. It gives spoken cues like *"A little higher!"* in English, Malay, Mandarin or Tamil. |
| 🚨 | **Fall detection** | If the elder falls during a session, the app asks *"Are you okay?"* If there is no answer, the family gets a Telegram alert. |
| 📲 | **Family on Telegram** | A "Mum finished today ✅" message after each session, an **I need help** button, and fall alerts. |
| 🔓 | **No login** | No sign-up, no password, no email. Data stays on the elder's own phone. |

## 👵 How to use it

1. **The family sets it up once.** Open the [live app](https://ilmu-hackathon.vercel.app/) and answer a few big-button questions about the elder. A voice reads each one aloud.
2. **Connect Telegram.** Scan the QR code or tap the link to join the bot.
3. **The elder presses Start.** The 3D coach shows a move, the camera counts the reps and the voice cheers them on.
4. **The family gets the news.** A "finished" message after each session, and an alert if something goes wrong.

## ⚙️ How it works

```mermaid
flowchart LR
  A[Family does onboarding] --> B[Safety filter<br/>code]
  B --> C[LLM picks and orders exercises]
  C --> D[Validator]
  D --> E[Plan]
  C -. fails or down .-> F[Built-in default plan] --> E
  G[Elder presses Start] --> H[3D demo + camera]
  H --> I[MediaPipe on device]
  I --> J[Rep counter, voice cues, fall detector]
  J --> K[Telegram to family]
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

## 📦 Tech stack

| Part | Choice | Why |
|---|---|---|
| Front end | React + Vite + TypeScript | Fast, and one code base for web and Android |
| Body tracking | Google MediaPipe Pose Landmarker (lite model, GPU with CPU fallback) | Runs on the device, so no video leaves the phone |
| 3D demo | Blender (models and animation) + three.js (in the browser) | A lightweight 3D coach that runs on any phone |
| AI plan | ILMU **ilmu-mini-v3.3** (OpenAI-compatible endpoint) | Called once to build the plan, never during exercise |
| Server | **Vercel** serverless functions (`/api`) | No server to manage, free to host |
| Android | **Capacitor** (`cap sync android`) | The APK loads the live Vercel site, so **every web update reaches the phone app automatically**, with no reinstall |
| Storage | The device's local storage, no database | **No login**: less friction for older users, and data stays on their phone |
| Alerts | Telegram Bot API | Families already use Telegram, so there is no extra app to install |
| Testing | Vitest | Unit tests for the safety filter, plan validator, rep counter and fall detector |

## 🛠️ The process

1. **The idea.** We started as a team by brainstorming and picked one problem: older people exercising alone at home, with no one to guide them and no one who knows if they did it.
2. **The design.** We collected UI references from [Mobbin](https://mobbin.com/) and shaped them for older eyes and hands: big buttons, large text, one question per screen.
3. **The first version.** We built the two core pieces first:
   - camera body-movement detection, using Google's MediaPipe model inside our own harness of smoothing, per-exercise thresholds and guardrails
   - an LLM that builds a personal plan from the onboarding answers, with safety rules kept in code
4. **The pivot: "this is too simple."** The first version worked, but felt thin. So we added exercises that suit older people, like **tai chi** and **Baduanjin (八段锦)**, plus light weights and balance work, and then **fall detection** with Telegram alerts.
5. **Thinking like an elder.** We asked ourselves how a grandparent would follow a move written only as text. They wouldn't. So we made a **3D coach** in **Blender** and brought it into the app with **three.js**, so they can simply copy the moves.

## 📚 What we learned

### 🧍 Building 3D demos with Claude Code and Blender
- **AI-assisted 3D:** None of us were 3D artists. We used **Claude Code** together with **Blender** to build the coach model and animate each exercise, then played the animations in the browser with three.js.
- **Movement that reads clearly:** A move has to look slow and obvious for an older viewer, not just correct.

### 📷 Camera body-movement detection
- **A model is not a product:** MediaPipe gives 33 body points, but raw points are shaky. Counting reps reliably needed smoothing, per-exercise thresholds and rules for when the person leaves the frame.
- **Tuning with real data:** We built a landmark recorder to capture body points from test sessions, then tuned each exercise's thresholds against that data instead of guessing.
- **Telling a fall from a sit:** Hip movement alone can mistake sitting down fast for a fall, so the detector has to separate the two before it alerts anyone.

### 👵 Designing for older users
- **One action per screen:** Every extra button is a place to get stuck. No login, one big Start button, and a voice that reads everything aloud.
- **Safety in code, not in the AI:** The LLM can only choose from a list that code has already filtered, and the server checks its answer, so a bad AI reply can't produce an unsafe plan.

## 🔒 Privacy by design

- **Camera frames never leave the device.** They are processed in memory, never uploaded or saved.
- The LLM receives only an anonymous profile: age range, mobility, pain areas, activity level, preferred session length and language. It gets no name and no phone number.
- The phone number and the Telegram chat ID stay in the device's storage.
- Telegram receives fixed message templates. The only personal detail in them is the name entered at setup, up to 30 characters.
- API keys exist only as server environment variables.

## ⚠️ Known limitations

- **The whole body must be in view.** Tracking pauses when the person leaves the frame, and poor light makes it less accurate.
- **Fall detection is a safety net, not a medical device.** It watches hip movement, so it can miss some falls or flag a sudden movement.
- **Data lives on one device.** No login means no cloud backup: clearing the browser's data resets the profile.
- **The Android APK needs a network connection** because it loads the live site. Capacitor's docs say `server.url` is meant for live reload, not production; we use it only for this demo APK.
- **The camera needs HTTPS or `localhost`.**

## 👥 Team

| Name | Role |
|---|---|
| Goh Sheng Kuan | **Team leader**: app idea and brainstorming, system design, tech stack decisions |
<!-- Add teammates here: | Name | Role | -->

---

## 🧑‍💻 Run it yourself

### Run it locally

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

### Environment variables

Copy `.env.example` to `.env` for local use. Never commit `.env`. In production, set these in Vercel's project settings.

| Name | Side | Purpose |
|---|---|---|
| `LLM_BASE_URL` | server | ILMU's OpenAI-compatible endpoint (if unset, the code falls back to Gemini's) |
| `LLM_API_KEY` | server, **secret** | ILMU API key. If unset, `/api/plan` returns 503 and the app uses the default plan |
| `LLM_MODEL` | server | `ilmu-mini-v3.3` |
| `TELEGRAM_BOT_TOKEN` | server, **secret** | From @BotFather. If unset, Telegram features are off and the app keeps working |
| `VITE_TELEGRAM_BOT_USERNAME` | client | Bot username for the connect link (not secret) |
| `CAP_SERVER_URL` | Android build only | The live https Vercel URL |

### Android app

The APK is the same web app, wrapped with Capacitor. It loads the live site, so `/api` works and web updates reach the phone without a new APK.

```bash
npm run build
CAP_SERVER_URL=https://ilmu-hackathon.vercel.app npx cap sync android
npx cap open android        # build the APK in Android Studio
```

### Project layout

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
