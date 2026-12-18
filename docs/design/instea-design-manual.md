# Instea Design Manual (for restyling `apps/web`)

Source: the public site https://instea.sk, fetched 2026-12-01. Pages read: `/`, `/services/custom-development/`, `/services/team-extension/`, `/reference-projects/`, `/reference-projects/firefish/`, `/blog/`, `/2026/09/cyber-resilience-act-2026/`, `/contact/`. `/about/` and `/careers/` return 404. The site has no such pages.

Stack observed: Next.js + **Tailwind CSS v4** + **shadcn/ui** (`data-slot="button"`, `data-variant`, and the shadcn `--background/--primary/...` variables), with a small custom brand layer on top. Stylesheets: `/_next/static/chunks/2k63lsw70r0wz.css` (main, about 100 KB) and `/_next/static/chunks/3nvmp-o_w5f70.css` (`@font-face` rules only).

**Legend:** **[CSS]** = value read from the site's compiled CSS. **[HTML]** = the class combination used in the markup, with its value resolved from the CSS. **[SVG]** = read from an asset file. **[inferred]** = my interpretation, not stated anywhere. **[unknown]** = not found.

---

## 0. TL;DR

| Token | Value | Source |
|---|---|---|
| Brand / accent (Instea orange) | `#FF4F00` | [CSS] `.bg-brand`, `.text-brand`; [SVG] logo + favicon |
| Ink (primary text, dark surfaces, logo wordmark) | `#0F172A` | [CSS] `.text-brand-ink`, `.bg-brand-ink`; [SVG] logo |
| Page background | `#F5F6F8` | [CSS] `--background`, `.bg-surface-base` |
| Card surface | `#FFFFFF` | [CSS] `--card`, `.bg-surface-card` |
| Muted surface | `#B9BABF`, used at 30–80% alpha | [CSS] `--color-surface-muted` |
| Font | **Geist** (sans, variable 100–900) + **Geist Mono** (variable) | [CSS] `@font-face` |
| Base radius | `--radius: .625rem` (10px). Cards use `rounded-2xl` = 18px. Buttons are fully round pills | [CSS] |
| Primary button | Orange pill, white semibold text, `px-7`, h-12/h-14. Hover adds an orange-tinted shadow, not a colour change | [HTML] |
| Card | White, `rounded-2xl` (18px), soft slate shadow `0 9px 22px rgba(15,23,42,.06)`. Alternative: dashed-outline card that fills white on hover | [HTML] |

Overall look: light, airy, mostly neutral (cool off-white and slate ink) with **one loud accent, orange**, used sparingly. Corners are round (pills everywhere, 18px cards). Monospace type marks the "engineering" voice in labels, nav and metadata.

---

## 1. Color palette

### 1.1 Brand layer (custom Instea tokens)

| Name (as used in site classes) | Hex | Source | Usage on site |
|---|---|---|---|
| `brand` | `#FF4F00` | [CSS] | Primary CTA backgrounds, large display headings on light sections (`.section-title-light`), active nav dot, active pagination, tag text, list-marker dashes, focus rings and outlines, quote marks, links inside articles. One full-bleed section ("Our Services") uses `bg-brand` with white text. |
| `brand/10` | `#FF4F001A` | [CSS] | Tag/badge background, active sidebar item |
| `brand/15` | `#FF4F0026` | [CSS] | Tinted backgrounds |
| `brand/5` | `#FF4F000D` | [CSS] | Hover background of sidebar/filter items |
| `brand/20` | `#FF4F0033` | [CSS] | Focus ring on inputs (`focus-visible:ring-brand/20`) |
| `brand/25` | `#FF4F0040` | [CSS] | Shadow colour on CTA hover (`hover:shadow-brand/25`) |
| `brand/45` | `#FF4F0073` | [CSS] | Focus ring on buttons |
| `brand-ink` | `#0F172A` | [CSS] | Body/heading text, dark sections (Projects, Footer), featured pricing card, tooltips, logo wordmark. Same value as Tailwind `slate-900` [inferred]. |
| `brand-ink-muted` | `#0F172AB3` (ink at 70%) | [CSS] | Secondary paragraph text |
| `brand-ink/xx` | `/5 /10 /12 /15 /20 /25 /30 /35 /40 /45 /50 /55 /60 /70 /80 /90` | [CSS] | All greys on the site are **ink at an opacity**, not separate grey hexes. Borders: `/10–/35`. Placeholder: `/45`. Meta text: `/50–/60`. Body copy: `/70–/80`. |
| `surface-base` | `#F5F6F8` | [CSS] | Page background |
| `surface-card` | `#FFFFFF` | [CSS] | Cards, form panel, inputs |
| `surface-muted` | `#B9BABF` (`/30`, `/40`, `/80` used) | [CSS] | Image placeholders (`bg-surface-muted/30`), file-button hover |
| Disabled icon grey | `#BABBBD` | [CSS] `.text-[#BABBBD]` | Disabled "send" icon in the chat widget |

