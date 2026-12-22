import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { config } from "#lib/config.js";
import { InstanceSettingsDTO } from "#lib/dto/instance-settings/dto.js";
import { Logger } from "#lib/logger.js";

import { DockerService } from "./docker.service.ts";
import {
	CROWDSEC_MIDDLEWARE_FILE,
	crowdsecMiddlewareConfig,
	crowdsecSecrets,
	crowdsecTraefikFlags,
	TRAEFIK_LOG_OPTIONS,
} from "./docker/crowdsec/container.ts";
import { DomainDnsService } from "./domain/dns.service.ts";

const logger = new Logger("CrowdSec");

/**
 * The CrowdSec Homerun runs itself: its container, the bouncer middleware in
 * Traefik's dynamic configuration, and the Traefik flags that load the plugin
 * and put the middleware on every entrypoint. Turning it on and off keeps the
 * order that never leaves a router pointing at a middleware Traefik lacks.
 */
class CrowdsecBuiltinServiceClass {
	/** The entrypoints every router sits behind: plain HTTP and the TLS one. */
	#entrypoints(): string[] {
		return ["web", config.traefik.entrypoint];
	}

	/** Where the middleware file goes. */
	#middlewarePath(): string {
		const dir = config.traefik.dynamicConfigDir;
		if (!dir) {
			throw new Error(
				"Traefik's dynamic config directory isn't set (Settings → Networking), so the bouncer can't be added.",
			);
		}
		return join(dir, CROWDSEC_MIDDLEWARE_FILE);
	}

	/**
	 * Starts CrowdSec, writes the middleware, then recreates Traefik with the
	 * plugin, its access log (rotated) and the middleware on every
	 * entrypoint. Each step is a no-op when already in place.
	 *
	 * @throws When there's no Traefik container or dynamic config directory, or a step fails.
	 */
	async #start(): Promise<void> {
		const path = this.#middlewarePath();
		const traefik = await DockerService.findTraefikContainer();
		if (!traefik) {
			throw new Error("Traefik container not found.");
		}
		const { bouncerKey, machinePassword } = crowdsecSecrets(config.auth.secret);
		await DockerService.reconcileCrowdsec({
			bouncerKey,
			machinePassword,
			ownAddress: await DomainDnsService.publicIp(),
			traefikContainer: traefik.name,
		});
		await writeFile(path, crowdsecMiddlewareConfig(bouncerKey));
		await DockerService.applyTraefikFlags(
			crowdsecTraefikFlags(true, this.#entrypoints()),
			{},
			TRAEFIK_LOG_OPTIONS,
		);
	}

	/** Takes the middleware off Traefik first, then removes its file and the container. */
	async #stop(): Promise<void> {
		if (await DockerService.findTraefikContainer()) {
			await DockerService.applyTraefikFlags(
				crowdsecTraefikFlags(false, this.#entrypoints()),
			);
		}
		const dir = config.traefik.dynamicConfigDir;
		if (dir) {
			await rm(join(dir, CROWDSEC_MIDDLEWARE_FILE), { force: true });
		}
		await DockerService.reconcileCrowdsec(null);
	}

	/**
	 * Turns the built-in CrowdSec on or off and saves the choice. Turning it
	 * on undoes what it did when a step fails, so a half-applied bouncer
	 * never stays.
	 *
	 * @throws When it can't be turned on; nothing is saved then.
	 */
	async save(enabled: boolean, userId: string): Promise<void> {
		if (enabled) {
			try {
				await this.#start();
			} catch (err) {
				await this.#stop().catch((cleanup: unknown) => {
					logger.warn("Couldn't undo the half-started CrowdSec", cleanup);
				});
				throw err;
			}
		} else {
			await this.#stop();
		}
		await (await InstanceSettingsDTO.get()).updateCrowdsecBuiltin(enabled);
		logger.info(
			`Built-in CrowdSec turned ${enabled ? "on" : "off"}: user=${userId}`,
		);
	}

	/** Puts the built-in CrowdSec back in place when it's on, after a worker restart, Traefik being recreated from its compose file, or the public address changing. */
	async reassert(): Promise<void> {
		if ((await InstanceSettingsDTO.get()).crowdsec.builtin) {
			await this.#start();
		}
	}

	/** Whether the built-in CrowdSec's container runs. */
	async running(): Promise<boolean> {
		return await DockerService.crowdsecRunning().catch(() => false);
	}
}

export const CrowdsecBuiltinService = new CrowdsecBuiltinServiceClass();
