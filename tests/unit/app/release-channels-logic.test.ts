import { describe, expect, test } from "bun:test";

import {
	canarySlug,
	deployEnvironment,
	deploymentEnvironments,
	environmentLabel,
	environmentNameProblem,
	matchesTagPattern,
	normalizeEnvironmentName,
	tagPatternProblem,
} from "../../../src/lib/deploy/release-channels";

describe("release channels", () => {
	test("a service's environment: canary, preview, its own name, else production", () => {
		const row = {
			channelCanary: false,
			environmentName: null,
			previewParentId: null,
		};
		expect(deployEnvironment({ ...row, channelCanary: true })).toBe("canary");
		expect(deployEnvironment({ ...row, previewParentId: "p" })).toBe("preview");
		expect(deployEnvironment(row)).toBe("production");
		expect(deployEnvironment({ ...row, environmentName: "staging" })).toBe(
			"staging",
		);
		expect(
			deployEnvironment({
				...row,
				channelCanary: true,
				environmentName: "staging",
			}),
		).toBe("canary");
	});

	test("a custom environment name is a short slug, not a reserved one", () => {
		expect(environmentNameProblem("")).toBeNull();
		expect(environmentNameProblem("production")).toBeNull();
		expect(environmentNameProblem("eu-prod")).toBeNull();
		expect(environmentNameProblem("canary")).toContain("reserved");
		expect(environmentNameProblem("preview")).toContain("reserved");
		expect(environmentNameProblem("EU prod")).toContain("lowercase");
		expect(environmentNameProblem("-staging")).toContain("lowercase");
		expect(environmentNameProblem("a".repeat(33))).toContain("lowercase");
		expect(normalizeEnvironmentName("  Staging ")).toBe("staging");
		expect(normalizeEnvironmentName("production")).toBeNull();
		expect(normalizeEnvironmentName(null)).toBeNull();
	});

	test("the environment filter lists the built-in three, then custom names in use", () => {
		expect(
			deploymentEnvironments(["staging", "production", "eu-prod"]),
		).toEqual(["production", "canary", "preview", "eu-prod", "staging"]);
	});

	test("known environments get a label, custom ones read as is", () => {
		expect(environmentLabel("canary")).toBe("Canary");
		expect(environmentLabel("production")).toBe("Production");
		expect(environmentLabel("staging")).toBe("staging");
	});

	test("tag globs: * any run, ? one character, the rest literal", () => {
		expect(matchesTagPattern("v*", "v1.2.3")).toBe(true);
		expect(matchesTagPattern("v*", "release-1")).toBe(false);
		expect(matchesTagPattern("release/*", "release/2026/09")).toBe(true);
		expect(matchesTagPattern("v?.0", "v2.0")).toBe(true);
		expect(matchesTagPattern("v?.0", "v10.0")).toBe(false);
		expect(matchesTagPattern("v1.0", "v1x0")).toBe(false);
		expect(matchesTagPattern("(v)+", "(v)+")).toBe(true);
	});

	test("the canary slug stays one DNS label", () => {
		expect(canarySlug("web")).toBe("web-canary");
		const long = canarySlug(`${"a".repeat(55)}---${"b".repeat(10)}`);
		expect(long.length).toBeLessThanOrEqual(63);
		expect(long.endsWith("-canary")).toBe(true);
		expect(long).not.toContain("--canary");
	});

	test("a tag pattern must be non-blank and without spaces", () => {
		expect(tagPatternProblem("v*")).toBeNull();
		expect(tagPatternProblem("  ")).toContain("Enter a tag pattern");
		expect(tagPatternProblem("v *")).toContain("spaces");
	});
});
