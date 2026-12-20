# Integration tests

`bun test` (or `bun run test`, its package.json alias) runs **the whole suite**
— `agent`/`cli`/`installer` (fast) _and_ this one — in a single command, no
wrapper script. `tests/integration/support/setup.ts` is wired in natively via
`bunfig.toml`'s `[test].preload`, and registers global `beforeAll`/`afterAll`
hooks (bun:test's own run-wide-fixture mechanism, not a bespoke
top-level-await-plus-signal-handlers script) that, once per run:

1. Resolve a fresh, empty Postgres database (`support/postgres.ts`) — from a CI
   service container when `HOMERUN_TEST_POSTGRES_URL` is set, otherwise by
   starting a throwaway `postgres:18-alpine` container on a random host port
   (`support/postgres-container.ts`). Either way it's a database no other run
   shares, so two runs of this suite (two terminals, two CI jobs, a local run
   next to CI) never collide. See Postgres: service container vs. our own below.
2. Run the real `drizzle/` migrations directly against it
   (`support/migrate.ts`), as an explicit, visible step — separate from (but
   consistent with) the spawned app's own idempotent boot-time migration.
3. Boot the already-built app (run `bun run build` yourself first, this suite
   doesn't build it for you) as a real child process on another random port.
4. Spawn a real Homerun Agent and a real second Docker connection (`socat`),
   each on their own random port too.
5. Bootstrap the first (admin) account, mint a real API key, register both
   build-server kinds, build the git-build fixture repo.

No mocks, no in-process shortcuts, and — because every port is resolved fresh
per run — no fixed ports anywhere in this suite to collide on. Only runs any of
this when the current `bun test` invocation actually includes an integration
test file (an argv check in setup.ts) : `bun test tests/agent` (and
`test:agent`/`test:cli`/`test:installer`) skip it entirely and stay fast.
Requires a reachable Docker daemon and `socat` on `PATH` (`brew install socat` /
`apt-get install -y socat`) — the deploy tests create real containers, so a
Docker daemon is needed regardless of where Postgres comes from.

## Postgres: service container vs. our own

`support/postgres.ts` is the one entry point both this suite and `tests/e2e/`
call, and it picks between two paths on a single signal,
`HOMERUN_TEST_POSTGRES_URL`:

- **Set** (what `.github/workflows/code_quality.yaml` does for both its
  `ts-test` and `e2e` jobs, pointing at a job-level `services: postgres:`
  container): connect to that server and `create database` a uniquely-named
  per-run database on it, dropped again (`with (force)`) in teardown. Nothing is
  `docker run` from inside the job, so the runner owns the container's lifecycle
  and gates the job's steps on its own `pg_isready` health check instead of us
  racing an inline `docker pull` against our own readiness budget — the exact
  failure mode `support/postgres-container.ts`'s own comments document. A fresh
  database name per run is what makes the workflow's `nick-fields/retry`
  re-attempts meaningful: attempt 2 gets a genuinely empty database on the same
  still-running service container, rather than inheriting attempt 1's
  already-bootstrapped admin account.
- **Unset** (local dev, the default): the previous behavior, a throwaway
  `postgres:18-alpine` container on a random host port, torn down after the run.
  Nothing to set up beyond a running Docker daemon.

Pointing `HOMERUN_TEST_POSTGRES_URL` at any reachable Postgres works locally too
(e.g. the `docker compose up -d` dev instance) — the per-run database is created
and dropped on it, the server itself is never touched. The URL is the
maintenance connection, so the role it names needs `CREATEDB`.

**Real, previously-undiscovered production bugs found purely by building and
running this suite** (not test-harness artifacts — all three were fixed at the
source, not worked around here):

- `apiKey()`'s own default rate limit (10 requests per _24 hours_ per key,
  independent of better-auth's general `rateLimit` option) silently 401'd the
  REST API/CLI after ~10 calls on any one key — fixed in
  `src/lib/services/auth/index.ts` (3000/min).
- `GET /services/{id}` returned the raw, possibly-stale DB row instead of
  reconciling `currentStatus` against live Docker/agent state the way the
  dashboard's own page load already does — a stop/start via the REST API never
  became visible to a polling API consumer. Fixed by adding the same
  `DockerService.syncServiceStatus` call the dashboard's own
  `[serviceId]/+layout.server.ts` already makes.
- `POST /services` validated `buildSource`/`gitUrl`/`gitRef`/
  `gitBuildContext`/`gitDockerfilePath` but never actually passed them to
  `ServiceDTO.create()`, so a git-mode create via the REST API (or the CLI, once
  it grows a `create` command) silently created an image-mode service with an
  empty image ref instead — the git-build deploy then failed with a confusing
  daemon-level error (`Get "http:": http: no Host in request URL`) that pointed
  nowhere near the real cause. Fixed in `src/routes/api/v1/services/+server.ts`.

## The git-build fixture lives entirely in Docker

`support/git-fixture.ts` seeds a throwaway repo into a Docker **volume** with
one `alpine/git` container, then serves it over `git://` from a second one
(`apk add git-daemon`, since the image doesn't ship `git daemon`), and hands the
test `git://<container ip>:9418/repo`.

It used to be a host directory passed as `file:///tmp/...`, which was simpler
and is no longer possible: the clone now runs **inside a container** (see
Git-based builds in `.agents/notes/services-and-templates.md`), so it can't see
the host's tmpdir, and on Docker Desktop that path isn't bind-mountable either.
Keeping the fixture in Docker preserves the original point — the suite doesn't
depend on some external repo staying reachable — and works the same against a
remote daemon.

Readiness is the daemon logging `Ready to rumble`, which it only prints under
`--verbose`; without that flag the wait just times out. The helper removes its
own container and volume if setup fails part-way, because a throw there happens
before the caller has registered its teardown.

## Coverage checklist

Not tracked as a `bun test` coverage percentage — the app runs as a spawned
child process (a deliberate choice, see the plan this suite was built from), so
Bun's own coverage instrumentation can't see code executing in a different OS
process. Tracked here instead, by scenario/endpoint.

### Service deployment (the core target)

- [x] Image-mode deploy, local target, no stack
- [x] Image-mode deploy, local target, inside a stack
- [x] Git-build deploy, local target (a real clone, from a fixture repo served
      over `git://` by a container — see below)
- [x] Env vars land in the deployed container
- [x] Start/stop/restart lifecycle, local target
- [x] Bad/nonexistent image fails with a real, non-empty error message, not
      silently
- [ ] `networkMode: "host"` vs `"bridge"` — not yet covered
- [ ] cpu/memory limits — not yet covered
- [ ] Custom domain — not yet covered
- [ ] Git-build on a remote build server, `docker`- or `agent`-kind (the
      cross-host publish path, needs a disposable registry endpoint for the
      build cache) — not yet covered, flagged as a real gap rather than silently
      skipped. The setup registers both host kinds, nothing builds through them
      yet.
- [ ] `PATCH /services/{id}` field-by-field coverage (only plain fields like
      `name`/`envVars` are exercised so far)
- [ ] Swarm-mode deploys — needs a swarm-active daemon, not covered

### Per-app login wall (`app-gate.test.ts`)

- [x] Unknown service id, and a service with the wall off, are handled without
      leaking anything
- [x] Turning the wall on with no sign-in method picked is refused
- [x] An anonymous visitor gets a 302 to `/app-auth`, not a 401
- [x] A forged or absent gate cookie is challenged rather than trusted
- [x] `/app-auth` mints a grant for an allowed user and bounces to the callback
- [x] The callback sets a host-scoped (`Domain`-less), `HttpOnly`, `Secure`
      cookie and returns the visitor to the original deep-linked URL
- [x] A cookie minted for one host is rejected on another
- [x] Each denial reason: user allowlist, email allowlist (exact and
      `*@domain`), and group claims
- [x] Tightening the policy revokes an already-issued cookie immediately
- [x] A malformed redirect token is refused rather than followed
- [ ] The Traefik half of the loop (that a non-2xx forwardAuth response with a
      `Set-Cookie` reaches the browser verbatim) — verified by hand against a
      real Traefik, not automated here: this suite spawns no Traefik

### REST API surface

- [x] `POST /services`, `GET /services/{id}`, `PATCH /services/{id}`
      (`name`/`envVars`), `POST /services/{id}/deploy`, `/start`, `/stop`,
      `/restart`, `DELETE /services/{id}` (asserted directly : 204, then a 404
      on the next `GET`, not just relied on via cleanup)
- [x] `POST /stacks`, `GET /stacks`, slug-conflict 409
- [x] `GET /templates`
- [x] `GET /system-stats`
- [x] `GET /openapi.json` (public, real valid OpenAPI 3.1)
- [x] `POST /api/v1/auth/sign-up/email` (bootstrap-once guard)
- [x] Unauthenticated request → 401
- [x] Bad API key → 401 (not a crash)
- [x] Foreign/nonexistent resource id → 404, not 403

### Not covered by this suite (deliberately, see tests/unit/app/ and tests/e2e/ instead)

UI/component behavior and anything client-side-interactive : that's
`tests/unit/app/`'s job (component tests) and `tests/e2e/`'s (real-browser
Playwright tests), not duplicated here.

## Backups to SFTP (`remote-backup.test.ts`)

Always runs, no variables: an `rclone serve sftp` container is the server, and
the same backup, wipe, restore and sha256 comparison as below runs against it
through the rclone helper (so the first run pulls the `rclone/rclone` image).
The round trip itself is shared with the S3 test in `support/backups.ts`.

## Backups to a Hetzner Storage Box (`storagebox-backup.test.ts`)

Skipped unless these are set. For each of SFTP, SMB and WebDAV it runs the
destination test, then the same round trip as the SFTP test, against a real
Storage Box through the rclone helper.

| Variable                      | Required | Notes                                           |
| ----------------------------- | -------- | ----------------------------------------------- |
| `HETZNER_STORAGEBOX_URL`      | yes      | `https://uXXXXX.your-storagebox.de`             |
| `HETZNER_STORAGEBOX_USERNAME` | yes      |                                                 |
| `HETZNER_STORAGEBOX_PASSWORD` | yes      | Quote it in `.env`, see below                   |
| `HETZNER_STORAGEBOX_LOCATION` | no       | Directory on the box, the box's root when empty |
| `HETZNER_STORAGEBOX_SIZE_MB`  | no       | `16`                                            |

The URL's host is reused for every type: SFTP goes to port 23 and SMB to the
box's `backup` share. Each run leaves one archive per type under
`<location>/homerun-it/<type>/<run id>/`. Not wired into CI.

Three things that fail this test without anything being wrong in Homerun:

- **A protocol is off on the box.** WebDAV, SSH and Samba are separate switches
  in Hetzner's console, all off on a new box, plus **External reachability**
  when the machine running the test sits outside Hetzner's network. With them
  off the box answers a WebDAV request with `403 Forbidden` whatever the
  password, offers no SSH authentication method at all, and tells SMB the
  account is disabled.
- **An unquoted password in `.env`.** Bun reads a `#` in an unquoted value as
  the start of a comment and hands the test a truncated password. Wrap it in
  single quotes.
- **A blocked address.** After a handful of failed logins the box refuses every
  connection from that IPv4 address, on all ports, for a while
  (`connection refused` from rclone). Wait it out, a retry only extends it.

## S3 backups against a bucket (`s3-backup.test.ts`)

Skipped unless these are set. It backs a Docker volume holding a random file up
to the bucket, wipes the volume, restores it and compares every file's sha256,
its ownership and a symlink, printing how long each half took.

| Variable                            | Required | Default                         |
| ----------------------------------- | -------- | ------------------------------- |
| `HOMERUN_TEST_S3_ENDPOINT`          | yes      | `https://` added to a bare host |
| `HOMERUN_TEST_S3_BUCKET`            | yes      |                                 |
| `HOMERUN_TEST_S3_ACCESS_KEY_ID`     | yes      |                                 |
| `HOMERUN_TEST_S3_SECRET_ACCESS_KEY` | yes      |                                 |
| `HOMERUN_TEST_S3_REGION`            | no       | `us-east-1`                     |
| `HOMERUN_TEST_S3_PREFIX`            | no       | `homerun-it`                    |
| `HOMERUN_TEST_S3_SIZE_MB`           | no       | `96`                            |

Each run writes one archive under `<prefix>/<run id>/` and leaves it there. CI
needs no secrets for it: the Tests (TS) job starts a throwaway RustFS container
publishing port 9000, creates the bucket with the AWS CLI and points the
endpoint at the Docker bridge gateway (`http://172.17.0.1:9000` on a stock
runner), an address both the test process and the backup's helper containers
reach. Locally, the same works:

```bash
docker run -d --name rustfs -p 9000:9000 -e RUSTFS_ACCESS_KEY=homerun-it -e RUSTFS_SECRET_KEY=homerun-it-rustfs rustfs/rustfs:1.1.0
```

```bash
AWS_ACCESS_KEY_ID=homerun-it AWS_SECRET_ACCESS_KEY=homerun-it-rustfs AWS_DEFAULT_REGION=us-east-1 aws --endpoint-url http://172.17.0.1:9000 s3 mb s3://homerun-integration-tests
```

then set the endpoint to `http://172.17.0.1:9000`, the bucket and the two keys
above.
