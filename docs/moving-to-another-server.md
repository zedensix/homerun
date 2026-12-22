# Moving to another server

Move a whole Homerun instance, say from a box at home to a VPS, with one command
run on the server you're leaving. It carries the database, settings, secrets,
certificates and every volume across, installs the same Homerun version on the
new server and redeploys every service there. Nothing is deleted on the old
server, so going back is one command.

## Before you start

- **The old server must be a rootful `--mode=full` install**, the installer's
  default. A rootless one moves onto the system daemon first with
  [`--migrate-to-rootful`](getting-started.md).
- **The new server** runs Linux on amd64 or arm64 (the architectures can
  differ), with nothing else on ports 80 and 443. Docker is installed there if
  it's missing.
- **Root on the old server logs in to the new one as root over SSH, with a
  key.** The move runs without a prompt, so a password won't do. On the old
  server:

  ```bash
  sudo ssh-keygen -t ed25519
  sudo cat /root/.ssh/id_ed25519.pub
  ```

  and append that line to `/root/.ssh/authorized_keys` on the new server (or run
  `sudo ssh-copy-id root@<new server>` when it still accepts a password). Check
  with `sudo ssh root@<new server> true`. The new server's host key is trusted
  the first time it's seen. A `Host` alias in `/root/.ssh/config` works too, for
  a non-standard port.

- **The old server reaches the new one**, not the other way round: a box behind
  a home router with no open ports can move to a VPS.

## Moving

On the old server:

```bash
curl -fsSL https://raw.githubusercontent.com/zedensix/homerun/main/cmd/installer/bootstrap.sh \
  | sudo bash -s -- --move-to=root@203.0.113.7 --yes
```

The instance keeps the address in `.env`'s `HOMERUN_HOST`. Pass
`--domain=<domain or IP>` when it changes, which is required when the old server
was reached by its own IP address: that address stays behind.

The data is copied twice: once while Homerun keeps serving, then only what
changed once it's stopped, so your sites are down for the time it takes to send
the difference, not everything. The move goes in eight steps, printed as it
runs:

1. **Check the new server**: it answers over SSH as root, on a supported
   architecture. Nothing has changed anywhere yet if this fails.
2. **Docker and rsync on the new server**, installed when they're missing
   (Docker with its own script, rsync with the system's package manager, on the
   old server too).
3. **Mirror settings and data, Homerun still running**: `.env` (with
   `AUTH_SECRET`, which every stored secret is encrypted with) and
   `homerun.yaml`, then **every named Docker volume** on the old server
   (Homerun's database, certificates and routing files, and every service's
   volumes), created there with the same labels and options and mirrored with
   rsync over SSH, file ownership kept, then every host path a service
   bind-mounts, to the same path on the new server. This is the long part, and
   nothing is down yet.
4. **Stop Homerun here.** The database is asked to redeploy every service on the
   next boot, the ports Homerun publishes are noted, then the stack, every
   deployed service and the core services (registry mirror, mail server, tunnel,
   telemetry collector) are stopped. Swarm services are scaled to zero and
   containers lose their restart policy, so nothing comes back on the old server
   after a reboot. **Your sites are down from here.**
5. **Send what changed**: the same copy again, now that nothing writes. rsync
   only sends the files that changed since step 3 and deletes the ones that are
   gone, so a database copied while it was running ends up exactly as it was
   when it stopped.
6. **Install Homerun on the new server**: the same installer runs there with the
   same user, version and image, finds `.env` and the volumes already in place
   and starts on them. It becomes a swarm manager like any fresh install.
7. **Wait for Homerun** to answer on the new server. On its first boot it
   redeploys every service: images are pulled again and git services are rebuilt
   from their repositories, so a service built for a different CPU architecture
   is rebuilt for the new one.
8. **Forward traffic to the new server.** A small `homerun-move-forward`
   container takes over the ports Homerun published on the old server (80, 443,
   and the mail ports) and passes every connection on to the same port on the
   new server, TLS untouched. Whatever still reaches the old address, because
   DNS hasn't caught up or a router still forwards to it, lands on the new
   server. It restarts with the old server, until you remove it. Apps see the
   old server as the client's address while traffic goes through it. Ports a
   swarm service published through the routing mesh can't be taken over, and are
   listed at the end.

### Copying ahead of time

To keep the downtime short when there's a lot of data, mirror it first without
stopping anything:

```bash
curl -fsSL https://raw.githubusercontent.com/zedensix/homerun/main/cmd/installer/bootstrap.sh \
  | sudo bash -s -- --move-to=root@203.0.113.7 --sync-only --yes
```

It runs steps 1 to 3 and stops there, Homerun still serving. Run it as often as
you like, say overnight and again an hour before the move: each run only sends
what changed. The move itself, the same command without `--sync-only`, then has
little left to send.

Run [Docker Cleanup](docker-cleanup.md) and delete the volumes you don't need
first: they're copied too.

**A failed move can be run again** with the same command. Once Homerun was
stopped, each volume sent is recorded under `.move/<target>` next to the compose
file, so a second run only sends what didn't finish. Delete that directory to
start a move to the same server from scratch.

## Moving gradually

Instead of moving everything in one go, the new server can join this instance's
swarm and take services over one at a time, from the dashboard, with the old
server in charge until the end. Nothing is ever down for more than the last copy
of one service's changes, and a service can go back the same way.

