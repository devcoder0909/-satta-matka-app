---
version: "2.0.0"
name: "Matka King GPay Dark Design System"
description: "Dark-theme-only Material You fintech experience inspired by Google Pay for Android and SaaS Admin."
colors:
  primary: "#A8C7FA"
  primary-hover: "#8AB4F8"
  on-primary: "#062E6F"
  primary-soft: "#004A77"
  on-primary-soft: "#C2E7FF"
  primary-border: "#1D4B7A"
  vivid-blue: "#1A73E8"
  success: "#6DD58C"
  on-success: "#04210E"
  success-soft: "#0F3820"
  warning: "#FDD663"
  warning-soft: "#3A2C0F"
  danger: "#F2B8B5"
  on-danger: "#601410"
  danger-soft: "#410E0B"
  canvas: "#131314"
  canvas-alt: "#191A1D"
  surface-card: "#1E1F22"
  surface-elevated: "#282A2F"
  ink-primary: "#E3E3E3"
  ink-body: "#C4C7C5"
  ink-muted: "#8E918F"
  border-subtle: "#32353B"
  admin-sidebar: "#131314"
  admin-active-pill: "#004A77"
typography:
  headline-display:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.28
    letterSpacing: -0.015em
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: -0.01em
  body-lg:
    fontFamily: "IBM Plex Sans"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.5
  body-md:
    fontFamily: "IBM Plex Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "IBM Plex Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
  label-md:
    fontFamily: "IBM Plex Sans"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
  numeric-result:
    fontFamily: "JetBrains Mono"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0.04em
  numeric-amount:
    fontFamily: "IBM Plex Sans"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.02em
rounded:
  none: 0px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.full}"
    height: 48px
    padding: 14px
  button-tonal:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.on-primary-soft}"
    rounded: "{rounded.full}"
    height: 48px
    padding: 14px
  button-success:
    backgroundColor: "{colors.success}"
    textColor: "{colors.on-success}"
    rounded: "{rounded.full}"
    height: 48px
    padding: 14px
  card-surface:
    backgroundColor: "{colors.surface-card}"
    rounded: "{rounded.xl}"
    padding: 18px
  bottom-nav:
    backgroundColor: "{colors.surface-card}"
    height: 68px
    padding: 8px
  input-field:
    backgroundColor: "{colors.surface-elevated}"
    rounded: "{rounded.lg}"
    height: 50px
    padding: 14px
---

# Matka King — Google Pay Material You Dark Design System

## Overview
A **Dark-Theme-Only** visual architecture inspired by **Google Pay (Material You Dark)** across both the Android mobile client and the SaaS Operations Admin Console. Tonal charcoal surfaces (`#131314` canvas, `#1E1F22` floating cards, `#282A2F` elevated pills), full-pill primary actions (`#A8C7FA` with high-contrast `#062E6F` ink), tonal sky-blue containers (`#004A77` / `#C2E7FF`), circular quick-action grids, and calm emerald verification accents (`#6DD58C`) eliminate glare and light-mode flashes completely.

## Colors
- **Dark-Only Surfaces:** `#131314` canvas, `#191A1D` secondary sheet surface, `#1E1F22` tonal cards, `#282A2F` circular action shortcuts & inputs, `#32353B` subtle hairlines.
- **Google Pay Accents:** `#A8C7FA` primary pill CTA (`#062E6F` text/icon contrast >10:1), `#8AB4F8` interactive highlight & active navigation ink, `#004A77` tonal blue pills (`#C2E7FF` ink).
- **Financial & Live Semantics:** `#6DD58C` emerald wins/credits/live indicators (`#0F3820` badge surface), `#FDD663` amber pending badges (`#3A2C0F`), `#F2B8B5` alert/debit tones (`#410E0B`).

## Typography & Numerals
- **Plus Jakarta Sans** display headers, **IBM Plex Sans** crisp UI labels, and **JetBrains Mono** + `tabular-nums` for `₹` wallet totals, countdown timers, `***-**-***` market results, and 12-digit UTRs.

## Mobile & SaaS UX Patterns
- **Android Home (GPay Flow):** Pill search header + notification avatar -> tonal Wallet balance card with dual `Add Funds` / `Withdraw` pills -> 4-column circular `56dp` quick-action row -> circular live market quick-launch avatars -> clean rounded-24 market feed cards.
- **Deposit Pay Sheet:** Centered numpad hero amount (`₹500`) -> elevated payment review sheet with UPI deep links (`Google Pay` / `PhonePe` / `Any UPI`) and crisp white QR framing strictly inside the QR box for camera legibility -> UTR receipt confirmation.
- **SaaS Admin Console:** GPay dark charcoal sidebar with `#004A77` / `#C2E7FF` active navigation pill, rounded-3xl KPI cards with tonal circular icon badges, pill actions, and zero theme-switcher chrome.
