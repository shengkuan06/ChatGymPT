# Elderly Exercise Coach (working name)

A web app that coaches an older person through a short, safe exercise routine using the tablet or phone camera, and keeps the family informed through Telegram.

- **Live camera guidance:** counts reps and gives spoken cues ("a little higher") in English, Malay, Mandarin or Tamil. Pose detection (MediaPipe) runs on the device.
- **Safe routine:** a code safety filter removes exercises that don't suit the person's pain areas, fall history or health answers. The AI (Gemini) only chooses and orders exercises from a fixed library. A built-in default plan is used if the AI is unavailable.
- **Family in the loop:** a Telegram message when the session is done, an "I need help" button, and a fall check ("Are you okay?") that alerts the family if there is no answer.
- **No accounts, no database:** everything stays in the device's browser storage.

Built for ILMUcode: Jom Bina (YTL AI Labs), Dec 2026. See [PRD.md](PRD.md) and [SPEC.md](SPEC.md) for details.

**Live app:** `<VERCEL_URL>` (placeholder until deployed)
**Telegram bot:** `@<BOT_USERNAME>` (placeholder)

> This app supports gentle exercise. It is not medical advice. Stop if you feel pain, dizziness or chest discomfort.

## Run it locally

Requires Node.js 24 (`engines` in package.json).

```bash
npm ci
npm run dev      # app at http://localhost:5173
npm test         # unit tests (Vitest)
npm run build    # type check + production build into dist/
```

`npm run dev` serves the front end only. The `/api/*` functions run on Vercel. Without them the app still works: it uses the default plan, and Telegram shows "not set up yet". To run the API locally, use `npx vercel dev` with the env vars below.

The camera needs `localhost` or HTTPS.

## Environment variables

Copy `.env.example` to `.env` for local use. Never commit `.env`. In production, set these in Vercel's project settings.

| Name | Side | Purpose |
|---|---|---|
| `LLM_BASE_URL` | server | OpenAI-compatible endpoint (default: Gemini's) |
| `LLM_API_KEY` | server, **secret** | Gemini API key. Unset → `/api/plan` returns 503 and the app uses the default plan |
| `LLM_MODEL` | server | A Gemini Flash model |
| `TELEGRAM_BOT_TOKEN` | server, **secret** | From @BotFather. Unset → Telegram features are off, the app keeps working |
| `VITE_TELEGRAM_BOT_USERNAME` | client | Bot username for the connect link (not secret) |
| `CAP_SERVER_URL` | Android build only | The live https Vercel URL, see below |

## Android APK (optional)

The APK is the same web app wrapped with Capacitor. It loads the live site, so `/api` works.

```bash
npm run build
CAP_SERVER_URL=<VERCEL_URL> npx cap sync android   # must be https
npx cap open android                              # build the APK in Android Studio
```

Note: Capacitor's docs say `server.url` is **not intended for production** (it is meant for live reload). We use it only for this demo APK. The APK **needs a network connection** to open at all, because it loads the live site.

## Privacy

- Camera frames are processed in memory on the device. They are **never uploaded or saved**.
- To build the routine, `/api/plan` sends Gemini only an anonymous exercise profile (age range, mobility, pain areas, activity, preferred length, language): no name, phone number or contact. On Gemini's free tier, Google may use this data to improve its models.
- The phone number and Telegram chat ID stay in the elder's device storage. Telegram receives fixed message templates that include the name entered during setup, up to 30 characters (e.g. "Ah Ma finished today's exercise").
- API keys exist only as server environment variables.

## Project layout

```
src/        React app: onboarding, session, pose, exercises, safety, plan, fall detection, notify
api/        Vercel functions: plan.ts, notify.ts, telegram/link.ts
public/     demo videos and fallback voice audio
android/    Capacitor Android project
docs/       contract, tasks, QA reports
```
