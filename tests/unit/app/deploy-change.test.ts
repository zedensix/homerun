import { describe, expect, test } from "bun:test";

import { changeDetail, changeLine, runsLabel } from "#lib/deploy/change.js";

const change = {
	environment: "production",
	gitCommit: null,
	gitMessage: null,
	gitRef: null,
	imageRef: null,
	trigger: null,
};

describe("runsLabel", () => {
	test("drops the registry and owner of an image", () => {
		expect(runsLabel("ghcr.io/acme/api:1.2")).toBe("api:1.2");
	});

	test("says a build comes from Git", () => {
		expect(runsLabel("homerun-build-blog:abc")).toBe("Built from Git");
		expect(runsLabel("registry.example.com/homerun-build-blog:abc")).toBe(
			"Built from Git",
		);
	});
});

describe("changeLine", () => {
	test("prefers the commit message, then the commit, then the image", () => {
		const git = { ...change, gitCommit: "abcdef123456" };
		expect(changeLine({ ...git, gitMessage: "Fix it" })).toBe("Fix it");
		expect(changeLine(git)).toBe("Commit abcdef1");
		expect(changeLine({ ...change, imageRef: "acme/web:2" })).toBe("web:2");
	});
});

describe("changeDetail", () => {
	test("gives the branch and commit", () => {
		expect(
			changeDetail({
				...change,
				gitCommit: "abcdef123456",
				gitMessage: "Fix it",
				gitRef: "main",
			}),
		).toBe("main, abcdef1");
	});
});
