# Guallet Design System

> Open-source personal finances, made transparent.

Guallet is a free, open-source personal finance manager. The visual system is
**blue-led, generous whitespace, soft cards, and clear income-vs-expense
semantics**. Brand voice: honest, calm, and practical. No hustle copy, no
jargon, no dark patterns.

The current web direction is **Clarity**: a light sidebar shell, a page header
with a small eyebrow, a row of key figures, and quiet white cards whose
contents are flat rows rather than boxes inside boxes. It must work as well on
a 360 px phone as on a wide desktop.

This document is the design source-of-truth for engineering. Every value here
is implemented in `packages/guallet-theme/` and wired into Mantine via
`packages/guallet-ui-react/src/theme/createMantineTheme.ts`.

---

## Hard rules (never violate)

1. **Money colour** — positive amounts → green, negative → red. Same colour,
   same meaning, everywhere. Amount *text* uses `colors.support.dark`
   (`#006747`) for positive and `colors.status.error` (`#DA291C`) for negative
   so it passes WCAG AA on white; the brighter `--gu-support` green is for
   fills and charts only. Positive amounts in signed lists carry a `+`.
   Tabular-nums always. Use `<AmountLabel colored>`.
2. **Card signature** — white bg + 1 px `--gu-border` hairline + `radius="lg"`
   (16 px) + `shadow="sm"`. The theme makes this the `Card` default, so write a
   plain `<Card>`. Do not nest bordered or grey boxes inside a card; separate
   content with spacing or a hairline `Divider`.
3. **Gradients** — only on the marketing hero. Nowhere else in the app.
4. **Typography** — **Inter Variable** (loaded via `@fontsource-variable/inter`
   in `App.tsx`). Weights 400 / 500 / 600 / 700 only. Negative tracking on
   headings (`-0.02em` h1 → `-0.01em` h3).
5. **No emoji** in chrome. No purple, pink, or warm orange in the brand
   palette.
6. **Icons** — Tabler Icons, `1.5` stroke, `24 px`. Web and React Native keep
   separate Luna UI implementations: `@guallet/luna/icons` on web and
   `@guallet/luna-mobile/icons` on React Native.
7. **No hardcoded values** — always pull spacing, colour, and radius from
   `useTheme()` (from `@guallet/ui-react`), not raw numbers/strings.
8. **Sentence case** for all UI labels, buttons and nav items. UPPERCASE only
   for eyebrow labels (`NET WORTH`, nav group labels), applied with CSS, never
   typed in the string.
9. **Modals are full screen on phones** — below `sm` (48em) every Mantine
   `Modal`, including those opened through `@mantine/modals`, fills the screen
   with no radius. This is built into the theme (`Modal.module.css`); do not
   override it per modal. Above `sm` modals are centred with `radius="lg"`.
10. **Mobile first** — every screen must work at 360 px wide with no
    horizontal page scroll. Wide tables scroll inside their own card
    (`Table.ScrollContainer`); header actions wrap; tap targets are at least
    40 px.

---

## Colour palette

| Token (CSS var) | Hex | Usage |
|---|---|---|
| `--gu-primary` | `#005EB8` | Buttons, links, logo, nav active |
| `--gu-secondary` | `#41B6E6` | Accents, badges |
| `--gu-accent-dark` | `#003087` | Deep blue hover |
| `--gu-accent-bright` | `#0072CE` | Interactive highlights |
| `--gu-accent-light` | `#41B6E6` | Light chip/badge fills |
| `--gu-accent-aqua` | `#00A9CE` | Tertiary accent — use sparingly |
| `--gu-support` | `#009639` | **Income / positive deltas / success** |
| `--gu-support-light` | `#78BE20` | Secondary positive |
| `--gu-support-dark` | `#006747` | Darkest green |
| `--gu-support-aqua` | `#00A499` | Teal variant |
| `--gu-error` | `#DA291C` | **Expense / destructive / failed states** |
| `--gu-success` | `#78BE20` | Success toasts |
| `--gu-warning` | `#FAE100` | Warnings |
| `--gu-black` | `#231F20` | Primary text |
| `--gu-grey-dark` | `#425563` | Secondary text |
| `--gu-grey-mid` | `#768692` | Icons, chart axes (not body text: fails AA) |
| `--mantine-color-dimmed` | `#5C6B77` | Dimmed / secondary text (AA on white and page) |
| `--gu-grey-pale` | `#E8EDEE` | Dividers, content hairlines |
| `--gu-page` | `#F7FAFC` | App shell page background |
| `--gu-surface` | `#F5F5F5` | Row hover, subtle fills |
| `--gu-border` | `#E5E7EB` | Card border |