### 1.2 shadcn/ui base variables (`:root`, light), confirmed [CSS]

```
--radius: .625rem
--background: #f5f6f8        --foreground: #0a0a0a
--card: #fff                 --card-foreground: #0a0a0a
--popover: #fff              --popover-foreground: #0a0a0a
--primary: #171717           --primary-foreground: #fafafa
--secondary: #f5f5f5         --secondary-foreground: #171717
--muted: #f5f5f5             --muted-foreground: #737373
--accent: #f5f5f5            --accent-foreground: #171717
--destructive: #e40014
--border: #e5e5e5            --input: #e5e5e5           --ring: #a1a1a1
--chart-1: #f05100  --chart-2: #009588  --chart-3: #104e64  --chart-4: #fcbb00  --chart-5: #f99c00
--sidebar: #fafafa (+ sidebar-* mirrors of the above)
```

This is the stock shadcn "neutral" theme with `--background` changed to `#f5f6f8` and an orange `chart-1`. In visible components the site mostly **overrides these with the brand tokens** (for example, buttons use `bg-brand` rather than `bg-primary`). `.dark` variables exist (stock shadcn dark: `--background #0a0a0a`, `--card #171717`, `--border #ffffff1a`, …), but the site shows **no dark-mode toggle** [inferred: the dark variables are unused scaffolding]. "Dark" on this site means dark *sections* (`bg-brand-ink`), not a dark theme.

### 1.3 Status colours

| Role | Value | Source |
|---|---|---|
| Destructive / error | `#E40014` (`--destructive`, also `red-600`); `red-50 #fef2f2`, `red-300 #ffa3a3`, `red-500 #fb2c36`, `red-700 #bf000f`, `red-800 #9f0712` | [CSS]. Used for `aria-invalid` borders and rings and for form error states. |
| Warning | `amber-50 #fffbeb` (bg) / `amber-900 #7b3306` (text) | [CSS]; usage [inferred: notice banner] |
| Success | `green-50 #f0fdf4` (bg) / `green-800 #016630` (text) | [CSS]; usage [inferred: form success message] |
| Info | [unknown]. No blue status colour is present. | |

These are Tailwind v4's default palette values. Only the shades listed above are in the compiled CSS.

### 1.4 Overlays and gradients [CSS]

- The only gradients are **image scrims** on project cards: `bg-gradient-to-t from-black/70 via-black/20 to-transparent`, which deepens on hover to `from-black/85 via-black/60 to-black/40`. Another variant uses `from-black/90 via-black/55 to-black/15`.
- There are **no brand gradients**. Orange is always a flat fill.
- Frosted glass: the nav uses `bg-white/65 border-white/50 backdrop-blur-2xl` (blur 40px) with `shadow-lg`. On dark sections the header inverts to `background #0F172A8C` (ink at 55%) with border `#FFFFFF26`.

### 1.5 Interaction states [HTML]

| State | Treatment |
|---|---|
| Hover, primary CTA | Background stays `brand`. Adds `shadow-lg` tinted `brand/25` |
| Hover, white button on dark | `bg-white text-brand-ink` → `bg-brand text-white`, or `bg-brand-ink text-white` |
| Hover, nav pill / list row | `bg-brand-ink/5` (`#0F172A0D`); on dark: `#FFFFFF1A` |
| Hover, text link | `hover:text-brand`, or `hover:opacity-80` / `hover:opacity-50` for icons |
| Hover, card | Lifts with `-translate-y-1.5` or `-translate-y-2`, gets a white fill and its shadow grows |
| Focus, inputs | `border-brand` + `ring-[3px] ring-brand/20` |
| Focus, buttons | `ring-[3px] ring-brand/45`; on dark `ring-white/60` |
| Focus, links/nav | `outline-2 outline-offset-2` (or `-4`) `outline-brand` |
| Disabled | `opacity-50` (shadcn default). Submit-in-progress uses `cursor-wait opacity-80 shadow-none` |
| Invalid | `aria-invalid:border-destructive ring-destructive/20` |
| Selection | `selection:bg-primary selection:text-primary-foreground` (`#171717` / `#fafafa`) |

---

## 2. Typography

### 2.1 Families [CSS]

