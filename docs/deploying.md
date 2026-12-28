# Deploying

![A service's Overview with its header actions, the last 24 hours, recent deployments and details](images/service.webp)

A service's page has five tabs: **Overview**, **Deployments**, **Logs**,
**Metrics** and **Settings**. They share one header with its name, status,
environment switch (when it has more than one) and public address. On the right
sit **Restart**, **Deploy** (**Redeploy** once it has run) and a **…** menu with
the rest: **Open terminal**, **Build again without cache** (a git service) or
**Pull image** (pulls the configured image and tag without redeploying, and
tells you whether it changed), Stop or Start, **Kill** (SIGKILLs a standalone
container with no grace period; swarm services only get Stop) and **Delete**. In
[simple mode](ui-modes.md) the menu also offers **Roll back to the previous
version**.

While a deploy runs, **Cancel** joins them and a live progress panel sits at the
top of the Overview tab: the deploy's phases, with the time each took, over the
raw build or pull output. Progress arrives over server-sent events (the server
pushes each new line and status change; if that stream can't be held open, the
panel falls back to polling), and it resumes correctly if you reload the page
mid-deploy, or if the deploy was started somewhere else entirely (a template
deploy, cron, a git push, a settings change such as turning on the login wall):
the service's page checks for a new deploy every few seconds and opens the panel
on its own. On a swarm service, the log names every new task as it changes
state, and an update that fails or times out ends with the task that explains
it: its state and exit code, its healthcheck's last answer, and its last output.

The Overview tab itself shows the **Last 24 hours** (requests, response time,
error rate and CPU; click a figure to chart it), the **Recent deployments**, a
**Details** list (image, internal address, health check, CPU and memory,
replicas, and what the service **Uses** and is **Used by**, the same detection
as a stack's diagram, see [Stacks](stacks.md)) and its connection strings. Links
are removed under **Settings → Environment**, see
[Env vars](env-vars.md#unlinking). Deployment history, every attempt with its
status, image and full log, is on the
[Deployments tab](revisions-and-rollback.md).

**Changes**, on **Metrics → Traffic**, draws what happened to the service over
the chosen period as one lane each: **Deploys** (queued, succeeded, failed,
rolled back), **Config** (settings, env vars, dependencies), **Networking**
(domains, ports, routing, the login wall), **Storage** (volume mounts) and
**Lifecycle** (starts, stops, restarts, kills and scaling). Hover, tap or tab to
a marker for what changed, who did it and when; changes close together share one
marker with a count. Every change counts, whether it came from the dashboard,
the [REST API](api-and-cli.md), the CLI, the MCP server or Terraform. Env vars
are named but their values never recorded, and secrets (registry passwords,
certificates) only show as set, replaced or removed. A change Homerun made on
its own (scale to zero, a scheduled redeploy) reads as by Homerun. The same
events are listed by `GET /api/v1/services/{serviceId}/events`.

**Redeploys are health-gated.** When the service already has a running
container, the new one starts next to it and the old one keeps serving until the
new one is ready; then the old container is removed. If the new container exits,
restarts, reports unhealthy or isn't ready within 5 minutes, it's removed
instead, its last log lines go into the deploy log, the deploy is marked failed
and the old container carries on untouched. Two cases stop the old container
first: **host networking** (both copies would bind the same ports) and a
**writable volume on a service with no domain** (two copies writing the same
data, a database's data directory for instance). A service with a domain always
starts its new copy first, sharing the volume for the few seconds both run,
since stopping the old one first would 404 every request until the new one is
up. An app that can't share its data directory with a running copy (an embedded
database holding a lock on it, say) fails that way; the deploy then tries once
more with the old copy stopped first, so it goes through with a brief gap
instead of failing. Visitors get a self-reloading 503
[error page](error-pages.md) during that gap, not a 404. In
[swarm mode](swarm-mode.md) the service is updated in place through swarm's own
rolling update, following the same rule, and swarm rolls back to the previous
tasks on its own when a new one fails.

**Readiness: no traffic before the new copy is ready.** Like a Kubernetes
readiness probe, a new container or swarm task gets no traffic from Traefik
until its readiness check passes. Both are built on Docker's healthcheck:
Traefik skips a container whose health isn't `healthy` yet, and swarm keeps a
task out of `running` (so out of Traefik and out of the service's own DNS) until
its healthcheck passes. The deploy log says which check applies:

- none at all when healthchecks are [turned off](services.md#health) for the
  service;
- the service's **healthcheck command**, when set;
- otherwise the image's own `HEALTHCHECK`;
- otherwise a check Homerun adds itself, which passes once something in the
  container listens on the container port (on any address but loopback). It only
  needs `/bin/sh` in the image, not curl, wget or nc, and after a crash or a
  restart it holds traffic back again until the port is listening.

A healthcheck is readiness and liveness at once: after the first pass it keeps
running every 30 seconds, and three failures in a row mark the container
unhealthy, which takes it out of Traefik, fails the revision's health watch, and
in swarm mode gets the task replaced. Homerun's own listening check is ignored
by the uptime probe, which keeps probing the port over HTTP or TCP.

There's no readiness gate, and the new copy gets traffic as soon as it runs,
when the port is UDP only or the image has neither a healthcheck nor `/bin/sh`
(`scratch` and distroless images). Add a `HEALTHCHECK` to such an image for a
real gate. A standalone container then shares traffic with the old one from the
moment it starts, and counts as ready after running 5 seconds. A swarm task is
worse off: swarm stops the old task as soon as the new one runs, so requests
fail until the new one listens. Services that aren't published through Traefik
(not DNS-resolvable, host networking) have no traffic to hold back. Other
services reaching this one by its slug on the Docker network aren't gated in
standalone mode: Docker's DNS resolves the name to the new container as soon as
it starts. In swarm mode the service name only resolves to tasks that passed
their healthcheck.

**Route check: a deploy only succeeds once its address answers.** Once the new
copy is running, the routing traffic phase asks every hostname the service is
published at for its page, through Traefik on this server, and through its
public URL too when [DNS automation](dns-automation.md) or Pangolin points that
hostname here. Traefik gets a moment to pick up the new route: each address is
retried for up to 30 seconds before it's judged, and an image with its own
healthcheck is first given until that check has run once (up to 5 minutes),
since Traefik doesn't route to a container whose health is still starting. The
deploy fails when the answer is Traefik's own rather than the app's: no route
for the hostname (Traefik's 404, or the not-found [error page](error-pages.md)),
or Traefik unable to reach the container (502 or 504), or, publicly, an edge
that answers with its own default certificate for another name, or Cloudflare
unable to reach this server. Such a deploy keeps the new copy running, so you
can read its logs, and its Overview still shows it running; only the deployment
is marked failed. Whatever the app itself answers, a 401, a 404 or a 500, counts
as an answer: a 502 or 504 is checked against the container directly, and one
the app returns itself passes. A bare `404 page not found`, Traefik's exact text
and also the stock 404 of any app written in Go, is checked against the
container the same way when error pages aren't published: it passes when the
container answers 404 itself. A certificate still being issued, a public URL
that doesn't resolve yet (DNS still propagating), a service that doesn't speak
HTTP, or a Traefik this server can't reach only add a warning to the deploy log.
Database images and UDP-only ports aren't checked.

**Requests racing a removed copy are retried.** Every published service's router
carries a retry middleware: a request that reaches a container or swarm task
that just went away, before Traefik has dropped it, is retried on another copy,
up to four times with a short backoff. Traefik only retries when nothing of the
request reached the app, so a form post is never sent twice. Traefik reads swarm
every 2 seconds rather than reacting to events, which is how long an old task
can stay in its list; the retry covers that window.

Clicking Deploy **queues** the deploy rather than running it inside the request
(see [The job queue](scheduling.md#the-job-queue)), so the button comes back
immediately and the progress panel narrates the rest. Same for **Deploy** on the
new service form: it creates the service, queues the deploy, and drops you on
the service page watching it come up.
