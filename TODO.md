<!-- vale off -->

# TODO

The backlog, and the only one. There is no priority ordering, pick whatever.
When done delete the entry, no bloat.

## Small

- [ ] The mail server's PROXY protocol copy of postscreen shares the plain
      postscreen's btree cache, so a connection on the PROXY port 25 while the
      other one holds the lock dies with "postscreen_cache: unable to get
      exclusive lock". Give the copy its own `postscreen_cache_map` file in
      `mailProxyUserPatches`.
- [ ] A node migration of a git-built service with data stops it, copies its
      data, then deploys it, which rebuilds its image on the target: it stays
      stopped for the whole build. Build the image on the target before the stop
      (a build-only deploy), so the stop only lasts the final copy.
- [ ] Some `service.swarm_placement` rows hold a JSON string rather than an
      object (`jsonb_typeof` = `string`), written by the node migration's
      `svc.update`. Drizzle reads both, but raw SQL on the column (the
      installer's pin query) has to unwrap it; find the write that
      double-encodes it and store objects only.
- [ ] The installer echoes every command's stdout, so `--move-to=... --gradual`
      prints the swarm's worker join token in its output; keep it out of the
      log.
- [ ] The dashboard's Host card reports the root filesystem's disk, not the one
      holding Docker's data, when `/var/lib/docker` is a separate mount.
- [ ] The template page's Repository/Readme panel calls the GitHub API
      unauthenticated (60 requests an hour per IP, 3 per template), shared with
      the self-update check; send a token when a GitHub git provider is
      connected.
- [ ] The CLI's `services channels enable` has no flags for the canary's env
      inheritance and overrides yet; the API, MCP tool, Terraform provider and
      Channels tab have them.
- [ ] #113 is back on 1.0.72: a fresh git build published to a private cache
      registry reportedly fails on swarm worker nodes with "No such image". The
      typed SDK keeps `X-Registry-Auth` on service create, update, restart and
      scale against a real daemon; needs the failing deploy's log (image ref,
      build kind) to find where the credentials go missing.

- [ ] MCP templates left out because they exit at boot when their app isn't
      reachable, so a headless Templates E2E deploy can't pass: Navidrome
      (Blakeem), AdGuard Home (Samik081), Miniflux (tssujt), Forgejo
      (agentic-forges), Pocket ID (vplme) and Google's MCP Toolbox for
      Databases. Portainer's official one pins a Portainer minor
      (`portainer-mcp:2.45`) against a template on `latest`. Revisit if they
      gain a lazy connect, or if the suite learns to deploy a template next to
      its app.

- [ ] A swarm rollout's new tasks aren't in the stored service logs while the
      deploy waits on them: a failed rollout left no lines from its tasks for
      its whole 15 minutes, and the crash-looping tasks swarm kept afterwards
      were stored under the previous revision's deployment id.
- [ ] Build CPU and memory caps don't reach Heroku/Paketo buildpacks builds:
      `pack` starts its lifecycle containers on the daemon directly, outside the
      capped BuildKit container. Capping them would mean running pack against a
      daemon it can be told to limit, or `--docker-host` at a proxy that adds
      the limits to the containers it creates.
- [ ] Resource incidents have no REST API, MCP tool or CLI command yet: only
      Monitoring → Incidents reads them.
- [ ] A remote host connected as a raw Docker daemon (`tcp://`, `ssh://`) isn't
      measured for resource incidents, only agent hosts are; reading the machine
      would take a helper container on that daemon.
- [ ] A workstation's (and workstation preset's) repository isn't followed when
      it's renamed on its provider: they store a clone URL only, no `owner/name`
      or provider id, and its checkout directory is named after the URL.
- [ ] Drizzle's bun-sql driver stores every jsonb value as a JSON string
      (`"[...]"`), healed only when drizzle reads it back. Anything that works
      on jsonb in SQL sees the string: `UserPreferencesDTO.updateViewMode`'s
      `||` merge turns `viewModes` into an array of strings, so a list's
      list/card choice doesn't stick, and `causes::text ilike` searches escaped
      text. Fix the encoding once (a custom column type, or binding jsonb as
      text) and repair the stored rows.
- [ ] A git deploy reads its Homerun Manifest on the manager through four to
      eight throwaway git containers, even when the build runs on a remote build
      server, so a busy manager daemon fails the deploy before the build host is
      ever asked. Read it on the build server that will clone the repo anyway,
      or in one container instead of one per git command.

## Medium

- [ ] Sites (networks connected with Newt) are only managed from the dashboard:
      give them REST routes, CLI commands, MCP tools and a Terraform resource
      like redirects have, and let a site forward UDP ports too.

- [ ] Volume backups, pre-backup commands, the web terminal and per-replica
      stats only reach the manager's own daemon, so a service moved to another
      swarm node from the Migration page loses them until that node becomes the
      manager: run them through a run-once swarm task pinned to the node, as the
      node migration's copies do.

- [ ] The installer's `--move-to` (and `--migrate-to-rootful`) dry run lists no
      volume, bind path or port, since the read-only docker listings aren't run
      either: run those for real under `--dry-run` so it shows what would be
      copied and forwarded.

- [ ] Mail server: verify the relay's certificate; docker-mailserver sets
      `smtp_tls_security_level = encrypt` for a relay, which encrypts but
      accepts any certificate, so an active man in the middle can read the relay
      password (`secure` checks it against the relay's hostname)
- [ ] Mail server: verify the whole path against a live docker-mailserver
      (bcrypt `{BLF-CRYPT}` sign-in, rspamd DKIM signing with the path template,
      `acme.json` extraction when Traefik issued a wildcard)

## Large

- [ ] Package registries: npm (Verdaccio) and PyPI (pypiserver) run as core
      services; Maven and Cargo don't yet, their usual servers (Reposilite,
      kellnr) keep their own user database instead of the htpasswd file the
      others share, and there's no REST API, MCP or CLI for any of them
