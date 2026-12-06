# Plan: ILMU models + shorter onboarding (7 Dec 2026, final commit 23:59)

Source: docs/NEXT-SESSION-ilmu-onboarding.md. Rule: explain in STE and wait for OK before any edit, install, commit or push.

## Task A: ILMU models
- [x] A0. ILMU facts from docs.ilmu.ai (linked from console.ilmu.ai), read 7 Dec:
  - Base URL `https://api.ilmu.ai/v1`. OpenAI-compatible: `POST /v1/chat/completions`.
  - `response_format: {type: "json_object"}` is listed as supported.
  - Start model: `ilmu-mini-v3.3` (pay-as-you-go, no plan needed). Flagship: `ilmu-v3.1`.
  - Key starts with `sk-`. User creates it in the console. Never in chat or repo.
  - TTS: `POST /v1/audio/speech`, models `ilmu-tts-v2` / `ilmu-tts-v2.1`, languages ms, en, zh (also id, yue). **No Tamil.** RM 0.08 per 1,000 chars.
  - Video: no video generation model (vision is image input only).
  - Rate limit: 60 requests/min per model (PAYG default). Out of credit = 402.
  - Free credit: none found in docs. PAYG is prepaid. ilmu-mini-v3.3 input approx. RM 0.20 / 1M tokens.
- [ ] A1. One local test call (key from env var, fake profile, no name/phone). Show raw JSON. **Needs the user's key in an env var.**
- [ ] A2. Set `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` in Vercel (user / Sheng Kuan). Probably no code change.
- [ ] A3. Provider-neutral key redaction in `upstreamMessage` (tests first).
- [ ] A4. Update `api/plan.test.ts`; test ms/zh/ta plans; check 8 s timeout.
- [ ] A5. ILMU TTS for ms + zh only; keep edge-tts for ta. Only if time is left.
- [ ] A6. Skip: no ILMU video model.
- [ ] A7. README env table + docs/AI-TOOLS.md.

## Task B: onboarding
- [x] B0. Read SPEC §4 and PRD. SPEC §4 says "one question per screen". A merge changes the SPEC; team must agree.
- [x] B1. Option 2 picked by the user (7 Dec).
- [x] B2. SPEC §4 update (one commit), after team OK.
- [x] B3. Tests first: flow.test.ts, profile.test.ts, safety tests unchanged.
- [x] B4. flow.ts, Onboarding.tsx, screens; Settings rows still work.
- [x] B5. i18n en/ms/zh/ta.
- [x] B6. Not needed: no new spoken text (merged screens reuse existing question keys).
- [~] B7. English run done on tablet (13 dots, 15 screens max); Home note checked at 320 px. Tamil run and 320 px merged screens not yet checked.

## Final
- [ ] npm test, npm run build, live site after Vercel deploy. Before 23:59.

## Review
- Onboarding v2 on branch feat/onboarding-v2: 19 -> 15 screens. npm test 722/722 pass, npm run build OK.
- Risk: no fall alerts until the family links Telegram; Home note shows it.
- Possible merge conflict with feature/landing-page (Onboarding.tsx, SPEC.md, en.json).

### How it works (for Q&A)
- Input: the answers on each screen. Output: the same Profile object as before.
- Key idea: `screenOrder()` lists screen IDs; merged screens hold two inputs in local state and send one patch with `next()`. The Profile shape did not change, so old saved data still loads.
- Judge question: "Did a shorter flow make it less safe?" Answer: no. Fall, health, doctor and contact questions are unchanged and the safety tests pass. Only Telegram moved to Settings, and Home warns until it is linked.
- Limits: merged screens need a scroll on small phones.
