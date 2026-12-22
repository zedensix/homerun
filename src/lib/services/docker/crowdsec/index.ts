import { config } from "#lib/config.js";
import { Logger } from "#lib/logger.js";
import { isNotFound } from "#lib/server/worker-client.js";

import type { BaseDockerService, Constructor } from "../base.ts";
import type { PullImageParams } from "../containers.ts";
import {
	CROWDSEC_CONFIG_VOLUME,
	CROWDSEC_CONTAINER_NAME,
	CROWDSEC_DATA_VOLUME,
	CROWDSEC_IMAGE,
	CROWDSEC_IMAGE_TAG,
	type CrowdsecDesiredState,
	crowdsecEntrypoint,
	crowdsecEnv,
	crowdsecLabels,
	crowdsecMatches,
} from "./container.ts";

const logger = new Logger("CrowdSec");

interface RequiresCrowdsecDeps {
	ensureSharedNetwork: () => Promise<void>;
	pullImage: (params: PullImageParams) => Promise<{ digest: string | null }>;
}

interface CrowdsecInspect {
	Config?: { Env?: string[]; Image?: string };
	Id: string;
	State?: { Running?: boolean };
}

/**
 * Runs the built-in CrowdSec as a core container on the shared network: its
 * Local API (no published port) for Traefik's bouncer plugin and Homerun's
 * own bans, its agent reading Traefik's access log off the Docker socket.
 */
export function DockerCrowdsecMixin<
	TBase extends Constructor<BaseDockerService & RequiresCrowdsecDeps>,
>(Base: TBase) {
	return class DockerCrowdsecService extends Base {
		/** The CrowdSec container's inspect body, or null when it doesn't exist. */
		async #inspectCrowdsec(): Promise<CrowdsecInspect | null> {
			return await this.worker
				.get<CrowdsecInspect>(
					`/v1/containers/${CROWDSEC_CONTAINER_NAME}/inspect`,
				)
				.catch((err: unknown) => {
					if (isNotFound(err)) {
						return null;
					}
					throw err;
				});
		}

		/** Whether the CrowdSec container exists and is running. */
		async crowdsecRunning(): Promise<boolean> {
			const info = await this.#inspectCrowdsec();
			return info?.State?.Running === true;
		}

		/** Pulls the image when missing, then creates and starts the container. */
		async #createCrowdsec(state: CrowdsecDesiredState): Promise<void> {
			const image = `${CROWDSEC_IMAGE}:${CROWDSEC_IMAGE_TAG}`;
			const present = await this.worker.get<{ id: string | null }>(
				"/v1/images/id",
				{ ref: image },
			);
			if (!present.id) {
				await this.pullImage({
					image: CROWDSEC_IMAGE,
					tag: CROWDSEC_IMAGE_TAG,
				});
			}
			const created = await this.worker.post<{ id: string }>("/v1/containers", {
				body: {
					Entrypoint: crowdsecEntrypoint(),
					Env: crowdsecEnv(state),
					HostConfig: {
						Binds: [
							`${CROWDSEC_DATA_VOLUME}:/var/lib/crowdsec/data`,
							`${CROWDSEC_CONFIG_VOLUME}:/etc/crowdsec`,
							"/var/run/docker.sock:/var/run/docker.sock:ro",
						],
						NetworkMode: config.docker.networkName,
						RestartPolicy: { Name: "unless-stopped" },
					},
					Image: image,
					Labels: crowdsecLabels(),
				},
				name: CROWDSEC_CONTAINER_NAME,
			});
			await this.worker.post(`/v1/containers/${created.id}/start`);
			logger.info(`CrowdSec created: ${CROWDSEC_CONTAINER_NAME}`);
		}

		/**
		 * Brings the CrowdSec container in line with `state`, creating it, or
		 * recreating it when its image or environment changed. Null removes
		 * the container; its volumes (decisions, hub, registrations) stay.
		 */
		async reconcileCrowdsec(state: CrowdsecDesiredState | null): Promise<void> {
			const info = await this.#inspectCrowdsec();
			if (!state) {
				if (info) {
					await this.worker.delete(`/v1/containers/${info.Id}`, { force: "1" });
					logger.info("CrowdSec removed.");
				}
				return;
			}
			await this.ensureSharedNetwork();
			if (!info) {
				await this.#createCrowdsec(state);
				return;
			}
			if (crowdsecMatches(info.Config?.Image, info.Config?.Env ?? [], state)) {
				if (!info.State?.Running) {
					await this.worker.post(`/v1/containers/${info.Id}/start`);
				}
				return;
			}
			await this.worker.delete(`/v1/containers/${info.Id}`, { force: "1" });
			await this.#createCrowdsec(state);
		}
	};
}
