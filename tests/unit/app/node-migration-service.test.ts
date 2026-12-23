import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import { restoreStubs, stub } from "../support/stub";

mock.module("$app/env", () => ({
	browser: false,
	building: false,
	dev: false,
}));

const { JobDTO } = await import("../../../src/lib/dto/job-dto");
const { ServiceDependencyDTO } =
	await import("../../../src/lib/dto/service/dependency-dto");
const { ServiceDTO } = await import("../../../src/lib/dto/service/dto");
const { ServiceVolumeDTO } =
	await import("../../../src/lib/dto/service/volume-dto");
const { StorageVolumeDTO } =
	await import("../../../src/lib/dto/storage-volume-dto");
const { DockerService } =
	await import("../../../src/lib/services/docker.service");
const { QueueService } =
	await import("../../../src/lib/services/queue.service");
const { NodeMigrationService } =
	await import("../../../src/lib/services/node-migration.service");
const { nodeMigrationWorkerJob } =
	await import("../../../src/lib/services/queue/worker-jobs/node_migration");

type Svc = Parameters<typeof NodeMigrationService.plan>[0];
type Node = Parameters<typeof NodeMigrationService.enqueue>[1];
type Job = Parameters<NonNullable<typeof nodeMigrationWorkerJob>["prepare"]>[0];

interface Row {
	buildCacheRegistryId: string | null;
	containerId: string | null;
	envVars: Record<string, string>;
	gitRepo: string | null;
	id: string;
	name: string;
	replicas: number;
	slug: string;
	swarmPlacement: unknown;
	swarmServiceId: string | null;
}

function service(overrides: Partial<Row> = {}) {
	const row: Row = {
		buildCacheRegistryId: null,
		containerId: null,
		envVars: {},
		gitRepo: null,
		id: "svc-1",
		name: "Web",
		replicas: 1,
		slug: "web",
		swarmPlacement: null,
		swarmServiceId: "swarm-1",
		...overrides,
	};
	return { ...row, toJSON: () => row } as unknown as Svc & Row;
}

function node(id: string, overrides: Partial<Node> = {}): Node {
	return {
		hostname: `${id}.lan`,
		id,
		labels: {},
		leader: false,
		...overrides,
	} as Node;
}

function mount(source: string, volumeId = "vol-1", disk: string | null = null) {
	return {
		mount: { toJSON: () => ({ volumeId }) },
		volumeDisk: disk,
		volumeKind: "volume",
		volumeName: source,
		volumeSeedFrom: null,
		volumeSource: source,
	};
}

function job(row: Record<string, unknown>) {
	return { toJSON: () => row };
}

let nodes: Node[] = [];
let mounts: Record<string, ReturnType<typeof mount>[]> = {};
let taskNodes: Record<string, string[]> = {};
let localNodeId: string | null = "manager";
let labelled: { id: string; labels: Record<string, string> }[] = [];

beforeEach(() => {
	nodes = [
		node("manager", { leader: true }),
		node("lab", { labels: { zone: "home" } }),
	];
	mounts = {};
	taskNodes = {};
	localNodeId = "manager";
	labelled = [];
	stub(DockerService, "listSwarmNodes", async () => nodes);
	stub(DockerService, "localSwarmNodeId", async () => {
		if (!localNodeId) {
			throw new Error("not a swarm");
		}
		return localNodeId;
	});
	stub(DockerService, "swarmServiceNodeIds", async (swarmServiceId: string) => {
		const ids = taskNodes[swarmServiceId];
		if (!ids) {
			throw new Error("no such service");
		}
		return ids;
	});
	stub(
		DockerService,
		"setSwarmNodeLabels",
		async (id: string, labels: Record<string, string>) => {
			labelled.push({ id, labels });
		},
	);
	stub(
		ServiceVolumeDTO,
		"listForService",
		async (id: string) => mounts[id] ?? [],
	);
});

afterEach(() => {
	restoreStubs();
});

