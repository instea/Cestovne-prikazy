# Instea restyle: independent review

Reviewed: the uncommitted restyle of `apps/web`, i.e. `git diff` plus the untracked files (`apps/web/public/brand/*`, `apps/web/src/ui/StatusChip.tsx`, `apps/web/src/leaves/LeaveStateChip.tsx`, `docs/design/*`). `.devcontainer/*` was ignored. Spec: [instea-design-manual.md](instea-design-manual.md) ("§n"). The implementer's claims in [implementation-notes.md](implementation-notes.md) were checked, not assumed.

## Verdict: needs fixes (small, presentational only)

- **Behaviour: unchanged.** No routes, API calls, i18n keys, test ids, aria attributes, event handlers or conditional logic changed (method below).
- **All checks pass:** typecheck, lint, unit tests, Prettier and the production build.
- **Brand fidelity is good.** The tokens match §8 exactly, no slate/gray/red/green/blue utilities are left, and the screens look consistent.
- **Fix before merging:** two accessibility problems, F1 (primary-button contrast) and F2 (weak focus ring on buttons), plus one usability problem, F3 (Users-page links). F4–F9 are cheap polish and can be done now or later.

## Findings (most severe first)

### F1. High: white text on the `#FF4F00` primary button is 3.30:1 and fails WCAG AA (deviation #1)

- **Where:** `apps/web/src/index.css:146` (`.btn-primary`). It is used for Add, Apply, Save, Add leave, Retry and Reload.
- **What's wrong:** the label is 14px semibold, so it needs 4.5:1. The large-text exception (≥18.66px bold) does not apply.
- **It's a regression:** the old primary, white on slate-800, was 14.62:1.
- **The implementer's reading of the manual is fair but too narrow.** §9's rule says "orange on small text over white". The same luminance gap fails just as badly in reverse.

**Options, with measured contrast:**

| Option | Contrast | Verdict |
| --- | --- | --- |
| Keep `#FF4F00` + white | 3.30 | Fails |
| `bg-brand-600` (`color-mix` → `#d74100`) | 4.52 | Too marginal: `color-mix` rounding in the browser can drop it below 4.5 |
| **Literal `#cc3d00` + white** | **4.96** | **Recommended** |
| `brand-700` `#ae3300` + white | 6.43 | Passes, but reads brown, not Instea orange |
| Ink text on `#FF4F00` | 5.42 | Passes, but off-brand (the site always uses white on orange) |

