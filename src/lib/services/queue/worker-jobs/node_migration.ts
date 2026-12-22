import { randomBytes } from "node:crypto";

import type { JobDTO } from "#lib/dto/job-dto.js";
import { ServiceDTO } from "#lib/dto/service/dto.js";
import { placementOnNode } from "#lib/node-migration/readiness.js";

import { DeploymentService } from "../../deploy.service.ts";
import { swarmNetworkName } from "../../docker/swarm/index.ts";
import { NodeMigrationService } from "../../node-migration.service.ts";
import { nodeMigrationJobPayload } from "../payloads.ts";
import type { WorkerJob } from "./types.ts";

const COPY_IMAGE = "alpine:3";

/** Above every ordinary job's 0: the moved service stays stopped until this deploy runs, so it goes ahead of the queue. */
export const MOVED_DEPLOY_PRIORITY = 1;

/** The job's service, re-read at each stage. @throws When it was deleted since the job was queued. */
async function serviceOf(job: JobDTO): Promise<ServiceDTO> {
	const { serviceId } = nodeMigrationJobPayload.parse(job.payload);
	const svc = await ServiceDTO.get(serviceId);
	if (!svc) {
		throw new Error("The service was deleted before its migration ran.");
	}
	return svc;
}

export const nodeMigrationWorkerJob: WorkerJob | null = {
	async finalize(job, result, error) {
		if (error) {
			throw new Error(error);
		}
		const { targetNodeId, userId } = nodeMigrationJobPayload.parse(job.payload);
		const svc = await serviceOf(job);
		await svc.update({
			swarmPlacement: placementOnNode(
				svc.toJSON().swarmPlacement,
				targetNodeId,
			),
		});
		const { deploymentId, jobId } = await DeploymentService.enqueueDeploy({
			note: "Moved to another swarm node",
			priority: MOVED_DEPLOY_PRIORITY,
			svc,
			userId,
		});
		return { deploymentId, deployJobId: jobId, mounts: result?.mounts ?? 0 };
	},
	async prepare(job) {
		const { targetNodeId } = nodeMigrationJobPayload.parse(job.payload);
		const svc = await serviceOf(job);
		const row = svc.toJSON();
		const plan = await NodeMigrationService.plan(svc, targetNodeId);
		return {
			image: COPY_IMAGE,
			mounts: plan.mounts,
			network: swarmNetworkName(),
			replicas: row.replicas,
			secret: randomBytes(24).toString("hex"),
			serviceName: row.name,
			sourceNodeId: plan.sourceNodeId,
			swarmServiceId: row.swarmServiceId,
			targetNodeId,
		};
	},
};
