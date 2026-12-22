import { describe, expect, mock, test } from "bun:test";

mock.module("$app/env", () => ({
	browser: false,
	building: false,
	dev: false,
}));

const {
	CROWDSEC_IMAGE,
	CROWDSEC_IMAGE_TAG,
	crowdsecAcquisition,
	crowdsecEntrypoint,
	crowdsecEnv,
	crowdsecMatches,
	crowdsecMiddlewareConfig,
	crowdsecSecrets,
	crowdsecTraefikFlags,
	crowdsecWhitelist,
} = await import("../../../src/lib/services/docker/crowdsec/container");
const { applyFlags, withLogOptions } =
	await import("../../../src/lib/services/docker/core-services");

const state = {
	bouncerKey: "bouncer-key",
	machinePassword: "machine-password",
	ownAddress: "203.0.113.7",
	traefikContainer: "homerun-traefik-1",
};

describe("built-in CrowdSec container", () => {
	test("derives stable, distinct secrets from the auth secret", () => {
		const one = crowdsecSecrets("secret-a");
		expect(crowdsecSecrets("secret-a")).toEqual(one);
		expect(one.bouncerKey).not.toBe(one.machinePassword);
		expect(crowdsecSecrets("secret-b").bouncerKey).not.toBe(one.bouncerKey);
		expect(one.bouncerKey).toHaveLength(48);
	});

	test("registers the bouncer and Homerun's machine, and reads Traefik's container", () => {
		const env = crowdsecEnv(state);
		expect(env).toContain("BOUNCER_KEY_traefik=bouncer-key");
		expect(env).toContain("AGENT_USERNAME=homerun");
		expect(env).toContain("AGENT_PASSWORD=machine-password");
		expect(env).toContain("COLLECTIONS=crowdsecurity/traefik");
		expect(crowdsecAcquisition("homerun-traefik-1")).toBe(
			"source: docker\ncontainer_name:\n  - homerun-traefik-1\nlabels:\n  type: traefik\n",
		);
		expect(crowdsecEntrypoint()[2]).toContain(
			"printf '%s' \"$HOMERUN_CROWDSEC_ACQUISITION\" > /etc/crowdsec/acquis.d/homerun-traefik.yaml && ",
		);
		expect(crowdsecEntrypoint()[2]).toEndWith(
			"else rm -f /etc/crowdsec/parsers/s02-enrich/homerun-whitelist.yaml; fi && exec /bin/bash /docker_start.sh",
		);
	});

	test("whitelists the server's own public address, and recreates the container when it moves", () => {
		expect(crowdsecWhitelist("203.0.113.7")).toBe(
			"name: homerun/own-address\ndescription: This server's own public address\nwhitelist:\n  reason: this server's own public address\n  ip:\n    - \"203.0.113.7\"\n",
		);
		expect(crowdsecWhitelist(null)).toBe("");
		expect(crowdsecEnv({ ...state, ownAddress: null })).toContain(
			"HOMERUN_CROWDSEC_WHITELIST=",
		);
		const image = `${CROWDSEC_IMAGE}:${CROWDSEC_IMAGE_TAG}`;
		expect(
			crowdsecMatches(image, crowdsecEnv(state), {
				...state,
				ownAddress: "203.0.113.8",
			}),
		).toBe(false);
	});

	test("a container matches only with the pinned image and the same environment", () => {
		const image = `${CROWDSEC_IMAGE}:${CROWDSEC_IMAGE_TAG}`;
		const env = [...crowdsecEnv(state), "PATH=/usr/bin"];
		expect(crowdsecMatches(image, env, state)).toBe(true);
		expect(crowdsecMatches(`${CROWDSEC_IMAGE}:v1.0.0`, env, state)).toBe(false);
		expect(
			crowdsecMatches(image, env, { ...state, traefikContainer: "traefik" }),
		).toBe(false);
	});

	test("the middleware streams decisions, fails open and trusts private addresses", () => {
		const middleware = JSON.parse(crowdsecMiddlewareConfig("bouncer-key")).http
			.middlewares["homerun-crowdsec"].plugin.crowdsec;
		expect(middleware).toMatchObject({
			crowdsecLapiHost: "homerun-crowdsec:8080",
			crowdsecLapiKey: "bouncer-key",
			crowdsecMode: "stream",
			streamStartupBlock: false,
			updateMaxFailure: -1,
		});
		expect(middleware.clientTrustedIPs).toContain("192.168.0.0/16");
	});

	test("puts the bouncer on every entrypoint once, and takes it all off again", () => {
		const cmd = ["--entrypoints.web.address=:80", "--providers.docker=true"];
		const on = applyFlags(
			cmd,
			crowdsecTraefikFlags(true, ["web", "websecure", "web"]),
		);
		expect(on).toContain(
			"--entrypoints.web.http.middlewares=homerun-crowdsec@file",
		);
		expect(on).toContain(
			"--entrypoints.websecure.http.middlewares=homerun-crowdsec@file",
		);
		expect(on).toContain("--accesslog=true");
		expect(
			applyFlags(on, crowdsecTraefikFlags(true, ["web", "websecure"])),
		).toEqual(on);
		expect(
			applyFlags(on, crowdsecTraefikFlags(false, ["web", "websecure"])),
		).toEqual(cmd);
	});

	test("caps the json-file log, and leaves another driver alone", () => {
		const options = { "max-file": "5", "max-size": "20m" };
		expect(
			withLogOptions(
				{ LogConfig: { Config: {}, Type: "json-file" }, Privileged: false },
				options,
			),
		).toEqual({
			LogConfig: { Config: options, Type: "json-file" },
			Privileged: false,
		});
		const journald = { LogConfig: { Config: {}, Type: "journald" } };
		expect(withLogOptions(journald, options)).toBe(journald);
		expect(withLogOptions(journald, undefined)).toBe(journald);
	});
});
