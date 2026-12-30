# Routing and page structure

Homerun reference notes, loaded on demand rather than every session. `CLAUDE.md`
holds the rules that always apply plus an index of the sibling notes in this
directory. These sections were split out of that file, so a "see X below/above"
in the text below may now point at a section living in a sibling note rather
than in this one.

## A service's tabs

`services/[serviceId]/` is the reference tab layout (see Conventions in
`CLAUDE.md`). Its five tabs, **Overview**, **Deployments**, **Logs**,
**Metrics** and **Settings**, don't follow the folders:
`src/lib/service/pages.ts` (`serviceNav`) is the table of which route sits under
which tab, and in what order. Deployments is `environments/revisions` (History),
`environments/` (Environments), `environments/previews` and
`environments/channels`; Logs is `observability/logs` and `terminal`; Metrics is
`observability/` (Traffic) and its `errors`, `uptime`, `health`, `traces`,
`pipelines` and `blocked`; Settings is `settings/` (General),
`environments/source`, `networking/`, `environments/variables` (Environment),
`volumes/` (Storage), `container/` (Resources), `security`,
`settings/automation` and `settings/danger`, listed in a `SideNav`. The other
tabs with more than one page use `SectionNav`. Networking (`networking`,
`network`, `ports`, `cache`) keeps its own `SectionNav` layout, and Runtime is
reached from a link on Resources. In simple mode (see `ui.md`) `serviceNav` and
the layouts filter through `visibleItems`. `logs/` still exists as a **route
without a page**: its `+server.ts` is the SSE stream `the live logs are fetched
from.

**The entity a page shows is a path segment, never a query parameter.** A
revision is `environments/revisions/[revisionId]` (the list only links to it),
an error event is `observability/errors/[issueId]/[[eventId]]` (the bare issue
URL shows the latest event; its sibling `observability/errors/board`, the
issues' kanban view, is a static segment SvelteKit ranks above `[issueId]`, and
an issue id is a UUID, so the two never collide). Each detail is its own route,
so its load and markup aren't an `{#if}` branch inside the list page, and every
link goes through `resolve()` with the route id, which is what makes
svelte-check catch a stale path (the `/deployments` page's string-built
`/services/:id/revisions?deployment=` link had pointed at a route that no longer
existed). `[revisionId]` also accepts any deployment id of the revision and
answers it with a 307 to the revision's own URL, so a caller holding only a
deployment id (the deploy progress toast, `/deployments`) links with that. Query
parameters stay for list state only: sort, search, filters, the monitoring
`range`, `view=tree`, `dismissed=1`, and the new-service `stackId`/`templateId`
prefill.

The service's lifecycle buttons (Restart, Deploy, and the … menu's terminal,
pull/fresh build, start/stop, rollback, kill, delete) live in the shared header
in `[serviceId]/+layout.svelte` (`service-actions.svelte`), so every tab has
them. Layouts can't own form actions, so their forms post to the Overview
route's actions by path (`<overview>?/restart`), and `enhanceToast`'s
`navigate: false` keeps the viewer on the tab they're on. The layout owns the
`DeployProgress` and hands it to the Overview tab through
`provideDeployProgress`/`useDeployProgress`, so a deploy queued from any tab is
the one the Overview's progress panel streams (`deploy-in-progress.svelte`).
Overview is the last 24 hours from `MonitoringService.forService`
(`monitoring/last-day.svelte`), the recent deployments, a Details list
(`overview-details.svelte`, with what it **Uses** and is **Used by**) and the
connection strings. Those links come from env vars naming another service's slug
as a host (`src/lib/service/graph.ts`'s `hostsIn` reads a URL's host, a
`host:port`, or a bare name only under a host-ish key (`*_HOST`, `*_URL`,
`*_DSN`, `*_BROKER(S)`…), so `POSTGRES_DB=stremthru` no longer counts as a link
to a service slugged `stremthru`); **Unlink** is on Settings → Environment
(`linked-services.svelte`), dropping every env var `linkKeys` found for that
connection plus its `secretEnvKeys` marks. The change timeline
(`service/activity-lanes.svelte`, one lane per category from `service_event` and
`deployment`, see `data-and-config.md`) is on Metrics → Traffic.

## Routing: dashboard-first, with exactly one public page

