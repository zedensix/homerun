# System Logs

Advanced mode: [simple mode](ui-modes.md) hides System logs from Settings.
Everything here keeps working either way, and a hidden page still opens from a
link.

**Settings → System logs** (`/system-logs`, needs the System permission)
live-streams the logs of the infrastructure Homerun depends on, with the same
push-based viewer a service's [Logs tab](observability.md#logs) uses.

![System Logs, with Homerun's own warnings and errors above the containers of its stack](images/system-logs.webp)

**Containers** lists every container Homerun's own compose file starts, Homerun
itself, Postgres and Traefik included, plus the Newt tunnel if Homerun runs one,
with its image and status. Containers from other compose projects on the same
host aren't Homerun's and aren't listed. Click one to open its live log. **Log
history** in its **…** menu has everything it and its earlier containers wrote:
the worker keeps these containers' output the same way it keeps a service's
([Log history](observability.md#log-history)), filed under the container's
compose service name (or its name), so an update or a `docker compose up -d`
that recreates it doesn't lose what the previous one logged. Its page searches,
pages and downloads like a service's and switches between every container with
stored lines, removed ones included. Traefik's is where routing problems show
up: a service that deployed fine but returns 404, a certificate that won't
issue, a middleware that isn't attaching. The list only appears when Homerun
runs as a Docker Compose service; run from source, the app's own output is
whatever your terminal or process manager is already capturing.

**Warnings and errors**, under it, is what Homerun itself logged, with **Clear**
to empty it.

App-level warnings and errors that mention a specific service are also persisted
and shown on that service's [Metrics → Errors](observability.md#errors), under
**Homerun's own errors**.

Traefik's **…** menu has two more actions, both behind a confirmation dialog:

- **Restart**, restarts the Traefik container in place. Useful after a change
  Traefik only reads at startup (its static config/flags).
- **Update**, pulls the image reference Traefik is already running
  (`traefik:v3`, or whatever tag your compose file pins) and, if that pull
  produced a genuinely newer image, recreates the container from it with the
  same configuration, restarting it if it was running. If the pull returns the
  image already in use, nothing is recreated and it tells you so. Pinning an
  exact version tag means this is a no-op by design, which is the point of
  pinning.

Neither edits your compose file. A `docker compose up -d` later still brings
Traefik back with whatever that file says.
