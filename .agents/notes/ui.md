# UI, design system, components

Homerun reference notes, loaded on demand rather than every session. `CLAUDE.md`
holds the rules that always apply plus an index of the sibling notes in this
directory. These sections were split out of that file, so a "see X below/above"
in the text below may now point at a section living in a sibling note rather
than in this one.

## Design system and theming (`src/routes/layout.css`)

**The visual rules live in `design/README.md`** (principles, tokens, type,
spacing, building blocks, words, phone, accessibility), with the reference
screens beside it. Read it before changing how anything looks, and update it
when a rule moves. This note only holds how the code delivers them.

`layout.css` owns the palette, the radius scale, the fonts and the custom
Tailwind v4 `@utility` definitions (`page`, `section-title`, `metric`,
`data-table`, `fact-list`, `log-output`, `bleed-row`, `panel` and friends).
Nothing under `src/routes`/`src/lib` hardcodes a hex value or a shadow stack,
route it through a token.

- **The shell is a sidebar plus a pane.** `(protected)/+layout.svelte` is
  `data-slot="app-shell"`: `shell/sidebar.svelte` (`data-slot="app-sidebar"`),
  then `data-slot="app-frame"` holding `<main>`, with `mobile/top-bar.svelte`
  and `mobile/tab-bar.svelte` below `md`.
- **The sidebar's entries are data.** `allNavItems` and `sidebarNav()` in
  `src/lib/ui/nav.ts`: top-level entries, the four `NAV_CATEGORIES` groups that
  open when one of their pages is in view, and **Settings** at the bottom. An
  item with `under` has no row of its own and lights up its parent. The same
  list feeds search, breadcrumbs and the More page.
- **`resolve()` must return the same path on server and client.**
  `vite.config.ts` sets `kit.paths.relative: false`: with relative paths,
  `resolve()` returned `./…` while server rendering, so a tab comparing it to
  the URL wasn't marked active until hydration.
- **Every chart answers a hover.** The tooltip is always `chart/tooltip.svelte`
  (an inverted pill, `x`/`y` in px from the nearest `relative` box, `above` or
  `below`), never a hand-rolled one or a `title`. A chart with many entries
  (bars, lines, strips) keeps its highlight in a `ChartHover`
  (`src/lib/ui/chart-hover.svelte.ts`): `track` on pointer move and down,
  `leave` (a mouse clears it, a touch keeps it), `key` for the arrows, Home and
  End, `clear` on blur, `bind:clientWidth={hover.width}` and `hover.x` for the
  tooltip's clamped x. The plot is a focusable `role="slider"` with an
  `aria-valuetext` naming the entry; the hovered bar stays and the others dim, a
  line gets a crosshair and a dot. A single value (a meter) goes in
  `chart/hover-target.svelte`, a button that shows its `tip` snippet on hover,
  focus or tap. The pure lookups (`bucketAt`, `nearestPoint`, `stepIndex`,
  `entryX`, `clampX`) live in `src/lib/ui/chart-hover.ts`. Inside an
  `overflow-hidden` panel, the first row opens its tooltip `below`.
- **Navigation up is the header's breadcrumb trail, not per-page back links.**
  `breadcrumbs.svelte` builds it from the URL: top-level segments take their
  sidebar label, an id segment takes the `name`/`label`/`title` of whichever
  `page.data` object has that `id`, anything else is the humanized segment.
  Don't add an `← Parent` link to a page; a URL prefix that isn't a real page
  goes in the layout's `skip` list. A page whose place in the hierarchy isn't
  its URL returns `crumbRoot` (a list of `{ href, label }`) from its `load` to
  stand in for the first segment: a service in a stack reads
  `Stacks › <parent stacks…> › <stack> › <service>` although its URL is
  `/services/<id>`, and a nested stack's own pages list its parents the same
  way. The pane's `<main>` is `relative` so absolutely-positioned content
  (`sr-only` spans) is contained by its scroll area instead of stretching the
  document into a second scrollbar.
