# Sites

A site is another network connected to Homerun, like a home server at another
address, so a [redirect in proxy mode](redirects.md) can publish an app running
there: `ha.example.com` on this server, answered by `http://192.168.1.50:8123`
on the site's network. The site runs [Newt](https://github.com/fosrl/newt),
Pangolin's site agent, which dials out to Homerun: nothing is opened on the
site's network, and Homerun replaces the Pangolin server Newt usually connects
to.

## Adding a site

**Networking → Sites → Add Site** asks for a name, then shows the `docker run`
that starts Newt with the site's id and secret, pointed at the dashboard's
address. The secret is shown once; delete the site and add it again to get a new
one. The dashboard's address must be set (Settings → General), since Newt
reaches Homerun there.

Newt runs the WireGuard tunnel to this server's public address, on port
`51830/udp`. Behind a router, forward that port to this server. The address is
looked up the same way as for [DNS automation](dns-automation.md)'s **Follow
this server's public IP**; when it changes, every site reconnects to the new
one.

Then add a redirect, tick **Proxy instead of redirecting**, pick the site under
**Reached from**, and give an `http://` address on that network as the
destination.

The list shows each site as **Connected** while its Newt is up, and how many
redirects go through it. Deleting a site disconnects its Newt and deletes those
redirects.

## How it works

While at least one site exists, Homerun runs a `homerun-tunnel` container (the
`homerun-worker` image of the same release, started with `tunnel`) on its shared
network:

- Newt's control plane, the token request and the live connection Pangolin would
  serve, is routed by Traefik on the dashboard's host.
- WireGuard runs inside the container itself, no kernel module needed, on the
  published UDP port.
- Every ten seconds the app hands it the sites, their secrets' hashes and the
  addresses their proxy redirects reach, and reads back which sites are
  connected. A change to a redirect or a site is handed over at once.
- A proxy redirect through a site goes from Traefik to the container, which
  relays the request through the site's tunnel; Newt forwards it to the address
  on its network.

The container is removed with the last site. Its WireGuard keys aren't kept: a
restart makes every Newt register again within moments.

Newt `1.22.2` is the version the command pins and the one this was tested with.
Its protocol isn't documented by Pangolin, so a much newer Newt may not connect.
