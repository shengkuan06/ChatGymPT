# Next session: ILMU models + shorter onboarding

Paste this file into a new Claude Code session started in `C:\Users\eezha\ChatGymPT`.
Written 6 Dec 2026. Final commit: **Mon 7 Dec 2026 23:59**. Submit 8 Dec 12:00 (no commits after the final one).

---

## 1. Rules (read first, follow every time)

**How to work**
1. Before ANY change (edit, install, commit, push), tell the user in short ASD-STE100 Simplified Technical English:
   why, how it is made, what it connects to and through which tech stack, how it works under the hood, risks and issues,
   and what you need from the user. Then **wait for an explicit OK**. Reading, scanning and planning need no OK.
2. Plan first. Put the plan in `tasks/todo.md` as checkboxes. Mark items done as you go. Add a review section at the end.
3. Prove it works. Define success first. Before you say "done", run `npm test` and `npm run build` and show the output.
   For UI changes, also check in the browser (tablet size and 320 px phone width).
4. Write all replies and code comments in Simplified Technical English: short sentences, active voice, plain words.
   Explain bottom-up: start from the simplest fact, define each term the first time.
5. After each major task, add a short "How it works (for Q&A)" part: input, output, key idea in 2–3 sentences,
   one likely judge question with its answer, known limits. Judges can ask any member about any part.
6. If the work goes wrong, stop and re-plan. No temporary fixes. Find root causes.
7. After the user corrects you, add the pattern to `tasks/lessons.md`. Read that file at the start.

**Repo rules (from CLAUDE.md)**
8. Source of truth: SPEC.md > PRD.md > docs/CONTRACT.md > docs/tasks.md. No features outside PRD.md.
9. [SAFETY] tasks: write the tests first.
10. Never commit `.env` or any API key. Keys go only in Vercel env vars.
11. Names, phone numbers and camera frames never leave the device (SPEC §12). Do not send them to any model.

**Git**
12. Work on a feature branch (`feat/ilmu-models`, `feat/onboarding-v2`). Push the branch.
13. Never push to `master` without the user's OK on the exact change list.
14. Commit messages list in detail what was added (the user forwards them to Sheng Kuan for review).
15. Vercel blocks deploys from pushes by non-team members. After a push to `master`, Sheng Kuan must approve
    or redeploy on Vercel, or push one commit himself. Check the live site afterwards:
    https://ilmu-hackathon.vercel.app/

**Hackathon rule**
16. ILMUcode must be the main build tool. Note any code from other AI tools (Claude Code) with where and why,
    in `docs/AI-TOOLS.md`.

---

## 2. Task A: switch the models to ILMU

### What exists now (checked 6 Dec)
| Part | Now | Where |
|---|---|---|
| Plan writer (LLM) | Gemini Flash through an OpenAI-compatible API (`POST {LLM_BASE_URL}/chat/completions`, `response_format: json_object`, 8 s timeout). Falls back to a built-in plan if it fails. | `api/plan.ts`, env `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`; README table |
| Narration (fallback MP3s) | Microsoft edge-tts (`ms-MY-YasminNeural`, `zh-CN-XiaoxiaoNeural`, `ta-MY-KaniNeural`), 39 files per language | `scripts/gen-voice.py` → `public/audio/{ms,zh,ta}` |
| Live voice | Device Web Speech API (no provider) | `src/session/voice.ts` |
| Demo videos | Files in `public/` (check how they were made) | `public/` |

Note: `api/plan.ts` has Gemini-specific code (`upstreamMessage` redacts `AIza…` keys). Check it still works for another provider.

### Tasks
- [ ] **A0 (needs the user).** Get the ILMU API facts from the official ILMU console (console.ilmu.ai). A web search on 6 Dec found no public docs, so **do not guess**:
  - API key (the user creates it; never paste it in chat or in a file in the repo)
  - base URL, and whether it is OpenAI-compatible (`/chat/completions`)
  - model names; whether `response_format: json_object` works
  - whether ILMU has text-to-speech (Malay, Chinese, Tamil?) and any video model
  - rate limits and free credit
