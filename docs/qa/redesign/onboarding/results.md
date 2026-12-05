# Redesign Group 4 (Onboarding) - QA results

Build under test: working copy (uncommitted) on top of d2cc553. Baseline: git worktree of d2cc553 (old onboarding), port 5175.
Method: same scripted answers on both builds, /api/plan stubbed to 503, saved `eec.v1` compared (createdAt removed).

## Gates
| Check | Result |
|---|---|
| `npm test` | PASS, 565 passed |
| `npm run build` | PASS |
| Locked files in diff | none (markup + styles.css + ui/Icons.tsx only) |
| External fonts / Tailwind | none found |
| Dots say "of 16" | PASS, aria-label "Step N of 16", 16 dots, on every screen (1 to 16) |

## Saved profile / routine / plan request: IDENTICAL (byte for byte)
- Path A (70-79, aid, knee+shoulder, 1-2 days, walking+dance, 10-20 min, fall yes, chest pain yes, doctor "Not yet", Mon/Wed 07:30, 5 min, contact, Telegram skipped): `state-new-A.json` == `state-pre-A.json` (2266 bytes).
- Path B (80+, seated only, no pain, 0 days, all No, Tue/Thu/Sat 16:45, 10 min): `state-new-B.json` == `state-pre-B.json` (3350 bytes).
- Both files also contain the `/api/plan` request bodies (profile, allowed exercises, level, sessionMinutes), so safety filter and session length see the same inputs.

## Screens (800x1280 portrait, screenshots p01..p28)
All: 0 text under 22px, 0 contrast failures (4.5:1, 3:1 for large), 0 clipped, 0 buttons under 64px high, no element outside viewport, no page scroll.
p01 welcome, p02 language, p03 name (Next disabled while empty), p04 age, p05 mobility, p06 pain (Knee+Shoulder selected: black fill + check mark, unselected white with border), p07 activity, p08 usual exercise, p09 duration, p10 fall, p11 health (Yes/No selected = black), p12 doctor, p13/p13b schedule (day pills selected state, time), p14 minutes, p15/p15b contact (invalid phone: red 22px hint, Next disabled; valid: enabled), p16 Telegram not set up, p17 consent, p18 camera idle, p19 camera running (synthetic feed), p20 blocked + Try again, p21 no camera, p22 model-failure attempt, p23 plan loading, p24 plan ready (AI, stubbed 200), p25 plan ready (default on 503), p26 Telegram waiting + QR (bot configured, 304px QR), p27 connected, p28 timeout + Try again.
- p22: model failure NOT reachable (CDN fetch stub did not make the status model_failed; screen stayed in running state). Recorded as not tested.
- Real camera / real Telegram: HUMAN (already in human-tasks.md).

## Keyboard focus
Tab from last input to Next: `:focus-visible` true, 4px solid outline rgb(20,19,18) at 4px offset, visible as a double ring on the dark button (p15c).

## 1280x800 landscape (measurements for all 19 screens)
0 small text, 0 contrast failures, 0 clipped, 0 under 64px, "of 16" on all.
Findings:
1. LOW: Plan ready screen is 926px tall at 1280x800, so "Go to home" is below the fold (needs scroll). Old build fit in 800. Evidence: l-plan-1280x800.png. Suggest tightening the card padding/list gap at landscape.
2. NOTE: Health questions scroll (1077px now, was 956px in old build), so Yes/No for the last question and Next are below the fold in landscape. Pre-existing behaviour, slightly worse (+121px).
Portrait (800x1280) is fine.

## Verdict
PASS. Two landscape-only layout nits for ui (non-blocking, not a profile/safety issue).