The palette is NHS-derived (cool, trustworthy blue family). There is no purple,
pink, or warm orange in the brand.

### Guallet theme tokens → Mantine

The `defaultColors` in `packages/guallet-theme/src/colors.ts` maps to:

| Theme key | Mantine color name | Mantine `primaryColor` |
|---|---|---|
| `colors.primary` | `"primary"` | ✅ yes |
| `colors.error` | `"error"` | — |
| `colors.success` | `"success"` | — |
| `colors.warning` | `"warning"` | — |

`primaryShade: 6` — Mantine uses shade index 6 as the default interactive
state. The theme builds the `primary` and `error` scales with `anchoredScale()`
so shade 6 is exactly the brand hex (`#005EB8`, `#DA291C`); shades 0–5 are
generated tints and 7–9 are darker steps for hover and pressed states.

---

## Typography

**Typeface**: Inter Variable — self-hosted via `@fontsource-variable/inter`,
imported in `apps/webapp/src/App.tsx`.

| Scale token | px | Usage |
|---|---|---|
| `xs` | 12 | Captions, metadata |
| `sm` | 14 | Secondary body, row meta |
| `md` | 16 | Primary body |
| `lg` | 20 | Large body / small headings |
| `xl` | 24 | Section headings |
| `xxl` | 32 | Page titles |

### Heading scale

| Level | px | Weight | Letter-spacing |
|---|---|---|---|
| h1 | 26 → 32 (fluid) | 700 bold | −0.02em |
| h2 | 22 → 28 (fluid) | 700 bold | −0.015em |
| h3 | 24 | 600 semibold | −0.01em |
| h4 | 20 | 600 semibold | 0 |
| h5 | 18 | 500 medium | 0 |
| h6 | 16 | 500 medium | 0 |

