# Instea restyle: implementation notes

Restyle of `apps/web` to the Instea brand, following
[instea-design-manual.md](instea-design-manual.md) (referred to as "§n" below).
Nothing changed in behaviour, routes, API calls, i18n keys or test ids.
Nothing was committed.

## Approach

All visual decisions live in one place: `apps/web/src/index.css`. It holds the
`@theme` tokens from §8 plus a small layer of component classes (`.btn`,
`.btn-primary`, `.input`, `.card`, `.data-table`, `.chip-*`, `.nav-link`, …).
Components use those classes instead of long utility strings. Every
`slate-*`, `red-*`, `green-*` and `blue-*` utility in `src/` was replaced; greys
are now ink at an opacity (§1.1, §9 "Derive all greys from ink opacity").

## Files changed

| File | Change | Manual sections |
| --- | --- | --- |
| `apps/web/package.json`, `pnpm-lock.yaml` | Added `@fontsource-variable/geist` and `@fontsource-variable/geist-mono` (self-hosted fonts) | §2.1, §8, §9 "Don't hot-link" |
| `apps/web/index.html` | SVG/PNG favicon, apple-touch-icon, `theme-color` `#ffffff` | Appendix |
| `apps/web/public/brand/*` (new) | `instea-logo-full.svg`, `favicon.svg`, `favicon-96x96.png`, `apple-touch-icon.png`, downloaded from instea.sk once (no hot-linking). The SVGs were checked: plain paths, no scripts, no external references | Appendix, §5.2 |
| `apps/web/src/index.css` | §8 `@theme` block (fonts, brand, surfaces, semantic and status colours, radii, shadows, motion, `--container-page`), base layer (body, selection, global orange `:focus-visible` outline, checkbox `accent-color`), component classes, FullCalendar palette overrides | §1, §2, §3, §4, §5, §8, §9 |
| `apps/web/src/ui/StatusChip.tsx` (new) | Mono uppercase status pill with `pending / success / danger / neutral` tones | §5.4, §9 status chips |
| `apps/web/src/leaves/LeaveStateChip.tsx` (new) | PENDING → pending (`bg-brand/10 text-brand-700`), APPROVED → success, REJECTED → danger | §9 status chips |
| `apps/web/src/layout/Layout.tsx` | Solid white header (`border-brand-ink/10`), full Instea logo at 17px plus the app name in mono, mono `nav-link` pills with the 4px orange active dot, ghost pill buttons for menu toggle and user menu, `.menu` popover with `rounded-lg` items, pending count badge, `max-w-page` (1280px) content width, mono footer | §5.2, §3 ghost/nav pill, §6, §9 side/top nav |
| `apps/web/src/ui/ConfirmDialog.tsx` | 22px-radius dialog with elevated shadow, ink/40 backdrop, secondary Cancel, solid destructive Confirm | §4 form panel, §3, §9 "Destructive … only in confirm dialogs" |
| `apps/web/src/ui/ErrorPage.tsx` | Orange round mark, page title, primary pill Reload | §3, Appendix |
| `apps/web/src/ui/LoadError.tsx` | `alert-error` (danger bg/fg/border) + outline-danger Retry | §1.3, §9 |
| `apps/web/src/ui/Spinner.tsx` | Orange arc on an ink/15 track (`.spinner`) | §9 "orange for … UI glyphs" |
| `apps/web/src/ui/toast.tsx` | Success toast = ink surface, error toast = destructive red; `rounded-xl`, elevated shadow | §1.3, §9 "dark ink only for small elements" |
| `apps/web/src/auth/guards.tsx` | Unauthorized text uses `alert-error` | §1.3 |
| `apps/web/src/config/runtime-config.tsx` | Config-load error: primary pill Retry | §3 |
| `apps/web/src/i18n/LanguageSelect.tsx` | Compact `.input` select, muted label | §5.1, §9 inputs |
| `apps/web/src/leaves/LeavesPage.tsx` | Page title, primary "Add" pill (the one orange action on the page), segmented List/Calendar toggle, table per the table recipe, state chips, mono date cells, dashed empty states | §9 table recipe, page headers, status chips, dashed card for empty states |
| `apps/web/src/leaves/LeavesFilters.tsx`, `MultiSelect.tsx` | Filter buttons are secondary pills (`filter-active` selected state when a value is chosen), popover uses `.menu`, rows `rounded-lg` with ink/5 hover | §3 secondary, §5.5, §9 |
| `apps/web/src/leaves/LeavesCalendar.tsx` | Wrapper class `leaves-calendar`: white card, FullCalendar themed through its `--fc-classic-*` variables (ink text, ink/10 grid, today = orange wash, orange "now", white pill-less buttons with orange hover border) | §9 calendars |
| `apps/web/src/leaves/NewLeavePage.tsx` | `form-panel` (22px), `.field` / `.field-label` / `.field-error`, `.input`, read-only work-day count in mono, primary submit and secondary cancel | §4 form panel, §5.1, §9 inputs |
| `apps/web/src/leaves/DeleteLeaveAction.tsx` | Row Delete = small outline-danger pill | §9 (solid red only in dialogs) |
| `apps/web/src/leaves/LeaveDecisionButtons.tsx` | Approve = small green pill, Reject = small outline-danger pill; spinner colour matches each fill | §1.3, §9 |
| `apps/web/src/approval/ApprovalPage.tsx` | Table recipe, state chips, dashed empty state | §9 |
| `apps/web/src/summary/SummaryPage.tsx` | Year headings in mono, one card table per year, right-aligned mono work days | §9 table recipe, "Geist Mono for … amounts" |
| `apps/web/src/pages/LoginPage.tsx` | Centered 22px card with the full logo, title, error alert, Google button; language select top-right | §4, §5.2 |
| `apps/web/src/users/UsersPage.tsx` | Table recipe, mono e-mail column, status chips (Active = success, Deactivated/Anonymized = neutral), muted rows (`row-muted`), text-link row actions (`.link` / `.link-danger`) | §9 |
| `apps/web/src/users/EditUserPage.tsx`, `ProfilePage.tsx`, `user-form.ts` | Same form pattern as the new-leave form | §4, §5.1, §9 |
| `apps/web/src/users/AnonymizeDialog.tsx` | `.field` + mono `.input` for the typed e-mail, `alert-error` | §5.1 |
| `apps/web/src/audit/AuditPage.tsx` | Filter form in a card, `.field` inputs (multi-select keeps auto height), primary Apply + ghost Clear, table recipe with mono timestamps, outline pagination with mono page counter | §3 outline (pagination), §9 |
| `apps/web/src/users/UsersPage.spec.tsx` | **Test updated (one line):** the muted-row assertion now checks `row-muted` instead of `text-slate-400` | |

