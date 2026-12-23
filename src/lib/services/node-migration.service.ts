import { JobDTO } from "#lib/dto/job-dto.js";
import { ServiceDependencyDTO } from "#lib/dto/service/dependency-dto.js";
import { ServiceDTO } from "#lib/dto/service/dto.js";
import { ServiceVolumeDTO } from "#lib/dto/service/volume-dto.js";
import { StorageVolumeDTO } from "#lib/dto/storage-volume-dto.js";
import {
	buildsOnlyOnManager,
	MIGRATION_NODE_LABEL,
	type MigrationMount,
	migrationMounts,
	type MigrationReadiness,
	migrationReadiness,
	pinnedNode,
} from "#lib/node-migration/readiness.js";
import { dependencyEdges, dependencyMap } from "#lib/service/graph.js";
import type { JobStatus, JobType } from "#lib/types.js";

import { DockerService } from "./docker.service.ts";
import type { SwarmNodeInfo } from "./docker/swarm/index.ts";
import { QueueService } from "./queue.service.ts";

/** Another service a migration candidate is linked to. */
export interface MigrationLink {
	id: string;
	name: string;
}

/** One service as the Migration page lists it. */
export interface MigrationServiceRow extends MigrationReadiness {
	dependedOnBy: MigrationLink[];
	dependsOn: MigrationLink[];
	id: string;
	lastJob: {
		error: string | null;
		finishedAt: string | null;
		id: string;
		status: JobStatus;
		targetNodeId: string | null;
	} | null;
	mounts: MigrationMount[];
	name: string;
	nodeIds: string[];
	onlyToNodeId: string | null;
	pinnedNodeId: string | null;
	slug: string;
	stackName: string | null;
}

/** What every row of the overview shares. */
interface OverviewContext {
	backedUp: Set<string>;
	env: Map<string, string[]>;
	localNodeId: string | null;
	names: Map<string, string>;
	recorded: Map<string, string[]>;
}

/** Everything the Migration page and its API show. */
export interface MigrationOverview {
	localNodeId: string | null;
	nodes: SwarmNodeInfo[];
	services: MigrationServiceRow[];
}

/** What a migration's prepare step hands the Go worker. */
export interface MigrationPlan {
	mounts: {
		kind: "bind" | "volume";
		labels: Record<string, string>;
		source: string;
	}[];
	sourceNodeId: string;
	target: SwarmNodeInfo;
}

class NodeMigrationServiceClass {
	/**
	 * The swarm's nodes and every deployed service with where it runs, what it
	 * keeps data in, what stops it from moving and how its last migration went.
	 * No nodes when this instance isn't a swarm manager.
	 */
	async overview(): Promise<MigrationOverview> {
		const nodes = await DockerService.listSwarmNodes().catch(
			(): SwarmNodeInfo[] => [],
		);
		const [services, volumes, jobs, localNodeId, recorded] = await Promise.all([
			ServiceDTO.listWithStackNames(),
			StorageVolumeDTO.list(),
			this.#latestJobs(),
			DockerService.localSwarmNodeId().catch(() => null),
			ServiceDependencyDTO.map(),
		]);
		const context: OverviewContext = {
			backedUp: new Set(
				volumes.filter((v) => v.toJSON().backupEnabled).map((v) => v.id),
			),
			env: dependencyMap(
				services.map(({ service: svc }) => ({
					envVars: svc.envVars,
					id: svc.id,
					slug: svc.slug,
				})),
			),
			localNodeId: localNodeId ?? nodes.find((node) => node.leader)?.id ?? null,
			names: new Map(services.map(({ service: svc }) => [svc.id, svc.name])),
			recorded,
		};
		const deployed = services.filter(
			({ service: svc }) => svc.swarmServiceId || svc.containerId,
		);
		const rows = await Promise.all(
			deployed.map(({ service: svc, stackName }) =>
				this.#row(svc.toJSON(), stackName, context, jobs.get(svc.id)),
			),
		);
		rows.sort(
			(a, b) =>
				Number(a.stackName === null) - Number(b.stackName === null) ||
				(a.stackName ?? "").localeCompare(b.stackName ?? "") ||
				a.name.localeCompare(b.name),
		);
		return { localNodeId: context.localNodeId, nodes, services: rows };
	}

