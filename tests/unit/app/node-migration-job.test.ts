import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import { restoreStubs, stub } from "../support/stub";

mock.module("$app/env", () => ({
	browser: false,
	building: false,
	dev: false,
}));

const { ServiceDTO } = await import("../../../src/lib/dto/service/dto");
const { DeploymentService } =
	await import("../../../src/lib/services/deploy.service");
const { DeploymentDTO } = await import("../../../src/lib/dto/deployment-dto");
const { QueueService } =
	await import("../../../src/lib/services/queue.service");
const { Logger } = await import("../../../src/lib/logger");
const { MOVED_DEPLOY_PRIORITY, nodeMigrationWorkerJob } =
	await import("../../../src/lib/services/queue/worker-jobs/node_migration");

type Job = Parameters<
	NonNullable<typeof nodeMigrationWorkerJob>["finalize"]
>[0];

const job = {
	payload: { serviceId: "svc-1", targetNodeId: "lab", userId: "u-1" },
} as unknown as Job;

let updates: Record<string, unknown>[] = [];
let queued: Record<string, unknown>[] = [];

beforeEach(() => {
	updates = [];
	queued = [];
	const svc = {
		id: "svc-1",
		name: "Web",
		toJSON: () => ({ environmentName: null, swarmPlacement: null }),
		update: async (patch: Record<string, unknown>) => {
			updates.push(patch);
		},
	};
	stub(ServiceDTO, "get", async () => svc);
	stub(DeploymentDTO, "create", async () => ({ id: "d-1" }));
	stub(Logger.prototype, "info", () => undefined);
	stub(QueueService, "enqueue", async (input: Record<string, unknown>) => {
		queued.push(input);
		return { id: "job-2", payload: input.payload };
	});
});

afterEach(() => {
	restoreStubs();
});

describe("nodeMigrationWorkerJob.finalize", () => {
	test("pins the service to the target and queues its deploy ahead of the queue", async () => {
		const result = await nodeMigrationWorkerJob?.finalize(
			job,
			{ mounts: 2 },
			null,
		);

		expect(updates[0]?.swarmPlacement).toMatchObject({
			constraints: ["homerun.node==lab"],
		});
		expect(MOVED_DEPLOY_PRIORITY).toBeGreaterThan(0);
		expect(queued).toHaveLength(1);
		expect(queued[0]).toMatchObject({
			lockKey: "service:svc-1",
			priority: MOVED_DEPLOY_PRIORITY,
			type: "deploy",
		});
		expect(result).toMatchObject({ deployJobId: "job-2", mounts: 2 });
	});

	test("an ordinary deploy keeps the default priority", async () => {
		await DeploymentService.enqueueDeploy({
			svc: (await ServiceDTO.get("svc-1"))!,
			userId: "u-1",
		});

		expect(queued[0]?.priority).toBeUndefined();
	});
});