| Role | Family | Weights | Source |
|---|---|---|---|
| Sans (default) | **Geist** (`GeistSans`, variable) | 100–900 | Self-hosted via `next/font` (`/_next/static/media/Geist_Variable-s.p.0mrjj4bg00-he.woff2`). Fallback: `"GeistSans Fallback"` = local Arial with `size-adjust:106.28%`, `ascent-override:94.56%`, `descent-override:27.76%`. Set as `--default-font-family`. |
| Mono | **Geist Mono** (variable) | 100–900 | `GeistMono_Variable…woff2`, fallback `ui-monospace, SFMono-Regular, Roboto Mono, Menlo, Monaco, Liberation Mono, DejaVu Sans Mono, Courier New, monospace` |
| Display (decorative) | **Geist Pixel**: Square, Grid, Circle, Triangle, Line | 500 | Used only for large animated stat numbers ("0→1", "20+ projects"). Do not use in the app. |

Getting the fonts for `apps/web` [inferred recommendation]: Geist and Geist Mono are open source (SIL OFL) from Vercel. Use npm `@fontsource-variable/geist` + `@fontsource-variable/geist-mono`, or the `geist` package, or Google Fonts (`family=Geist:wght@100..900&family=Geist+Mono:wght@100..900`). The site does not load fonts from Google; it self-hosts them.

Font feature: display headings set `font-feature-settings: "ss08"` [CSS] (a Geist stylistic set).

### 2.2 Scale in use

The scale is Tailwind v4 defaults [CSS]: xs .75rem/1rem, sm .875rem/1.25rem, base 1rem/1.5rem, lg 1.125rem/1.75rem, xl 1.25rem/1.75rem, 2xl 1.5rem/2rem, 3xl 1.875rem/2.25rem, 4xl 2.25rem/2.5rem, 5xl 3rem/1, 6xl 3.75rem/1, 7xl 4.5rem/1.

| Element | Spec | Source |
|---|---|---|
| Section title (marketing H2/H1) | Geist **600**, `text-5xl` → `sm:6xl` → `lg:7xl` (48 → 60 → 72px), `line-height:1`, `letter-spacing:-.05em` (`tracking-tighter`), `ss08`. Colour **`brand` orange on light**, white on dark | [CSS] `.section-title-light/-dark` |
| Contact H1 | 600, `text-5xl sm:6xl xl:7xl`, `leading-[0.95]`, `tracking-[-0.04em]`, orange | [HTML] |
| Blog index H1 | **700**, `text-4xl sm:text-5xl`, `tracking-tight` (-.025em), ink | [HTML] |
| Article H1 | 700, `text-3xl sm:text-4xl`, `leading-tight` (1.25), `tracking-tight`, ink | [HTML] |
| Article H2 | 600, `text-2xl`, `tracking-tight`, `mt-10 mb-4`, ink | [HTML] |
| Card title | **Geist Mono 600**, `text-lg`/`text-base`, `leading-tight`/`leading-snug` | [HTML] |
| Lead / description | `text-base sm:text-lg`, `leading-relaxed` (1.625), ink/70 (`#0F172AB3`); on dark white/75 (`#FFFFFFBF`) | [CSS] `.section-description-*` |
| Article body | `leading-7` (1.75rem), ink/80, `mb-5` per paragraph | [HTML] |
| Card body | `text-sm leading-relaxed`, ink/70 | [HTML] |
| Eyebrow / section label | **Mono 600, `text-xs`, `tracking-wider` (.05em)**, pill with 1px border ink/25, `px-4 py-1.5` | [CSS] `.section-label-light` |
| Meta / overline | Mono 600, `text-xs`, `tracking-wider`, **UPPERCASE**, ink/60 | [HTML] |
| Small meta (date, role) | `text-xs`, ink/50–/55 | [HTML] |
| Nav link | Mono, `text-sm`, `tracking-wide` (.025em), ink | [CSS] `.nav-pill-link` |

Weights in use: 400, 500 (`font-medium`: labels, pagination), 600 (`font-semibold`: most headings, buttons, labels), 700 (`font-bold`: blog H1 only) [CSS].

**Uppercase** appears only on small mono labels, tags/badges, "Back" links and footer column headings. Headings are never uppercase.

Letter-spacing in use [CSS]: `-.05em`, `-.04em`, `-.03em`, `-.025em`, `-.02em`, `-.01em` (big type), `.025em`, `.05em`, `.08em`, `.1em`, `.12em` (small mono and uppercase).

---

## 3. Buttons [HTML + CSS]

All buttons are **fully rounded pills** (`rounded-full`). None have square corners.