- [ ] **A1.** Test one call from a local script, with the key from an env var only. Use a fake profile with no name or phone. Show the raw JSON.
- [ ] **A2.** If OpenAI-compatible: no code change. Set `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` in Vercel (the user or Sheng Kuan does this in the Vercel dashboard). If not: change only the request/response mapping in `api/plan.ts` and keep the fallback plan.
- [ ] **A3.** Make the error redaction in `upstreamMessage` provider-neutral (redact the actual key value, not only `AIza…`). Test first.
- [ ] **A4.** Update `api/plan.test.ts` for the new provider shape. Run the plan in Malay, Chinese and Tamil; check the language and that `validatePlan` accepts it. Check the 8 s timeout is enough.
- [ ] **A5 (only if ILMU has TTS).** Add an ILMU option to `scripts/gen-voice.py`, regenerate `public/audio`, listen to 3 files per language. `src/session/voice-files.test.ts` must pass. If ILMU has no TTS for a language, keep edge-tts for it and say so in `docs/AI-TOOLS.md`.
- [ ] **A6 (only if ILMU has video).** Decide with the user which demo videos to remake. The "animated presentation video" is a separate task.
- [ ] **A7.** Update README (env table: ILMU instead of Gemini) and `docs/AI-TOOLS.md`.

### Risks
- ILMU may not be OpenAI-compatible, or may ignore `json_object`. Then the plan falls back to the default every time. Check with A1 before changing anything.
- A slower model may hit the 8 s timeout.
- The prompt sends age band, mobility, pain areas and activity only. Keep it that way: no name, no phone.
- If ILMU has no TTS or video, say so plainly. Do not fake it.

---

## 3. Task B: better onboarding questions

### Goal (from the team, Tadaaa)
- fewer questions
- better retention and user dedication
- understand the user's basic health conditions

### What exists now (19 screens, `src/onboarding/flow.ts` `screenOrder`)
welcome → language → name → age → mobility → pain → activity → [usual → duration if active] → fall → health → [doctor if any health "yes"] → schedule → minutes → contact → telegram → consent → camera → plan

Every answer is used. Do not delete one without moving its use:
| Answer | Used by |
|---|---|
| age, mobility, pain, activity, usual duration | `safety/filter.ts`, `safety/sessionLength.ts`, plan prompt |
| fall in past 12 months | `safety/filter.ts`, `safety/sessionLength.ts` **[SAFETY]** |
| health screening, doctor | `safety/screening.ts` **[SAFETY]** |
| usual exercise | plan prompt only |
| schedule | reminders |
| minutes | plan length |
| contact, telegram | family alerts, fall alerts **[SAFETY]** |

### Tasks
- [ ] **B0.** Read SPEC.md §4 (onboarding) and PRD.md. The SPEC lists the screens and wins over everything else. Any change to the screen list is a SPEC change, so the team must agree first.
- [ ] **B1.** Propose 2–3 options to the user, each with a screen count, what it removes or merges, and the safety effect. Ideas to check:
  - Merge `schedule` + `minutes` into one screen.
  - Merge `consent` + `camera` into one screen.
  - Make `usual` exercise type optional, or derive it from `activity`.
  - Move `telegram` to after the first session or to Settings (it is already skippable; "telegram connect" is also on the team's UNDONE list).
  - Keep `fall`, `health`, `doctor`, `contact` as they are. They are safety questions.
  - Retention: show the plan and first exercise sooner. Remind the user of their goal on Home. Only add what PRD.md allows.
- [ ] **B2.** User and team pick an option. Update SPEC.md §4 first (one commit), then the code.
- [ ] **B3.** Tests first: `flow.test.ts` (new order), `profile.test.ts` (every Profile field is still set; old saved profiles still load), safety tests unchanged and passing.
- [ ] **B4.** Change `flow.ts`, `Onboarding.tsx` and the screens. Keep Settings rows working for the same fields.
- [ ] **B5.** New text in **all four** languages (`src/i18n/en|ms|zh|ta.json`). `i18n.test.ts` checks the keys.
- [ ] **B6.** Any new or changed spoken question: re-run `scripts/gen-voice.py` (needs the edge-tts venv) so the MP3s match. `voice-files.test.ts` must pass.
- [ ] **B7.** Browser check: full onboarding in English and Tamil, tablet and 320 px. Count the screens and time it.

### Risks
- Removing a safety question can make the plan unsafe. That is the worst outcome. Keep the safety tests green.
- Old saved data (`eec.v2` people list, `eec.v1` backup) must still load after the change.
- Sheng Kuan owns the screens (Stitch layouts). Agree with him before you change their layout.

---

## 4. Order and time
1. A0 first (the user gets the ILMU facts and key). Do B0–B1 while you wait.
2. Then A1–A4 (small, high value: "uses ILMU" is a hackathon point).
3. Then B2–B7.
4. A5–A6 only if ILMU has TTS or video and time is left.
5. Final check before 7 Dec 23:59: `npm test`, `npm run build`, live site after Vercel deploys.