## Deviations from the manual, and why

1. **Primary button contrast.** The manual's primary is white semibold 14px text on `#FF4F00`, about 3.3:1, below WCAG AA (4.5:1) for small text. I kept it because the manual defines it as the brand primary (§3, §9) and its own accessibility rule only covers orange *text* on white. Options if AA is required: use `bg-brand-700` for the fill, or `text-base` (≥18.66px bold counts as large). Decision needed from design.
2. **Orange text replaced by `brand-700`.** Wherever orange would be small text (secondary-button hover, links, pending chip, selected filter/segment, active menu item) I used the derived `brand-700` (§8), as §9 "Don't" recommends. Orange stays on fills, rings, dots, the spinner and borders.
3. **Approve / Reject colours.** The manual has no approve/reject buttons. Approve uses the success green (`#016630`) fill, Reject the outline-danger style. Orange was not used, so it keeps one primary action per view and never means "reject" (§9).
4. **Pending count badge** is `brand-700` with white mono text (formerly red). Red would read as an error (§9), and plain orange fails contrast at `text-xs`.
5. **No eyebrow labels on page headers.** §9 suggests an eyebrow above each H1. Every eyebrow would need new copy, which means new i18n keys, so I left them out. The `.eyebrow` class exists for later use.
6. **No side navigation.** The scope mentioned a sidebar, but the app has only a top bar. Adding a sidebar would change the layout and behaviour, so the top bar was restyled instead, as §9 allows ("A top bar can use the ink logo and the `nav-link-pill` style").
7. **Header is solid white, not frosted glass** (§9 "Don't use the frosted-glass nav over plain backgrounds").
8. **Checkboxes** use the native control with `accent-color: brand`. The manual leaves checkboxes undefined (§5.1, Appendix).
9. **Muted (deactivated) rows** use ink/50 instead of slate-400, which keeps the slate hue (§9 "Don't introduce new greys").

## What I could not do / known limitations

- **No visual check in a browser.** The app needs the API and a Google login to get past `/login`, so I did not render or screenshot it. Typecheck, lint, the unit tests and a production build pass. The build output confirms every component class compiles and Geist (including `latin-ext` for Slovak) is bundled. Before merging, please check `/leaves` (list and calendar), `/approval`, `/users` and `/audit` in a real browser.
- **FullCalendar** is themed only through its documented `--fc-classic-*` palette variables. FullCalendar 7 uses hashed atomic class names, so its toolbar buttons keep their 4px radius instead of pills, and the title-weight rule in `index.css` (`.leaves-calendar h2`) may lose to FullCalendar's unlayered bold class. Event colours per requester come from `@leaves/shared/calendar` and are unchanged.
- **`pnpm format:check` fails on `.devcontainer/devcontainer.json`**, which has your uncommitted changes and which I was told not to touch. `prettier --check . '!.devcontainer/**'` passes.
- **pnpm store mismatch.** `pnpm add` refused to run because `node_modules` is linked from `node_modules/.pnpm-store/v11` while pnpm now expects `.pnpm-store/v11` (probably the devcontainer change). I installed with `--store-dir node_modules/.pnpm-store/v11` for that one command and did not change any pnpm config.
- **Dark mode:** none, per §9 "Don't invent a dark theme".

