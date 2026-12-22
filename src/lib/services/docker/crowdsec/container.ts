import { createHmac } from "node:crypto";

import { MIRROR_LABEL } from "../image-scan/refs.ts";

export const CROWDSEC_CONTAINER_NAME = "homerun-crowdsec";
export const CROWDSEC_IMAGE = "crowdsecurity/crowdsec";
export const CROWDSEC_IMAGE_TAG = "v1.8.3";
export const CROWDSEC_LAPI_URL = `http://${CROWDSEC_CONTAINER_NAME}:8080`;
export const CROWDSEC_MACHINE_ID = "homerun";
export const CROWDSEC_DATA_VOLUME = "homerun-crowdsec-data";
export const CROWDSEC_CONFIG_VOLUME = "homerun-crowdsec-config";
export const CROWDSEC_PLUGIN_MODULE =
	"github.com/maxlerebourg/crowdsec-bouncer-traefik-plugin";
export const CROWDSEC_PLUGIN_VERSION = "v1.8.5";
export const CROWDSEC_MIDDLEWARE = "homerun-crowdsec";
export const CROWDSEC_MIDDLEWARE_FILE = "homerun-crowdsec.yml";

/** Docker log rotation put on Traefik while its access log feeds CrowdSec, so the log can't fill the disk. */
export const TRAEFIK_LOG_OPTIONS = { "max-file": "5", "max-size": "20m" };

const BOUNCER_NAME = "traefik";
const ACQUISITION_FILE = "/etc/crowdsec/acquis.d/homerun-traefik.yaml";
const ACQUISITION_ENV = "HOMERUN_CROWDSEC_ACQUISITION";
const WHITELIST_FILE =
	"/etc/crowdsec/parsers/s02-enrich/homerun-whitelist.yaml";
const WHITELIST_ENV = "HOMERUN_CROWDSEC_WHITELIST";

/** Never blocked, and trusted to forward a client's address (a tunnel like Newt reaches Traefik from one of them). */
const PRIVATE_RANGES = [
	"10.0.0.0/8",
	"127.0.0.0/8",
	"172.16.0.0/12",
	"192.168.0.0/16",
	"::1/128",
	"fc00::/7",
];

/** What the built-in CrowdSec runs with. */
export interface CrowdsecDesiredState {
	/** The key Traefik's bouncer plugin presents to the Local API. */
	bouncerKey: string;
	/** The password of the machine Homerun pushes its own bans as. */
	machinePassword: string;
	/** This server's public address, never banned: its own requests to its hostnames come back from it. */
	ownAddress: string | null;
	/** The Traefik container whose access log CrowdSec reads. */
	traefikContainer: string;
}

/** The bouncer key and machine password, derived from the instance's auth secret so they never need storing. */
export function crowdsecSecrets(authSecret: string): {
	bouncerKey: string;
	machinePassword: string;
} {
	const derive = (purpose: string) =>
		createHmac("sha256", authSecret).update(purpose).digest("hex").slice(0, 48);
	return {
		bouncerKey: derive("homerun-crowdsec-bouncer"),
		machinePassword: derive("homerun-crowdsec-machine"),
	};
}

/** CrowdSec's acquisition: Traefik's access log, read from its container's output. */
export function crowdsecAcquisition(traefikContainer: string): string {
	return [
		"source: docker",
		"container_name:",
		`  - ${traefikContainer}`,
		"labels:",
		"  type: traefik",
		"",
	].join("\n");
}

/** A whitelist parser keeping `address` out of every scenario, empty when there's none. */
export function crowdsecWhitelist(address: string | null): string {
	if (!address) {
		return "";
	}
	return [
		"name: homerun/own-address",
		"description: This server's own public address",
		"whitelist:",
		"  reason: this server's own public address",
		"  ip:",
		`    - "${address}"`,
		"",
	].join("\n");
}

/**
 * The container's environment: the Traefik collection, the bouncer and the
 * machine registered at start, and the acquisition file the entrypoint
 * writes before handing over to the image's own start script.
 */
