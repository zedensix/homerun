# Networking

A service's **Settings → Networking** has four sections:

- **Domains** (the default): the automatic hostname, extra domains, the main
  domain and the [SSL](#domains--ssl) certificate for domains outside the base
  domain.
- **Network**: container port, protocol, network mode and DNS-resolvability.
- **Ports**: [published](#published-ports) and [exposed](#exposed-ports) ports.
- **Cache**: the [response cache](#response-cache).

Everything here is written onto the container as Traefik labels at **create**
time, so saving a change doesn't affect the container that's already running:
use the header's **Deploy** button after changing a domain or DNS-resolvability.
The per-app login wall lives on the [Security page](login-wall.md).

- **Container port, protocol, network mode**, `bridge` (default, joins the
  shared `homerun` plus the service's stack network if any) or `host` (shares
  the host's network namespace directly, for apps needing real host-network
  access like mDNS/SSDP discovery). A bridge-mode service is reachable via its
  domains, plus any **published ports** below; a host-mode service directly on
  the host's own ports.
- **DNS-resolvable**, whether Traefik gets discovery labels at all. Forced off
  automatically in host mode (there's no per-container IP for Traefik's Docker
  provider to route to).
- **Domains**, a list of extra hostnames on top of the automatic
  `<slug>.<baseDomain>` one (`<slug>.<subdomain>.<baseDomain>` with a
  [Services subdomain](configuration.md#base-domain-vs-dashboard-url) set; it
  has its own "Routed" toggle, so it can be dropped once a real domain replaces
  it). Each extra domain can target its own container port (blank means the
  container port above), so one container can serve its web UI and its API on
  two hostnames. A domain can carry a path, `example.com/api`: it then routes
  only `/api` and what's under it, even while another service serves
  `example.com` itself (the longer rule wins), so a frontend and its API can
  share one origin without CORS. Its **Strip path** box removes the prefix
  before the request reaches the container (`/api/v2` arrives as `/v2`); leave
  it off for an app configured to serve under that path itself. A domain
  something else already routes is refused when it's saved, the same check a
  slug or stack change runs on the default hostname: the dashboard, the registry
  or object storage's public host, a status page and a workstation on the same
  host for good, an enabled redirect on the same host, or another service on the
  same domain and path (`example.com/api` beside another service's `example.com`
  is fine). From a service or a redirect, the refusal offers **Take over and
  save**: the domain leaves its owner (a service drops it, turning its default
  hostname or public routing off when that was the one, a redirect is disabled)
  and this service is redeployed right away. A service it was taken from keeps
  serving it until its own next deploy, so moving a domain to a new service has
  no downtime; redeploy the old one once the new one is up. The
  [REST API](api-and-cli.md) takes the same choice as `"takeOverDomains": true`
  in the service's PATCH body, and answers 409 without it, with a `conflicts`
  list (each `domain` with its `owner`, `ownerKind`, `ownerId` and whether it
  `canTakeOver`) so a client can offer the takeover; the CLI then suggests
  `--set takeOverDomains=true`. In the [REST API](api-and-cli.md), a
  [Homerun Manifest](manifest.md) and [Terraform](infrastructure-as-code.md),
  the path goes in `domains` as is and the stripped ones are listed in
  `stripPathDomains` (`strip_path_domains`). DNS automation manages the host
  once, and deleting a path domain never deletes a record another service still
  routes. The [login wall](login-wall.md) works on a path domain too, with its
  sign-in scoped to that path, so two gated services on one host each keep their
  own session. Pick one as the main domain: it's the link shown under the
  service's name and the one used for deploy notifications, the uptime probe and
  search. At least one hostname has to stay routed, otherwise turn public
  routing off in the Network section instead.

![A service's Networking page, with its automatic hostname and domains](images/networking.webp)

## Response cache

Traefik can cache a service's responses and answer repeat requests itself,
Varnish-style, so a slow or static-heavy app gets the speed of a CDN edge from
your own server. An admin turns on **HTTP cache** under Settings → Networking
once: that loads the [Souin](https://github.com/darkweak/souin) cache plugin
into Traefik (Traefik is recreated and downloads the plugin on start, so the
server needs internet access then). Recreating Traefik from the compose file
(`docker compose up --force-recreate`, a self-update) drops the plugin again;
Homerun loads it back as soon as its worker is up, and until then a cached
service answers 404; the dashboard's setup banner says so, with a **Re-apply**
button. Each service then opts in under Networking → Cache with **Cache for
(seconds)**, applied on its next deploy.

![Settings → Networking, with the HTTP cache switch](images/networking-http-cache.webp)

The cache is keyed on each visitor's cookies and credentials, so a logged-in
page is only ever served back to the session that fetched it, never to someone
else. Responses marked `Cache-Control: no-store` are never stored; everything
else, `private` included, is cached per session for the time you set. The login
wall still checks every request before the cache answers. A browser checking
whether a page it already has changed (`If-None-Match`, `If-Modified-Since`)
gets the full cached response rather than a `304 Not Modified`, since the cache
plugin's 304 breaks the connection. Leave caching off for apps whose pages must
always be live (dashboards, anything real-time).

## Published ports

Domains only work for HTTP(S): Traefik routes a request by the hostname inside
it. UDP (a VPN, a game server, DNS) and plain TCP (SSH to a git forge, a
database) carry no hostname, so nothing can route them by domain. For those,
**Published ports** binds a port on the host straight to the container: host
port, container port, TCP or UDP. A client then reaches it through any hostname
that points at your server, on the host port: `vpn.example.com:1194` over UDP is
a published `1194/udp` plus a DNS record for `vpn.example.com`.

![A Gitea service publishing its SSH port: host port 2222 to container port 22 over TCP](images/networking-published-ports.webp)

- Homerun refuses host ports 80/tcp, 443/tcp and 443/udp (Traefik's), the same
  host port and protocol twice, and one another service already publishes. A
  port something else on the machine holds (the host's own SSH on 22) only fails
  at deploy time: publish Gitea's SSH on `2222 → 22` and set its `SSH_PORT` to
  2222, or move the host's SSH first.
- A service with published ports stops its old container before starting the new
  one on each deploy (two containers can't hold one port), so it has a few
  seconds of downtime per deploy. In [swarm mode](swarm-mode.md) the port is
  published on every node through Docker's routing mesh.
- Host networking has nothing to publish: the container already uses the host's
  ports.
- [Compose import](compose-import.md) publishes a compose file's `ports:` except
  the main one, which goes through Traefik.

## Exposed ports

**Exposed ports** is the `expose:` key of a compose file: a list of other ports
the container listens on (container port, TCP or UDP), written to Docker's
`ExposedPorts`. It documents them, and they show up in `docker inspect` and to
tools that read that list. It opens nothing: services on the same network
already reach every port of each other by slug, and nothing outside the network
reaches any of them without a [published port](#published-ports).

When something can't reach a port, exposing it won't help. The usual cause is
that the client sits on another Docker network. A CI runner holding the Docker
socket is the classic case: the job containers it starts land on the runner's
own network, not the stack's, so they can't reach the runner's cache server. Put
the job containers on a network the runner is on, and address the runner by its
slug, instead of publishing the port on the host. Which network depends on how
the runner runs:

- **A standalone container** joins its stack's network,
  `homerun-stack-<stack id>`, where only that stack's services can reach it. The
  stack id is the last part of the stack page's URL.
- **A [swarm](swarm-mode.md) service** joins only the shared overlay,
  `homerun-swarm` (on an instance with the default network name). Job containers
  on it can reach every swarm service on the instance, not just the runner's
  stack.

For Gitea's `act_runner`, that's `container.network` set to that network and
`cache.host` set to the runner's slug.

- Host networking has nothing to expose.
- [Swarm mode](swarm-mode.md) ignores the list: Docker has no per-service
  equivalent.
- [Compose import](compose-import.md) declares every `expose:` port except the
  main one.

## Domains & SSL

Traefik serves every domain over HTTP/3 as well as HTTP/1.1 and HTTP/2: it
listens on UDP 443 next to TCP 443 and advertises it with an `Alt-Svc` header,
so a browser switches to HTTP/3 from its second request on. Open UDP 443 in any
firewall in front of the server; with it closed, browsers just stay on HTTP/2.
An instance installed before HTTP/3 picks it up from the compose file on its
next self-update.

A domain that isn't under your instance's own base domain can't use Traefik's
automatic ACME resolver (and none of them can while the instance sits behind
Pangolin, which serves certificates itself), so for those domains the SSL
section under Networking → Domains lets you paste your own cert/key PEM
(encrypted at rest, same scheme as registry credentials). It works out of the
box: `compose.prod.yaml` and the installer's stack share a `traefik-dynamic`
volume between Homerun and Traefik, turn on Traefik's file provider over it, and
set `TRAEFIK_DYNAMIC_CONFIG_DIR` (see [Configuration](configuration.md)) so
Homerun knows where to write. Saving a cert writes a dynamic-config file holding
it into that directory, and Traefik's file provider picks it up on its own (no
restart per certificate). An instance started from an older compose file without
that volume and those flags has to add them once; until then, saving a cert does
nothing.

![The SSL section of a service on a domain outside the base domain, taking a certificate and key](images/networking-custom-ssl.webp)

### One certificate for the whole instance

**Settings → TLS** installs a certificate for the base domain and its
subdomains, served by Traefik instead of Let's Encrypt. The typical case is
Cloudflare's proxy: create an origin certificate (SSL/TLS → Origin Server →
Create Certificate) for `yourdomain` and `*.yourdomain`, paste it with its key,
and set Cloudflare's SSL/TLS mode to Full (strict). Homerun checks that the key
belongs to the certificate and that it hasn't expired, stores both encrypted,
and writes it as Traefik's default certificate.

![Settings → TLS, where the instance certificate is pasted](images/networking-instance-certificate.webp)

A route that asks Let's Encrypt for a certificate gets that one rather than the
default, so every service on a hostname the certificate covers stops asking from
its next deploy. The TLS tab lists the deployed services still asking and
redeploys them in one click. A wildcard covers one level only: `*.example.com`
covers `app.example.com` but not `a.b.example.com`, which keeps using Let's
Encrypt. Removing the certificate puts Let's Encrypt back, again from each
service's next deploy. The tab shows the expiry date and warns in the last 30
days; Homerun doesn't renew a certificate it didn't issue.