**Eyebrow labels** — `text-transform: uppercase`, `letter-spacing: 0.04em`,
`font-weight: 600`, `xs` size, dimmed colour. Use the `.gu-eyebrow` class.
Used for widget titles (`RECENT TRANSACTIONS`), stat-card labels, nav group
labels and the line above a page title (today's date on the dashboard).

**Money amounts** — `font-variant-numeric: tabular-nums`, `font-weight: 700`.
Use the `.gu-money` utility class or `fontVariant="tabular-nums"` on
`<NumberFormatter>`.

### Font stack

```
"Inter Variable", "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif
```

Set in `defaultTypography.fontFamily` and propagated to Mantine via
`createMantineGualletTheme`.

---

## Spacing

Linear scale: 0 / 4 / 8 / 16 / 24 / 32 / 40 px.
**16 px (`md`) is the canonical gutter** — card padding, row padding, sidebar
padding all snap to it.

| Token | px | CSS var |
|---|---|---|
| `none` | 0 | `--gu-space-0` |
| `xs` | 4 | `--gu-space-xs` |
| `sm` | 8 | `--gu-space-sm` |
| `md` | 16 | `--gu-space-md` |
| `lg` | 24 | `--gu-space-lg` |
| `xl` | 32 | `--gu-space-xl` |
| `xxl` | 40 | `--gu-space-xxl` |

---

## Border radius

| Token | px | CSS var | Usage |
|---|---|---|---|
| `xs` | 2 | `--gu-radius-xs` | — |
| `sm` | 4 | `--gu-radius-sm` | — |
| `md` | 8 | `--gu-radius-md` | Buttons, inputs, badges |
| `lg` | 16 | `--gu-radius-lg` | **Widget cards, modals, dashboard tiles** |
| `xl` | 32 | `--gu-radius-xl` | Hero badges, date-range pill only |

---

## Elevation (shadows)

| Token | Value | Usage |
|---|---|---|
| `xs` | `0 1px 2px rgba(0,0,0,.04)` | Chips, small raised elements |
| `sm` | `0 1px 3px rgba(0,0,0,.05), 0 1px 2px rgba(0,0,0,.04)` | Default card shadow |
| `md` | `0 4px 12px rgba(0,0,0,.06), 0 1px 3px rgba(0,0,0,.04)` | Sticky bars |
| `lg` | `0 12px 24px rgba(0,0,0,.08), 0 2px 6px rgba(0,0,0,.04)` | Menus, popovers |
| `xl` | `0 24px 48px rgba(0,0,0,.10), 0 4px 8px rgba(0,0,0,.04)` | Modals (desktop) |

Cards stay still on hover. Interactive rows inside them get a `gray.0`
background instead.

---

## Breakpoints

| Token | em | px equiv. |
|---|---|---|
| `xs` | 36em | ~576 px |
| `sm` | 48em | ~768 px |
| `md` | 62em | ~992 px |
| `lg` | 75em | ~1200 px |
| `xl` | 88em | ~1408 px |

The sidebar collapses below `md` (62em) into a 56 px top bar with a burger
that opens the navigation full width. Modals go full screen below `sm`
(48em); `useIsMobile()` uses the same 48em breakpoint. Passed directly to
Mantine via `createMantineGualletTheme`.

---

## Motion

| Purpose | Duration | Easing |
|---|---|---|
| Hover state changes | `150ms` | `cubic-bezier(0.2, 0, 0, 1)` |
| State transitions | `200ms` | same |
| Landing scroll-in | `600ms` | same |

- **Hover**: background change only (`gray.0`), no lift.
- **Chevron open/close**: `rotate(-90deg)` at 200ms.
- **Press (web)**: `transform: scale(0.99)`.
- No bounces, no spring, no marquee, no parallax.

---

## Layout

```
Desktop (≥ md, 62em)                      Phone (< md)
┌────────────┬──────────────────────┐     ┌──────────────────────┐
│ Navbar     │ Main                 │     │ Header 56 px          │
│ 256 px     │ padding xl (32 px)   │     │ burger · logo · bell  │
│ logo       │ ┌──────────────────┐ │     ├──────────────────────┤
│ groups     │ │ eyebrow          │ │     │ Main padding md      │
│ user card  │ │ Title    actions │ │     │ eyebrow / title      │
│            │ │ content (≤1200)  │ │     │ actions (wrap)       │
└────────────┴─┴──────────────────┴─┘     │ cards, one column    │
                                          └──────────────────────┘
```

- **Shell** (`GualletAppShell`): white 256 px sidebar with the logo, grouped
  links (Overview, Plan, Insights) and the user card with notifications at the
  bottom. The active link has a `primary.0` background and `primary.7` text.
  No top bar on desktop.
- **Page header** (`BaseScreen` / `ScreenHeader`): optional eyebrow, an `h1`
  title, optional description, and actions on the right. Below `sm` the
  actions drop under the title and wrap.
- **Content width**: `SCREEN_MAX_WIDTH` (1200 px), centred.
- **Grid**: 12-column Mantine `Grid` with `gap="lg"`. Dashboard: key-figure
  row (`1 / 2 / 4` columns), then `8 + 4`, `8 + 4`, `6 + 6` and `3 × 4`
  rows, all collapsing to one column on phones.
- Page background: `colors.pageBackground` (`#F7FAFC`).

---

## Backgrounds

| Surface | Value |
|---|---|
| Page / app shell | `#F7FAFC` flat — never gradient, never patterned |
| Cards / sheets | White, `radius="lg"`, `shadow="sm/md"`, 1 px `#E5E7EB` border |
| Row hover | `#F8F9FA` (`gray.0`) |
| Marketing hero | Brand-blue 135° gradient (`accent-dark` → `primary` → `accent-light`) behind the product screenshot — **only here** |
| Sticky landing header | `rgba(255,255,255,0.85)` + `backdrop-filter: blur(10px)` |

---

## Borders

| Usage | Value |
|---|---|
| Card border | `1px solid #E5E7EB` |
| Content divider | `1px solid #E8EDEE` |
| Empty-state dashed border | `2px dashed #D1D5DB` |

Never use a coloured left-border stripe as an accent.

---

## Iconography

- **Set**: Tabler Icons — outline, `strokeWidth={1.5}`, default size 24 px
- **Packages**: `@guallet/luna/icons` on web and
  `@guallet/luna-mobile/icons` on React Native; they use
  `@tabler/icons-react` and `@tabler/icons-react-native`, respectively
- **Wrapper**: `<CategoryIcon name="IconBuildingBank">` accepts the controlled
  persisted-name contract and falls back to `IconQuestionMark`
- **Named icons**: import semantic components such as `MoneyIcon` from
  the platform Luna package
- **No emoji** in chrome (emoji only in user-generated content like category names)
- **No Unicode glyph substitutions** for currency — use `Intl.NumberFormat`

---

## Components

### Card / widget (design signature)

```tsx
<Card>…</Card> // radius lg, withBorder, shadow sm, padding lg by default
```

`WidgetCard` is the dashboard card: an eyebrow `h2` title, an optional
`viewAll={{ label, onClick }}` link at the top right, then the body. Bodies are
flat: rows separated by spacing or hairlines, never grey boxes. Lists that
should run edge to edge use `mx="calc(var(--card-padding) * -1)"`.

### StatCard

Key figure for the top of a screen: eyebrow label, a 24–28 px bold tabular
value, then a small delta `Badge` (green when the change is good, red when
bad, grey when flat) and a dimmed note such as "vs previous period".

### AmountLabel

`<AmountLabel amount currencyCode colored />` formats with `Money` and applies
the money colour rule (`support.dark` / `status.error`, `+` on positives).
Always tabular-nums and `nowrap`.

### TransactionRow

- **Left avatar (40 px circle)**: institution logo (bank brand mark). Falls
  back to coloured initials when no logo.
- **Category badge (20 px, bottom-right of avatar)**: category icon chip with
  a white ring.
- **Text**: description in `sm` / 600, then a dimmed meta line
  `category · account` ("Uncategorised" when empty).
- **Amount**: right-aligned `AmountLabel colored`.
- Clickable rows are keyboard reachable (`role="button"`, Enter and Space).
  `getPressableProps` from `@guallet/ui-react` does this for a row or card
  without other controls. When it has some, put a real button around its title.
- `TransactionList` groups rows by day inside one card, with a day header
  showing the date and the day's total.

### Empty states

Inside widgets use `WidgetEmpty`: a 40 px greyed Tabler icon and one dimmed
line. Full-page empty states may use the larger centred panel with a title,
description and one primary action.

### Modals

Use Mantine `Modal` (or `ResponsiveModal`) with a sentence-case `title`.
The theme centres them with `radius="lg"` and a blurred 40% overlay on
desktop, and makes them full screen below `sm`. Put the primary action last,
on the right; on phones long button rows wrap.

### Form screens

Every create and edit form is a full-window page built with `FormScreen`
(`apps/webapp/src/components/Forms/`). The app sidebar and phone header are
hidden while it is open.

- **Top bar** — close (✕) on the left, the section eyebrow and title, then
  Cancel and the primary save action on the right. Saving never needs a
  scroll. On phones the title is centred and the save action becomes one
  full-width button pinned to the bottom of the screen.
- **Amount first** — money forms lead with `AmountInput`: a large tabular
  amount with the currency symbol, coloured red for money out and green for
  money in. Currency sits beside it.
- **One card** — fields live in a single `FormCard`, split into
  `FormSection`s by hairlines. A section may have a short title, a one-line
  description and a status on the right (`3 selected`, `£6,000.00 linked`).
  Mark optional fields with a dimmed `(optional)` after the label.
- **Visible choices** — prefer choices the user can see over hidden
  dropdowns: segmented controls for 2–3 types, colour swatches
  (`ColourSwatchPicker`), selected items as pills, account cards with
  checkboxes.
- **Preview column** — from `md` up, an `aside` beside the form shows a live
  `FormPreviewCard` of how the item will look in lists, plus at most one
  `FormHintCard` with help or a worked-out figure. Below `md` the aside is
  hidden, so never put a required field or the only copy of key information
  there.
- **Delete** — edit forms put irreversible actions in a `FormDangerZone`
  card under the form, never in the top bar.
- Content that brings its own forms (a wizard, `RuleForm`) passes `formId` so
  the top-bar save submits it, or leaves out `onSubmit` to show only close.

### Button variants

Mantine `variant` prop:

| Variant | When to use |
|---|---|
| `filled` | Primary action |
| `light` | Secondary action in filled context |
| `outline` | Secondary in white context |
| `subtle` | Tertiary / nav actions |
| `transparent` | Icon-only actions |

Hover: filled darkens 6%, light/outline darken bg 4%.  
Disabled: `bg="#D1D5DB"`, `color="#9CA3AF"`. Never opacity hack.

---

## Content voice

- **UK English**. Sentence case everywhere (buttons, labels, titles).
- No marketing exclamation marks. No "Just" / "Simply" / "Easy".
- Currency formatted via `Money.fromCurrencyCode` (symbol first, locale thousands
  separator): `£1,234.56` / `€1.234,56`.
- Numbers ≤ 10 spelled out; ≥ 11 as digits.

### Canonical copy examples

| Surface | Copy |
|---|---|
| App tagline | "Your finances, under control." |
| CTA | "Get started — it's free." |
| Privacy | "Your financial data stays yours." |
| Auth | "Log in" · "Create account" · "Create your free account" |
| Empty state | "No transactions found." |
| Open-source pitch | "Open Source & Free Forever" |

---

## Implementation files

| File | Purpose |
|---|---|
| `packages/guallet-theme/src/colors.ts` | `defaultColors` — all hex values |
| `packages/guallet-theme/src/typography.ts` | Font family + scale |
| `packages/guallet-theme/src/spacing.ts` | Spacing tokens |
| `packages/guallet-theme/src/borderRadius.ts` | Radius tokens |
| `packages/guallet-theme/src/breakpoints.ts` | Breakpoint tokens |
| `packages/guallet-ui-react/src/theme/createMantineTheme.ts` | Wires guallet-theme into Mantine |
| `packages/guallet-ui-react/src/theme/GualletThemeProvider.tsx` | React provider — wrap app with this |
| `apps/webapp/src/App.tsx` | Imports `@fontsource-variable/inter` + `GualletThemeProvider` |
| `packages/guallet-ui-react/src/theme/Modal.module.css` | Full-screen modals below `sm` |
| `apps/webapp/src/index.css` | CSS custom properties mirror of all tokens, `.gu-eyebrow`, `.gu-money`, `.gu-hover-surface` |
| `apps/webapp/src/components/Layout/` | App shell, sidebar, mobile header |
| `apps/webapp/src/components/Screens/` | `BaseScreen` and `ScreenHeader` |
| `apps/webapp/src/components/Forms/` | `FormScreen`, `FormCard`, `FormSection`, `AmountInput`, preview, hint and danger-zone cards |

### Consuming tokens in components

```tsx
import { useTheme } from '@guallet/ui-react';

export function MyComponent() {
  const { spacing, colors, borderRadius } = useTheme();
  return (
    <Box style={{ padding: spacing.md, borderRadius: borderRadius.lg, background: colors.pageBackground }}>
      ...
    </Box>
  );
}
```

Never hardcode `16`, `#F7FAFC`, or `16px` — always go through `useTheme()`.

---

## Caveats

- **Dark mode** — not yet shipped. Mantine's `light-dark()` is used in some
  component overrides; full dark tokens are not in `@guallet/theme`. System is
  light-only until dark tokens are added.
- **Imagery** — no photography or illustration in the codebase; the landing page
  shows a screenshot of the product. Empty states use a greyed Tabler icon.
- **Landing page gradient** — brand blues, 135°, behind the hero screenshot. This
  is the only gradient in the product; do not replicate elsewhere.
- **Landing page screenshot** — `apps/webapp/src/features/landing/assets/dashboard.webp`
  is a copy of the docs site's dashboard screenshot. Update both together.
