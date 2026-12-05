---
name: "Gerak — Elderly Gentle Exercise Tablet Design System"
description: "Warm, calm, editorial tablet design system for elderly home exercise coaching with high-contrast accessibility and amber progress accents."
---

## Overview

Gerak is a landscape Android tablet application that coaches older adults (ages 60–90) through gentle daily exercise at home using the tablet camera to count repetitions and offer calm spoken encouragement, set up initially by a family member.

The aesthetic is **editorial, warm, and unhurried** — inspired by modern habit companions. It avoids both clinical medical sterility and childish gamification. Generous warm cream whitespace, large soft squircle cards, friendly sentence-case serif headlines, and unmistakable touch targets make every screen effortless to read from across a living room (2 metres away).

## Colors

Warm cream (`#F6F2EC`) and soft warm-grey (`#ECE7E0`) form the calm everyday canvas, paired with near-black (`#141312`) for primary actions and celebration moments. The signature glowing orange-to-amber gradient (`#FF6A00` to `#FFB547`) is reserved **strictly** for progress, energy, completion rings, active rep counters, and the primary Home Start button glow. Red (`#C62828`) is reserved **strictly** for Stop / I feel pain and I need help.

- **Light Mode (Everyday Flow):** Warm cream background with deep charcoal ink (`#1C1C18` / `#4B4640`) for WCAG AA+ readability.
- **Dark Mode (Celebration & Alert Moments):** Near-black (`#141312`) with subtle dotted texture, warm cream text, and luminous orange progress rings.
- **Semantic Restraint:** No thin grey text on cream. Text placed over the orange-to-amber gradient must be at least 28px bold with high contrast.

```yaml
colors:
  brand-cream: "#F6F2EC"
  brand-surface: "#ECE7E0"
  brand-ink: "#141312"
  accent-orange: "#FF6A00"
  accent-amber: "#FFB547"
  success: "#1B6E3A"
  on-success: "#FFFFFF"
  success-container: "#D8F3E0"
  on-success-container: "#0E4020"
  danger: "#C62828"
  on-danger: "#FFFFFF"
  danger-container: "#FDECEC"
  on-danger-container: "#8E1B1B"
  light:
    primary: "#141312"
    on-primary: "#FFFFFF"
    primary-container: "#ECE7E0"
    on-primary-container: "#141312"
    secondary: "#A14000"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFDBCC"
    on-secondary-container: "#571F00"
    background: "#F6F2EC"
    on-background: "#1C1C18"
    surface: "#F6F2EC"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F1EDE7"
    surface-container: "#ECE7E0"
    surface-container-high: "#E5DFD6"
    on-surface: "#1C1C18"
    on-surface-variant: "#4B4640"
    outline: "#635E57"
    outline-variant: "#CDC5BD"
  dark:
    primary: "#FFFFFF"
    on-primary: "#141312"
    primary-container: "#2B2A26"
    on-primary-container: "#F6F2EC"
    secondary: "#FFB547"
    on-secondary: "#141312"
    background: "#141312"
    on-background: "#F6F2EC"
    surface: "#141312"
    surface-container-low: "#1E1D1B"
    surface-container: "#272523"
    surface-container-high: "#32302D"
    on-surface: "#F6F2EC"
    on-surface-variant: "#D6D0C8"
    outline: "#969088"
    outline-variant: "#4B4640"
```

## Typography

A classic editorial pairing: **Newsreader** (transitional serif) for warm, conversational headlines and oversized rep counters, paired with **Lato** (clean humanist sans) for labels, buttons, and body copy.

Accessibility overrides standard small UI scales:
- **Body text:** Minimum `22px` (`body-md` / `body-lg`).
- **Button labels:** Minimum `24px` (`label-lg`), bold `28px` (`label-xl`) on orange gradients.
- **Headlines:** `40px` to `56px` (`headline-md`, `headline-lg`, `display-md`), written as friendly sentences.
- **Live Rep Counter:** `160px` (`display-xl`) in Newsreader with `tabular-nums`, readable from 2 metres away.

