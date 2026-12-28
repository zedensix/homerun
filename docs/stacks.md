# Stacks

A stack groups services together and gives them a shared, private Docker
network, member services can reach each other by plain slug (`http://api:8080`),
separate from the shared `homerun` every service also joins for Traefik routing.
A service created inside a stack, from the new service form or from a template,
also gets the stack's slug as a prefix by default: Redis created in stack
`vortex` becomes `vortex-redis`, routed at `vortex-redis.<baseDomain>`; that
prefix isn't added a second time on top of an already-prefixed slug.

![A stack's page, listing its services](images/stack.webp)

Every stack gets its network created alongside the stack row and removed on
delete. Deleting a stack (`cascadeDelete`) is the real "delete a stack"
operation, it stops and removes every member container, deletes their deployment
history and service rows, deletes the stack row itself, and finally removes the
stack's Docker network, in that order. A container or swarm service Docker
reports as already gone counts as removed; if one can't be removed for any other
reason (the daemon is unreachable, say), nothing is deleted and the page offers
**Delete anyway**, which drops the records and leaves that workload for you to
clean up by hand.

Assign a service to a stack on the new service form, or move it later under the
service's **Settings → General**. A stack's **Monitoring** tab charts the
traffic and resources of its members and lists their recent deployments; its
**Settings** tab renames it (name, slug, description), sets its icon (the same
icon library, Dashboard Icons and uploads as a service's), moves it (see Nesting
below) and deletes it. The icon shows on `/stacks`, the stack's page header and
its heading inside a parent stack.

![A substack's Settings tab, down to the stack it's inside](images/stacks-settings.webp)

## Nesting

A stack can be nested inside another, to any depth (a stack can't be nested
inside itself or one of its own substacks, that's refused). **New stack
inside**, in a stack page's **…** menu, starts one already nested there, with
its slug pre-filled as `<parent slug>-<name>`; the breadcrumbs show the whole
path down to it (`Stacks › Streaming › Vortex`), on the stack's own pages and on
every service inside it, each part a link. A stack's **Settings** tab has an
**Inside another stack** section to move it: pick a **Parent stack**, or
**None** to lift it back out. The same move is also a right-click away, as
**Move into…** in the **…** menu of a stack row on `/stacks`. Nesting is purely
organizational: a substack keeps its own private network, and every service
still reaches every other by slug whether they share a stack, sit in a
parent/child pair, or don't share one at all.

![A substack's own page, with the parent stack in its breadcrumbs](images/stacks-substack.webp)

`/stacks` lists only top-level stacks, each with its own substack count;
searching lists every stack regardless of nesting, so a substack is still
findable.

## Seeing what uses what

A stack's **Services** tab is a table of every member service, its substacks'
services under their own headings, with each one's internal address, what it
**Uses**, its status and last deploy. A larger stack gets a filter box.
Right-click a service for **Unlink from**, a submenu of what it points at or
depends on; confirming lists the exact env vars it will remove (none for a
dependency-only link) and drops the recorded dependency.

What a service uses is read from its env values: a URL's host
(`redis://:pw@vortex-redis:6379`, never its password or path), a bare
`host:port`, or a plain name only under a variable that looks like it names a
host (`*_HOST`, `*_URL`, `*_DSN`, `*_BROKER`…), so `POSTGRES_DB=vortex` doesn't
count as pointing at a service slugged `vortex`. A dependency recorded by **Link
to** (including a dependency-only link with no env vars, see
[Env vars](env-vars.md)) counts too.

![A stack's services, each with what it uses](images/stacks-graph-list.webp)

**See the diagram**, in the page's **…** menu, draws the same thing as a
diagram: each service is a card with its status, an arrow points from a service
to each one it uses, substacks sit under their own headings, and anything
outside the stack that it uses is in a **From other stacks** frame. Hovering or
focusing a card highlights only its own arrows.

![The same stack as a diagram, with the substack as a nested box](images/stacks-graph-cards.webp)

A service's own **Settings → Environment** page has the same links and unlink
button, just for that one service, see [Env vars](env-vars.md#unlinking).

`/stacks` (**All stacks** in the Services page's **…** menu) is a table with
each stack's service count and the stacks inside it, and a pager once you have
more than a page's worth. Deleting a stack from its Settings tab requires typing
the stack's name to confirm, since it also deletes every service inside it.
