---
name: "Coupiefy Design System"
description: "Minimalist high-contrast coupon & deals marketplace design system with crisp monochrome surfaces and vibrant red accents."
---

## Overview

Coupiefy is a modern coupon and deals discovery platform designed for smart online shoppers. The visual language is **high-contrast minimalism**: generous white space, crisp `#EAEAEA` hairline borders, deep `#080808` dark anchor bands, and a single vibrant `#F21F2B` red accent reserved for savings highlights, brand marks, and key indicators.

## Colors

The palette pairs pristine `#FFFFFF` and `#F5F5F5` light surfaces with `#111111` ink and `#080808` dark sections. `#F21F2B` is the signature accent red for savings callouts and brand identity.

```yaml
colors:
  accent: "#F21F2B"
  accent-text: "#D91420"
  accent-tint: "#FFEDEB"
  primary: "#111111"
  on-primary: "#FFFFFF"
  surface: "#FFFFFF"
  on-surface: "#111111"
  surface-secondary: "#F5F5F5"
  on-surface-muted: "#666666"
  surface-dark: "#080808"
  on-surface-dark: "#FFFFFF"
  on-surface-dark-muted: "#A3A3A3"
  border: "#EAEAEA"
  border-dark: "#262626"
  verified-bg: "#DCFCE7"
  verified-text: "#15803D"
```

## Typography

**Plus Jakarta Sans** drives all geometric display and section headings with tight tracking and heavy weights (`700`–`800`), paired with **Instrument Sans** for clean, legible body copy and **Red Hat Mono** for coupon codes.

```yaml
typography:
  display-xl:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 64px
    fontWeight: 800
    lineHeight: 70px
    letterSpacing: -1.5px
  display-xl-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 38px
    letterSpacing: -0.75px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 40px
    fontWeight: 800
    lineHeight: 46px
    letterSpacing: -0.8px
  headline-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 800
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 38px
    letterSpacing: -0.6px
  headline-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.4px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.6px
  code-md:
    fontFamily: "Red Hat Mono"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.5px
```

## Layout & Spacing

Desktop layouts center content within a `1240px` container with `24px` horizontal page padding, adapting cleanly at `1024px`, `768px`, `390px`, and `375px` without horizontal overflow. A strict `8px` spacing grid (with `4px` micro-steps) governs all internal card padding and section rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 64px
  page-margin: 24px
```

## Elevation & Depth

Cards and floating inputs rely on crisp `1px` `#EAEAEA` borders paired with ultra-soft, low-opacity ambient shadows (`0 8px 24px -4px rgba(17, 17, 17, 0.05)`) rather than heavy drop shadows or glassmorphism. Dark sections (`#080808`) use solid tonal contrast to anchor the page.

## Shapes

The shape language pairs generous rounded containers (`16px`–`24px`) for cards and dark feature bands with full pill (`9999px`) buttons, search bars, badges, and navigation bars.

```yaml
rounded:
  sm: 6px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and immediate. Hover states on pill buttons and deal cards transition `transform`, `opacity`, and `background-color` over `150ms` with `ease-out`. Nothing loops or pulses decoratively.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Direct, confident, and savings-focused. Short, scannable headlines paired with concise one-sentence descriptions.
- **Capitalisation:** Title Case for primary headings, navigation links, and CTA buttons; Sentence case for supporting descriptions.
- **Action Labels:** Clear verb-led CTAs (`Get Extension`, `Get Code`, `View All Deals`, `Start Saving Today`).
- **Constraints:** Never use gradients, decorative pulsing dots, or unrequested promotional clutter. Keep copy faithful to the Coupiefy brand.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