1. **Join the new server**, on the old one:

   ```bash
   curl -fsSL https://raw.githubusercontent.com/zedensix/homerun/main/cmd/installer/bootstrap.sh \
     | sudo bash -s -- --move-to=root@203.0.113.7 --gradual --yes
   ```

   It checks the new server, installs Docker and rsync there, copies `.env` and
   `homerun.yaml` (so it already holds this instance's settings and secrets),
   pins every service to the old server, then joins the new one to this swarm as
   a worker. Without the pin, swarm could restart any service on the new server,
   on empty volumes. Pinning restarts each service that wasn't pinned yet once,
   in place, a few seconds each; nothing else stops. Both servers must reach
   each other on TCP 2377, TCP and UDP 7946, and UDP 4789: on two different
   networks, link them with a VPN (WireGuard, Tailscale) first. Each server must
   send to the other from the address the swarm knows it by: when the new server
   joins through a tunnel address but the old one advertises its public address,
   route the old server's traffic to the new one from its public address, or the
   overlay drops it and services on different servers can't reach each other.

2. **Move services on the Migration page** (System → Migration). It lists the
   swarm's nodes and every deployed service: where it runs, the volumes and host
   paths it keeps data in, and anything that stops it from moving. Pick the new
   server under **Move to**, then **Move** one service or select several and
   **Move selected**. For each one, Homerun copies its data to the new server
   while it runs, stops it, copies what changed, pins it to the new server and
   redeploys it there. Traffic keeps coming in through the old server, which
   reaches it over the swarm's network, so no DNS changes yet. To move one back,
   pick the old server under **Move to** and move it again. Host files a service
   mounts that belong to each server, like `/etc/localtime`, `/etc/hosts` or the
   Docker socket, aren't copied: it uses the new server's own.

   The page groups services by stack and shows what each one uses and is used
   by, so a database or a cache can move along with its app.

   What stops a service from moving:
   - it doesn't run as a swarm service (Settings → Docker → Swarm);
   - one of its volumes is kept on a dedicated disk of the old server.

   A service built from a git repository with no build cache registry on its
   Source tab only exists on the server Homerun runs on, which builds it. It
   can't move to the new server yet: move it after the next step, from the new
   dashboard, which builds it again there. Until then, keep in mind that a new
   build of it after the next step happens on the new server while it still runs
   on the old one, and fails there. With a build cache registry set, it moves
   anywhere.

   And what changes once it runs on the new server, until the last step: volume
   backups, the web terminal, per-replica stats and pre-backup commands only
   reach the old server's containers. The page warns about each.

3. **Hand the swarm over** once the services you want are there, on the old
   server:

   ```bash
   curl -fsSL https://raw.githubusercontent.com/zedensix/homerun/main/cmd/installer/bootstrap.sh \
     | sudo bash -s -- --move-to=root@203.0.113.7 --promote --yes
   ```

   It copies Homerun's own data (its database, certificates, routing files, core
   services' volumes) while it runs, stops Homerun on the old server, copies
   what changed, makes the new server the swarm manager and the old one a
   worker, starts Homerun on the new server and forwards the old server's ports
   to it, like a full move. Deployed services aren't touched: the ones still on
   the old server keep running there, now as a worker's tasks, and can move
   later from the new dashboard's Migration page. Point DNS at the new server
   afterwards, as below, unless Homerun is reached through a Pangolin tunnel.

## After the move

The installer ends with a list of what's left to do by hand:

- **DNS**: behind a Pangolin tunnel, nothing changes: your records point at the
  Pangolin server, and the new server starts the tunnel again, so traffic
  follows on its own and the installer leaves this step out. Otherwise the
  forward keeps everything reachable meanwhile, but point the dashboard's
  record, the base domain and its wildcard, and every custom domain at the new
  server. On **DNS → Domains**, change each domain's target to the new server's
  address, so [DNS automation](dns-automation.md) updates the records it
  manages.
- **Swarm nodes**: other machines in the old server's swarm stay joined to it.
  On each, run `docker swarm leave --force`, then add it to the new server from
  **Remote Hosts → Add a server**. A service pinned to one of them by a
  placement rule waits until it's back.
- **Build servers** keep their address and token. The new server has to reach
  them, which a machine on your home network usually isn't from a VPS.
- **A volume whose data lives outside Docker** (an NFS mount, a local volume
  with a `device` option) is recreated with the same options but not copied.
- **A Pangolin tunnel** from the old server isn't needed on a VPS with a public
  address: turn it off on **DNS → Pangolin** once DNS points at the new server
  if you'd rather not go through it.
- **The forward**: once nothing reaches the old server anymore (at once behind a
  Pangolin tunnel, else once DNS points at the new server), remove it with
  `sudo docker rm -f homerun-move-forward`.
- Containers Homerun didn't start, and Docker images on the old server, aren't
  moved.

## Going back

The old server still has everything, stopped. Remove the forward, which holds
its ports, and start it again:

```bash
sudo docker rm -f homerun-move-forward
sudo docker compose -f /home/homerun/homerun/compose.yaml -f /home/homerun/homerun/compose.swarm.yaml up -d
```

It redeploys every service on its own, the same way the new server did. Once
you're happy with the new server, remove the old one's data with
`docker compose ... down --volumes` and `docker volume prune --all`.
