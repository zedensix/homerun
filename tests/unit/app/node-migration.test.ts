import { describe, expect, test } from "bun:test";

import {
	buildsOnlyOnManager,
	MIGRATION_NODE_LABEL,
	migrationMounts,
	migrationReadiness,
	pinnedNode,
	placementOnNode,
} from "#lib/node-migration/readiness.js";

const ready = {
	backedUpVolumes: [],
	buildCacheRegistryId: null,
	gitRepo: null,
	mounts: [],
	swarmServiceId: "swarm-1",
};

describe("migrationMounts", () => {
	test("copies named volumes and data paths once, never sockets or devices", () => {
		expect(
			migrationMounts([
				{ source: "app-data" },
				{ source: "/srv/files" },
				{ source: "app-data" },
				{ source: "/var/run/docker.sock" },
				{ source: "/run/dbus:" },
				{ source: "/dev/dri" },
				{ source: "/etc/localtime" },
				{ source: "/etc/timezone" },
				{ source: "/etc/myapp" },
				{ source: "/" },
				{ source: " " },
			]),
		).toEqual([
			{ kind: "volume", source: "app-data" },
			{ kind: "bind", source: "/srv/files" },
			{ kind: "bind", source: "/etc/myapp" },
		]);
	});
});

describe("migrationReadiness", () => {
	test("a swarm service with plain volumes can move", () => {
		expect(
			migrationReadiness({
				...ready,
				mounts: [{ disk: null, source: "app-data" }],
			}),
		).toEqual({ blockers: [], warnings: [] });
	});

	test("a container and a dedicated disk can't", () => {
		const { blockers } = migrationReadiness({
			...ready,
			mounts: [{ disk: "/mnt/fast", source: "db" }],
			swarmServiceId: null,
		});
		expect(blockers).toHaveLength(2);
	});

	test("a local build without a registry only goes where Homerun builds", () => {
		const local = { ...ready, gitRepo: "https://example.com/app.git" };
		const { blockers, warnings } = migrationReadiness(local);
		expect(blockers).toEqual([]);
		expect(warnings.join(" ")).toContain("build cache registry");
		expect(buildsOnlyOnManager(local)).toBe(true);
		expect(
			buildsOnlyOnManager({ ...local, buildCacheRegistryId: "registry-1" }),
		).toBe(false);
		expect(buildsOnlyOnManager(ready)).toBe(false);
	});

	test("a git service publishing to a registry can", () => {
		expect(
			migrationReadiness({
				...ready,
				buildCacheRegistryId: "registry-1",
				gitRepo: "https://example.com/app.git",
			}).blockers,
		).toEqual([]);
	});

	test("warns about paused backups and host interfaces it doesn't copy", () => {
		const { warnings } = migrationReadiness({
			...ready,
			backedUpVolumes: ["db"],
			mounts: [{ disk: null, source: "/var/run/docker.sock" }],
		});
		expect(warnings).toHaveLength(2);
		expect(warnings.join(" ")).toContain("/var/run/docker.sock");
		expect(warnings.join(" ")).toContain("Backups of db");
	});
});

describe("placementOnNode", () => {
	test("pins to the node, replacing an earlier pin and keeping other rules", () => {
		const moved = placementOnNode(
			{
				constraints: ["zone==eu", `${MIGRATION_NODE_LABEL}==old`],
				preferences: ["zone"],
				roles: ["manager"],
			},
			"new",
		);
		expect(moved).toEqual({
			constraints: ["zone==eu", `${MIGRATION_NODE_LABEL}==new`],
			preferences: ["zone"],
			roles: ["manager", "worker"],
		});
		expect(pinnedNode(moved)).toBe("new");
	});

	test("an unpinned placement has no node", () => {
		expect(pinnedNode(null)).toBeNull();
		expect(pinnedNode({ constraints: ["zone==eu"] })).toBeNull();
	});
});
