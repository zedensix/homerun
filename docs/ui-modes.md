# Simple and advanced modes

The dashboard runs in one of two modes.

- **Simple** is for self-hosting a homelab through click-ops: a short sidebar,
  templates and one-click deploys up front, sensible defaults, and the
  engineering settings out of the way.
- **Advanced** shows the full feature set for engineering work: environments,
  release channels, pull request previews, revisions, infrastructure as code,
  object storage, build servers, the registry and observability in depth.

A mode only changes what's in view. A feature simple mode hides keeps working:
services that use it keep using it, scheduled jobs still run, and its page still
opens from a link or by typing its address. Landing on a hidden page keeps its
sidebar entry, tab or section highlighted, so you can see where you are.

## Picking a mode

- **For the instance**: the onboarding wizard asks "How will you use Homerun?"
  on its first step, **Homelab, click-ops** (simple) or **Engineering work**
  (advanced), and makes that the instance default. An admin changes it later
  under **Settings → General → Interface mode**. An instance that never picked
  one, including every instance set up before modes existed, is in advanced
  mode.
- **For your account**: **Profile → Appearance → Interface** picks **Simple**,
  **Advanced** or **Follow the instance default** (the default). The account
  menu at the bottom of the sidebar has a **Switch to simple mode** or **Switch
  to advanced mode** shortcut that saves the same choice in one click.

Your own choice wins over the instance default. Read-only accounts can switch
too: the mode is a personal preference, not a change to the instance.

## What simple mode hides

### Sidebar

Simple mode keeps **Overview**, **Services**, **Templates** and
**Workstations**, and in the groups **Monitoring**, **Pipelines**, **Status
pages**, **Schedules**, **Volumes**, **Backups**, **Git providers**, **DNS**,
**Redirects**, **Sites** and **Mail**, plus **Settings**. Each only shows to an
account allowed to open it.

It hides **Deployments** (the instance-wide history), **Terminal**, **Object
storage**, **Registries**, **Remote hosts**, **Build cache**, **Infrastructure
as code** and **API docs**. **Schedules** opens on **Cron jobs**, not the
instance-wide list. **Monitoring** keeps its overview, incidents and blocked
IPs; its **Traces** tab, the CrowdSec view and its trace and log settings are
hidden.

### A service's pages

The five tabs stay. Inside them, simple mode hides:

- **Deployments**: **Environments**, **Previews** and **Channels**. The history
  stays, and the header's **…** menu gains **Roll back to the previous version**
  once there's an earlier one to go back to.
- **Metrics**: **Traces** and **Pipelines**. Health only shows the current
  healthcheck, not the override settings.
- **Settings → Networking**: **Ports** and **Cache**, and on **Network** the
  network mode sits behind a collapsed **Advanced** section.
- **Settings → Source**: on a git service, the build method, build cache and
  build server sit behind a collapsed **Advanced** section.
- **Settings → Resources**: the link to **Runtime** (entrypoint, command,
  labels, capabilities, devices…). On a swarm instance, placement sits behind a
  collapsed **Advanced** section.
- **Settings → Security**: **Blocked paths** and the login wall's path rules.
  The login wall itself and image scanning stay.

A setting simple mode tucks away still shows when a service already uses it:
blocked paths or login wall paths that are set, a response cache, published or
exposed ports, healthcheck overrides or a host network mode.

### Settings

Simple mode keeps **General**, **People**, **Sign-in**, **Networking**,
**Email** and **Migration**, and hides **Docker**, **Cleanup**, **System logs**,
the **Apps using Homerun** tab of Sign-in and, under Networking,
**Certificate**, **Error pages** and **IP bans**. A hidden page comes back when
a setup issue points at one of its fields.

### Creating a service

The new service form is the same in both modes.

## The Overview in simple mode

Simple mode adds a **Deploy an app** section: a handful of popular templates
(Jellyfin, Immich, Vaultwarden, Home Assistant, Nextcloud, Paperless-ngx,
AdGuard Home, Uptime Kuma), each with a **Deploy** button that creates and
deploys it with no further input, plus a link to every template. Read-only
accounts don't get it. Everything else on the [Overview](dashboard.md) stays as
in advanced mode.
