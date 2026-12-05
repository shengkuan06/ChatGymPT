# Redesign Group 5 (Settings) + landscape fixes + final walk - QA results

Tree: working copy on top of HEAD (Settings.tsx, styles.css, Icons.tsx modified). `npm test` 565 passed.

## Landscape fixes (1280x800)
- Plan ready: "Go to home" at y 688-784 inside the 800px viewport, no scroll needed (l2-plan-1280x800.png). PASS.
- Health: Next at y 704-784 inside the viewport (page still scrolls 978px for the questions). PASS.
- Reachability: on all 18 onboarding screens, every button/input scrolled into view is not covered by the sticky bar (elementFromPoint hits the control itself), and is fully visible after scrollIntoView. PASS.
- 800x1280: earlier measurement pass of onboarding showed nothing off-screen; Settings/Home/session at 800x1280 re-measured below, no off-viewport controls.

## Settings (800x1280, s1..s8)
| State | Result |
|---|---|
| Not connected (s1) | "Family Telegram is not connected yet." + "Connect family Telegram" button. PASS |
| Connect panel, bot not set up (s8) | "Telegram isn't set up yet..." + Cancel. PASS |
| Connect panel waiting/QR (s2) | 304px QR, Open Telegram, Waiting..., Cancel. PASS |
| Timeout (s3) | "We didn't hear from Telegram yet." + Try again + Cancel. PASS |
| Cancel when not linked | back to not-connected, no telegram data saved. PASS |
| Connected after link (s4/s5) | status "Family Telegram is connected"; saved emergencyContact has telegramChatId 777 + telegramLinkSig "sig_new" (F-7 unchanged). PASS |
| Relink then Cancel (s6) | old link kept (chatId 777 / sig_new unchanged). PASS |
| Back | returns to Home. PASS |
All Settings screens: 0 text <22px, 0 AA failures, 0 targets <64px, nothing clipped. No Google Fonts/tailwind requests (resource timing). 

## Rules
- Locked files: none in `git diff --stat 6a6aae1..HEAD` nor in the working tree (src/App.tsx, en.json new keys, Home, Onboarding screens, session markup, styles, Icons, Ring, WeekRow only).
- External fonts: none (index.html matches only the MediaPipe CSP).

## Final full-flow smoke on current tree
Onboarding all 7 questions + screening/doctor path + Telegram + consent + camera + plan + home: re-walked (profile/plan identical to pre-redesign, see ../onboarding/results.md).
Session start (f2), fall check via dev "Simulate fall" -> "Are you okay?" + I'm OK returns to the exercise (f3), I need help -> "Please call Ann now" + call + Back to home (f4, unlinked so "couldn't send"), Stop / I feel pain -> "Rest. If pain continues, please see a doctor." (f5). All: 0 small text, 0 AA failures, 0 targets <64px (dev buttons excluded), nothing off-viewport.
NOT re-run this round: finishing a full session (needs synthetic landmarks + virtual clock). Last verified in ../session/results.md (20, 21, 42, 45) and src/session logic files are unchanged since then except markup; recommend lead accepts or asks me to re-run.
