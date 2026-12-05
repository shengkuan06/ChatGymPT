# Google Stitch prompt: UI redesign

Paste everything in the box into Google Stitch. Choose **Tablet** (landscape) if Stitch asks; the app runs on the elder's Android tablet, placed about 2 m away during exercise.

```text
Design a warm, calm, premium tablet app (landscape, Android tablet) called "Gerak" (working
name) that coaches elderly people (60–90 years old) through gentle exercise at home, using
the tablet camera to count reps and give spoken encouragement. A family member sets it up.

## Visual style (inspired by modern habit apps like "Atoms")
- Mood: calm, encouraging, editorial, "better bit by bit". Never clinical, never childish.
- Background: warm cream / off-white (#F6F2EC), with soft warm-grey surfaces (#ECE7E0).
- Accent: a glowing orange-to-amber gradient (#FF6A00 → #FFB547) used ONLY for progress,
  energy and completion (rings, arcs, the active rep counter, the main Start button glow).
- Dark mode moments: celebration and alert screens use near-black (#141312) with a subtle
  dotted texture and the orange glow on top.
- Typography: an elegant serif for headlines and big numbers (like Tiempos / Newsreader /
  GT Super), and a clean geometric sans for labels and buttons (like Inter / Manrope).
  Headlines read like a friendly sentence: "Take a deep breath", "Lift your arms slowly".
- Shapes: large soft "squircle" cards (28–36px radius) with very subtle shadows, pill-shaped
  buttons, circular progress rings, a lightning-bolt / spark icon for energy.
- Buttons: primary = solid black pill with white text; secondary = light grey pill;
  the single most important action on a screen may glow orange.
- Plenty of white space, one idea per screen, gentle motion (cards rise and fade in).

## Elderly accessibility (must override the reference style where they conflict)
- Body text at least 22px, buttons text 24px+, headlines 40–56px, live rep number 160px+.
- Every tap target at least 64px tall; primary buttons full width or 96px tall.
- Contrast WCAG AA or better: no thin grey text on cream, no text on the orange gradient
  smaller than 28px bold.
- Icons always have a text label. No hidden gestures, no swipe-only actions, no tiny "..."
  menus for anything important.
- The session screen must be readable from 2 metres away.

## Screens to design

1. Welcome: big serif logo "Gerak." centred on a warm amber gradient, tagline "Stronger,
   bit by bit.", a black pill button "Family member, please help set this up".

2. Onboarding question (one template, shown with these variants). Top: progress dots and a
   large Back button. Middle: one serif question. Bottom: big answer cards or pills.
   a. "Which language?" 4 big cards: Bahasa Melayu, English, 中文, தமிழ்
   b. "Can you stand up without help?" 3 large cards with simple illustrations:
      Yes / With a walking aid / Seated only
   c. "Where do you feel pain?" a friendly front-view body outline; tapping neck, shoulder,
      back, hip, knee, ankle or wrist highlights it in orange; a "No pain" pill below
   d. Health check: 4 yes/no rows (heart condition, chest pain, dizziness, recent surgery),
      each row with two big pills; a calm note "This app supports gentle exercise. It is
      not medical advice."
   e. "When do you want to exercise?" big time picker + 7 day chips (S M T W T F S)
   f. "How long?" three large cards 5 / 10 / 15 min, one pre-selected with "Suggested"
   g. Emergency contact: name, relationship, phone, in large rounded inputs
   h. Connect family Telegram: QR code card + "Open Telegram" button + a soft pulsing
      "Waiting for your family to tap Start…" state, and a "Skip for now" text button
   i. Camera consent: "The camera checks your movement. Nothing is recorded or sent."
      with a lock icon and an "I agree" button
   j. Camera setup: live camera preview with a stick-figure overlay, a checklist on the
      side (2 m away ✓, light in front ✓, feet visible ✓) turning green, and a big green
      "I can see you ✓" banner when ready

3. Plan ready: dark celebration screen, orange glowing ring with a spark, serif text
   "Your plan is ready, Ah Ma", a vertical list of today's exercises as soft cards
   (icon, name, "8 times"), total "10 minutes", black/white pill "Start now".

4. Home: greeting in serif "Selamat pagi, Ah Ma". One large hero card "Today's exercise"
   with a status chip (Not yet / Done ✓), the 3–6 exercises as small icons, duration,
   and a huge glowing orange "Start" button. Below: a week row of 7 circles (filled orange
   = done) with "3 days this week". Top right: a large "Settings" pill (for family).

5. Exercise intro: left half = looping demo video in a rounded card; right half = serif
   title "Overhead arm raise", "8 times", one simple tip, a big "I'm ready" button.

6. Live exercise (most important screen): full-bleed mirrored camera with a soft green
   stick-figure overlay. Right side panel: a huge orange progress ring with the rep count
   "3 / 8" in giant serif numbers; above it the exercise name; below it the current voice
   cue as a calm speech bubble ("Good! Lift your arms a little higher"). Bottom bar always
   visible: a large outline button "I did it +1", a large red-outline "Stop / I feel pain",
   and a large solid red "I need help". These three must never be hidden.

7. Rest between exercises: soft countdown ring (20 s), "Rest a moment", next exercise
   preview card, "Skip rest" pill.

8. Session complete: dark screen like a habit-completed moment: big glowing orange ring
   with a lightning spark, serif "Well done!", "5 exercises · 10 minutes", the week circles
   with today newly filled, a line "Your family has been told 👏", buttons "Back to Home".

9. Are you okay? (fall check): full-screen, high contrast, calm but urgent. Serif "Are you
   okay?" very large, one enormous "I'm OK" button (at least a third of the screen), a
   small timer "Asking again…". Second state after 30 s: "We've let Mei Ling know" with a
   big "Call Mei Ling" button.

10. Help sent: "Help is on the way" message, the emergency contact card with a huge
    "Call" button, and "Back" in small text.

11. Settings (family): soft grouped list cards: Profile, Schedule & reminders, Session
    length, Emergency contact, Telegram (connected ✓ / connect), Camera check, Language.

Keep all screens consistent: same cream background, serif headlines, black pills, orange
only for progress and celebration, red only for stop and help.
```

## Notes for us (not for Stitch)
- Screens map to the existing code: `src/onboarding/*` (2a–2j, 3, 4, 11), `src/session/*` (5–10).
- The week row on Home uses session logs we already save. A full calendar heatmap like Atoms is the PRD's F11 "Could", so it is left out.
- Atoms' "How confident do you feel?" screen has no matching feature in the PRD, so it is not copied.
- "Gerak" is a placeholder name (Malay for "move"); the PRD's name is still TBC.