| Variant | Classes (from markup) | Resolved |
|---|---|---|
| **Primary** | `inline-flex items-center gap-2 rounded-full bg-brand px-7 h-12 text-sm font-semibold text-white transition-shadow hover:shadow-lg hover:shadow-brand/25 focus-visible:ring-[3px] focus-visible:ring-brand/45` | bg `#FF4F00`, text `#fff`, 600, 14px, padding-x 28px, height 48px. Hover: `0 10px 15px -3px #FF4F0040, 0 4px 6px -4px #FF4F0040`. Hero variant uses `py-3.5` instead of a fixed height. Form submit is `h-14 w-full text-base justify-between` with the icon pushed right. |
| **Secondary on dark** | `rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-brand-ink hover:bg-brand hover:text-white` | White pill, ink text. Turns orange on hover. |
| **Inverse / white CTA** | `h-12 rounded-full px-7 text-sm font-semibold bg-white text-brand-ink hover:bg-brand-ink hover:text-white focus-visible:ring-white/60` | |
| **Outline** | `rounded-full border border-current px-4 py-2 font-mono text-sm font-semibold` | 1px `currentColor` border, mono label ("Learn more"). Also `border border-brand-ink/20 px-3 py-2 text-sm font-medium text-brand-ink hover:border-brand hover:text-brand` (pagination "Next"). |
| **Ghost / nav pill** | `.nav-pill-link`: `px-3.5 py-1.5`, mono `text-sm tracking-wide`, ink, `rounded-full`, hover `bg-brand-ink/5`, transition 200ms | Active item has a 4px orange dot centred under the label (`.nav-pill-link-active:after`). |
| **Icon button (circle)** | `inline-flex h-11 w-11 items-center justify-center rounded-full border border-brand-ink/30 text-brand-ink/70 hover:border-brand-ink hover:text-brand-ink` | 44px circle, used for social links. Pagination numbers are `h-9 w-9 rounded-full text-sm font-medium`; the active one is `bg-brand text-white`, inactive ones `text-brand-ink/70 hover:bg-brand/10 hover:text-brand`. |
| **Link** | `text-brand underline underline-offset-4 hover:opacity-80` (in articles). Footer links: `underline-offset-4 hover:underline hover:text-white` | |
| **Back link** | `inline-flex min-h-11 items-center gap-2 font-mono text-xs font-medium tracking-wider uppercase text-brand-ink/70 hover:text-brand-ink` | |

Icons: **Phosphor Icons** [inferred from the `viewBox="0 0 256 256"`, `fill="currentColor"` SVGs and their path shapes, 16 occurrences on the homepage], probably the regular/bold weight. Button icons are `size-4` (16px) per the shadcn default. A trailing arrow icon is common on CTAs ("Contact Us →").

Transitions: default `150ms cubic-bezier(.4,0,.2,1)` [CSS]. Nav and pills use `200ms`, header/nav surfaces `300ms`, card lifts `300ms ease-out`. Long reveals use `440ms`/`520ms` with `cubic-bezier(.22,1,.36,1)`.

---

## 4. Cards and panels [HTML]

| Card type | Spec |
|---|---|
| **Content card** (blog list) | `flex flex-col overflow-hidden rounded-2xl bg-surface-card shadow-sm transition-shadow hover:shadow-md`. Image on top, `aspect-[16/9]`, placeholder `bg-surface-muted/30`. Radius **18px**, shadow-sm `0 1px 3px 0 #0000001a, 0 1px 2px -1px #0000001a` → md `0 4px 6px -1px #0000001a, 0 2px 4px -2px #0000001a`. |
| **Stat / KPI card** | `rounded-2xl bg-surface-card px-6 pt-12 pb-10 text-center shadow-[0_9px_22px_rgba(15,23,42,0.06)]`. **This is the signature soft shadow.** Its hover variant is `rgba(15,23,42,.09)`. |
| **Dashed outline card** (testimonials, process steps, pricing) | `rounded-2xl border border-dashed border-brand-ink/35 bg-transparent p-6 transition duration-300 ease-out hover:-translate-y-2 hover:border-transparent hover:bg-white hover:shadow-lg hover:shadow-brand-ink/10`. On dark sections: `border-white/30`, or `/80`, with `hover:bg-white hover:text-brand`. A signature Instea pattern. |
| **Featured card** | `rounded-2xl p-6 bg-brand-ink text-white` (the "Most common" pricing tier) |
| **Image card** (projects) | `rounded-2xl overflow-hidden` + full-bleed image + bottom black scrim gradient + white text. Focus: `outline-2 outline-offset-4 outline-white`. |
| **Form panel** | `rounded-3xl border border-brand-ink/10 bg-surface-card p-6 sm:p-12 flex flex-col gap-8` (radius **22px**) |
| **Floating menu / popover** | `rounded-2xl border border-white/50 bg-white/65 p-1.5 shadow-lg backdrop-blur-2xl` (glass) |
| **Chat shell** | `.chat-shell { border-radius: 1.25rem }` (20px) [CSS] |
| **Numbered steps** | CSS counters with `decimal-leading-zero` ("01", "02"), rendered in mono `text-xs tracking-[0.08em] text-brand-ink/50`. Rows sit in a `grid-cols-[48px_1fr]` with `border-b border-border py-4.5`. |

