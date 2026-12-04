# PRD: Elderly Exercise Coach (working name, TBC)

**Hackathon:** ILMUcode: Jom Bina (YTL AI Labs). Build week 1–7 Dec 2026, submission 8 Dec 2026 12:00.
**Status:** Draft v1, 4 Dec 2026. Decisions from the grilling session are marked ✅. Open items are listed in §11.

---

## 1. Problem

Older Malaysians need regular, gentle exercise, yet many don't do it:

- About 12% of Malaysians are 60+, projected to reach 17.3% by 2040 (DOSM).
- About 3 in 10 older persons are not physically active, and only 14% are "ageing well" (NHMS 2025).

For our real user, the problems are:
1. **No one guides them.** They don't know which moves are safe for their knees or back.
2. **No one notices.** Their children work and can't tell whether Mum exercised today.
3. **Apps are hard.** Typical fitness apps assume a young, tech-comfortable user.

## 2. Real user ✅

| Role | Who | What they do |
|---|---|---|
| **Elder (primary)** | Team member's own grandparent or older relative (details in §11) | Presses one big **Start** button, follows the video and voice |
| **Family member (secondary)** | Their adult child or grandchild | Does onboarding with the elder, connects Telegram, gets daily updates and alerts |

**Operating model ✅:** the family sets up, and the elder only exercises. The elder never types.

## 3. Goals

1. The elder completes a **10-minute personalised, safe routine** with **live camera guidance**: rep counting plus spoken cues such as "a little higher."
2. The family **knows it happened**, through a Telegram message: "Mum finished today ✅".
3. The family is **alerted** if the elder seems to have fallen during exercise, or presses **"I need help."**
4. **Shipped live** by 7 Dec, with real use by the elder as proof.

## 4. Non-goals (v1)

- ❌ 24/7 fall monitoring. Detection only works **during an exercise session**, while the camera is on.
- ❌ Medical advice, diagnosis or physiotherapy claims.
- ❌ AI-invented exercises. The AI only **chooses from our fixed library** ✅.
- ❌ Recording, uploading or storing camera video ✅.
- ❌ Database, user accounts and login ✅. Data stays on the elder's device. **Supabase** is the planned next step for a family dashboard, daily Telegram reminders (scheduled jobs) and history across devices.
- ❌ Multi-elder dashboard and care-centre group mode (future).
- ❌ A separate native Kotlin app. Android is a Capacitor wrapper of the web app ✅.
- ❌ 3D avatar. v1 uses recorded demo videos.

## 5. Core demo moment ✅

> Grandma raises her arms. The camera sees her wrists stop below shoulder height. The voice says *"Good! A little higher!"* She reaches higher, the rep counts, and her child's phone later shows *"Mum finished today ✅"*.

## 6. User journeys

### 6.1 First-time setup (family + elder, about 5 min)
1. The family opens the website on the elder's tablet.
2. Onboarding asks one question per screen with large tap buttons (see SPEC §4): name, language, age range, mobility, pain areas, activity level, **usual exercise type and how long each time**, falls in the past 12 months, health screening, preferred time, session length (pre-filled from their usual duration, capped for safety), emergency contact, camera consent.
3. If any health-screening answer is "yes": show **"Please check with a doctor first"** and limit the plan to gentle seated exercises.
4. The family connects Telegram by scanning a QR code or tapping a link, which opens the bot.
5. The app builds the routine: safety filter → AI chooses and orders → validation → default plan on failure.
6. Show the routine: "Ah Ma's plan: 5 exercises, 10 minutes".

### 6.2 Daily exercise (elder)
1. The reminder arrives: an Android notification (APK), and/or the family receives a Telegram nudge if this is built.
2. The elder taps **Start**, and the camera permission is already granted.
3. "Can I see you?" check: if body parts aren't visible, the voice says "Move back a little."
4. For each exercise: the demo video plays on one side, the elder's camera with a stick-figure overlay shows on the other, and the rep counter and voice cues run.
5. A big **Stop / I feel pain** button is always visible. **"I need help"** alerts the family.
6. When finished, the screen shows "Well done!" and the family receives the summary on Telegram.

