# R2-3 (BM + 中文 on screen): FAIL (3 defects)

Playwright, 360x800 and 1280x800, for ms and zh: onboarding (language picked on screen 2) -> plan -> Home -> intro -> fall check -> live -> rest -> intro -> Complete -> Help. 79 checks pass (results.json): no raw i18n keys anywhere, no en.json string and no English exercise name on any screen except below, no clipped buttons in the session.
False alarm, not a defect: on long onboarding lists the sticky "Seterusnya"/"下一步" button is measured over the list at scroll 0 (same as the baseline). The list scrolls clear of it.

## Defects
| # | Lang/size | Screen | Defect | Owner | Evidence |
|---|---|---|---|---|---|
| L1 | ms + zh, all sizes | Home | Plan message is English: "Hello Ah Ma! Here is today's gentle exercise. Go slowly and stop if anything hurts." Source: `src/plan/defaultPlan.ts` TEMPLATES (en only, has a "shortcut" comment). Also the 'gentle' template | logic | ms/360x800/15-home.png |
| L2 | ms 360 | Home | Long BM exercise names ("Pernafasan dalam (memanaskan badan / menyejukkan badan)", "Berkawad sambil duduk") are cut inside the 2-column chips and push past the card, causing horizontal scroll. The "Belum lagi" pill also sticks out of the card's right edge | ui | ms/360x800/15-home.png |
| L3 | ms 360 | Live | Exercise name pill "Angkat tangan ke atas" wraps to 3 lines (h1 y 16-172) and its 3rd line is hidden under the status box (y 132-230), a 40px overlap | ui | ms/360x800/18-live.png |

## Lead's Stop/Help check (360, live + rest): PASS
BM: "Berhenti / Saya rasa sakit" is 3 lines, the button grows to 80px (y 710-790), not clipped (scrollHeight = clientHeight), 12px below "+1" (bottom 698), inside the 800px viewport. ZH: 72px, y 718-790. No overlap in either.

## Text note (not a layout defect, for the native-speaker check)
"+1 I did it" is "+1 Saya sudah siap" in BM. That's fine ("siap" = done). Listed only because "sedia" vs "siap" is easy to mix up with "I'm ready".

---
# Re-check after L1 (logic) and L2/L3 (ui), at 360x800 and 412x915: FAIL (1 new defect)
78 checks pass (recheck/results.json). No raw keys, no English, no h-scroll.
- L1 FIXED: the default plan message is in BM ("Helo Ah Ma! Ini senaman ringan anda hari ini…") and in ZH. recheck/ms/360x800/15-home.png
- L2 FIXED: BM chips are 1 column and the text wraps in full; "Belum lagi" sits under the title; no h-scroll.
- L3 status box FIXED (it now starts below the pill). NEW L4: on the phone live overlay the rep count "0 / 2" has moved out of its ring. The ring (x 224-328) is empty, and the count (x 147-213, y 158-207 BM / 117-165 ZH) sits on the bottom of the name pill. Both BM and ZH at 360. recheck/ms/360x800/18-live.png
- Dev-only: the "Download landmarks (dev)" button shows behind "+1" at 360 (ignored).