Radii map (shadcn calc on `--radius: 10px`) [CSS]: `rounded-sm` 6px · `rounded-md` 8px · `rounded-lg` 10px · `rounded-xl` 14px · `rounded-2xl` 18px · `rounded-3xl` 22px · `rounded-full` pill. **Stock Tailwind v4 values differ** (`2xl` = 16px, `3xl` = 24px). To match exactly, set these radius tokens in `@theme` (see §8).

---

## 5. Forms, navigation, footer, badges, links

### 5.1 Inputs [HTML, `/contact/`]

```
input:    h-14 w-full rounded-xl border border-brand-ink/15 bg-surface-card px-4 py-1 text-base text-brand-ink
          placeholder:text-brand-ink/45 shadow-none outline-none transition-[color,box-shadow]
          focus-visible:border-brand focus-visible:ring-[3px] focus-visible:ring-brand/20
          aria-invalid:border-destructive aria-invalid:ring-destructive/20
          disabled:opacity-50 disabled:cursor-not-allowed
textarea: same + min-h-40 py-4 resize-y field-sizing-content
label:    text-base font-medium text-brand-ink   ("(optional)" suffix shown in muted text)
```

Resolved: 56px tall, 14px radius, border `#0F172A26`, white fill, focus border `#FF4F00` plus a 3px `#FF4F0033` halo. Selects, checkboxes, radios and date pickers: [unknown], none appear on the site.

### 5.2 Header / navigation [HTML + CSS]

- A fixed transparent header (`fixed inset-x-0 top-0 z-50 py-6`) with the logo on the left, a **centred floating glass pill nav** and a "Menu" pill on the right. Glass: `rounded-full border-white/50 bg-white/65 shadow-lg backdrop-blur-2xl`.
- The logo is `/images/instea-logo-full.svg` (726×101, wordmark `#0F172A` + mark `#FF4F00`) rendered at **17px tall** in the header and 14px in compact spots. The wordmark alone is `/images/instea-logo-typography.svg`. The round orange mark is `/favicon.svg`: a `#FF4F00` circle containing a white triangle, square and three bars. Tagline next to the logo: "We are your Digital Ally™" (`text-sm leading-snug`).
- Over dark sections the header gets `data-inverted`: all text becomes white, logos get `filter: brightness(0) invert()`, and the nav surface becomes `#0F172A8C`. All transitions take 300ms.
- Desktop has a fixed left-side section indicator: 2px bars, orange when active (22px wide), `ink/20` otherwise.

### 5.3 Footer [HTML]

- A full-width `bg-brand-ink text-white` section ("Let's Build / Ready for your next 0→1?") with a white pill CTA.
- Column heading: mono `text-xs font-semibold tracking-wider uppercase text-white/90`. Body: `text-sm leading-relaxed text-white/60`. Links hover to white and underline (`underline-offset-4`).
- Social icons are 44px outline circles (`border-white/30`). Legal row: `text-sm text-white/55`, `gap-x-6`.

### 5.4 Badges / tags [HTML]

| Type | Spec |
|---|---|
| Category tag | `inline-block rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-brand`, with a larger `px-3 py-1` variant |
| Section label (eyebrow) | `.section-label-light`: pill, 1px `ink/25` border, mono xs 600 `tracking-wider`, ink, `px-4 py-1.5`. Dark variant: `border-white/30`, white text. |
| Solid label | `section-label-light px-4.5 py-2.5 text-sm uppercase border-brand-ink bg-brand-ink text-white` (industry tag on a case study) |
| Count pill in sidebar | `text-xs`, ink/50 |

### 5.5 Sidebar / filter list [HTML, `/blog/`]

Rows are `flex justify-between rounded-lg px-3 py-2 text-sm`. Active: `bg-brand/10 font-semibold text-brand`. Idle: `text-brand-ink/70 hover:bg-brand/5 hover:text-brand`. The heading is mono `text-xs font-semibold uppercase tracking-wider text-brand-ink/60`. **This is the closest existing pattern to an app side nav.**

### 5.6 Scrollbar [CSS]

`.scrollbar-minimal`: thin scrollbar, 6px, thumb = ink at 22% (`color-mix`), transparent track, round thumb.

---

## 6. Layout

