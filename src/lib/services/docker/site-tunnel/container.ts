import { createHmac } from "node:crypto";

import { APP_VERSION } from "#lib/server/app-version.js";
import { releaseTagFor } from "#lib/server/node-install-script.js";

import { DASHBOARD_ROUTER_PRIORITY } from "../dashboard.ts";
import { MIRROR_LABEL } from "../image-scan/refs.ts";

export const SITE_TUNNEL_CONTAINER_NAME = "homerun-tunnel";
export const SITE_TUNNEL_IMAGE = "docker.io/zedensix/homerun-worker";
export const SITE_TUNNEL_CONTROL_PORT = 8080;
export const SITE_TUNNEL_ADMIN_URL = `http://${SITE_TUNNEL_CONTAINER_NAME}:8081`;
export const SITE_TUNNEL_PROXY_URL = `http://${SITE_TUNNEL_CONTAINER_NAME}:8082`;
export const SITE_TUNNEL_WIREGUARD_PORT = 51830;
export const SITE_TUNNEL_HEADER = "X-Homerun-Tunnel";
export const SITE_TUNNEL_ROUTE_FILE = "homerun-site-tunnel.yml";

/** The worker image the tunnel runs, this instance's own release. */
export function siteTunnelImage(): string {
	return `${SITE_TUNNEL_IMAGE}:${releaseTagFor(APP_VERSION)}`;
}

/** The bearer token the app presents to the tunnel's admin API, derived from the auth secret. */
export function siteTunnelToken(authSecret: string): string {
	return createHmac("sha256", authSecret)
		.update("homerun-site-tunnel")
		.digest("hex");
}

/** The tunnel container's environment. */
export function siteTunnelEnv(token: string): string[] {
	return [`HOMERUN_TUNNEL_TOKEN=${token}`];
}

/** Labels marking the tunnel as one of Homerun's own containers. */
export function siteTunnelLabels(): Record<string, string> {
	return { [MIRROR_LABEL]: "site-tunnel" };
}

/** Whether a container already runs this release's image with `token`, so it can be left alone. */
export function siteTunnelMatches(
	image: string | undefined,
	env: string[],
	token: string,
): boolean {
	return (
		image === siteTunnelImage() &&
		siteTunnelEnv(token).every((entry) => env.includes(entry))
	);
}

/**
 * Traefik's dynamic configuration routing Newt's two control-plane paths on
 * the dashboard's host to the tunnel, above the dashboard's own router.
 */
export function siteTunnelRouteConfig(options: {
	certResolver: string | null;
	entrypoint: string;
	host: string;
}): string {
	return JSON.stringify(
		{
			http: {
				routers: {
					"homerun-site-tunnel": {
						entryPoints: [options.entrypoint],
						priority: DASHBOARD_ROUTER_PRIORITY + 1,
						rule: `Host(\`${options.host}\`) && (Path(\`/api/v1/ws\`) || Path(\`/api/v1/auth/newt/get-token\`))`,
						service: "homerun-site-tunnel",
						tls: options.certResolver
							? { certResolver: options.certResolver }
							: {},
					},
				},
				services: {
					"homerun-site-tunnel": {
						loadBalancer: {
							servers: [
								{
									url: `http://${SITE_TUNNEL_CONTAINER_NAME}:${SITE_TUNNEL_CONTROL_PORT}`,
								},
							],
						},
					},
				},
			},
		},
		null,
		2,
	);
}

/** The `host:port` a proxied destination is dialed at on its site's network. */
export function siteTarget(destination: string): string | null {
	try {
		const url = new URL(destination);
		if (url.protocol !== "http:" && url.protocol !== "https:") {
			return null;
		}
		const port = url.port || (url.protocol === "https:" ? "443" : "80");
		return `${url.hostname}:${port}`;
	} catch {
		return null;
	}
}

export const SITE_NEWT_IMAGE = "fosrl/newt:1.22.2";

/** The `docker run` a site runs Newt with, pointed at this instance. */
export function siteNewtCommand(
	id: string,
	secret: string,
	endpoint: string,
): string {
	return `docker run -d --name newt --restart unless-stopped ${SITE_NEWT_IMAGE} --id ${id} --secret ${secret} --endpoint ${endpoint}`;
}