```yaml
typography:
  display-xl:
    fontFamily: "Newsreader"
    fontSize: 160px
    fontWeight: 500
    lineHeight: 160px
    letterSpacing: -3px
  display-xl-mobile:
    fontFamily: "Newsreader"
    fontSize: 32px
    fontWeight: 500
    lineHeight: 36px
    letterSpacing: -0.5px
  display-md:
    fontFamily: "Newsreader"
    fontSize: 56px
    fontWeight: 500
    lineHeight: 64px
    letterSpacing: -1px
  display-md-mobile:
    fontFamily: "Newsreader"
    fontSize: 32px
    fontWeight: 500
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Newsreader"
    fontSize: 48px
    fontWeight: 500
    lineHeight: 56px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Newsreader"
    fontSize: 30px
    fontWeight: 500
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Newsreader"
    fontSize: 40px
    fontWeight: 500
    lineHeight: 48px
    letterSpacing: -0.25px
  headline-md-mobile:
    fontFamily: "Newsreader"
    fontSize: 28px
    fontWeight: 500
    lineHeight: 34px
    letterSpacing: 0px
  headline-sm:
    fontFamily: "Newsreader"
    fontSize: 32px
    fontWeight: 500
    lineHeight: 40px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Lato"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Lato"
    fontSize: 24px
    fontWeight: 400
    lineHeight: 34px
    letterSpacing: 0px
  body-md:
    fontFamily: "Lato"
    fontSize: 22px
    fontWeight: 400
    lineHeight: 32px
    letterSpacing: 0px
  label-xl:
    fontFamily: "Lato"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Lato"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: 0px
  label-md:
    fontFamily: "Lato"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0.2px
```

## Layout & Spacing

Designed primarily for **landscape Android tablets (1280×900)** with generous margins (`48px` page padding) and calm, single-focus compositions. Most onboarding and home screens use a centred single-column or balanced 2-column split with at least 30% open cream space.

Every interactive target is at least `64px` tall; primary action pills are `72px` to `96px` tall.

```yaml
spacing:
  gutter-xs: 8px
  gutter-sm: 16px
  gutter-md: 24px
  gutter-lg: 32px
  gutter-xl: 48px
  section: 56px
  page-margin: 48px
```

## Elevation & Depth

Hierarchy relies on **tonal surface steps** (`#F6F2EC` cream canvas → `#ECE7E0` soft warm-grey cards → `#FFFFFF` elevated active cards) and generous whitespace rather than heavy drop shadows. Cards use ultra-soft ambient shadows (`0 8px 30px rgba(20, 19, 18, 0.05)`) and subtle `1px` warm outlines only when needed for interactive clarity.

## Shapes

Large, friendly **squircle cards** (`28px` to `36px` corner radius) and **full pill buttons** (`9999px`) define the tactile character. Circular progress rings and a subtle spark/bolt icon represent daily energy and completion.

```yaml
rounded:
  sm: 12px
  DEFAULT: 20px
  md: 28px
  lg: 36px
  xl: 44px
  full: 9999px
```

## Motion & Micro-interaction

Motion is gentle, unhurried, and reassuring. Cards rise softly (`translateY(12px)` → `0`) and fade in over `400ms`. Button presses settle within `150ms`. Progress rings animate smoothly as reps are counted. All animations respect `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 400ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  ring-progress:
    duration: 500ms
    delay: 0ms
    timingFunction: cubic-bezier(0.4, 0, 0.2, 1)
```

## Voice & Content Strategy

- **Tone:** Warm, encouraging, respectful, never patronising or clinical. Headlines read like a calm friend speaking: *"Take a deep breath"*, *"Where do you feel pain?"*, *"Your plan is ready, Ah Ma"*.
- **Capitalisation:** Sentence case everywhere, except proper nouns and languages.
- **Clarity:** Short sentences. Icons always have a visible text label. No hidden gestures, no swipe-only actions, no tiny overflow menus.
- **Numbers:** Tabular numerals (`tabular-nums`) for timers, rep counts, and durations.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
