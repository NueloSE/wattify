# Brand — Wattify

Solar power for Nigerian homes, paid for by the watt-hour with Fiber Network micropayments.

_Set 2026-12-17. Palette: Amber Ink · Typography: Space Grotesk + Space Mono · Gradients: none._

## Who we design for

Households on low-end Android phones, often outdoors in bright sun, many new to apps that handle money. Cash agents who top them up. Mini-grid operators. Every household screen must work in direct sunlight with one hand.

## Palette — Amber Ink

Near-black ink buttons with amber labels; amber is the colour of power flowing. Warm, serious, high-contrast.

### Tokens (`apps/web/src/app/globals.css`)

Tailwind v4 `@theme` tokens, used as `bg-*`, `text-*`, `border-*`. Dark mode follows the phone's setting.

| Token | Light | Dark | Use |
|---|---|---|---|
| `background` | `oklch(0.975 0.012 80)` #FBF6EE | `oklch(0.14 0.01 70)` #0C0805 | Page |
| `foreground` | `oklch(0.19 0.02 70)` #1A120A | `oklch(0.96 0.01 70)` #F6F1EB | Body text |
| `muted` | `oklch(0.45 0.02 70)` | `oklch(0.66 0.01 70)` | Secondary text |
| `surface` | `oklch(1 0 0)` #FFFFFF | `oklch(0.19 0.015 70)` #18130C | Cards |
| `border` | `oklch(0.835 0.012 80)` | `oklch(0.31 0.015 70)` | Hairlines, inputs |
| `accent` | `oklch(0.22 0.02 70)` ink #211910 | `oklch(0.8 0.15 75)` amber #F5AE39 | Primary button fill |
| `on-accent` | `oklch(0.86 0.13 80)` amber #FEC766 | `oklch(0.16 0.02 75)` ink | Primary button label |
| `accent-soft` | `oklch(0.92 0.07 78)` #FFE0B0 | `oklch(0.33 0.07 75)` | Selected chip, status badge (with `foreground` text) |
| `brand` | `oklch(0.8 0.16 75)` amber #F9AD26 | `oklch(0.8 0.15 75)` | Power-on dot, live indicator, selection edge, app icon |
| `on-brand` | `oklch(0.19 0.02 70)` ink | same | Text and icons on an amber fill |
| `danger` | `oklch(0.55 0.2 27)` | `oklch(0.7 0.18 27)` | Errors, low-credit warnings |
| `ring` | `oklch(0.22 0.02 70)` | `oklch(0.8 0.15 75)` | Focus ring |

`.ink` in `globals.css` applies the dark tokens to one band whatever the phone's setting (the landing page's hero and its Fiber section).

Only the landing page adds atmosphere: Instrument Serif italic for one phrase per headline, the dusk sky, film grain and
tinted panels behind example screens.

Household screens, sign-up and sign-in are warm glass (`Glass` in `components/glass.tsx`): always dark, see-through panels
over a fixed dusk backdrop. Panels don't blur, so cheap phones stay smooth; only the floating tab bar does. Agent and
operator screens stay flat.

**Amber means power.** Use `brand` for anything that says "electricity is flowing" and for selection. It is a fill and signal colour only: on the light page it is 1.8:1, so never use it for text or as the only carrier of meaning. Ink text on an amber fill is fine (9.7:1). Put text next to the dot ("Power on"), not in amber.

### Contrast (WCAG AA, computed from rendered sRGB)

| Pair | Light | Dark |
|---|---|---|
| foreground / background | 17.2 | 17.7 |
| muted / surface | 7.5 | 5.9 |
| on-accent / accent | 11.2 | 10.2 |
| foreground / accent-soft | 14.5 | 11.0 |
| danger / background | 5.0 | 6.9 |
| ring / surface | 17.4 | 9.7 |

Light mode is the design target: it is what people read outdoors. To approximate glare, apply `filter: brightness(1.3) contrast(.62)` to `<html>` in DevTools; anything that disappears there will disappear in the sun.

## Typography — Space Grotesk + Space Mono

- **Everything:** Space Grotesk (variable, one file), `font-sans`.
- **Payment hashes only:** Space Mono, `font-mono`. It loads lazily; nothing else uses it.
- Wired with `next/font/google` in `apps/web/src/app/layout.tsx`, so fonts are self-hosted at build time and phones never call Google.

**Glyph rule.** A font must contain `₦` and the Yoruba/Igbo letters `ẹ ọ ṣ ń` (household names). Space Grotesk passes; DM Sans, Geist, Manrope, Figtree, Outfit, Sora and Instrument Serif do not, and Plex/Bricolage miss `ṣ`. Keep the `latin-ext` (₦) and `vietnamese` (underdot vowels) subsets when changing fonts.

**Numbers.** Amounts and meter readings use `tabular-nums` in Space Grotesk, not mono, so live values don't jiggle and ₦ renders in the brand font.

### Type scale (mobile first)

| Role | Class | Use |
|---|---|---|
| Balance | `text-5xl font-bold tracking-tight tabular-nums` | The naira balance, once per screen |
| Page title | `text-3xl font-semibold tracking-tight` | One per screen |
| Section | `text-xl font-semibold` | Card titles |
| Body | `text-base` | Default household text (16 px) |
| Secondary | `text-sm text-muted` | Helper text, CKB amounts; smallest size on household screens |
| Meta | `text-xs text-muted` | Receipts and agent tables only |
| Hash | `font-mono text-sm text-muted` | Payment hashes |

## Gradients

None. Flat colour holds up better in sunlight, and amber already carries the brand.

## Voice

Warm and serious: a trusted neighbour who is good with money. Second person, short sentences, plain words. Tell people what happens, not how it works.

- **Naira first.** `₦4,250` big; CKB second, smaller and muted. Balances in whole naira, small payments to kobo (`₦0.09`).
- **Energy in things people run.** "About 28 hours of fan" before "1.4 kWh". Wh below 1 kWh, then kWh.
- **Household words:** power, credit, top up, agent, receipt, switch on, switch off.
- **Not on household screens:** channel, invoice, node, HTLC, wallet address, blockchain, crypto, "unlock", hype, exclamation marks. Technical detail (hashes, Fiber, CKB) belongs in receipts and "How it works", where it is the proof.
- **Errors say what to do next.** "Credit runs out in 2 minutes. Ask your agent to top up." Not "Insufficient balance".

> You have ₦4,250. That's about 28 hours of fan. Ask your agent to top up when it runs low.

## Dos and don'ts

**Do**
- Use the tokens above; never hardcode colours in components. Fix a wrong colour once, in `globals.css`.
- Make touch targets at least 48 px tall on household screens.
- Give every list a loading, empty and error state.
- Check both colour schemes and the glare filter above.

**Don't**
- Put amber text on light backgrounds.
- Use `transition: all`; animate specific properties and respect `prefers-reduced-motion`.
- Show a CKB figure without the naira figure beside it.