**Recommended fix:** add a literal token `--color-brand-strong: #cc3d00;` to `@theme` and use it for the filled primary only: `.btn-primary { @apply bg-brand-strong text-white hover:shadow-brand … }`. Keep `#FF4F00` for the logo, the active-nav dot, rings, borders, the spinner, the hover shadow and the calendar "now" line. The button still reads as orange next to the logo (see `screenshots/21-focus-primary.png` for today's colour).

This is a brand decision, so get design sign-off. If the design team insists on `#FF4F00`, record it as an accepted AA exception. Don't leave it undecided.

### F2. Medium: the focus ring on buttons is too faint (about 1.7–1.8:1)

- **Where:** `apps/web/src/index.css:140`. `.btn` turns off the global orange outline (`focus-visible:outline-none`) and draws `ring-[3px] ring-brand/45` instead. `.btn-danger` / `.btn-danger-outline` (`:155`, `:158`) use `ring-destructive/30`.
- **Measured contrast:**

  | Ring | Against | Contrast |
  | --- | --- | --- |
  | `ring-brand/45` | white | 1.78 |
  | `ring-brand/45` | `#F5F6F8` page background | 1.73 |
  | `ring-destructive/30` | white | 1.74 |
  | `ring-destructive/30` | the pink `danger-border` of the outline button | 1.09 |

  On Reject and Delete the ring nearly disappears into the button's own border (`screenshots/23-focus-danger-outline.png`; also `21-`, `22-`).

- **Why it matters:** links, nav items, segmented items and menu items use the global outline (solid `#FF4F00`, 3.30 on white / 3.05 on the page background). Those pass WCAG 1.4.11, and they work. §9 asks for a visible focus style everywhere because approvers move through rows with the keyboard; the buttons are exactly the controls they use.
- **Fix:** in `.btn`, drop `focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/45` and let the global `outline-2 outline-offset-2 outline-brand` apply. Alternatively use a solid `focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2`. For the danger variants use `focus-visible:outline-destructive`. This departs from §1.5 (marketing-site rings), so note it in the implementation notes.
- **Inputs are fine as they are:** the focus border turns `#FF4F00` (3.30:1), so the faint `/20` halo is decorative.

### F3. Medium: Users-page action links look like destructive actions

- **Where:** `apps/web/src/index.css:165` (`.link`, `text-brand-700` = `#ae3300`) vs `:168` (`.link-danger`, `#bf000f`), used in `apps/web/src/users/UsersPage.tsx:72-116`.
- **What's wrong:** the two colours are almost the same red-brown. Edit / Export data (harmless) can't be told apart from Deactivate / Anonymize (destructive) (`screenshots/07-users.png`). Every row also gets four coloured links, against §9's "use orange for little else".
- **Fix:** make neutral actions ink, e.g. `.link { @apply font-medium text-brand-ink underline decoration-brand-ink/30 underline-offset-4 hover:text-brand-700 hover:decoration-current … }`, and keep `.link-danger` red. Destructive actions then stand out, and orange is left for the one primary action.

### F4. Low–medium: on narrow screens every table row is about 140px tall

- **Where:** `apps/web/src/leaves/LeavesPage.tsx:81`, `apps/web/src/approval/ApprovalPage.tsx:68`, `apps/web/src/users/UsersPage.tsx:72`, together with `.cell-mono { whitespace-nowrap }` (`index.css:252`).
- **What's wrong:** the mono Days / e-mail column can't wrap, which squeezes the actions cell. Its `flex-wrap` buttons then stack vertically, and every row becomes about 140px with mostly empty space (`screenshots/16-mobile-leaves.png`, `18-mobile-users.png`).
- **Fix:** make the action rows `flex-nowrap` (and the `<td>` `whitespace-nowrap`), so rows stay one line and the table scrolls horizontally, as `table-wrap` already allows. Alternatively let `.cell-mono` wrap below `sm`.

### F5. Low: secondary text in tables is slightly under AA

- **Muted (deactivated) rows**, `.row-muted` (`index.css:248`): `brand-ink/50` text is 3.41:1 on white, 3.28 on striped rows and 3.09 on hover, for 14px text. This is better than before (slate-400 was 2.63), so it isn't a regression. **Fix:** `text-brand-ink/65` (about 5:1). The Deactivated chip already says the row is inactive.
- **Table headers**, `.data-table th` (`index.css:235`): `ink/60` on `ink/[0.03]` is 4.42:1 for 12px text, just under 4.5. The value comes straight from the §9 recipe. **Fix:** `text-brand-ink/65` (5.24:1), and note the change in the manual.

### F6. Low: the solid green Approve button is the loudest element on the page

- **Where:** `index.css:161` (`.btn-success`), used on every row of `/leaves` and `/approval`.
- **What's wrong:** six solid dark-green pills outweigh the single orange Add button, which works against §9's "one primary action per view" (`screenshots/02-leaves-list.png`).
- **Fix (design call):** use a tonal success style, e.g. `border border-success-fg/30 bg-success-bg text-success-fg hover:bg-success-fg hover:text-white` (6.81:1), at least on `/leaves`, where approving is secondary to browsing.

### F7. Low: table text sits above the buttons, and row heights vary

- **Where:** `.data-table td { align-top }` (`index.css:238`).
- **What's wrong:** in rows with action buttons, the text sits about 8px higher than the buttons beside it (`screenshots/02-`, `06-`). For a regular user, rows with a Delete button are taller than rows without one (`20-leaves-regular-user.png`), so the table looks uneven.
- **Fix:** use `align-middle`. The audit table needs top alignment for its multi-line Details cells, so give it a modifier, e.g. `.data-table-top td { @apply align-top }`.

### F8. Low: Audit filter labels don't line up

- **Where:** `apps/web/src/audit/AuditPage.tsx:82` (`items-end`) and `index.css:192` (`select[multiple]` with `h-auto`).
- **What's wrong:** the multi-select Action field is taller than the others, so its label floats above the rest of the label row. The fifth option is also cut in half (`screenshots/08-audit.png`).
- **Fix:** use `items-start` on the filter card and give the multi-select a height that shows whole rows (e.g. `h-[6.75rem]`). Alternatively give it its own grid row.

### F9. Nits

- **"Leaves" appears twice in the header.** `apps/web/src/layout/Layout.tsx:64`: the app name now uses the same mono semibold style as the active "Leaves" nav link beside it. Use a quieter style, e.g. `font-sans font-medium text-brand-ink/60`.
- **Calendar header is off-style (known).** The title renders at weight 700 and the toolbar buttons have 4px corners (`index.css:327`, `screenshots/03-leaves-calendar.png`). This is acceptable for now. To fix the weight, an unlayered `.leaves-calendar h2 { font-weight: 600 }` (outside `@layer`) will win over FullCalendar's class.
- **Unused asset.** `apps/web/public/brand/instea-logo-typography.svg` isn't referenced anywhere. Delete it, or keep it on purpose.
- **Spinner under reduced motion.** `.spinner` (`index.css:173`) keeps spinning, just slower, when reduced motion is requested. That is fine for a loading indicator; this is a note, not a defect.
- **Hard-coded event text colour (pre-existing).** `apps/web/src/leaves/LeavesCalendar.tsx:92` sets `eventContrastColor="#1e293b"` (slate-800). It isn't in the diff. For consistency it could be `#0f172a` (ink).
- **Build warning (pre-existing).** The ">500 kB chunk" warning is about `index-*.js` (1.94 MB). This change adds only CSS and `.woff2` files.

## 1. Behaviour check

**Method:**

1. For every changed `.ts`/`.tsx` file, I took the `HEAD` and working-tree versions.
2. I removed every `className=` value with a brace-balancing script and normalised whitespace.
3. I diffed what was left, so any non-presentational change would show up.

**Residual differences, all presentational:**

- `<td>{t(\`leaveState.${state}\`)}</td>` became `<LeaveStateChip state=…/>`. The chip renders the same `t()` key (`LeaveStateChip.tsx:14`); uppercase is CSS-only, so the text content is unchanged.
- The users `<span>` status became `<StatusChip tone={user.active ? …}>` with the same label logic.
- Decorative `<img alt="">` logos were added in `Layout.tsx`, `LoginPage.tsx` and `ErrorPage.tsx`. The NavLink's accessible name is still `t('app.name')`.
- Wrapper `<div>`s were added: row actions, the Summary table wrapper, and the Login card.
- Some JSX expressions gained or lost parentheses, which Prettier rewraps.
- Class-string constants were renamed or simplified: `inputClass`, `readOnlyClass`, `buttonClass` → `pageButtonClass`, `dangerButton`, `buttonBase`. A `spinnerClass` map was added.
- `Layout.tsx`: `linkClass` changed from an `({isActive}) => …` function to the string `'nav-link'`. With a string `className`, NavLink adds the `active` class itself, so the active state still works; it was checked in the browser (orange dot under the current page).
- `user-form.ts`: only the two exported class strings changed. Invalid styling is still driven by `aria-invalid` (now in `.input`).
- `runtime-config.tsx` and `auth/guards.tsx`: only classes changed, and `role="alert"` was kept.
- `UsersPage.spec.tsx:91`: `toHaveClass('text-slate-400')` became `toHaveClass('row-muted')`. The assertion is equivalent: the row gets the class under the same `user.active` condition (`UsersPage.tsx:64`).

**Result:** no changes to routes, API calls, i18n keys, `data-testid`s, `aria-*` attributes, handlers or conditions.

## 2. Fidelity to the manual

**Tokens:** `index.css:9-83` matches §8 value for value: fonts, brand, the derived tints, surfaces, semantic, status, radii, shadows, tracking, motion and `--container-page`. The base layer adds the global orange `:focus-visible` outline (§1.5, §9) and the checkbox `accent-color`.

**Leftover colours:** a grep for `(bg|text|border|ring|…)-(slate|gray|red|blue|green|…)-N` in `src/` returns nothing. The only hex in TSX is the pre-existing `#1e293b` (F9).

**Components vs §3–§5 and §9:**

| Element | Matches | Notes |
| --- | --- | --- |
| Buttons | Yes | Pills, h-10/h-8, semibold. Primary = orange, secondary = `ink/20` outline, ghost, and destructive solid only in the confirm dialog. Exceptions: F1, F2. |
| Cards | Yes | `rounded-2xl` (18px), `shadow-card`, form panels `rounded-3xl` (22px). |
| Inputs | Yes | `rounded-xl`, `ink/15` border, orange focus border + `/20` halo, `aria-invalid` red border. |
| Chips | Yes | Exactly the §9 mapping, mono uppercase, `brand-700` for pending. |
| Tables | Yes | The §9 recipe, mono uppercase headers, zebra rows, `ink/5` hover, mono dates. |
| Nav | Yes | Mono `nav-link` with the 4px orange active dot. |
| Empty states | Yes | Dashed card. |

**Consistency across screens:** good. Every page uses the same `page-title`, card and table classes.

**Deviations #2–#9 in the implementation notes:** I agree with all of them. #5 (no eyebrows, to avoid new i18n keys) is the right call for a behaviour-neutral change.

## 3. Accessibility: measured contrast

WCAG 2.x ratios for the colour pairs actually rendered, with alpha composited over the real background. `brand-700` was computed as the browser does: `color-mix(in oklab, #ff4f00 75%, black)` = `#ae3300`.

| Pair | Ratio | AA (text 4.5 / UI 3) |
| --- | --- | --- |
| Primary button: white on `#FF4F00` | **3.30** | Fails (F1) |
| Count badge: white on `brand-700` | 6.43 | Passes |
| Pending chip: `brand-700` on `brand/10` | 5.68 (5.47 on a striped row) | Passes |
| Approved chip: `success-fg` on `success-bg` | 6.81 | Passes |
| Rejected chip: `danger-fg` on `danger-bg` | 5.96 | Passes |
| Neutral chip: `ink/70` on `ink/5` | 6.00 | Passes |
| Selected filter or segment: `brand-700` on `brand/5`–`/10` | 6.05 / 5.68 | Passes |
| Links: `brand-700` on white | 6.43 | Passes (but see F3) |
| Approve: white on `#016630` | 7.13 | Passes |
| Destructive button / error toast: white on `#E40014` | 4.87 | Passes |
| Outline danger and alert: `#BF000F` on white / `danger-bg` | 6.52 / 5.96 | Passes |
| Success toast: white on ink | 17.85 | Passes |
| Table header: `ink/60` on `ink/3` (12px) | **4.42** | Fails (F5) |
| Muted row: `ink/50` on white / stripe / hover | **3.41 / 3.28 / 3.09** | Fails (F5; was 2.63) |
| Muted body and empty state: `ink/70` on `#F5F6F8` | 6.40 | Passes |
| Footer version: `ink/60` on `#F5F6F8` | 4.58 | Passes |
| Placeholder: `ink/45` on white | 2.94 | Below 4.5. The manual's value; placeholders carry no required information in this app. |
| Focus: global outline `#FF4F00` on white / base | 3.30 / 3.05 | Passes |
| Focus: `.btn` ring `brand/45` on white | **1.78** | Fails (F2) |
| Focus: danger ring `destructive/30` on white / its own border | **1.74 / 1.09** | Fails (F2) |
| Input focus border `#FF4F00` on white | 3.30 | Passes |

**Chip readability:** 12px mono semibold uppercase with `tracking-wider` is legible in the screenshots, and every chip pair passes AA.

## 4. Checks (run by me)

| Command | Result |
| --- | --- |
| `pnpm typecheck` | Pass (root, e2e, shared, api, web) |
| `pnpm lint` | Pass (`--max-warnings 0`) |
| `pnpm vitest run --project web` | Pass: 26 files, 354 tests |
| `npx prettier --check . '!.devcontainer/**'` | Pass |
| `vite build` (apps/web, output to a scratch dir) | Pass. Bundles Geist and Geist Mono `latin` + `latin-ext` woff2. Only the pre-existing >500 kB JS chunk warning appears. |

These match the implementer's reported results.

## 5. Visual check

**Setup:**

- I ran the real stack: `apps/api` built and started with `AUTH_GOOGLE_VERIFIER=fake` against a throwaway database `cestaky-review` on the existing compose MongoDB, plus Vite on :5173. The values were set as shell env overrides; `.env` was not touched.
- I signed in with `makeDevIdToken` from `scripts/dev-login-token.mjs`. One admin was promoted with the operator CLI.
- I seeded 4 users (one of them deactivated) and leaves that are pending, approved and rejected, including a half day.
- I captured screenshots with Playwright Chromium at 1440×900 and 390×844, plus 2× focus close-ups.

**Screenshots:** `docs/design/screenshots/`. Login (desktop and mobile), the leaves list, calendar and open filter, approval, users, audit, summary (empty and with data), profile, the new-leave form (empty, invalid, focused input), the user menu, the confirm dialog, edit user, mobile list, menu and users, the regular-user view, and focus states (21–24).

**What I saw:**

- Layout is intact on every screen. Nothing is unstyled and no text is unreadable.
- Geist renders, including Slovak diacritics (Šéf, Nová, Dlhopriezviskový).
- The active-nav dot, chips, the dashed empty state, the confirm dialog (ink backdrop, red Delete) and the form panels all match the manual.
- **Problems found in the screenshots:** F2 (focus), F3 (link colours), F4 (mobile row height), F6 (heavy Approve), F7 (alignment), F8 (Audit filter) and F9 (header, calendar title).

**Not covered:** the Slovak UI wasn't screenshotted (my language switch didn't take effect), and neither were toasts. The Google button on `/login` shows Google's own error state because the client id doesn't allow `localhost:5173`. That is expected with the fake verifier and has nothing to do with this change.