`src/routes/(protected)/` is a route group living at `/` itself (not
`/dashboard`), its `+layout.server.ts` is the single auth guard, redirecting to
`/auth/sign-in` (or `/auth/sign-up` on a blank instance) when signed out,
**and** one half of the onboarding guard, redirecting to `/onboarding` when the
instance hasn't finished it (see Onboarding below for the other half,
`src/routes/onboarding/` is its own top-level route, not nested under
`(protected)/`, with its own reverse-direction `load`). There is no public
marketing page.

**Pages a signed-out visitor can load**: `src/routes/auth/**`,
`src/routes/app-auth` (a gated app's landing page: it forwards to
`/auth/sign-in` and only renders itself for the denial and "no sign-in method"
screens), and `src/routes/status/[slug]` — a published status page, deliberately
outside `(protected)/` so a signed-out visitor can read it. The public API
endpoints (webhook receiver, OAuth provider, openapi.json) are listed in
`api-and-cli.md`. Its gate is not a layout but the DTO finder it calls:
`StatusPageDTO.getPublicBySlug()` filters on `isPublic = true` and takes no
`userId`, so an unpublished page 404s for everyone. Keep that guard in the DTO
rather than the route — it's the only thing standing between a slug and a
signed-out visitor reading the instance's service list.

What that page renders is a security decision too: service names, up/down and an
uptime percentage, never an image, port, hostname, or a probe's own error text,
all of which describe infrastructure. `tests/e2e/ui-status-page.spec.ts` asserts
both halves (a published page is readable signed out and leaks none of that; an
unpublished one 404s).

The sidebar's entries are `allNavItems` in `src/lib/ui/nav.ts`, filtered by
`sidebarNav()` on the account's permissions (`mayVisit`) and UI mode:

- **Top level**: Overview, Services (with Stacks under it), Deployments (every
  deploy/rollback across all services, paged by `DeploymentDTO.listPaged` with
  `status`/`trigger` filters; the trigger comes from the deploy job's payload
  via a correlated subquery, since the `deployment` row doesn't store one, so
  it's lost once `JobDTO.prune` drops the job), Templates, Workstations.
- **Operations**: Monitoring, Pipelines, Status pages, Schedules (with Cron jobs
  under it), Terminal.
- **Data**: Volumes (`/storage`), Backups (with Backup destinations,
  `/s3-destinations`, under it), Object storage.
- **Delivery**: Git providers, Registries (the Docker registry, with the npm and
  PyPI `package-registries/[kind]` routes under it), Remote hosts, Build cache,
  Infrastructure as code, API docs.
- **Networking**: DNS, Redirects, Sites, Mail.
- **Settings**, at the bottom: its side nav (`components/settings/nav.ts`) lists
  General, People (`/users`, `/service-accounts`), Sign-in (`/authentication`,
  `/idp`), Networking, Email, Docker, Cleanup, System logs and Migration.

The Overview's deploys and alerts come from `/activity`, an SSE `+server.ts` fed
by one shared 2-second poller in `src/lib/server/activity-feed.ts`, which runs
only while a stream is open and pushes a snapshot only when it changed.

Not in the nav but real routes: `/profile/**` (reached from the account menu,
see Appearance preferences below), `/cli-auth` (the CLI device-code approval
page), `/app-auth` (where a gated app's visitors land: it forwards signed-out
ones to `/auth/sign-in?redirectTo=…` and shows the denial screen to refused
ones, deliberately top-level rather than under `(protected)/` since it has to
render for signed-out visitors, see Per-app login wall below). The bell's own
read/delete endpoints used to live at `/notifications/**` and are now remote
commands instead, see Remote functions below. Every account shares every service
and stack (see Shared resources in `data-and-config.md`). `/setup` was removed
(see Setup diagnostics below) in favor of the Overview's list of what needs you
linking into `/settings`.

`src/routes/(protected)/services/`:

- `+page.svelte`, the list (`services-list.svelte`, `services-table.svelte`): a
  name/domain filter, an All/Running/Failing/Stopped quick filter and a stack
  filter, three views picked by `?view=` (by stack, the default; `list`;
  `diagram`), and in the list view a `<Pagination>` footer
  (`ServiceDTO.listWithStackNamesPaged`, `listFilterFacets`). Every row has a
  menu (`service-row-menu.svelte`); **Select services** in the page's menu adds
  checkboxes and a sticky bottom bar (`bulk-bar.svelte`, select-all scoped to
  the **current page**). Both single-row and bulk actions go through four new
  `ServiceLifecycleService` methods
  (`startService`/`stopService`/`restartService`/`deleteService`,
  `service/lifecycle.service.ts`, each taking a `ServiceDTO` and branching on
  `svc.swarmServiceId` internally) rather than each call site re-deriving that
  branch; the pre-existing containerId-level `start`/`stop`/`restart`/`remove`
  methods are unchanged and still used elsewhere. `+page.server.ts`'s single
  `bulk` action takes repeated `serviceId` fields plus an `op` (from the clicked
  submit button's own name/value) and runs every resolved service through
  `Promise.allSettled` (this repo's `noAwaitInLoops` lint rule forbids an await
  loop), returning `{succeeded, failed, op}` so the toast reports a partial
  result, or `fail(400)` with the first rejection's message if every one failed.
  Bulk delete is gated behind `ConfirmDialog`'s typed-phrase confirm
  (`delete N services`); single-row delete requires typing the service's own
  name.
- `import/+page.svelte`, paste a compose file, preview what it maps onto, then
  create (and optionally deploy) the stack : see Compose import below. Reached
  from the list's menu and the new service page's **Compose file** tab.
- There is no `services/migrate` any more: migrating from Dokploy/Coolify is the
  admin-only `settings/migrate/` page (source picker, then one nested route per
  source), see "Migrating from Dokploy or Coolify" in
  `services-and-templates.md`.
- `new/+page.svelte`, the one-page create form (`deploy-form.svelte`, one
  `<form>`): the source column (`source-column.svelte`: image or repository,
  name, stack, the two buttons) and the "Already set for you" rows
  (`option-row.svelte`: networking, environment, volumes, resources, startup,
  build), folded but always in the DOM so they submit; a row holding an invalid
  or refused field opens itself. `draft.svelte.ts`'s `ServiceDraft` holds the
  shared state, and each field autofills from detection through `autofill.ts`,
  which never overwrites a field the operator changed. Accepts `?stackId=`,
  `?templateId=` and `?source=git`. The source tabs
  (`delivery/deploy-tabs.svelte`) switch between a Docker image and a git repo
  (see Git-based builds below), same toggle repeated on the service's own
  Settings → Source page for editing after creation. Two submit actions share
  one `createServiceFromForm()` helper (`new/+page.server.ts`) that validates +
  creates the row: `create` ("Create without deploying", persists config only)
  and `createAndDeploy` ("Deploy", calls `DeploymentService.deployService()`
  before redirecting straight to the new service's Overview tab instead of the
  services/stack list).
- `[serviceId]/+layout.server.ts`, existence guard (unknown id, 404) + syncs
  live Docker status on every visit. The tabs are described under A service's
  tabs above. Source has its own `updateSource` action (`updateSourceSchema`).
  Networking's sections each load only their own actions: Domains (the default
  `<slug>.<baseDomain>` hostname with a "Routed" toggle, extra domains and the
  main one, `updateDomains`, helpers in `src/lib/service/domains.ts`, plus SSL,
  `updateSsl`, only for domains outside the base domain and never behind
  Pangolin), Network (`updatePorts`), Ports
  (`updatePublishedPorts`/`updateExposedPorts`) and Cache (`updateCache`). The
  per-app login wall lives on Security. **Every networking setting is a Traefik
  label written when the container is created**, so saving one changes nothing
  about the running container, which is why every save toast says to redeploy.
  When `currentStatus === "missing"`, the Logs page shows a banner with **Clear
  it** (`?/resolveOrphan`, `ServiceDTO.resolveOrphan()`), clearing the stale
  `containerId`/`swarmServiceId` so Deploy works again, see the `"missing"`
  `ContainerStatus` note under Docker integration.
- `[serviceId]/deployments/[deploymentId]/events/+server.ts`, the SSE stream the
  Overview tab listens on while a deploy is in flight (see Live progress below),
  and `.../progress/+server.ts`, the older `{log, status}` JSON endpoint, now
  the client's fallback when the stream can't be held open. The client
  pre-generates the deployment id itself (`randomId()` from
  `src/lib/util/random-id.ts`, set on the form via
  `formData.set("deploymentId", ...)` in `use:enhance`'s pre-submit callback) so
  it can start listening _before_ the deploy request even resolves, which is why
  the stream waits for the row instead of 404ing. **It must not call
  `crypto.randomUUID()` directly, and that's a real reported bug, not a style
  preference**: that API is secure-context-gated in browsers, so on a plain-HTTP
  instance at a bare IP (exactly what the installer's `--mode=full` produces)
  it's `undefined`, the pre-submit callback threw
  `TypeError: crypto.randomUUID is not a function` before the submission ever
  reached the server, and since `onStart` had already set `pendingAction`,
  Deploy spun forever with nothing queued and no toast (`toast.promise` is
  called after `onSubmit`). `randomId()` falls back to `crypto.getRandomValues`,
  which carries no such restriction. Server-side `crypto.randomUUID()` (every
  DTO's id) is fine, this only applies to code that runs in the browser.
  `navigator.clipboard` is gated the same way, which `profile/clients` already
  handles by catching and telling the user to copy manually. Both are
  status-driven (they end once the deployment reaches a terminal status), which
  is also what makes resuming the progress view after a mid-deploy page reload
  work: `DeployProgress.follow` takes the latest deployment from the layout's
  data and from `latestDeployment` (polled every 4 s while the tab is visible
  and no deploy is being watched) and reattaches when a new one is in flight, so
  a deploy queued by a settings save, a git push or another tab shows up without
  a reload.

`src/routes/(protected)/stacks/`, `templates/`, `storage/`, `authentication/`
mirror this pattern (list + `new/` create route + `[id]` detail where
applicable). `system-logs/` streams the logs of any container in the instance's
own compose stack, Traefik included (see Docker integration below).

`stacks/` also nests: `new/+page.svelte` accepts `?parentId=`, pre-filling the
slug as `stackScopedSlug(parent.slug, slugify(name))` and, once created,
redirecting into the parent's own page rather than `/stacks` (see Nested stacks
in `services-and-templates.md` for the schema/helpers). The ancestor chain no
longer renders as its own line above the stack's name (that markup was removed
from `+layout.svelte`); it's the page's breadcrumb instead,
`[stackId]/+layout.server.ts` builds `crumbRoot`
(`[{Stacks}, ...ancestorIds(stack.id, parents).reverse(), stack]`, each an
`{href, label}`) for `breadcrumbs.svelte` to render (see Navigation up in
`ui.md`), and `[serviceId]/+layout.server.ts` does the same one level deeper so
a service inside a nested stack reads `Stacks › <parent> › <stack> › <service>`.
`[stackId]/+layout.svelte`'s menu has **New stack inside** next to the template
and compose entries; `[stackId]/settings/+page.svelte` has an "Inside another
stack" section (a `Select` of every stack that isn't this one or one of its own
descendants, `?/move` action calling `StackDTO.setParent`).

`[stackId]/+page.svelte`'s Services tab is a table over the whole subtree (this
stack plus every nested one, `descendantIds`), one `tbody` per substack, with
what each service uses; `?view=diagram` swaps it for `stack/diagram.svelte`.
`+page.server.ts` builds the dependency map from `src/lib/service/graph.ts` over
every member service plus anything they reference outside the tree, using the
shared `toGraphService` row mapper, and a `links` map (`linkKeys` per
dependency) that feeds the right-click **Unlink from** submenu
(`ServiceContextMenu`'s `onunlink`/`UnlinkDialog`, the same `unlink` action as
Settings → Environment). The diagram is columns per dependency layer
(`dependencyLayers`) in a frame per stack, with arrows from consumer to
dependency drawn by `src/lib/ui/diagram-edges.ts`'s `edgePaths`, remeasured on
resize and scroll, everything outside the tree in a "From other stacks" frame,
and hovering or focusing a card highlighting its own edges. Right-clicking or
using the row menu on `/stacks` offers **Move into…** (`StackMoveDialog`, the
same `?/move` action as the Settings tab). `/stacks`' list shows each stack's
`substackCount` and only top-level stacks unless a search is on
(`StackDTO.listWithServiceCountsPaged`'s `topLevelOnly`).

`/services`' by-stack and diagram views need the whole unpaged set to draw what
uses what, so `+page.server.ts` loads the tree for both and the paged list only
for `view=list`. The by-stack table folds a database or unpublished service
under the first one using it (`stackRows` in `services-list.svelte`). The
requests column is `getLanes` (see `ui.md`).