- **Colours come from palettes, and they have to move more than one variable, on
  the document root.** `/profile/appearance` picks a palette
  (`src/lib/ui/palettes.ts`: an accent plus five chart hues) or a custom accent;
  `appearanceCss` turns that into `--color-accent`, `--color-ink`, `--primary`,
  `--ring`, the `--chart-*` hues and the aurora's `--brand-2/3`, and only ever
  emits a known palette or a validated hex. Category tiles use the `chart-*`
  tokens (`TEMPLATE_CATEGORY_COLORS`), so they follow the palette too.
  Overriding only `--color-accent` leaves every button on the stock violet,
  which is exactly what "the accent switch doesn't work on buttons" meant. Two
  further traps, both real bugs that shipped:
  - **It's a `<svelte:head>` rule, not a `style=""` on the layout wrapper.**
    bits-ui portals every dialog, popover, dropdown and tooltip out to
    `document.body`, so anything rendered inside one sits outside that wrapper
    and keeps the stock colour — which is how the notification bell's link
    buttons stayed violet while the page behind them followed the picker.
  - **The selector is `:root:root`, not `:root`.** SvelteKit assembles its head
    as `[component head, style tags, stylesheet links]` (`Head.build()` in
    `@sveltejs/kit`'s `render.js`), so a `<svelte:head>` rule is emitted
    _before_ `layout.css` and loses a same-specificity tie against it. Doubling
    the selector wins on specificity instead, over both `:root` and `.dark`,
    whatever the order. `tests/e2e/ui-appearance.spec.ts` asserts the chosen hex
    reaches a portaled popover, which is the assertion that caught both.

- Both themes are real and both are checked : light is `:root`, dark is `.dark`
  (driven by `mode-watcher`). Every token that differs between them is redefined
  in both blocks, a color defined only in one is a bug.

**`layout.css` is formatted by `bun fmt`** like every other file, with tabs
(`useTabs` in `bunfig.toml`'s `[fmt]`).

**Sweeping this file's tokens is how a global visual change is made**, not a
per-route pass : both redesigns so far changed ~65 files, and almost all of that
was one mechanical substitution (`border border-border bg-surface` → `glass` the
first time, `glass` → `panel` the second). **A real bug came out of doing that
with a `\b`-anchored regex**: `bg-surface\b` matches inside `bg-surface-2`,
silently producing a bogus `glass-2` class that Tailwind emits nothing for.
Match on whole class tokens, not substrings, and order the replacements
longest-first (`glass-strong` before `glass`) for the same reason. `\bglass\b`
also matches inside `--glass-highlight`, which is how a dangling
`var(--panel-highlight)` got left behind in three files : grep the CSS variable
names separately afterward.

**The charts** are `chart/area.svelte` (a plain inline SVG path, no chart
library, same "a self-hosted app shouldn't need a CDN" reasoning as the bundled
fonts) and `sparkline.svelte` (`filled={false}` in a table).
`workstation/usage-history.svelte` reads `stat_sample` through
`src/lib/remote/stats.remote.ts`. The services table's 24-hour requests come
from `getLanes` (`lanes.remote.ts`), one query for many ids, scoped to the
caller's services, built by `buildLane` (`src/lib/monitoring/lanes.ts`).

**Verify a visual change by actually looking at it.** `tests/e2e/`'s harness
boots a real app against a real Postgres (`bun run build`, then a throwaway spec
under `tests/e2e/` run with `bun run test:e2e -- tests/e2e/<name>.spec.ts`) :
sign up, click through onboarding, and screenshot the pages you touched in both
themes (set `localStorage["mode-watcher-mode"] = "dark"` and reload for the dark
pass). Delete the spec afterward. Reasoning about token values alone is how you
ship a button that turns out to be grey.

## Page width and layout

Covered as a hard rule under Conventions, repeated here because it's a layout
decision rather than a code-style one: **dashboard pages fill the viewport**. A
page's root is `<div class="page">`, the utility that owns the gaps and padding,
with no `mx-auto` and no `max-w-*`. A tab's content is rendered inside its
layout's `page`, so it adds no wrapper of its own.

## Shared UI components (`src/lib/components/`)

The building blocks and when to use each are listed in `design/README.md`. What
the code adds:

- `page/header.svelte` (`title`, `description`, `actions`, `aside`, `stacked`)
  draws the breadcrumbs itself.
- `page/section.svelte` is a titled block (`title`, `description`, `action`);
  its `class` sets the gap.
- `page/side-nav.svelte` is the column of settings pages, a scrolling strip
  below `lg`. It wraps its children in an `ErrorBoundary`.
- `table/frame.svelte` goes around a real `<table>` (`label`, `minWidth`). On a
  phone the rows stack: `src/lib/ui/cell-labels.ts` marks every body cell with
  its column heading (`data-label`), an actions column (an `sr-only` heading)
  with `data-actions` and empty cells with `data-empty`, and the CSS in
  `layout.css` lays the row out from those. A row whose cell count differs from
  the header's is left alone.
- `status/state.svelte` is the dot and word (`tone`: `ok`, `busy`, `off`,
  `bad`), mappings in `src/lib/ui/state.ts`; `status/badge.svelte` maps a
  container status onto it.
- Also shared: `form-styles.ts`, `alert.svelte`, `empty-state.svelte`,
  `skeleton.svelte`, `async-block.svelte` (pending/ready/failed over one remote
  query, with a Retry, see Remote functions in `services-and-templates.md`),
  `error/boundary.svelte`, `delivery/field.svelte` and
  `delivery/switch-row.svelte` for forms, `settings/shell.svelte` for the
  Settings pages, `stepper/stepper.svelte` (onboarding).

**Self-loading components**, the ones that fetch their own data through a remote
query rather than taking it as a prop off a route's `load` (see Remote functions
below), so a page that wants one just renders it: `overview/host.svelte` (host
CPU, memory and disk, own 5s poll), `scheduling/job-queue.svelte` (the job
queue, own poll), `notification/bell.svelte` (the feed, plus its own mutations),
`git/repo-picker.svelte` (the "Browse repos" picker, shared by `services/new`
and the service's Source section, calls back with the picked repo), and
`image/check-warning.svelte` (the debounced "this image wasn't found in its
registry" warning, shared by the same two pages).

**The list-page toolkit** (a list is a `table/frame.svelte` table; there are no
card views and no per-page view preference):

- `entity/toolbar.svelte` is **URL-driven**, not prop-bound: it reads the
  current `q` and each filter group's value straight off `page.url.searchParams`
  and writes changes back with `goto(url, {reset: false, replace: true})`,
  debounced 300ms for the search box, clearing every page param in `pageParams`
  (default `["page"]`) on every change so a new search/filter always lands back
  on page 1. `quick` is the one filter shown as a `segmented.svelte` control;
  `sorts` and `filters` open the "Filter and sort" drawer, which edits a draft
  copy of the selection and only writes it to the URL on **Apply** (one
  navigation, one server query), never per click. Props are `filters`
  (`FilterGroup[]`, each
  `{icon?, key, label, options: {count?, icon?, label, value}[]}`: `count` is a
  server-side SQL count shown next to the option, like the templates gallery's
  `TemplateDTO.categoryCounts`), `pageParams`, `placeholder`, and a `trailing`
  snippet slot (a view switch); there's no client filter state to bind,
  filtering is server-side (see Server-side list pagination).
- `pagination.svelte`: Previous/Next plus "26–50 of 60 services" and "Page 2 of
  3", also URL-driven (`goto()`, same as the toolbar), rendered only when
  `total > perPage`. Takes `page`/`perPage`/`total` (a page's `PagedResult`, see
  Server-side list pagination above) plus an optional `pageParam` (default
  `"page"`) and `label`, so a page with two independent paged lists (the
  templates gallery's built-in/custom sections) can render two of these against
  two different params.
- Multi-select (services, storage): `list/selection.svelte.ts`'s `ListSelection`
  class holds the selected ids and, constructed during component init with a
  `() => visibleIds` getter, drops any id that leaves the visible page
  (paging/search/filter), so the bulk bar never submits rows you can't see. the
  table's rows carry the checkboxes (`data-selected` on a picked row);
  `bulk-action-bar.svelte` is the fixed bottom bar, a form posting every
  selected id under `idField` to `action`, with the page's own buttons as
  children (a destructive op submits through a hidden `name="op"` button after a
  `ConfirmDialog`). The page's `?/bulk` action returns `{ succeeded, failed }`
  (storage adds `skipped`: bulk enable only turns on volumes that already have a
  schedule and destination) for the toast.

**The signed-out surfaces** (`auth/sign-in`, `auth/sign-up`,
`auth/sign-up/confirm`, `auth/accept-invite`, `auth/error`) all render through
`auth-shell.svelte`: one `max-w-md` column centred on an otherwise empty page,
carrying `brand/mark.svelte`, then the heading block, then the form. It takes
`eyebrow`/`heading`/`subheading` props plus `children` (the form), an optional
`below` snippet for content outside that card (the confirm page's dev-bypass
panel) and an optional `footer` snippet for the trailing "Don't have an
account?" line. It used to be a two-pane layout with a product-pitch panel
(highlights, a mono deploy-log card, a blurred accent blob) filling the left
half — deliberately dropped: this is a single-user self-hosted app's login
screen, nobody arriving at it needs to be sold the product. `brand/mark.svelte`
is the accent square + `homerun` mono wordmark from the sidebar, in `sm`/`lg`;
it's also the "gated by" footer on `app-auth`. `password/field.svelte` (label +
`Input` + show/hide eye toggle) and `password/strength.svelte` (the four-bar
meter over `getPasswordStrength`) replaced the copy of that markup each of those
four forms carried. The pages that predated this also carried stale `LocalRun`
branding and a hand-rolled `inputClass`, both gone.

`confirm-dialog.svelte` gained an optional `confirmPhrase` prop: when set, the
dialog renders an input and the confirm button stays disabled until the typed
text matches the phrase exactly (Enter in the input confirms too). This replaced
the old "append a confirmation div into the section" pattern (an inline
`{#if showDeleteConfirm}` toggling a form in place) with a real modal everywhere
that pattern appeared: the service Settings danger zone and the stack detail
danger zone (typed phrase is the entity's own name), and the services list's own
per-row delete (service name) and new bulk delete (`delete N services`, see the
services list bullet below). The profile Security page's account deletion moved
into a `Dialog` too, but keeps its existing password gate instead of a typed
phrase, the password already serves that purpose. The remote-host detail page
already used `ConfirmDialog` before this and needed no change.

## Hidden values and the env editor (`SECRET_MASK`, `env/vars-editor.svelte`)

Anything the dashboard shows hidden (a secret env var, an API key with no known
start, an OIDC app secret before its last four characters, a URL's password, the
masked `terraform.tfvars` preview, an empty password field's placeholder) uses
`SECRET_MASK` from `src/lib/ui/formatting.ts`: 24 bullets whatever the real
length, so a mask never gives the length away. Don't write a bullet literal or a
length-derived `"•".repeat(value.length)` anywhere else.

A secret's real value is never put back into an input either: a password input
prefilled with it shows one dot per character. `env/vars-editor.svelte` (the
service's Environment Variables section and every cron job form) starts a marked
row with an empty value, `SECRET_MASK` as placeholder and `keep` set to its
stored name (`envEditorRows` in `service/env-parse.ts`); the row posts that name
as `envKeep` while its value is empty, typing clears it, and
`parseEnvVars(form, stored)` puts the stored value back. Unlocking an untouched
secret shows the stored value (`toggleEnvRowSecret`). Every other credential
form already posts an empty password field with a "leave blank to keep"
placeholder and keeps the stored secret server-side.

## The `$derived` + push/splice anti-pattern (real, tested bug)

**Real, tested-in-review finding**: three forms, the Settings page's OAuth
Providers list, `services/new`'s env-var rows, and the service's Environment
Variables section's own rows, declared their editable row array with
`$derived(...)` and then mutated it directly
(`rows.push(...)`/`rows.splice(...)`), which is exactly why "Add provider" on
the Settings page did nothing observable (the bug that prompted this fix): a
`$derived` value is computed from its dependencies, not a mutable store, pushing
onto it doesn't reliably stick the way it would on `$state`. Fixed by converting
all three to `let rows = $state(...)` seeded once, with an `$effect` re-syncing
from the source data
(`data.settings.oauthProviders`/`data.template`/`svc.envVars`) whenever it
actually changes, not on every keystroke, so in-progress edits aren't clobbered.
`templates/new/+page.svelte`'s equivalent env-var rows already used `$state`
correctly and was the reference proving the fix, if you're adding a new
push/splice-mutated row list anywhere in this app, copy that shape (or the
now-fixed three), never `$derived`.

## Appearance preferences (`user_preferences` table, `UserPreferencesDTO`, `/profile/appearance`)

Per-account, not instance-wide (contrast `instance_settings`, which every other
"live-editable config" section in this document is about): a new "Appearance"
tab on the profile layout (`profile/+layout.svelte`, alongside Personal
Information/Security/Sessions/API Keys/Authorized Clients/Notifications, the
last of which sets the event x channel matrix for Outbound notification
channels, see `observability.md`), backed by
`profile/appearance/+page.server.ts`'s three actions
(`updateTheme`/`updateAccent`, each validated by its own zod schema in
`src/lib/server/validation/appearance.ts`) calling
`UserPreferencesDTO.get(userId)`'s `updateTheme`/`updateAccentColor`, which
share `InstanceSettingsDTO`'s private-`persist()` -per-section shape but
per-user instead of a singleton row.

- **Theme**: `mode-watcher` (already an installed dependency, mounted in the
  root `+layout.svelte`) was previously dead code, hardcoded to
  `<ModeWatcher defaultMode="light" />` with no UI ever exposing a way to change
  it, despite `layout.css`'s `.dark` rules already being fully built out. Now
  `<ModeWatcher />` (mode-watcher's own default, `"system"`), and the Appearance
  page's theme selector calls `setMode()` directly for an instant client-side
  preview, with the DB save (`updateTheme` action) as the durable, cross-device
  copy. `(protected)/+layout.svelte`'s `onMount` seeds a browser that has no
  `mode-watcher-mode` localStorage entry yet (a first visit on a new
  device/browser) from `data.preferences.theme`, so the account's saved choice
  follows across devices; a browser that already has its own mode-watcher entry
  is left alone, that entry owns it from then on. This is additive to, not a
  replacement for, mode-watcher's own localStorage persistence.
- **Sidebar**: no per-category colors, only the current page's icon is in the
  accent.
- **Lists**: the account's default page size (`updatePerPage`, validated by
  `perPageSchema` against `PER_PAGE_OPTIONS`), which every list page's `load`
  hands to `parseListQuery`, see Server-side list pagination in
  `data-and-config.md`. `pagination.svelte` has no per-page picker; `?perPage=`
  in the URL overrides it for one view.
- **Accent color**: `(protected)/+layout.svelte`'s root wrapper div gets an
  inline `style` computed from `accentColor` (a `"#rrggbb"` hex string, `null`
  meaning "use the built-in default") that overrides
  `--color-accent`/`--color-accent-light`/`--color-accent-glow` for that whole
  subtree; every `bg-accent`/`text-accent`/etc. Tailwind utility already
  references those CSS vars rather than a literal value (Tailwind v4's `@theme`
  block), so no component needs to know about the override. Scoped to
  `(protected)/` only, not pre-login pages, since this is a dashboard
  preference, not a site-wide brand color.
- **The look** is one style, Lanes (`DEFAULT_SURFACE` in
  `src/lib/ui/surfaces.ts`): a `data-surface` attribute on `<html>`, `lanes`
  unless a preset overrides it, with its token overrides in `layout.css`
  (`[data-surface="lanes"]`, plus a
  `.dark[data-surface="lanes"], .dark [data-surface="lanes"]` block for what
  differs in dark). There used to be eight styles to pick from (Glass, Sleek,
  Neumorphism, Boxy, Claymorphism, Skeuomorphism, Material You and Lanes);
  migration 0152 dropped `user_preferences.surface_style` with the picker and
  their CSS. `panel` reads `--panel-bg`/`--panel-bg-image`/`--panel-backdrop`/
  `--panel-border-width`/`--panel-shadow`, buttons (`[data-slot="button"]`)
  `--button-shadow`/`--button-bg-image`, and `--radius-*` are re-derived under
  `[data-surface]` so the look's `--radius` takes. It's an attribute on
  `<html>`, not a class on the layout wrapper, for the same portal reason as the
  accent CSS above. It's rendered server-side: `app.html` has
  `data-surface="%homerun.surface%"`, the protected layout's `load` sets
  `locals.surface` and `hooks.server.ts`'s `transformPageChunk` fills it in, so
  there's no flash on load; the protected layout's `$effect` keeps it in sync on
  client navigation, and the Appearance page sets it directly to preview a
  preset. Because the selectors aren't `:root`-only, a `data-surface` on any
  element restyles its subtree, which is how the Appearance page's preset
  preview tiles work.
- **Presets** (`preset`, nullable: win95, win98, winxp, win7, msn, retro,
  `PRESETS` in `src/lib/ui/surfaces.ts`) ride the same `data-surface` attribute:
  `effectiveSurface()` puts the preset there instead of `lanes` when one is set,
  so nothing of Lanes leaks in, and the protected layout drops the palette's
  accent CSS. A preset block forces a whole palette (text, surfaces, borders,
  accent, `color-scheme`, `--font-sans`, `--page-bg-image` for the desktop
  behind the page) regardless of light/dark, plus the title-bar strip
  (`[data-slot="panel-header"]`/`.panel-head`, `--panel-head-bg`/`-fg`), fields
  (`--field-*`) and buttons: only `data-variant` default, outline and secondary
  get the preset's button look (the button component sets `data-variant`), ghost
  and link stay flat. The protected layout's sidebar (`data-slot="app-sidebar"`)
  becomes a window and its top bar (`data-slot="app-header"`) a title bar: the
  sidebar otherwise sits on the preset's desktop background, which made Windows
  95/98/XP unreadable. Fonts are bundled (`@fontsource`: Pixelify Sans for
  95/98, DejaVu Sans behind Tahoma for XP, Open Sans behind Segoe UI for 7 and
  MSN, VT323 for Retro, whose root font size is bumped since VT323 runs small);
  their `@font-face`s only download when a preset uses them.
  `tests/e2e/ui-appearance.spec.ts` saves every preset and checks it's
  server-rendered, leaving a screenshot of each in `test-results/`.
- **Rendering cost.** A full-viewport layer is never filtered or blended for
  nothing: `body::before` (the aurora) is plain gradients with no `filter`, and
  it and `body::after` (the grain, `mix-blend-mode: soft-light`, which forces
  the whole page to be re-blended every frame) are `display: none` through
  `--aurora-display`/`--grain-display` wherever their opacity is 0, since an
  invisible layer still costs its compositing.
- **Tabs** (`tabLayout`: `horizontal` | `vertical`, `src/lib/ui/tab-layout.ts`):
  `TabNav` draws underlined tabs above the page, or, beside it, hands its tabs
  to the protected layout through the `SubNav` context
  (`src/lib/ui/sub-nav.svelte.ts`), which renders them as a second
  `data-slot="app-sidebar"` column next to the main one, styled like its items.
  That column sits after the frame in the DOM and is moved by `md:order-*`, so
  the server renders it on first paint (the tabs are registered while the page
  renders, after the sidebar would have been). It only shows while the URL is
  under one of its tab links, so leaving the section drops it whatever the
  teardown order. Below `md` the strip is used either way.
- `(protected)/+layout.server.ts`'s shared `load` (same one that fetches
  notifications, see above) now also fetches `UserPreferencesDTO.get(...)` and
  returns `preferences: preferences.toJSON()`, since the sidebar itself, not
  just the Appearance page, needs it on every protected render.

## Simple and advanced UI modes (`src/lib/ui/mode.ts`, `user_preferences.uiMode`, `instance_settings.defaultUiMode`)

Two ways to render the same dashboard: **simple** (homelab click-ops: short
sidebar, templates up front, engineering settings out of sight) and **advanced**
(everything). The mode only changes what's in view: it never forks a page, never
blocks a route, never changes what a service does. Operator-facing list of what
each mode shows: `docs/ui-modes.md`, keep the two in sync.

- **One definition**: `ADVANCED_ONLY` in `src/lib/ui/mode.ts`, a set of stable
  ids. Sidebar entries are keyed by their path (`/registry`), tabs and sections
  by their route under the page (`service/environments/environments`,
  `settings/ip-bans`), blocks inside a page by `<page>#<block>`
  (`service/networking#published-ports`). Hiding something new is one id there
  plus the `visibleIn` call where it renders; `tests/unit/app/ui-mode.test.ts`
  pins the split.
- **Resolution**: `effectiveUiMode(user, instance)`, the account's choice, else
  the instance default, else `DEFAULT_UI_MODE` (advanced, so an instance that
  never picked keeps everything visible). The `(protected)` root layout load
  returns `uiMode` (effective) and `instanceUiMode`, so every page and layout
  under it reads `data.uiMode`, no extra fetch.
- **Nav, tabs, sections**: `visibleItems(mode, items, pathname)` filters any
  `{ href, id }[]` and always keeps the item the current page sits under
  (`currentHref`, longest matching href, same rule as `section-nav.svelte`), so
  landing on a hidden page directly still highlights where you are. The sidebar
  maps each nav item to `id: item.href`; a service's tabs and pages are the
  table in `src/lib/service/pages.ts` (`serviceNav`); the settings side nav
  (`components/settings/nav.ts`) calls `visibleIn` per entry and also keeps one
  with a setup warning. A new section needs an `id` or `visibleItems` won't
  typecheck.
- **Page blocks**: a hidden panel that's its own form is `{#if}`'d out, but
  stays when the service already uses it (blocked paths set, published ports, a
  response cache, healthcheck overrides): hiding a setting that's in effect
  would hide why the service behaves the way it does. A field inside a shared
  form goes in `advanced-disclosure.svelte` instead (collapsed in simple mode,
  rendered inline otherwise), never `{#if}`: the form still has to submit it, or
  saving the visible fields would reset the hidden one.
- **Switching**: Profile → Appearance → Interface (`updateUiMode`, "" clears to
  follow the instance), the account menu's one-click toggle (`setUiMode` remote
  command, allowlisted for read-only accounts in `auth/permissions.ts` since
  it's a personal preference, followed by `refreshAll()`), Settings → General →
  Interface mode (`updateUiMode`, admin) and onboarding's Core step, which sets
  the instance default. `ui-mode-picker.svelte` is the shared radio-card picker
  for all three forms.
- **Simple-only additions**: the Overview's "Deploy an app" strip
  (`SIMPLE_FRONT_PAGE_TEMPLATES`, built-in template ids, posting to the
  templates page's `?/quickDeploy`), and the service header menu's "Roll back to
  the previous version" (`?/rollback`, `RevisionService.findTarget(svc, null)`),
  shown only when there's a previous revision.

## Error boundaries (`error/boundary.svelte`)

A render error never blanks more than the piece that broke. `ErrorBoundary` (a
`svelte:boundary` with a retrying alert, or a small inline retry button with
`compact`) wraps: the root layout's children (signed-out pages and the protected
layout's own chrome), every page in the protected frame, every tab's content
inside `TabNav`, `SectionNav` and `SideNav`, and the sidebar's search, bell,
profile menu and version badge (`compact`), and each self-loading panel at the
place it's used (host resources, resource usage, replica stats, the job queue).
A new panel that loads its own data gets wrapped the same way where it's used.
Load errors are still `+error.svelte`'s job.

## Mobile shell (below `md`)

Below 768px the sidebar is gone. `mobile/top-bar.svelte` holds the brand, search
(the `/search` page) and the notification bell; `mobile/tab-bar.svelte` is the
bottom bar (Overview, Services, Deployments, More), filtered through `mayVisit`,
and `/more` lists everything else. Tables stack their rows (see
`table/frame.svelte` above), and tabs and segmented controls scroll sideways.

`TabNav` is the same underlined strip at every width: one link per route tab
(`href`), or a button calling `onSelect`; `hasWarning` puts an amber dot on a
tab. `SectionNav` is a `segmented.svelte` control of links for the sections
inside a tab. Both wrap the children they're given in an `ErrorBoundary`.