## Checks run

| Command | Result |
| --- | --- |
| `pnpm typecheck` | pass |
| `pnpm lint` | pass |
| `pnpm format:check` | fails only on `.devcontainer/devcontainer.json` (not touched; see above) |
| `pnpm vitest run --project web` | 26 files, 354 tests pass |
| `vite build` (to a scratch dir) | pass |

## Review fixes

Fixes for the findings in [review.md](review.md). F1 and F6 were brand
decisions; the user has now decided both (see the first two rows). All changes
are presentational.

| Finding | What changed | Where |
| --- | --- | --- |
| F1: primary button contrast (**user decision**) | New literal token `--color-brand-strong: #cc3d00` in `@theme`. It is used only as the fill of `.btn-primary`, so white text is 4.96:1 (AA), up from 3.30:1. The orange hover shadow is kept. `.btn-primary` has no darker hover or active fill, so none was added. `#FF4F00` stays everywhere else: logo, active-nav dot, focus outlines, input focus borders, the spinner, the hover shadow and the calendar "now" line. This replaces deviation #1. | `apps/web/src/index.css:30-32` (token), `:151` (`.btn-primary`) |
| F6: solid green Approve (**user decision**) | No change. The user decided to keep the solid `success-fg` Approve button (white on `#016630`, 7.13:1). | `apps/web/src/index.css` (`.btn-success`, unchanged) |
| F2: faint button focus ring | `.btn` no longer turns off the outline or draws `ring-brand/45`. Buttons now get the global solid `outline-2 outline-offset-2 outline-brand` (3.30:1 on white, 3.05:1 on the page background). `.btn-danger` and `.btn-danger-outline` use `focus-visible:outline-destructive`. **This departs from §1.5 / §3** (the site uses a `ring-brand/45` halo) because that halo is only about 1.8:1. Inputs keep their orange border plus `/20` halo. | `apps/web/src/index.css:141-163` (comment in `:96`) |
| F3: links look destructive | `.link` is ink with a permanent `ink/30` underline, turning `brand-700` with a solid underline on hover. `.link-danger` stays red. It also gets a permanent `danger-fg/30` underline, so both link kinds have the same shape and differ only by colour. This is a small extension of the reviewer's fix. | `apps/web/src/index.css:168-176` |
| F4: tall rows on narrow screens | The action cells are `whitespace-nowrap` and their button rows are `flex-nowrap`, so rows stay one line and the table scrolls sideways in `.table-wrap`. | `apps/web/src/leaves/LeavesPage.tsx:80-81`, `apps/web/src/approval/ApprovalPage.tsx:67-68`, `apps/web/src/users/UsersPage.tsx:71-72` |
| F5: secondary table text under AA | `.row-muted` goes from `ink/50` to `ink/65`. `.data-table th` goes from `ink/60` to `ink/65`. The table recipe in the manual has a note about this. | `apps/web/src/index.css:247`, `:264-266`; `docs/design/instea-design-manual.md` (table recipe) |
| F7: text above buttons, uneven rows | `.data-table td` uses `align-middle`. A new `.data-table-top` modifier top-aligns cells, and the audit table uses it for its multi-line Details. | `apps/web/src/index.css:250-255`, `apps/web/src/audit/AuditPage.tsx:240` |
| F8: audit filter alignment | The filter card uses `items-start`, so all labels share one row. The multi-select has a fixed height of `h-[6.875rem]` with `leading-5 py-0.5` options. That shows exactly four whole options (4 × 24px + padding + border = 110px), and the rest scroll. **Deviation:** the reviewer suggested `6.75rem`, but the native option height depends on the font and browser, so I fixed the option height and sized the box from it. Apply and Clear get `mt-6.5` (label line 20px + 6px gap), so they line up with the inputs instead of the labels. | `apps/web/src/index.css:199-206`, `apps/web/src/audit/AuditPage.tsx:82`, `:209`, `:214` |
| F9: header app name | The app name is `text-sm font-medium text-brand-ink/60` in Geist, no longer mono semibold, so it no longer reads like the active nav link. | `apps/web/src/layout/Layout.tsx:64` |
| F9: calendar title weight | The rule `.leaves-calendar h2 { font-weight: 600; letter-spacing: tracking-tight }` is now outside `@layer`, so it beats FullCalendar's own unlayered bold class. The toolbar button radius is unchanged. | `apps/web/src/index.css:346-351` |
| F9: unused asset | Deleted `apps/web/public/brand/instea-logo-typography.svg`; nothing referenced it. | (deleted) |
| F9: event text colour | `eventContrastColor` goes from `#1e293b` to ink `#0f172a`. **Test updated:** two assertions in `LeavesCalendar.spec.tsx` pinned the old value. | `apps/web/src/leaves/LeavesCalendar.tsx:92`, `apps/web/src/leaves/LeavesCalendar.spec.tsx:137`, `:189` |