### 6.3 Fall during a session
1. The camera detects a fast drop, a lying-down body, then little movement for about 10s.
2. Full screen and voice ask: "Are you okay?", with a big **I'm OK** button, for up to 3 minutes.
3. **Two-step alert ✅:** with no response at **30s**, the family gets "⚠️ may have fallen, still checking". If the elder then presses I'm OK, they get "✅ false alarm". With no response at **3 min**, they get "🆘 no response, call or go now".

## 7. Feature scope

| # | Feature | Priority | Notes |
|---|---|---|---|
| F1 | Onboarding (family-assisted) | **Must** | One question per screen, tap answers |
| F2 | Safety filter (code) | **Must** | Never decided by the AI |
| F3 | AI routine selection + validator + default plan | **Must** | AI picks IDs from the safe list only |
| F4 | Guided session: demo video + camera + rep counting | **Must** | MediaPipe Pose in the browser |
| F5 | Posture cues (voice, praise first) | **Must** | Max 1 cue per ~5s |
| F6 | Stop / I feel pain button | **Must** | Ends the session safely |
| F7 | Family Telegram: session summary | **Must** | Fixed message templates only |
| F8 | "I need help" button → family alert | **Must** | Cheap and high value |
| F9 | Fall detection during session + "Are you OK?" | **Should** | Riskiest, so built after F1–F8 |
| F10 | Android APK (Capacitor) + daily local notification | **Should** | Bonus. The website is the main deliverable |
| F11 | Weekly streak screen | **Could** | |
| F12 | Telegram daily reminder to family | **Could** | Needs server storage and cron |
| F13 | Multi-language voice (BM / Mandarin / Tamil / English) | **Could** | v1: the elder's language + English |

## 8. Success metrics (by 7 Dec)

| Metric | Target |
|---|---|
| Real elder sessions completed | **≥ 3 sessions** on separate days, 5–7 Dec |
| Rep-count accuracy vs. manual count | **≥ 80%** over 20 reps per exercise |
| False fall alerts in real sessions | **0** |
| Family onboarding time | **< 5 min** |
| Proof for submission | Photo/screenshot of the elder exercising + a quote + a Telegram summary screenshot |

## 9. Constraints

- **Time:** 4 Dec (evening) to 7 Dec. Commits must be dated 1–7 Dec.
- **Live link:** a public website (Vercel). Judges open the website, not the APK.
- **Cost:** free tiers only (Vercel Hobby, Telegram Bot API, **Gemini API free tier** ✅).
- **Device:** the elder's tablet or phone browser (Chrome). Performance not yet measured.
- **Code reuse:** don't copy iSuara's code (no licence). Build our own on MediaPipe.

## 10. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| MediaPipe too slow on the elder's device | Core feature broken | Test tonight. Use the `lite` model, lower resolution, and ~15 fps processing |
| Poor lighting or baggy clothes reduce accuracy | Missed reps, frustration | Count generously, add an "I did it" manual button, give a lighting tip during setup |
| Elder can't use it alone | No real usage | Family-assisted model, one Start button, voice-led |
| AI unavailable or bad output | No plan | Validator + default plan per profile |
| Fall false alarms | Family panic, loss of trust | 3-condition rule, a 30s check before any message, and a "false alarm" follow-up. Label it "during exercise only" |
| Injury during exercise | Harm | Seated-first library, health screening, Stop button, disclaimer |
| Capacitor WebView camera issues | No APK | APK is optional. The web app is complete without it |
| Abuse of the notify endpoint | Spam | Fixed message templates, rate limit, chat ID only from the link flow |

## 11. Open items (assumed defaults, confirm with the real user)

| Item | Default assumed in SPEC |
|---|---|
| Elder's age, language, mobility, device | 70s, one main language + English, can sit unaided, Android tablet with Chrome |
| Team size and skills | Solo or 2, JavaScript/React, ~25–30 h |
| Family accepts Telegram | Yes (fallback: WhatsApp click-to-send link, needs a manual tap) |
| AI provider | ✅ Decided: Gemini free tier, with the default plan as fallback |
| App name | TBC |
