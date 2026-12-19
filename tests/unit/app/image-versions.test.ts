import { describe, expect, test } from "bun:test";

import {
	isPinnableTag,
	isValidTag,
	newerVersionTag,
	parseVersionTag,
	sanitizeTag,
	sortTagsForPicker,
	suggestLocalTag,
	tagFamilies,
	tagFamily,
	tagsMatchingDigest,
} from "../../../src/lib/image/versions";

describe("parseVersionTag", () => {
	test("reads numbers, suffix and prerelease-ness", () => {
		expect(parseVersionTag("1.24.3")).toMatchObject({
			numbers: [1, 24, 3],
			prerelease: false,
			suffix: null,
		});
		expect(parseVersionTag("v2.1-rootless")).toMatchObject({
			numbers: [2, 1],
			prerelease: false,
			suffix: "rootless",
		});
		expect(parseVersionTag("1.25.0-dev-123-gabc")).toMatchObject({
			numbers: [1, 25, 0],
			prerelease: true,
		});
	});

	test("treats floating tags as no version", () => {
		expect(parseVersionTag("latest")).toBeNull();
		expect(parseVersionTag("nightly")).toBeNull();
		expect(parseVersionTag("sha-abc123")).toBeNull();
	});
});

describe("newerVersionTag", () => {
	const gitea = [
		"latest",
		"nightly",
		"1",
		"1.24",
		"1.24.3",
		"1.24.3-rootless",
		"1.24.4",
		"1.25-nightly",
		"1.25.0-rc1",
	];

	test("stays within the update scope", () => {
		const postgres = ["17.2", "17.6", "18.0", "18.1"];
		expect(newerVersionTag("17.2", postgres)).toBe("18.1");
		expect(newerVersionTag("17.2", postgres, "major")).toBe("18.1");
		expect(newerVersionTag("17.2", postgres, "minor")).toBe("17.6");
		expect(newerVersionTag("17.6", postgres, "minor")).toBeNull();
		const app = ["1.4.2", "1.4.9", "1.5.0", "2.0.0"];
		expect(newerVersionTag("1.4.2", app, "minor")).toBe("1.5.0");
		expect(newerVersionTag("1.4.2", app, "patch")).toBe("1.4.9");
	});

	test("finds the newest stable release on the same track", () => {
		expect(newerVersionTag("1.24.3", gitea)).toBe("1.24.4");
		expect(
			newerVersionTag("1.24.3-rootless", [...gitea, "1.24.5-rootless"]),
		).toBe("1.24.5-rootless");
	});

	test("keeps a nightly-based pin waiting for its release, ignoring release candidates", () => {
		expect(newerVersionTag("1.25.0-dev-123", gitea)).toBeNull();
		expect(
			newerVersionTag("1.25.0-dev-123", [...gitea, "1.25", "1.25.0"]),
		).toBe("1.25.0");
	});

	test("never drops precision or follows a floating tag", () => {
		expect(newerVersionTag("1.24.4", gitea)).toBeNull();
		expect(newerVersionTag("latest", gitea)).toBeNull();
	});
});

describe("tagsMatchingDigest", () => {
	test("lists the most specific stable version first and skips the current tag", () => {
		const tags = [
			{ digest: "sha256:a", name: "latest" },
			{ digest: "sha256:a", name: "1" },
			{ digest: "sha256:a", name: "1.24" },
			{ digest: "sha256:a", name: "1.24.4" },
			{ digest: "sha256:b", name: "1.24.3" },
			{ digest: "sha256:a", name: "1.24-nightly" },
		];
		expect(tagsMatchingDigest(tags, "sha256:a", "latest")).toEqual([
			"1.24.4",
			"1.24",
			"1",
			"1.24-nightly",
		]);
	});
});

describe("local tags", () => {
	test("sanitizes free text into a valid tag", () => {
		expect(sanitizeTag(" 1.25.0+dev 12 ")).toBe("1.25.0-dev-12");
		expect(isValidTag("1.25.0-dev")).toBe(true);
		expect(isValidTag("bad tag")).toBe(false);
		expect(isValidTag("")).toBe(false);
	});

	test("suggests the version label, else the tag stamped with today", () => {
		expect(suggestLocalTag("nightly", "1.25.0+dev-12-gabc")).toBe(
			"1.25.0-dev-12-gabc",
		);
		expect(
			suggestLocalTag("nightly", null, new Date("2026-10-12T10:00:00Z")),
		).toBe("nightly-20261012");
	});
});

describe("isPinnableTag", () => {
	test("only a stable version actually pins", () => {
		expect(isPinnableTag("1.24.4")).toBe(true);
		expect(isPinnableTag("1.24.4-rootless")).toBe(true);
		expect(isPinnableTag("nightly")).toBe(false);
		expect(isPinnableTag("main-nightly")).toBe(false);
		expect(isPinnableTag("1.25-nightly")).toBe(false);
	});
});

describe("sortTagsForPicker", () => {
	test("puts floating tags first, then versions newest first", () => {
		expect(
			sortTagsForPicker(["1.2", "latest", "1.10", "1.10-rc1", "alpine", "2.0"]),
		).toEqual(["latest", "alpine", "2.0", "1.10", "1.10-rc1", "1.2"]);
	});
});

describe("tagFamily", () => {
	test("groups tags by what they are", () => {
		expect(tagFamily("18.6")).toBe("Releases");
		expect(tagFamily("v1.24.3")).toBe("Releases");
		expect(tagFamily("1.25-nightly")).toBe("Prereleases");
		expect(tagFamily("1.25.0-rc1")).toBe("Prereleases");
		expect(tagFamily("18.6-alpine3.22")).toBe("*-alpine*");
		expect(tagFamily("1.24.3-rootless")).toBe("*-rootless");
		expect(tagFamily("pr-123")).toBe("pr-*");
		expect(tagFamily("sha-4f2a9c1")).toBe("sha-*");
		expect(tagFamily("canary-42")).toBe("canary-*");
		expect(tagFamily("latest")).toBe("Named");
		expect(tagFamily("alpine")).toBe("Named");
	});

	test("counts each family, biggest first", () => {
		expect(
			tagFamilies(["pr-1", "pr-2", "pr-3", "1.0", "1.1", "latest"]),
		).toEqual([
			{ count: 3, family: "pr-*" },
			{ count: 2, family: "Releases" },
			{ count: 1, family: "Named" },
		]);
	});
});