Not visually re-checked: there is too little disk space for Playwright. The
production build confirms the new classes (`mt-6.5`, `h-[6.875rem]`,
`.data-table-top`, the unlayered calendar rule) compile.

### Checks after the fixes

| Command | Result |
| --- | --- |
| `pnpm typecheck` | pass |
| `pnpm lint` | pass |
| `pnpm vitest run --project web` | 26 files, 354 tests pass |
| `npx prettier --check . '!.devcontainer/**'` | pass |

## Landing page and selects

### Landing (login) page

`apps/web/src/pages/LoginPage.tsx` is now a landing page in the instea.sk
marketing style. Only the markup changed. The Google sign-in flow, error
handling, redirects, `data-testid="google-button"`, `aria-busy`,
`aria-disabled`, `inert`, `role="alert"` and `role="status"` are the same as
before.

| Part | What it is | Manual sections |
| --- | --- | --- |
| Header | Full Instea logo at 17px on the left, the language select on the right. At 390px they share one row. | §5.2 |
| Hero (light) | Eyebrow pill (`.section-label`), a large orange H1 (`.display-title`: Geist 600, 48 → 60 → 72px, `tracking-tighter`, `ss08`) and a muted lead (`.lead`, ink/70). On `lg` it sits on the left of a two-column grid; on phones it stacks above the card. | §2.2, §6 |
| Sign-in card | White `rounded-3xl` panel. The H2 is the existing `login.title` ("Login"), followed by a hint, the error alert and the Google button. The section is labelled by its H2. | §4 form panel |
| Ink band | Full-bleed `bg-brand-ink` section: a dark eyebrow, a white title, and three dashed cards on dark (`border-white/30`) with mono "01/02/03" numbering. The cards have no hover lift because they aren't links. | §4 dashed card, §6 rhythm |
| Footer | Slim mono row inside the ink band: the copyright and the app version. | §5.3 |

Contrast: the orange H1 is only used at ≥48px semibold (3.05:1 on
`#F5F6F8`, which passes AA for large text). Small text is ink/70 on light and
white/60–75 on ink. No orange button was added. The Google button is
Google's own iframe.

New CSS classes in `index.css`: `.section-label`, `.section-label-dark`,
`.display-title`, `.display-title-sm`, `.lead`. The existing `.section-title`
(the app's mono section heading) is unchanged.

New i18n keys, in both `en.json` and `sk.json` (the only locales):
`login.eyebrow`, `login.heroTitle`, `login.lead`, `login.cardHint`,
`login.stepsLabel`, `login.stepsTitle`, `login.steps.{request,approve,plan}.{title,body}`
and `login.copyright` (`{{year}}`; the lint rule forbids literal strings in
JSX). The copy only describes what the app does today: leave and sick-leave
requests, approval and the team calendar. It does not mention travel orders,
which the app doesn't have yet.

Tests: no test changed. `LoginPage.spec.tsx` looks for the heading "Login",
which is still the card's H2.

### Selects

Native single selects that use `.input` (`LanguageSelect.tsx`,
`NewLeavePage.tsx`, the two single selects in `AuditPage.tsx`) now get
`appearance: none` and an inline-SVG chevron in ink/60, 16px, placed
`right 0.875rem center`, with `pr-10` (2.5rem) so the text never runs under
it. Rule: `.input:is(select:not([multiple]))`. The audit page's
`select[multiple]` is not affected. `LanguageSelect` switched from `px-2` to
`pl-3`, because the `px-2` utility would have overridden the right padding.

### Checks

| Command | Result |
| --- | --- |
| `pnpm typecheck` | pass |
| `pnpm lint` | pass |
| `pnpm vitest run --project web` | 26 files, 354 tests pass |
| `npx prettier --check . '!.devcontainer/**'` | pass |

Not checked visually: there is no disk space for a Playwright browser. The
running dev server compiles the new rules (checked by fetching
`/src/index.css`).