	/** Each service's most recent migration job, the running ones first. */
	async #latestJobs(): Promise<Map<string, JobDTO>> {
		const types: JobType[] = ["node_migration"];
		const [active, recent] = await Promise.all([
			JobDTO.listActive({ types }),
			JobDTO.listRecent(500, { types }),
		]);
		const latest = new Map<string, JobDTO>();
		for (const job of [...active, ...recent.map((r) => r.job)]) {
			const serviceId = job.toJSON().serviceId;
			if (serviceId && !latest.has(serviceId)) {
				latest.set(serviceId, job);
			}
		}
		return latest;
	}

	/** One service's row on the Migration page. */
	async #row(
		row: ReturnType<ServiceDTO["toJSON"]>,
		stackName: string | null,
		context: OverviewContext,
		job: JobDTO | undefined,
	): Promise<MigrationServiceRow> {
		const { backedUp, env, localNodeId, names, recorded } = context;
		const edges = dependencyEdges(row.id, env, recorded);
		const links = (list: { id: string }[]): MigrationLink[] =>
			list.flatMap(({ id }) => {
				const name = names.get(id);
				return name ? [{ id, name }] : [];
			});
		const mounts = await ServiceVolumeDTO.listForService(row.id);
		const nodeIds = row.swarmServiceId
			? await DockerService.swarmServiceNodeIds(row.swarmServiceId).catch(
					(): string[] => [],
				)
			: [];
		const jobRow = job?.toJSON();
		return {
			...migrationReadiness({
				backedUpVolumes: mounts
					.filter((m) => backedUp.has(m.mount.toJSON().volumeId))
					.map((m) => m.volumeName),
				buildCacheRegistryId: row.buildCacheRegistryId,
				gitRepo: row.gitRepo,
				mounts: mounts.map((m) => ({
					disk: m.volumeDisk,
					source: m.volumeSource,
				})),
				swarmServiceId: row.swarmServiceId,
			}),
			dependedOnBy: links(edges.dependedOnBy),
			dependsOn: links(edges.dependsOn),
			id: row.id,
			lastJob: jobRow
				? {
						error: jobRow.error,
						finishedAt: jobRow.finishedAt?.toISOString() ?? null,
						id: jobRow.id,
						status: jobRow.status,
						targetNodeId:
							(jobRow.payload as { targetNodeId?: string } | null)
								?.targetNodeId ?? null,
					}
				: null,
			mounts: migrationMounts(mounts.map((m) => ({ source: m.volumeSource }))),
			name: row.name,
			nodeIds,
			onlyToNodeId: buildsOnlyOnManager(row) ? localNodeId : null,
			pinnedNodeId: pinnedNode(row.swarmPlacement),
			slug: row.slug,
			stackName,
		};
	}

	/**
	 * Queues moving each of `serviceIds` to `target`, or none of them when an
	 * id matches no service.
	 *
	 * @returns The jobs queued, and the ids that match no service.
	 */
	async enqueueMany(
		serviceIds: string[],
		target: SwarmNodeInfo,
		userId: string,
	): Promise<{
		jobs: { jobId: string; serviceId: string }[];
		missing: string[];
	}> {
		const found = await Promise.all(
			serviceIds.map(async (serviceId) => ({
				serviceId,
				svc: await ServiceDTO.get(serviceId),
			})),
		);
		const missing = found.filter((f) => !f.svc).map((f) => f.serviceId);
		if (missing.length > 0) {
			return { jobs: [], missing };
		}
		const jobs = await Promise.all(
			found.flatMap(({ serviceId, svc }) =>
				svc
					? [
							this.enqueue(svc, target, userId).then((entry) => ({
								jobId: entry.id,
								serviceId,
							})),
						]
					: [],
			),
		);
		return { jobs, missing };
	}

	/**
	 * Queues moving `svc` to node `targetNodeId`, serialised with its deploys
	 * and deduped so a second click while one is pending does nothing.
	 */
	enqueue(
		svc: ServiceDTO,
		target: SwarmNodeInfo,
		userId: string,
	): Promise<JobDTO> {
		return QueueService.enqueue({
			dedupeKey: `node_migration:${svc.id}`,
			lockKey: `service:${svc.id}`,
			maxAttempts: 1,
			payload: { serviceId: svc.id, targetNodeId: target.id, userId },
			serviceId: svc.id,
			title: `Move ${svc.toJSON().name} to ${target.hostname}`,
			type: "node_migration",
			userId,
		});
	}

	/** The swarm node `nodeId`. @throws When it isn't one. */
	async node(nodeId: string): Promise<SwarmNodeInfo> {
		const node = (await DockerService.listSwarmNodes()).find(
			(candidate) => candidate.id === nodeId,
		);
		if (!node) {
			throw new Error(`No swarm node ${nodeId}.`);
		}
		return node;
	}

	/**
	 * Resolves what moving `svc` to `targetNodeId` copies and from where, and
	 * labels both nodes so a placement can pin a service to either.
	 *
	 * @throws When the service can't move (see `migrationReadiness`), when
	 * it's a local build and the target isn't this node, when it already runs
	 * only there, or when the node is gone. A stopped service's
	 * data is taken from the node a migration pinned it to, else this manager's.
	 */
	async plan(svc: ServiceDTO, targetNodeId: string): Promise<MigrationPlan> {
		const row = svc.toJSON();
		if (!row.swarmServiceId) {
			throw new Error(`${row.name} isn't running as a swarm service.`);
		}
		const [target, mounts, nodeIds, localNodeId] = await Promise.all([
			this.node(targetNodeId),
			ServiceVolumeDTO.listForService(row.id),
			DockerService.swarmServiceNodeIds(row.swarmServiceId),
			DockerService.localSwarmNodeId(),
		]);
		const { blockers } = migrationReadiness({
			backedUpVolumes: [],
			buildCacheRegistryId: row.buildCacheRegistryId,
			gitRepo: row.gitRepo,
			mounts: mounts.map((m) => ({
				disk: m.volumeDisk,
				source: m.volumeSource,
			})),
			swarmServiceId: row.swarmServiceId,
		});
		if (blockers.length > 0) {
			throw new Error(blockers.join(" "));
		}
		if (buildsOnlyOnManager(row) && targetNodeId !== localNodeId) {
			throw new Error(
				`${row.name}'s image is built by Homerun and never pushed, so it can only move to the node Homerun runs on. Set a build cache registry on its Source tab to move it to ${target.hostname}.`,
			);
		}
		const sourceNodeId =
			nodeIds.find((id) => id !== targetNodeId) ??
			(nodeIds.length === 0
				? (pinnedNode(row.swarmPlacement) ?? localNodeId)
				: null);
		if (!sourceNodeId || sourceNodeId === targetNodeId) {
			throw new Error(`${row.name} already runs on ${target.hostname}.`);
		}
		await this.labelNodes([sourceNodeId, targetNodeId]);
		return {
			mounts: migrationMounts(
				mounts.map((m) => ({ source: m.volumeSource })),
			).map((mount) => ({ ...mount, labels: {} })),
			sourceNodeId,
			target,
		};
	}

	/** Gives each node the label a migration pins services with, keeping its other labels. */
	async labelNodes(nodeIds: string[]): Promise<void> {
		const nodes = await DockerService.listSwarmNodes();
		await Promise.all(
			nodes
				.filter(
					(node) =>
						nodeIds.includes(node.id) &&
						node.labels[MIGRATION_NODE_LABEL] !== node.id,
				)
				.map((node) =>
					DockerService.setSwarmNodeLabels(node.id, {
						...node.labels,
						[MIGRATION_NODE_LABEL]: node.id,
					}),
				),
		);
	}
}

export const NodeMigrationService = new NodeMigrationServiceClass();