| Token | Value | Source |
|---|---|---|
| Spacing unit | `--spacing: .25rem` (Tailwind default, 4px) | [CSS] |
| Section max width | `--section-max-width: 1280px` | [CSS] |
| Section gutter | `1rem` → `1.5rem` (≥40rem) → `2rem` (≥64rem) | [CSS] `--section-gutter-x` |
| Section vertical padding | `10rem` → `8rem` → `9rem` across the same breakpoints | [CSS] `--section-shell-space` |
| Content max widths | `max-w-xl` (36rem) / `2xl` (42rem) for lead text; `3xl`/`4xl` for articles | [HTML] |
| Breakpoints in use | 40rem, 48rem, 64rem, 80rem, 96rem (Tailwind defaults) | [CSS] |
| Common gaps | 2, 3, 4, 6, 8, 10, 12, 16, 20 (×4px). Card padding `p-6` (24px); form panel `p-6 / sm:p-12` | [CSS] |
| Grids | `repeat(auto-fit, minmax(min(100%,240px),1fr))` and `minmax(10rem,1fr)` | [CSS] |

Section rhythm [HTML]: light sections (`bg-background` #F5F6F8) alternate with full-bleed **orange** (`bg-brand`) and **ink** (`bg-brand-ink`) sections. Each opens with an eyebrow pill, then a huge orange or white title, a muted lead, and content. Even table/list rows can be striped with `even:bg-brand-ink/[0.02]` [CSS].

Imagery [HTML]: real team and office photography, client project screenshots, and partner logos. Images sit inside rounded-2xl frames with `bg-surface-muted/30` placeholders. Icons are Phosphor line icons in `currentColor`. There is no illustration style beyond the geometric logo mark (triangle, square, bars) and the pixel-font numerals.

Motion: hover lifts (`-translate-y-1.5` / `-2`), scroll reveals, and `prefers-reduced-motion` respected (`motion-reduce:` variants are present) [CSS].

---

## 7. Overall tone

- **Light** (cool off-white `#F5F6F8` + white cards), with bold full-bleed orange and ink bands for emphasis.
- **Rounded**: pill buttons, pill labels, 18px cards, 14px inputs.
- **Minimal but confident**: a neutral slate-ink system with *one* saturated accent. Large, tight-tracked headings.
- **Engineering voice**: Geist Mono for labels, nav, metadata and numbering ("01", "02", "0→1").
- **Signature details**: dashed-border cards that fill white on hover, the frosted-glass pill nav, an orange-tinted shadow on CTA hover, and the soft slate shadow `0 9px 22px rgba(15,23,42,.06)`.

---

## 8. Tailwind v4 `@theme` block (paste into `apps/web/src/index.css`)

`apps/web/src/index.css` currently contains only `@import 'tailwindcss';`. Every value below is [CSS]-confirmed unless commented otherwise. Font packages are assumed (see §2.1).

```css
@import 'tailwindcss';
/* Fonts (pick one approach; package choice is a recommendation, not from the site):
   npm i @fontsource-variable/geist @fontsource-variable/geist-mono  */
@import '@fontsource-variable/geist';
@import '@fontsource-variable/geist-mono';

@theme {
  /* ---- Fonts ---- */
  --font-sans: 'Geist Variable', 'Geist', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
  --font-mono: 'Geist Mono Variable', 'Geist Mono', ui-monospace, SFMono-Regular, 'Roboto Mono', Menlo, Monaco, monospace;

  /* ---- Brand (confirmed) ---- */
  --color-brand: #ff4f00;            /* Instea orange */
  --color-brand-ink: #0f172a;        /* text + dark surfaces */
  --color-brand-ink-muted: #0f172ab3;/* ink @ 70% */

  /* Derived tints: NOT on the site as named steps; generated from the two brand
     colours so `bg-brand-50`-style utilities exist. Prefer `bg-brand/10` etc. where possible. */
  --color-brand-50:  color-mix(in oklab, #ff4f00 6%, white);
  --color-brand-100: color-mix(in oklab, #ff4f00 12%, white);
  --color-brand-200: color-mix(in oklab, #ff4f00 25%, white);
  --color-brand-500: #ff4f00;
  --color-brand-600: color-mix(in oklab, #ff4f00 88%, black);  /* inferred pressed state */
  --color-brand-700: color-mix(in oklab, #ff4f00 75%, black);  /* inferred: orange text on white needing AA */

  /* ---- Surfaces (confirmed) ---- */
  --color-surface-base: #f5f6f8;
  --color-surface-card: #ffffff;
  --color-surface-muted: #b9babf;

  /* ---- Semantic (confirmed shadcn values used by the site) ---- */
  --color-background: #f5f6f8;
  --color-foreground: #0f172a;       /* site's shadcn var is #0a0a0a; visible text uses brand-ink */
  --color-border: #e5e5e5;
  --color-input: #e5e5e5;
  --color-ring: #a1a1a1;
  --color-muted: #f5f5f5;
  --color-muted-foreground: #737373;
  --color-destructive: #e40014;

  /* Status (Tailwind default values present in site CSS) */
  --color-success-bg: #f0fdf4;  --color-success-fg: #016630;
  --color-warning-bg: #fffbeb;  --color-warning-fg: #7b3306;
  --color-danger-bg:  #fef2f2;  --color-danger-fg:  #bf000f;  --color-danger-border: #ffa3a3;

  /* ---- Radius (shadcn calc on --radius: .625rem) ---- */
  --radius-sm: 0.375rem;   /* 6px  */
  --radius-md: 0.5rem;     /* 8px  */
  --radius-lg: 0.625rem;   /* 10px */
  --radius-xl: 0.875rem;   /* 14px: inputs */
  --radius-2xl: 1.125rem;  /* 18px: cards */
  --radius-3xl: 1.375rem;  /* 22px: big panels */
  --radius-card: 1.125rem;
  --radius-input: 0.875rem;
  --radius-chat: 1.25rem;

  /* ---- Shadows ---- */
  --shadow-card: 0 9px 22px rgb(15 23 42 / 0.06);        /* confirmed */
  --shadow-card-hover: 0 9px 22px rgb(15 23 42 / 0.09);  /* confirmed */
  --shadow-elevated: 0 24px 60px rgb(0 0 0 / 0.22);      /* confirmed (overlay/media) */
  --shadow-brand: 0 10px 15px -3px rgb(255 79 0 / 0.25), 0 4px 6px -4px rgb(255 79 0 / 0.25); /* = shadow-lg + shadow-brand/25 */

  /* ---- Type tweaks ---- */
  --tracking-tighter: -0.05em;
  --tracking-display: -0.04em;

  /* ---- Motion ---- */
  --ease-out-expo: cubic-bezier(0.22, 1, 0.36, 1);       /* confirmed, used for reveals */
  --default-transition-duration: 150ms;

  /* ---- Layout ---- */
  --container-page: 1280px;                               /* --section-max-width */
}

@layer base {
  body { @apply bg-surface-base text-brand-ink font-sans antialiased; }
  ::selection { background: #171717; color: #fafafa; }
}
```

Usage examples:

```html
<!-- primary -->
<button class="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white transition-shadow hover:shadow-brand focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/45 disabled:opacity-50">Submit</button>
<!-- secondary -->
<button class="inline-flex h-10 items-center gap-2 rounded-full border border-brand-ink/20 px-5 text-sm font-medium text-brand-ink hover:border-brand hover:text-brand">Cancel</button>
<!-- card -->
<section class="rounded-2xl bg-surface-card p-6 shadow-card">…</section>
<!-- input -->
<input class="h-10 w-full rounded-xl border border-brand-ink/15 bg-white px-3 text-sm text-brand-ink placeholder:text-brand-ink/45 focus-visible:border-brand focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/20" />
<!-- eyebrow / label -->
<span class="font-mono text-xs font-semibold uppercase tracking-wider text-brand-ink/60">Approvals</span>
<!-- tag -->
<span class="rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-brand">Pending</span>
```

(The `h-10`/`px-5` sizes are scaled down for app density. The site's own values are `h-12`/`h-14`, `px-7`.)

---

## 9. Applying it to a data-heavy internal app (Cestaky: travel orders, leaves, approvals)

The site is a marketing site. Cestaky is a dense tool used daily. Keep the **identity** (colours, font, radii, pill buttons, mono labels) and drop the **theatre** (72px headings, full-bleed orange bands, pixel fonts, hover lifts on everything).

### Do

- **Background `#F5F6F8`, content in white `rounded-2xl` cards with `shadow-card`.** This mirrors the site exactly and gives tables and forms clear containers.
- **Use orange for one primary action per view**, the active nav item, focus rings, and selected states (`bg-brand/10 text-brand`, as in the blog sidebar). Use it for little else.
- **Derive all greys from ink opacity**: borders `brand-ink/10–15`, dividers `brand-ink/10`, secondary text `/60–/70`, placeholders `/45`, zebra rows `brand-ink/[0.02]`, row hover `brand-ink/5`. This matches the site's system.
- **Geist for UI text, Geist Mono for**: table column headers (uppercase xs, `tracking-wider`, ink/60), IDs and document numbers, dates and amounts in tables (add `tabular-nums`), eyebrow labels and status chips. This reproduces the site's mono-label voice.
- **Side navigation** = the blog sidebar pattern (`rounded-lg px-3 py-2 text-sm`, active `bg-brand/10 font-semibold text-brand`, hover `bg-brand/5`). A top bar can use the ink logo and the `nav-pill-link` style.
- **Buttons stay pills.** For density, scale to `h-9`/`h-10`, `px-4`/`px-5`, `text-sm font-semibold`. Primary = orange. Secondary = outline `border-brand-ink/20`. Tertiary = ghost `hover:bg-brand-ink/5`. Destructive = `bg-destructive` (#E40014) text-white, used only in confirm dialogs.
- **Inputs**: keep `rounded-xl`, the `brand-ink/15` border and the orange focus ring, but shrink to `h-10 px-3 text-sm` with labels `text-sm font-medium`. Show errors with the `aria-invalid` red border, `ring-destructive/20`, and helper text in `danger-fg`.
- **Status chips (approvals)**: pill, `text-xs font-semibold uppercase tracking-wider`. Suggested mapping [inferred, built from colours present on the site]: *Pending* = `bg-brand/10 text-brand-700` · *Approved* = `bg-success-bg text-success-fg` · *Rejected* = `bg-danger-bg text-danger-fg` · *Draft* = `bg-brand-ink/5 text-brand-ink/70` · *Warning / needs info* = `bg-warning-bg text-warning-fg`.
- **Calendars (leaves)**: today = orange ring or dot (echoing the nav's active dot), selected range = `bg-brand/10` with `bg-brand text-white` endpoints, weekends/holidays = `bg-brand-ink/[0.03]` and ink/40 text, leave types = tints from the chart palette (`#f05100`, `#009588`, `#104e64`, `#fcbb00`, `#f99c00`, from `--chart-1..5`), each at low alpha with a solid left edge.
- **Page headers**: an eyebrow (mono xs uppercase ink/60) + an H1 at `text-2xl`/`text-3xl font-semibold tracking-tight` in ink. Do not use orange for app headings.
- **Dashed-border card** works well for *empty states* and drop zones (file attachments, receipts): `border border-dashed border-brand-ink/35 rounded-2xl`.
- Keep `motion-reduce` and the visible orange `:focus-visible` treatment everywhere. Keyboard-heavy approvers depend on it.
- Use the dark `bg-brand-ink` only for small elements: tooltips (as the site does), the featured/summary card, or a top bar.

### Don't

- Don't use `text-5xl`–`7xl` orange section titles, full-bleed `bg-brand` sections, the pixel fonts, or `font-bold` 700 for routine headings.
- Don't put the orange `#FF4F00` on small body text over white. It is about 3.3:1 contrast (calculated from the hex value with the WCAG formula), fine for ≥18px semibold or UI glyphs but not for 14px text. Use `brand-700` (derived) or ink for small text, and keep orange for fills, rings and icons.
- Don't use orange for errors or "rejected" states; orange already means brand/primary. Errors are red `#E40014`.
- Don't put hover lifts (`-translate-y-2`) and shadow growth on table rows or dense cards. Use a `bg-brand-ink/5` hover only.
- Don't use the frosted-glass nav over plain backgrounds; it only reads well over imagery. Use a solid white or `surface-base` header instead.
- Don't introduce new greys like `gray-500`. Stay with the ink-opacity scale so everything shares the slate hue.
- Don't use square-cornered buttons or a mix of radius families. Use pills for actions, `rounded-xl` for inputs, `rounded-2xl` for containers, and `rounded-lg` for list rows and menu items.
- Don't invent a dark theme from the site's `.dark` variables. They are unused shadcn defaults (`--sidebar-primary #1447e6` blue, and so on) and are not Instea-branded.
- Don't hot-link the fonts or logo from instea.sk. Bundle the fonts from npm and copy the SVG logo into `apps/web/public`.

### Table recipe (no tables exist on the site; built from its tokens) [inferred]

```
wrapper : rounded-2xl bg-surface-card shadow-card overflow-hidden
thead th: bg-brand-ink/[0.03] px-4 py-3 text-left font-mono text-xs font-semibold uppercase tracking-wider text-brand-ink/60 border-b border-brand-ink/10
tbody td: px-4 py-3 text-sm text-brand-ink border-b border-brand-ink/5 tabular-nums
row     : even:bg-brand-ink/[0.02] hover:bg-brand-ink/5   selected: bg-brand/5 + 2px left inset in brand
```

App note (Cestaky): the header text is raised from `ink/60` to `ink/65`, because `ink/60` on the `ink/[0.03]` header fill is 4.42:1 for 12px text, just under WCAG AA. `ink/65` gives 5.24:1.

---

## Appendix: assets and unknowns

- Logos: `https://instea.sk/images/instea-logo-full.svg` (mark + wordmark, `#0F172A` + `#FF4F00`, 726×101), `/images/instea-logo-typography.svg` (wordmark only, 402×101), `/favicon.svg` (round orange mark, 280×280). Also `/favicon-96x96.png`, `/apple-touch-icon.png`, `/web-app-manifest-{192,512}.png`. Manifest `theme_color`: `#ffffff`.
- **Unknown / not present on the site**: selects, checkboxes, radios, date pickers, toggles, tables, toasts, modals (shadcn animate-in/out keyframes exist, 150ms), tabs, an info/blue status colour, and dark-mode branding. Treat these as design decisions for the app, using the patterns above.
