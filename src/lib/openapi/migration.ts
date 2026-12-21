import { z } from "zod";

import { migrateServicesApiBody } from "#lib/server/validation/api/index.js";

import type { RouteDef } from "./registry";
import { errorResponse } from "./schemas";

const node = z.object({
	address: z.string(),
	architecture: z.string(),
	availability: z.string(),
	cpus: z.number(),
	engineVersion: z.string(),
	hostname: z.string(),
	id: z.string(),
	labels: z.record(z.string(), z.string()),
	leader: z.boolean(),
	memoryBytes: z.number(),
	role: z.string(),
	state: z.string(),
});

const service = z.object({
	blockers: z.array(z.string()).meta({
		description: "Why it can't move, empty when it can",
	}),
	id: z.string(),
	lastJob: z
		.object({
			error: z.string().nullable(),
			finishedAt: z.string().nullable(),
			id: z.string(),
			status: z.enum(["queued", "running", "succeeded", "failed", "cancelled"]),
			targetNodeId: z.string().nullable(),
		})
		.nullable()
		.meta({
			description: "Its latest migration, GET /jobs/{jobId} has its log",
		}),
	mounts: z.array(
		z.object({ kind: z.enum(["bind", "volume"]), source: z.string() }),
	),
	name: z.string(),
	nodeIds: z.array(z.string()).meta({
		description: "The nodes its running tasks are on",
	}),
	pinnedNodeId: z.string().nullable().meta({
		description: "The node a migration pinned it to",
	}),
	slug: z.string(),
	warnings: z.array(z.string()),
});

export const migrationRoutes: RouteDef[] = [
	{
		method: "get",
		path: "/migration",
		responses: {
			200: {
				description: "The swarm's nodes and every deployed service",
				schema: z.object({
					localNodeId: z.string().nullable().meta({
						description: "The node Homerun itself runs on",
					}),
					nodes: z.array(node),
					services: z.array(service),
				}),
			},
			401: { description: "Unauthorized", schema: errorResponse },
		},
		summary: "Where each service runs, and whether it can move to another node",
		tags: ["Migration"],
	},
	{
		method: "post",
		path: "/migration",
		requestBody: migrateServicesApiBody,
		responses: {
			202: {
				description: "One migration job queued per service",
				schema: z.object({
					jobs: z.array(z.object({ jobId: z.string(), serviceId: z.string() })),
				}),
			},
			400: { description: "Invalid request body", schema: errorResponse },
			401: { description: "Unauthorized", schema: errorResponse },
			404: { description: "No such node or service", schema: errorResponse },
		},
		summary:
			"Move services to another swarm node: their data is copied while they run, then they stop for the last changes and are redeployed there",
		tags: ["Migration"],
	},
];