describe("NodeMigrationService.overview", () => {
	test("lists the deployed services with their nodes, data, links and last migration", async () => {
		const web = service({
			envVars: { DATABASE_URL: "postgres://db:5432/app" },
		});
		const db = service({
			containerId: "c-db",
			gitRepo: "https://git.example.com/db",
			id: "svc-2",
			name: "Database",
			slug: "db",
			swarmPlacement: { constraints: ["node.labels.homerun.node==lab"] },
			swarmServiceId: null,
		});
		const idle = service({ id: "svc-3", name: "Idle", swarmServiceId: null });
		const cache = service({
			id: "svc-4",
			name: "Cache",
			slug: "cache",
			swarmServiceId: "swarm-gone",
		});
		stub(ServiceDTO, "listWithStackNames", async () => [
			{ service: web, stackName: "app" },
			{ service: db, stackName: "app" },
			{ service: idle, stackName: null },
			{ service: cache, stackName: null },
		]);
		stub(StorageVolumeDTO, "list", async () => [
			{ id: "vol-1", toJSON: () => ({ backupEnabled: true }) },
			{ id: "vol-2", toJSON: () => ({ backupEnabled: false }) },
		]);
		stub(
			ServiceDependencyDTO,
			"map",
			async () => new Map([["svc-4", ["svc-1"]]]),
		);
		const finishedAt = new Date("2026-12-01T10:00:00Z");
		stub(JobDTO, "listActive", async () => [
			job({
				error: null,
				finishedAt: null,
				id: "job-active",
				payload: { targetNodeId: "lab" },
				serviceId: "svc-1",
				status: "running",
			}),
		]);
		stub(JobDTO, "listRecent", async () => [
			{
				job: job({
					error: "copy failed",
					finishedAt,
					id: "job-old",
					payload: null,
					serviceId: "svc-1",
					status: "failed",
				}),
			},
			{
				job: job({
					error: "copy failed",
					finishedAt,
					id: "job-db",
					payload: null,
					serviceId: "svc-2",
					status: "failed",
				}),
			},
			{ job: job({ id: "job-orphan", serviceId: null }) },
		]);
		mounts["svc-1"] = [
			mount("web-data", "vol-1"),
			mount("/var/run/docker.sock"),
		];
		taskNodes["swarm-1"] = ["manager"];

		const overview = await NodeMigrationService.overview();

		expect(overview.localNodeId).toBe("manager");
		expect(overview.nodes).toBe(nodes);
		expect(overview.services.map((row) => row.name)).toEqual([
			"Database",
			"Web",
			"Cache",
		]);
		const [dbRow, webRow, cacheRow] = overview.services;
		expect(webRow).toMatchObject({
			dependedOnBy: [{ id: "svc-4", name: "Cache" }],
			dependsOn: [{ id: "svc-2", name: "Database" }],
			lastJob: {
				error: null,
				finishedAt: null,
				id: "job-active",
				status: "running",
				targetNodeId: "lab",
			},
			mounts: [{ kind: "volume", source: "web-data" }],
			nodeIds: ["manager"],
			onlyToNodeId: null,
			pinnedNodeId: null,
			slug: "web",
			stackName: "app",
		});
		expect(webRow?.warnings.join(" ")).toContain("Backups of web-data");
		expect(dbRow).toMatchObject({
			dependedOnBy: [{ id: "svc-1", name: "Web" }],
			lastJob: {
				error: "copy failed",
				finishedAt: finishedAt.toISOString(),
				targetNodeId: null,
			},
			nodeIds: [],
			onlyToNodeId: "manager",
			pinnedNodeId: "lab",
		});
		expect(dbRow?.blockers).toHaveLength(1);
		expect(cacheRow).toMatchObject({ lastJob: null, nodeIds: [] });
	});

	test("falls back to the leader, and to no nodes off a swarm", async () => {
		localNodeId = null;
		stub(ServiceDTO, "listWithStackNames", async () => []);
		stub(StorageVolumeDTO, "list", async () => []);
		stub(ServiceDependencyDTO, "map", async () => new Map());
		stub(JobDTO, "listActive", async () => []);
		stub(JobDTO, "listRecent", async () => []);
		expect((await NodeMigrationService.overview()).localNodeId).toBe("manager");

		stub(DockerService, "listSwarmNodes", async () => {
			throw new Error("not a manager");
		});
		expect(await NodeMigrationService.overview()).toEqual({
			localNodeId: null,
			nodes: [],
			services: [],
		});
	});
});

describe("NodeMigrationService.enqueueMany", () => {
	test("queues one deduped, service-locked job per service", async () => {
		const queued: Record<string, unknown>[] = [];
		stub(ServiceDTO, "get", async (id: string) =>
			service({ id, name: id.toUpperCase() }),
		);
		stub(QueueService, "enqueue", async (input: Record<string, unknown>) => {
			queued.push(input);
			return { id: `job-${queued.length}` };
		});
		const result = await NodeMigrationService.enqueueMany(
			["a", "b"],
			node("lab"),
			"u-1",
		);
		expect(result).toEqual({
			jobs: [
				{ jobId: "job-1", serviceId: "a" },
				{ jobId: "job-2", serviceId: "b" },
			],
			missing: [],
		});
		expect(queued[0]).toEqual({
			dedupeKey: "node_migration:a",
			lockKey: "service:a",
			maxAttempts: 1,
			payload: { serviceId: "a", targetNodeId: "lab", userId: "u-1" },
			serviceId: "a",
			title: "Move A to lab.lan",
			type: "node_migration",
			userId: "u-1",
		});
	});

	test("queues nothing when an id matches no service", async () => {
		let enqueued = 0;
		stub(ServiceDTO, "get", async (id: string) =>
			id === "gone" ? null : service({ id }),
		);
		stub(QueueService, "enqueue", async () => {
			enqueued += 1;
			return { id: "job" };
		});
		expect(
			await NodeMigrationService.enqueueMany(["a", "gone"], node("lab"), "u"),
		).toEqual({ jobs: [], missing: ["gone"] });
		expect(enqueued).toBe(0);
	});
});

