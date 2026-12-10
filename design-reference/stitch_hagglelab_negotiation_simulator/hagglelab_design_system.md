---
name: "HaggleLab Design System"
description: "Dark-navy SaaS design system for HaggleLab, an AI-powered negotiation simulator for used-phone marketplaces."
---

## Overview

HaggleLab is a focused, analytical SaaS training ground where buyers practice bargaining with adaptive AI sellers in a used-phone marketplace. The interface feels like a precision fintech or trading terminal rather than a playful game or generic chatbot: calm dark-navy surfaces establish authority and focus, restrained electric-blue accents guide primary actions, and semantic status colors communicate seller patience and deal outcomes without visual noise.

Target users are everyday buyers, resellers, and negotiation learners practicing on desktop first, with clean responsive reflow on mobile.

- **Design Style:** Corporate / Modern dark-mode SaaS with crisp low-contrast outlines, tonal surface layering, and tabular numerical precision.
- **Explicit Constraints:** Avoid excessive gradients, neon glow blobs, and glassmorphism (`backdrop-blur`). Use solid tonal layers and subtle `1px` borders for depth.

## Colors

The palette pairs a deep dark-navy foundation (`#0B1326` to `#2D3449`) with a restrained electric blue accent (`#4D8EFF` / `#ADC6FF`) for primary actions and active states. Semantic colors (`success`, `warning`, `error`) are strictly reserved for seller patience levels, deal status badges, and countdown urgency—never used decoratively.

```yaml
colors:
  primary: "#ADC6FF"
  on-primary: "#002E6A"
  primary-container: "#4D8EFF"
  on-primary-container: "#001C46"
  secondary: "#B1C6F9"
  on-secondary: "#182F59"
  secondary-container: "#304671"
  on-secondary-container: "#9FB5E7"
  tertiary: "#FFB786"
  on-tertiary: "#502400"
  tertiary-container: "#DF7412"
  on-tertiary-container: "#351600"
  error: "#FFB4AB"
  on-error: "#690005"
  error-container: "#93000A"
  on-error-container: "#FFDAD6"
  background: "#0B1326"
  on-background: "#DAE2FD"
  surface: "#0B1326"
  surface-dim: "#0B1326"
  surface-bright: "#31394D"
  surface-container-lowest: "#060E20"
  surface-container-low: "#131B2E"
  surface-container: "#171F33"
  surface-container-high: "#222A3D"
  surface-container-highest: "#2D3449"
  on-surface: "#DAE2FD"
  surface-variant: "#424754"
  on-surface-variant: "#C2C6D6"
  outline: "#8C909F"
  outline-variant: "#424754"
  inverse-surface: "#DAE2FD"
  inverse-on-surface: "#283044"
  inverse-primary: "#005AC2"
  shadow: "#000000"
  scrim: "#000000"
  success: "#4EDEA3"
  on-success: "#003824"
  success-container: "#005236"
  on-success-container: "#6FFBBE"
  warning: "#FFB95F"
  on-warning: "#472A00"
  warning-container: "#653E00"
  on-warning-container: "#FFDDB8"
```

## Typography

**Schibsted Grotesk** provides crisp, authoritative geometry for headlines and section titles. **Commissioner** handles all interface copy, chat messages, and form controls with high legibility at small sizes. **Source Code Pro** is used for currency amounts, countdown timers, round counters, and score breakdowns with `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Schibsted Grotesk"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Schibsted Grotesk"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Schibsted Grotesk"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 40px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Schibsted Grotesk"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Schibsted Grotesk"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Commissioner"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Commissioner"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Commissioner"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Commissioner"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.4px
  mono-lg:
    fontFamily: "Source Code Pro"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.25px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop layouts use a **Fixed-Max-Width 12-Column Grid** (`max-w-7xl` / `1280px`) with `24px` page margins and `24px` grid gutters. On tablet and mobile viewports (`< 1024px` and `< 640px`), multi-column layouts collapse cleanly to single-column stacks with `16px` page margins. A strict `4px` / `8px` spacing scale governs all internal component padding and section rhythm.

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

Hierarchy relies on **Tonal Layering** paired with **Low-Contrast Outlines** (`outline-variant` at `1px`). The base canvas sits on `surface` (`#0B1326`), primary cards and panels step up to `surface-container-low` (`#131B2E`) or `surface-container` (`#171F33`), and interactive controls or elevated modals sit on `surface-container-high` (`#222A3D`). Refined, low-opacity dark shadows (`0 8px 24px rgba(0,0,0,0.28)`) are used sparingly on floating modals and dropdowns. Never use `backdrop-blur` or glassmorphism.

## Shapes

Cards, panels, and input fields use crisp, modern corner radii that feel engineered rather than overly soft.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp and functional. Button hovers, tactic pill selections, and input focus rings respond in `120ms`. Progress bars (such as the seller patience meter) transition smoothly over `250ms` using `ease-out`. Nothing bounces or loops decoratively, and all animations respect `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  meter-update:
    duration: 250ms
    delay: 0ms
    timingFunction: ease-out
```

## Voice & Content Strategy

- **Tone of voice:** Direct, analytical, and realistic. Copy sounds like a sharp marketplace coach—never cheesy, gamified, or overly casual.
- **Capitalisation:** Title Case for primary headings, navigation links, and button labels (`Start Negotiating`, `Submit Offer`, `Choose Scenario`); sentence case for descriptions, tooltips, and coaching feedback.
- **Terminology:** Use "Listing Price", "Asking Price", "Offer", "Counteroffer", "Patience", "Reservation Price", and "Deal Score" consistently across all screens.
- **Numbers & currency:** Format all prices in USD with `$` and no decimals for whole-dollar listings (`$450`, `$600`, `$780`), using `tabular-nums` everywhere numbers appear.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
