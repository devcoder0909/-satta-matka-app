---
version: "3.0.0"
name: "Matka King — Google Pay Material You Dark Design System"
description: "Dark-theme-only Material Design 3 system aligned with Google Pay India UI/UX tokens and screen flows."
colors:
  primary: "#A8C7FA"
  on-primary: "#041E49"
  primary-container: "#0842A0"
  on-primary-container: "#D3E3FD"
  vivid-blue: "#1A73E8"
  background: "#131314"
  surface: "#1E1F20"
  surface-variant: "#282A2C"
  outline: "#444746"
  text-primary: "#E3E3E3"
  text-secondary: "#C4C7C5"
  text-muted: "#9AA0A6"
  success: "#34A853"
  success-text: "#6DD58C"
  success-bg: "#0F3820"
  warning: "#FBBC05"
  warning-text: "#FDD663"
  warning-bg: "#3A2C0F"
  error: "#EA4335"
  error-text: "#F2B8B5"
  error-bg: "#410E0B"
  gpay-blue: "#4285F4"
  gpay-green: "#34A853"
  gpay-yellow: "#FBBC05"
  gpay-red: "#EA4335"
typography:
  display-amount:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 48px
    fontWeight: 400
    lineHeight: 1.17
    letterSpacing: -0.02em
  headline-amount:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 500
    lineHeight: 1.28
  title-large:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 22px
    fontWeight: 500
    lineHeight: 1.27
  title-medium:
    fontFamily: "IBM Plex Sans"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.5
  body-medium:
    fontFamily: "IBM Plex Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.43
  label-large:
    fontFamily: "IBM Plex Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.43
  label-small:
    fontFamily: "IBM Plex Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.27
  numeric-result:
    fontFamily: "JetBrains Mono"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0.04em
rounded:
  none: 0px
  sm: 8px
  md: 16px
  lg: 20px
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
  search-pill:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.full}"
    height: 48px
    padding: 16px
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.full}"
    height: 48px
    padding: 14px
  button-tonal:
    backgroundColor: "{colors.primary-container}"
    textColor: "{colors.on-primary-container}"
    rounded: "{rounded.full}"
    height: 48px
    padding: 14px
  card-surface:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: 16px
  bottom-nav:
    backgroundColor: "{colors.surface}"
    height: 74px
    padding: 10px
  input-field:
    backgroundColor: "{colors.surface-variant}"
    rounded: "{rounded.md}"
    height: 50px
    padding: 14px
---

# Google Pay Material You Dark — Matka King UI/UX System

## Design Principles
- **Dark-Theme-Only Material Design 3:** Zero light-mode flashes; unified dark surfaces (`#131314` background, `#1E1F20` cards/sheets/search bar, `#282A2C` secondary pills & inputs, `#444746` hairlines).
- **Speed to Pay (<3 Taps):** Direct 4×2 quick action grid on Home, centered `48px` tabular amount entry with anchored bottom sheet, and 1-tap UPI app launch.
- **Conversational Clarity:** Chat-aligned transaction history bubbles with instant status checkmarks, timestamps, and drill-down receipts.
- **Accessibility & Touch:** `>=48dp` interactive targets, `>=4.5:1` dark-surface legibility (`#E3E3E3` / `#C4C7C5`), verified badges next to trusted destinations, and double-confirmation guards before settlement/payouts.

## Tokens & Screen Patterns
- **Colors:** Primary `#A8C7FA` (`#041E49` ink), Primary Container `#0842A0` (`#D3E3FD` ink), Google Brand Accents (`#4285F4`, `#34A853`, `#FBBC05`, `#EA4335`), Dark semantic badges (`#0F3820`/`#6DD58C` success, `#3A2C0F`/`#FDD663` warning, `#410E0B`/`#F2B8B5` error).
- **Home Blueprint:** Pill search bar + profile avatar -> Wallet / Welcome banner -> 4×2 circular quick action grid -> copyable Account / UPI ID pill (`#1E1F20` dashed `#444746`) -> 4-column Open Markets avatar grid -> Offers & Rates circular accent strip -> Markets feed -> Manage Your Money list rows.
- **Deposit & Settlement Flows:** Centered `48px` tabular amount entry + note pill + anchored bottom selector sheet -> UPI App Picker / dark QR view -> UTR verification -> full-screen celebratory Google Blue (`#4285F4` / `#1A73E8`) confirmation state.