describe("NodeMigrationService.node", () => {
	test("finds a swarm node by id, throws for an unknown one", async () => {
		expect((await NodeMigrationService.node("lab")).hostname).toBe("lab.lan");
		await expect(NodeMigrationService.node("nope")).rejects.toThrow(
			"No swarm node nope.",
		);
	});
});

describe("NodeMigrationService.plan", () => {
	test("copies the service's data from where it runs and labels both nodes", async () => {
		taskNodes["swarm-1"] = ["manager"];
		mounts["svc-1"] = [mount("web-data"), mount("/srv/web"), mount("/dev/dri")];
		nodes[0] = node("manager", {
			labels: { "homerun.node": "manager" },
			leader: true,
		});

		const plan = await NodeMigrationService.plan(service(), "lab");

		expect(plan).toEqual({
			mounts: [
				{ kind: "volume", labels: {}, source: "web-data" },
				{ kind: "bind", labels: {}, source: "/srv/web" },
			],
			sourceNodeId: "manager",
			target: nodes[1] as Node,
		});
		expect(labelled).toEqual([
			{ id: "lab", labels: { "homerun.node": "lab", zone: "home" } },
		]);
	});

	test("takes a stopped service's data from its pin, else from this manager", async () => {
		taskNodes["swarm-1"] = [];
		const pinned = service({
			swarmPlacement: { constraints: ["node.labels.homerun.node==lab"] },
		});
		expect(
			(await NodeMigrationService.plan(pinned, "manager")).sourceNodeId,
		).toBe("lab");
		expect(
			(await NodeMigrationService.plan(service(), "lab")).sourceNodeId,
		).toBe("manager");
	});

	test("refuses what can't move", async () => {
		taskNodes["swarm-1"] = ["lab"];
		await expect(
			NodeMigrationService.plan(service({ swarmServiceId: null }), "lab"),
		).rejects.toThrow("Web isn't running as a swarm service.");
		await expect(NodeMigrationService.plan(service(), "lab")).rejects.toThrow(
			"Web already runs on lab.lan.",
		);
		taskNodes["swarm-1"] = ["manager"];
		await expect(
			NodeMigrationService.plan(
				service({ gitRepo: "https://git.example.com/web" }),
				"lab",
			),
		).rejects.toThrow("can only move to the node Homerun runs on");
		mounts["svc-1"] = [mount("fast", "vol-1", "/dev/nvme1n1")];
		await expect(NodeMigrationService.plan(service(), "lab")).rejects.toThrow(
			"lives on a dedicated disk",
		);
		expect(labelled).toEqual([]);
	});
});

describe("nodeMigrationWorkerJob.prepare", () => {
	const queuedJob = {
		payload: { serviceId: "svc-1", targetNodeId: "lab", userId: "u-1" },
	} as unknown as Job;

	test("hands the worker the plan, the swarm network and a one-off secret", async () => {
		taskNodes["swarm-1"] = ["manager"];
		mounts["svc-1"] = [mount("web-data")];
		stub(ServiceDTO, "get", async () => service({ replicas: 2 }));
		const first = await nodeMigrationWorkerJob?.prepare(queuedJob);
		const second = await nodeMigrationWorkerJob?.prepare(queuedJob);
		expect(first).toMatchObject({
			image: "alpine:3",
			mounts: [{ kind: "volume", labels: {}, source: "web-data" }],
			network: expect.stringMatching(/-swarm$/),
			replicas: 2,
			serviceName: "Web",
			sourceNodeId: "manager",
			swarmServiceId: "swarm-1",
			targetNodeId: "lab",
		});
		expect(first?.secret).toMatch(/^[0-9a-f]{48}$/);
		expect(second?.secret).not.toBe(first?.secret);
	});

	test("fails when the service was deleted, and finalize rethrows the worker's error", async () => {
		stub(ServiceDTO, "get", async () => null);
		await expect(nodeMigrationWorkerJob?.prepare(queuedJob)).rejects.toThrow(
			"The service was deleted before its migration ran.",
		);
		await expect(
			nodeMigrationWorkerJob?.finalize(queuedJob, null, "rsync died"),
		).rejects.toThrow("rsync died");
	});
});
