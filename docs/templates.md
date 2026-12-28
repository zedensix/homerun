# Templates

A template is a saved service config (image, tag, container port, env vars, CPU/
memory, and the [runtime options](runtime-and-compute.md#runtime): entrypoint,
command, labels, run-as user, env files, added capabilities, devices and
privileged mode) you can deploy from repeatedly without re-entering everything.
Two kinds:

- **Built-in**, a catalog of ~220 common self-hosted apps, media (Immich,
  Jellyfin, Emby, Plex, Navidrome, the *arr stack, qBittorrent), databases and
  caches (PostgreSQL, MySQL, MariaDB, MongoDB, Redis, ClickHouse, Meilisearch,
  Qdrant) with their admin consoles (pgAdmin, CloudBeaver, Mongo Express),
  networking (Pi-hole, AdGuard Home, Nginx Proxy Manager), monitoring (Uptime
  Kuma, Grafana, Prometheus, Loki, Netdata, Gatus, GlitchTip), analytics (Umami,
  Plausible, Matomo), dashboards (Homepage, Dashy, Homarr, Portainer),
  productivity (Vaultwarden, Trilium, Wiki.js, BookStack, Docmost, Planka,
  Vikunja, NocoDB, Baserow, Excalidraw, PrivateBin), bookmarks (Karakeep,
  Linkwarden, Readeck), content management (WordPress, Ghost, Directus, Drupal,
  Joomla), tools (CyberChef, PairDrop, LibreSpeed, RSS-Bridge), identity
  (Keycloak, Pocket ID), git forges and CI (Gitea, Forgejo, Jenkins), Matrix
  chat (Continuwuity, Element), [MCP servers](#mcp-servers) for many of those,
  and more. Seeded on every boot (idempotent), immutable, available to every
  account. Each carries its real app logo, most of them from
  [Dashboard Icons](#icons) and a few bundled with Homerun; an app with no
  official logo falls back to a colored icon for its category.
- **Custom**, save any service's current config as a template from its Settings
  tab, or build one from scratch under `Templates → New Template`, whose
  **Runtime** section takes the same fields as a service's **Settings →
  Resources → Runtime** plus env files. Like every other resource, a custom
  template is shared with every account on the instance, see
  [Users and roles](users-and-roles.md).

![New Template, for building a custom template from scratch](images/templates-new.webp)

## MCP servers

The **MCP** category holds
[Model Context Protocol](https://modelcontextprotocol.io) servers, which let an
AI assistant (Claude, Open WebUI, an IDE agent) use an app through tools:
Immich, Jellyfin, Plex, the \*arr stack, Gitea, GitHub, Grafana, Prometheus,
Uptime Kuma, Pi-hole, Paperless-ngx, Nextcloud, MongoDB, Redis, Notion, Jira and
Confluence, and more. Each one is a single container speaking Streamable HTTP (a
few, legacy SSE), and its description gives the endpoint path, `/mcp` on most.
Point it at the app with the URL and API key env vars the template lists; the
defaults assume the app runs on the same network under its template's slug.

Auth differs by server, and each description says which kind it has:

- **A generated token.** The template fills an env var like `MCP_AUTH_TOKEN`
  with [`{{secret}}`](#linked-containers), and clients send it as
  `Authorization: Bearer <token>`.
- **Pass-through.** Each client sends its own token for the app (GitHub, Gitea,
  Semaphore, Keycloak) and the server holds no credential.
- **None.** Anyone who reaches the URL gets the tools, with the API key the
  server was given. Turn off **DNS-resolvable** when deploying one of these, so
  only containers on the same network (an Open WebUI, an agent) can reach it, or
  put it behind a VPN.

Some apps serve MCP themselves and need no extra container: Home Assistant, n8n,
Metabase, Gladys Assistant, Homarr, Memos, NocoDB, Stirling-PDF, Trilium and
PhotoPrism, plus WordPress, Mattermost and Nextcloud through their official
plugins. Their templates' descriptions say where it lives.

## Keeping built-ins current

Most built-ins track a floating tag (`latest`, `stable`, `alpine`), so a new
deploy gets the app's current release on its own. The few pinned to a version
(PostgreSQL, MySQL, MongoDB, Valkey, the Docker registry, Uptime Kuma) are
bumped by a weekly job that looks up each image's newest stable release in its
registry and keeps the tag's shape: `18-alpine` moves to the next `NN-alpine`, a
bare major to the next bare major, never to a release candidate or a nightly.
Every bump is only merged after each built-in template, companions included, has
been deployed on a real Docker host and reported healthy.

A bump only changes what a **new** deploy uses. A service you already created
keeps its own tag until you change it on its Settings tab, which matters for a
database: moving PostgreSQL or MySQL to a new major needs a dump and restore,
not just a new tag.

A database or cache deployed from a template, or pulled in as a linked
container, gets its own data volume, see
[Storage volumes](storage-volumes.md#a-databases-data-volume). A built-in app
template that keeps data on disk (Ghost, Vaultwarden, Nginx Proxy Manager, …)
declares its data paths, and each one gets a named volume too: `<slug>-data`,
then `<slug>-data-1`, and so on. **Deploy** on the template's page creates them
straight away; the new service form pre-fills them in its Volumes row, where you
can rename or drop them.

## Host access

Privileged mode, devices, added capabilities and env files give a container
access to the host, so they need write access to System on templates too
(admins, or a custom role with it). Only such an account can set them on
`Templates → New Template` or deploy a template that carries any of them,
whether through **Deploy** or **Change it first**. That includes a template
whose linked companion carries them: the whole deploy is refused with a message
naming each template that needs host access, before anything is created.
Non-admins see the same warning on the template's details page and in the New
service form, and **Deploy** is disabled there.

## The gallery

`Templates` lists your own templates under **Yours** and the built-in catalog
under **Built in**, with a search box (matching name, description and image), a
few common categories as buttons and the full category list under **Filter and
sort**. The two page independently, 24 at a time, so a large custom collection
doesn't push the catalog off the first screen.

![The Templates gallery](images/templates.webp)

Clicking a template opens its page, with two actions:

- **Deploy** creates the service straight from the template's defaults (name and
  slug generated for you) and deploys it immediately.
- **Change it first** opens the new service form pre-filled from the template
  (`?templateId=`, plus `?stackId=` if you arrived from a stack) so you can
  adjust anything before creating it. Nothing is deployed until you submit.

## The details page

A template's page has its description under the name, **What it runs** (image,
port, CPU and memory defaults, category, links to the project's website and
source), every env var it sets, any runtime overrides and what's **Deployed with
it**. When the source link points at GitHub, Homerun also pulls in the repo's
star count, last push, latest release tag and rendered README, so you can read
what an app actually is without leaving the dashboard. That's fetched
unauthenticated and streamed in after the rest of the page, so GitHub being
slow, rate-limiting you (60 requests an hour per IP), or down just means the
panel doesn't render.

![WordPress's details page, with the MySQL it deploys alongside](images/templates-details.webp)

## Linked containers

A template can pull its companions along with it. WordPress ships linked to
MySQL, Umami and Miniflux to PostgreSQL, Paperless-ngx to Redis, and you can
link your own the same way from the **Deploy with it** section on
`Templates → New template`: tick any other template, give it an alias (defaults
to a slug of its name), and deploying the primary deploys the companions too.

![The Deploy with it section of New template](images/templates-linked-containers.webp)

Env vars on the primary template can then reference a companion:

- `{{db}}` resolves to that companion's generated slug, which is its hostname on
  the shared network, so `DATABASE_HOST={{db}}` just works.
- `{{db.POSTGRES_PASSWORD}}` resolves to the companion's own value for that env
  var, so the primary and the database agree on a password without you typing it
  twice.
- `{{secret}}` in a template's own env vars or command becomes a random
  48-character value, fresh for every service created from it and the same
  everywhere it appears in that template. The cache templates (Redis, Valkey,
  Dragonfly, KeyDB, Garnet) use it to start with a password in `REDIS_PASSWORD`,
  so a link to them, and an app template that links one, gets a URL that
  authenticates. On the new service form you see the generated value and can
  change it; the command follows what you submit.
- `{{secret:hex64}}` becomes 64 random hex characters, for apps that only boot
  with a key of an exact length and format, like a `SECRET_KEY` that must be 64
  hex characters. Any length from 1 to 999 works (`{{secret:hex32}}`), and
  unlike `{{secret}}` every occurrence gets its own value. Built-in templates
  fail validation on any other `{{secret:…}}` token.
- `{{url}}` becomes the service's public URL, `https://<slug>.<base domain>` (or
  the custom domain you typed on the new service form), for apps that must know
  their own address, like Vikunja's `VIKUNJA_SERVICE_PUBLICURL` or Joplin
  Server's `APP_BASE_URL`. The form shows the token as is and fills it in when
  you create the service.
- `{{host}}` becomes that URL's hostname alone (`<slug>.<base domain>`), for
  apps that want a bare domain, like a Matrix server name (Continuwuity) or a
  short-link domain (Shlink).

An alias that doesn't resolve is left in the deployed env var verbatim rather
than silently blanked, so a typo is visible instead of mysterious.

Deploying a linked template creates a stack for the linked services if the
service doesn't already belong to one (so it shows up grouped), gives each
companion a deterministic slug (`<primary>-<alias>`), and creates them **not**
DNS-resolvable by default, a database or cache usually doesn't want a public
subdomain. Companions are queued ahead of the primary, and if one fails the
primary is cancelled rather than started against a missing dependency (see
[the job queue](scheduling.md#the-job-queue)).

Links go exactly one level deep: you can't link to a template that itself has
links. That's deliberate, it keeps `{{alias}}` resolution to a single pass with
no cycles to detect.

## Icons

A service's icon is set under **Settings → General**, in **Type and icon**.
Three sources:

- **Icon library**, the built-in templates' logos plus a bundled set of
  language, framework and server logos.
- **Dashboard Icons**, the ~3,300 app logos of
  [Dashboard Icons](https://dashboardicons.com), searchable by name or alias and
  filterable by category.
- **Upload**, a PNG, JPEG, WebP, GIF or SVG image up to 256 KB, stored with the
  service.

![A service's Type and icon section, with the icon library](images/templates-icons.webp)

Browsers never contact the Dashboard Icons CDN themselves. Homerun fetches the
catalog and each icon from its CDN once, on first use, and serves them from its
own origin at `/icons/dashboard/<name>.svg` (always `.svg`, whatever the format,
so a crawler detector like CrowdSec counts them as static files rather than
pages), so an instance only reachable on a LAN still shows them and viewers' IP
addresses don't leak to a third party. The files are kept on disk under
`STORAGE_BASE_PATH` (the app's `/app/data` volume) in `dashboard-icons/`, the
catalog is refreshed once a day, and an icon upstream doesn't have is retried
after ten minutes. If the CDN can't be reached for an icon that isn't cached
yet, the service shows its category icon instead of a broken image. That route
is public, like the status pages that also show icons.

Logos drawn for one background, like the dark Umami and Open WebUI logos, follow
the theme: when Dashboard Icons has a variant for the other background, the dark
theme shows the light one (and the other way round), and switching the theme
swaps it live. An icon with no variants looks the same in both themes.

A service keeps whatever icon it was created with: switching a built-in
template's logo to Dashboard Icons only changes the template (and services
created from it afterwards), never an existing service.

## Icon credits

App logos come from [Dashboard Icons](https://dashboardicons.com) (Apache 2.0),
apart from a handful of apps it doesn't have, whose logos come from their own
projects. The language, framework and server logos it lacks come from
[Devicon](https://devicon.dev) (MIT) and [Simple Icons](https://simpleicons.org)
(CC0). Every logo is a trademark of its owner.
