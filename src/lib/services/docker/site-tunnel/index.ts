import { config } from "#lib/config.js";
import { Logger } from "#lib/logger.js";
import { isNotFound } from "#lib/server/worker-client.js";

import type { BaseDockerService, Constructor } from "../base.ts";
import type { PullImageParams } from "../containers.ts";
import {
	SITE_TUNNEL_CONTAINER_NAME,
	SITE_TUNNEL_WIREGUARD_PORT,
	siteTunnelEnv,
	siteTunnelImage,
	siteTunnelLabels,
	siteTunnelMatches,
} from "./container.ts";

const logger = new Logger("SiteTunnel");

interface RequiresSiteTunnelDeps {
	ensureSharedNetwork: () => Promise<void>;
	pullImage: (params: PullImageParams) => Promise<{ digest: string | null }>;
}

interface SiteTunnelInspect {
	Config?: { Env?: string[]; Image?: string };
	Id: string;
	State?: { Running?: boolean };
}

/**
 * Runs the server Newt sites connect to as a core container: the worker
 * image's `tunnel` command on the shared network, its WireGuard port
 * published on the host.
 */
export function DockerSiteTunnelMixin<
	TBase extends Constructor<BaseDockerService & RequiresSiteTunnelDeps>,
>(Base: TBase) {
	return class DockerSiteTunnelService extends Base {
		/** The tunnel container's inspect body, or null when it doesn't exist. */
		async #inspectSiteTunnel(): Promise<SiteTunnelInspect | null> {
			return await this.worker
				.get<SiteTunnelInspect>(
					`/v1/containers/${SITE_TUNNEL_CONTAINER_NAME}/inspect`,
				)
				.catch((err: unknown) => {
					if (isNotFound(err)) {
						return null;
					}
					throw err;
				});
		}

		/** Pulls the image when missing, then creates and starts the container. */
		async #createSiteTunnel(token: string): Promise<void> {
			const image = siteTunnelImage();
			const present = await this.worker.get<{ id: string | null }>(
				"/v1/images/id",
				{ ref: image },
			);
			if (!present.id) {
				const [name, tag] = [
					image.slice(0, image.lastIndexOf(":")),
					image.slice(image.lastIndexOf(":") + 1),
				];
				await this.pullImage({ image: name, tag });
			}
			const udp = `${SITE_TUNNEL_WIREGUARD_PORT}/udp`;
			const created = await this.worker.post<{ id: string }>("/v1/containers", {
				body: {
					Cmd: ["tunnel"],
					Env: siteTunnelEnv(token),
					ExposedPorts: { [udp]: {} },
					Healthcheck: { Test: ["NONE"] },
					HostConfig: {
						NetworkMode: config.docker.networkName,
						PortBindings: {
							[udp]: [{ HostPort: String(SITE_TUNNEL_WIREGUARD_PORT) }],
						},
						RestartPolicy: { Name: "unless-stopped" },
					},
					Image: image,
					Labels: siteTunnelLabels(),
				},
				name: SITE_TUNNEL_CONTAINER_NAME,
			});
			await this.worker.post(`/v1/containers/${created.id}/start`);
			logger.info(`Site tunnel created: ${SITE_TUNNEL_CONTAINER_NAME}`);
		}

		/**
		 * Brings the tunnel container in line: creates it, starts it, or
		 * recreates it when the release or its token changed. Null removes it.
		 */
		async reconcileSiteTunnel(token: string | null): Promise<void> {
			const info = await this.#inspectSiteTunnel();
			if (token === null) {
				if (info) {
					await this.worker.delete(`/v1/containers/${info.Id}`, { force: "1" });
					logger.info("Site tunnel removed.");
				}
				return;
			}
			await this.ensureSharedNetwork();
			if (!info) {
				await this.#createSiteTunnel(token);
				return;
			}
			if (
				siteTunnelMatches(info.Config?.Image, info.Config?.Env ?? [], token)
			) {
				if (!info.State?.Running) {
					await this.worker.post(`/v1/containers/${info.Id}/start`);
				}
				return;
			}
			await this.worker.delete(`/v1/containers/${info.Id}`, { force: "1" });
			await this.#createSiteTunnel(token);
		}
	};
}
