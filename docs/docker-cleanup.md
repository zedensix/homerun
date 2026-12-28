# Docker Cleanup

Advanced mode: [simple mode](ui-modes.md) hides Cleanup from Settings.
Everything here keeps working either way, and a hidden page still opens from a
link.

**Settings → Cleanup** (`/docker-cleanup`, needs write access to System) is
`docker system df` and `docker system prune` from the dashboard. **Unlike
everything else in Homerun it is not scoped to containers Homerun created**,
that's the entire point of a cleanup tool: it can see, and remove, anything on
the host's Docker daemon.

The page is one table of what can be cleaned up, with what each takes on disk
and how much of it can go: images, containers, build cache, networks, **Stack
networks**, the **Image mirror** and volumes. Each row can be cleaned on its
own, or use **Clean up now** at the top, which prunes stopped containers,
dangling images, unused networks and build cache together, the same set as
`docker system prune`, and never touches volumes. Every action asks for
confirmation first.

![Docker Cleanup: what each category takes and would free](images/docker-cleanup.webp)

- **Images** prunes only dangling images by default. Tick **Include tagged
  images nothing uses** in the confirmation to remove any image no container
  uses. The last few images of every service are kept either way, see
  [Revisions and rollback](revisions-and-rollback.md).
- **Stack networks** reclaims the per-stack networks whose stack no longer
  exists, which Docker's own prune can't see while anything is still attached. A
  network with containers attached is left alone.

Two things worth knowing:

- **Pruning volumes deletes data.** An unreferenced Docker-managed volume is one
  no container currently mounts. A storage volume mounted into a Homerun service
  is always kept, even while that service is stopped or has no container at all,
  but a volume another tool created and no container uses is removed.
- **Pruning networks can remove the shared `homerun` network** once the last
  container detaches from it. That's harmless, Homerun recreates it on the next
  deploy rather than assuming it exists.

A cleanup runs through the same [job queue](scheduling.md#the-job-queue) as
deploys, and holds the queue while it runs, so it can't delete an image or build
cache out from under a deploy in flight. The page doesn't wait for it: the
notice that it started has a **View task** button that opens the job, its log
and what it reclaimed.

## Image mirror

![The Image mirror row on Docker Cleanup](images/docker-cleanup-mirror.webp)

The **Image mirror** row shows how much disk the `homerun-mirror` registry
[image scanning](image-scanning.md) copies images into is using, and cleaning it
garbage-collects the mirror. The same cleanup runs on its own every day at 04:00
(postponed within that hour while a deploy or scan is queued or running), and on
demand from **Free deleted space** on the [Registries](registry.md#images) page.
It:

1. keeps, per service, the current `image:tag`, the digest of its last
   successful deploy and its last two scanned digests. An older kept version
   whose tag has moved on is re-tagged `homerun-keep-<digest>` so the next step
   doesn't sweep it;
2. deletes every other manifest through the registry API, which needs the
   registry started with `REGISTRY_STORAGE_DELETE_ENABLED=true`. A mirror
   created by an older Homerun without it is recreated once, its
   `homerun-mirror-data` volume stays;
3. runs `registry garbage-collect --delete-untagged` inside the container,
   removes the repositories nothing is left in, and restarts the registry so its
   in-memory blob cache doesn't claim a deleted layer still exists.

Like the other cleanups it is a queued job that holds the queue, and a deploy
that starts while it runs anyway skips the mirror and pulls directly. The job
result and the app log record how many manifests were deleted and the bytes
reclaimed.