**Environment notes:**

- The devcontainer's root disk was nearly full; only about 64 MB was free once Chromium had downloaded.
- Playwright's headless shell couldn't be installed, and the system libraries Chromium needs are missing. I ran the full Chromium build with its libraries extracted from Ubuntu `.deb`s into tmpfs (`LD_LIBRARY_PATH`), without changing the system.
- **Cleanup:** afterwards I deleted `~/.cache/ms-playwright` (404 MB), stopped the API and Vite, and dropped `cestaky-review`. Root disk free is back to about 400 MB.
- **Side effect:** `apps/api/dist` was rebuilt by `nest build`. It is a build output.

## 6. Dependencies and assets

**`@fontsource-variable/geist` and `@fontsource-variable/geist-mono` `^5.3.0`:**

- License OFL-1.1, no dependencies of their own.
- `pnpm-lock.yaml` gains only those two importer entries, two package entries and two empty snapshots.
- This is minimal and is the package the manual recommends (§2.1).
- The CSS uses `unicode-range` subsets, so the browser fetches only the `latin`/`latin-ext` files it needs.

**`public/brand/*.svg`:**

- They contain only `<svg>`, `<path>` and `<rect>` elements.
- A grep for `script`, `on*=`, `href`, `xlink`, `url(`, `<style>`, `<image>`, `<use>`, `foreignObject` and `data:` finds nothing.
- They are safe to serve.

**PNGs:** valid PNG signatures, 96×96 and 180×180, as referenced in `index.html`.

## Implementer claims vs findings

| Claim | Status |
| --- | --- |
| No behaviour, route, API, i18n or test-id change | Confirmed |
| All slate/red/green/blue utilities replaced | Confirmed |
| §8 tokens used | Confirmed (identical) |
| SVGs clean, no hot-linking | Confirmed |
| Typecheck, lint, tests and build pass | Confirmed |
| Deviation #1 "decision needed" | Agreed. Recommendation in F1. |
| Calendar limitations (toolbar radius, title weight) | Confirmed visually (F9) |
| "No visual check" | Now done here. It found F2–F8, which weren't visible without rendering. |
