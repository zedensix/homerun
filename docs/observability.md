# Observability

A service tells you how it's doing on two of its tabs. **Logs** has its log
lines and its [terminal](#terminal). **Metrics** has **Traffic**, its requests,
response time, error rate and resource use over a range; **Errors**, the
exceptions your app reports (see [Error tracking](error-tracking.md)), its
failed deployments and the errors Homerun logged about it; **Uptime**, its
uptime probes; **Health**, the healthcheck the running container was created
with (see [Services](services.md#health)); **Traces**, its OpenTelemetry traces
(see [Tracing](tracing.md)); **Pipelines**, the CI runs of the repository linked
to it (see [Pipelines](pipelines.md)); and **Blocked IPs**, the addresses its
blocked paths turned away (see
[Blocked paths and IP bans](blocked-paths-and-ip-bans.md#blocked-request-stats)).

## Monitoring

Pick a range, **Today** (from midnight in your browser's time zone), **7 days**,
**30 days**, **12 months** or **All time**, and **Metrics → Traffic** shows:

- **Requests**, **Avg response time**, **Error rate** (4xx and 5xx responses)
  and **Bandwidth served**, from Traefik's own metrics. Homerun reads them once
  a minute and keeps what each service served that minute; a minute without
  requests stores nothing. The response time is how long Traefik waited on the
  service, so it leaves out the visitor's own network. Only publicly routed
  services have traffic: a service reached only over the Docker network never
  goes through Traefik.
- **Uptime (public)** and **Uptime (network)**: the share of
  [uptime probes](#uptime) that passed in the range, with their average latency.
- **Avg CPU** and **Avg memory**, with their peaks, from the per-minute resource
  samples.

![A service's Metrics, Traffic page: its traffic, response time, error rate, uptime and resource use over the range](images/monitoring.webp)

Each number also shows how it moved against the previous period of the same
length: yesterday up to the same time for **Today**, the 7, 30 or 365 days
before for the others (**All time** has nothing to compare with). The change is
green when it's good news, red when it isn't (a slower response time, a higher
error rate, lower uptime, more CPU or memory) and grey when it's neither (more
requests or bandwidth). Error rate and uptime move in percentage points, the
rest by a relative share.

Below them, charts of requests, response time, CPU and memory over the range;
hover one to read a single point. Everything is kept for a year, so **All time**
reaches back at most that far. Traffic starts being recorded when an instance
runs this version: Homerun turns Traefik's metrics on by itself (an entrypoint
inside the Traefik container, never published), which restarts Traefik once.

## Stacks and the whole instance

The same view exists one level up. A stack's **Monitoring** tab covers its
services and every substack's: requests, response time, error rate, bandwidth
and uptime summed over all of them, and CPU and memory summed minute by minute,
so the peak is the stack's real peak rather than the sum of each service's.
**Monitoring** in the sidebar covers every service on the instance, with this
host's own CPU and memory instead of the sum of the services'. The instance view
adds a **Busiest services** table that links to each service, and the stack view
lists its recent deployments. The sidebar's Monitoring page also has an
**Incidents** tab, every time a resource on this server or a remote host stayed
past its limit (see [Resource limits](dashboard.md)), a **Traces** tab, the
traces of Homerun's own background jobs, and for admins a **Blocked IPs** tab
(see [Blocked paths and IP bans](blocked-paths-and-ip-bans.md)), with
[CrowdSec](blocked-paths-and-ip-bans.md#crowdsec) beside it. **Settings**, in
the page's menu, holds the OpenTelemetry collector (see [Tracing](tracing.md))
and how long log history is kept (see [Log history](#log-history)).

![A stack's Monitoring tab, with its By service table](images/stack-monitoring.webp)

![Monitoring in the sidebar, covering every service on the instance and the host's own CPU and memory](images/instance-monitoring.webp)

## Uptime

Every minute Homerun probes each deployed service two ways, and **Metrics →
Uptime** draws the recent results as two heartbeat strips with an uptime
percentage, latency, and the reason for the latest failure plus hints for fixing
it:

- **From the network**: the container's own port, reached over the Docker
  network. It runs the service's [healthcheck command](services.md#health) when
  it has one, opens a TCP connection for a database image, and makes an HTTP
  request otherwise.
- **From its hostname**: the public hostname Traefik publishes
  (`<slug>.<base domain>` or the service's main domain). It's skipped for a
  service that isn't DNS-resolvable, and while the base domain is a loopback
  address like `localhost`, since probing it from this machine proves nothing.

![The Uptime page, with a heartbeat strip per probe](images/observability-uptime.webp)

Over HTTP any response under 500 counts as up, a 401 or 404 included, and a 5xx
counts as down. Each probe opens a fresh connection and retries a failed
connection once after two seconds, so a dropped or reset connection on one
request isn't counted against the service. Probing pauses while Homerun disrupts
routing on purpose, during its own boot, a Traefik restart and a self-update, so
those don't show up as outages.

A probe that fails three checks in a row (about three minutes) fires the
**Service down** event on any [notification channel](notifications.md)
subscribed to it, and **Service recovered** once it has stayed up for 15
minutes. A failure that clears before then sends nothing. A service that keeps
falling over and coming back alerts once, not on every cycle. Results are kept
for a week; **Clear heartbeats** empties the history. Uptime also feeds
[status pages](status-pages.md).

Probing is on by default for every service except databases and caches
(Postgres, MySQL/MariaDB, MongoDB, Redis-compatibles, RabbitMQ, Memcached),
which have nothing public to watch; turn it on for one of those if you want a
TCP check. **Turn off** on the Uptime page stops both probes for that service
(the page then says so), **Turn on** resumes them; the REST API takes the same
switch as `uptimeEnabled` on `PATCH /api/v1/services/:id`.

## Logs

A service's **Logs** tab is one list of its log lines, newest first: what's
[stored](#log-history) followed by what the running container writes now. The
server pushes each new line as it's written over a long-lived HTTP response, no
polling and no WebSocket (SvelteKit has no WebSocket route API; nothing here
needs a client-to-server socket anyway). **Pause** holds the list still while
you read, and **Resume** carries on.

![The Logs tab following a container's output](images/observability-logs.webp)

## Log history

Docker only keeps a container's output while the container exists, so a redeploy
used to take the previous revision's logs with it. Homerun's worker now copies
every deployed service's output into Postgres as it's written (standalone
containers and every task of a swarm service, on any node), and a service's
**Logs** tab searches it. It does the same for every workstation on this server
([its Logs tab](workstations.md#logs-and-self-test)) and for Homerun's own
containers ([System Logs](system-logs.md)), whose history pages work like this
one without the Deployment filter:

- **Search**: text the line contains, case-insensitive, or a POSIX regular
  expression with **Regular expression** ticked.
- **Level**: **All** lines or only the **Errors**, the lines that read as one
  (the word error, fatal, panic, exception or critical).
- **Time**: a preset (last 15 minutes to everything kept), or under **More
  filters** an exact **From** and **To**, in your browser's time zone.
- **Deployment**: only lines written while one deployment was running. Each line
  carries the deployment that was live when it was written.
- **Replica**: one container, or one swarm task.
- **Output**: stdout or stderr. Services Homerun deploys run with a TTY, which
  merges the two into stdout.

Lines show newest first, 200 to a page, with **Older lines** to page back. The
download button saves everything the current search matches (up to 50,000 lines)
as a text file.

Lines are kept for 7 days by default; an admin sets 1 to 90 days under
Monitoring → Settings → **Log history**, and an hourly pass deletes what's
older. When the worker first sees a container, it copies what Docker still holds
from inside that window, so logs written before you upgraded are there too.

The same search is `GET /api/v1/services/{serviceId}/logs/history`,
`homerun services logs <id> --history` (with `--since`, `--grep`, `--regex`,
`--deployment`) and the MCP tool `search_service_logs`.

## Errors

**Metrics → Errors** has these views: **Issues** and **Board**, the exceptions
your app reports (see [Error tracking](error-tracking.md)), **Failed
deployments**, **Homerun's own errors** (persisted warn/error-level app log
lines that mention this service) and **Setup**. A deploy that reaches running
hides the errors logged before it, and **Clear errors** does the same by hand; a
note says how many are hidden and what cleared them, with a link to show them
again. Clearing on either view clears both. If a service's container was removed
outside Homerun (e.g. a manual `docker rm`), the Logs tab says the container is
gone: **Clear it** drops the stale reference so the service goes back to its
normal never-deployed state and Deploy works again.

![The Failed deployments view of Errors](images/observability-errors.webp)

## Terminal

**Logs → Terminal** is a real terminal into the live container, from the
browser, only available while the service is `running`. It runs `bash` when the
image has it and `sh` otherwise, under a TTY sized to the tab, so colours, tab
completion, Ctrl-C and full-screen tools like `vim`, `top` or `htop` work as
they would over SSH. It follows the app's light/dark theme. Open/close events
are logged; individual keystrokes/commands are not (that's a deliberate scope
cut, not an oversight, raw TTY bytes don't map cleanly to discrete commands
anyway).

![A terminal into a running nginx container, from the browser](images/observability-terminal.webp)

Leaving the tab (closing it, navigating away, or 15 minutes with no input or
output) ends the session and kills the shell along with everything started from
it, background jobs included: they get `SIGHUP`, then `SIGKILL` a second later
if they're still there. Run something meant to outlive the session as a
[cron job](scheduling.md#cron-jobs) or in the image itself, not from the
terminal.