export function crowdsecEnv(state: CrowdsecDesiredState): string[] {
	return [
		"COLLECTIONS=crowdsecurity/traefik",
		`BOUNCER_KEY_${BOUNCER_NAME}=${state.bouncerKey}`,
		`AGENT_USERNAME=${CROWDSEC_MACHINE_ID}`,
		`AGENT_PASSWORD=${state.machinePassword}`,
		`${ACQUISITION_ENV}=${crowdsecAcquisition(state.traefikContainer)}`,
		`${WHITELIST_ENV}=${crowdsecWhitelist(state.ownAddress)}`,
	];
}

/** Writes the acquisition file and the whitelist (or takes it away when there's no address), then runs the image's own entrypoint. */
export function crowdsecEntrypoint(): string[] {
	const dir = (file: string) => file.slice(0, file.lastIndexOf("/"));
	return [
		"/bin/sh",
		"-c",
		[
			`mkdir -p ${dir(ACQUISITION_FILE)} ${dir(WHITELIST_FILE)}`,
			`printf '%s' "$${ACQUISITION_ENV}" > ${ACQUISITION_FILE}`,
			`if [ -n "$${WHITELIST_ENV}" ]; then printf '%s' "$${WHITELIST_ENV}" > ${WHITELIST_FILE}; else rm -f ${WHITELIST_FILE}; fi`,
			"exec /bin/bash /docker_start.sh",
		].join(" && "),
	];
}

/** The container's labels: only its infra marker. */
export function crowdsecLabels(): Record<string, string> {
	return { [MIRROR_LABEL]: "crowdsec" };
}

/** Whether a container already runs the pinned image with `state`'s environment, so it can be left alone. */
export function crowdsecMatches(
	image: string | undefined,
	env: string[],
	state: CrowdsecDesiredState,
): boolean {
	return (
		image === `${CROWDSEC_IMAGE}:${CROWDSEC_IMAGE_TAG}` &&
		crowdsecEnv(state).every((entry) => env.includes(entry))
	);
}

/**
 * Traefik's dynamic configuration for the bouncer middleware: stream mode
 * (banned addresses fetched every minute, every other request answered from
 * memory), letting traffic through while the Local API is unreachable, and
 * never blocking a private address.
 */
export function crowdsecMiddlewareConfig(bouncerKey: string): string {
	return JSON.stringify(
		{
			http: {
				middlewares: {
					[CROWDSEC_MIDDLEWARE]: {
						plugin: {
							crowdsec: {
								clientTrustedIPs: PRIVATE_RANGES,
								crowdsecLapiHost: CROWDSEC_LAPI_URL.replace("http://", ""),
								crowdsecLapiKey: bouncerKey,
								crowdsecLapiScheme: "http",
								crowdsecMode: "stream",
								enabled: true,
								forwardedHeadersTrustedIPs: PRIVATE_RANGES,
								streamStartupBlock: false,
								updateMaxFailure: -1,
							},
						},
					},
				},
			},
		},
		null,
		2,
	);
}

/**
 * The Traefik flags the bouncer needs, or their removal: the plugin, the
 * access log CrowdSec reads, and the middleware on every one of
 * `entrypoints`, so every router behind them goes through it.
 */
export function crowdsecTraefikFlags(
	enabled: boolean,
	entrypoints: string[],
): Record<string, string | null> {
	const on = (value: string) => (enabled ? value : null);
	return {
		accesslog: on("true"),
		"experimental.plugins.crowdsec.modulename": on(CROWDSEC_PLUGIN_MODULE),
		"experimental.plugins.crowdsec.version": on(CROWDSEC_PLUGIN_VERSION),
		...Object.fromEntries(
			[...new Set(entrypoints)].map((entrypoint) => [
				`entrypoints.${entrypoint}.http.middlewares`,
				on(`${CROWDSEC_MIDDLEWARE}@file`),
			]),
		),
	};
}
