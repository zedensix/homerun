import {
	and,
	count,
	desc,
	eq,
	inArray,
	isNull,
	ne,
	type SQL,
	sql,
} from "drizzle-orm";

import { Logger } from "#lib/logger.js";
import { db } from "#lib/server/db/lib.js";
import {
	deployment,
	service,
	type Stack,
	stack,
} from "#lib/server/db/schema.js";
import {
	type ListQuery,
	type PagedResult,
	searchCondition,
	sortOrder,
} from "#lib/server/list-query.js";
import { wouldCycle } from "#lib/service/stack-tree.js";
import { DockerService } from "#lib/services/docker.service.js";
import {
	tryRemoveWorkload,
	WorkloadDetachError,
} from "#lib/services/docker/workload-removal.js";

import { BaseDTO } from "./base-dto";
import { ServiceDTO } from "./service/dto";

const logger = new Logger("StackDTO");

export interface NewStackInput {
	description?: string | null;
	name: string;
	parentId?: string | null;
	slug: string;
	userId: string;
}

export type StackUpdateInput = Partial<
	Pick<Stack, "description" | "icon" | "name" | "parentId" | "slug">
>;

/** Wraps the `stack` table : see ServiceDTO for the pattern this follows. */
export class StackDTO extends BaseDTO<Stack> {
	/** Loads one stack by id; null when missing. */
	static async get(id: string): Promise<StackDTO | null> {
		const [row] = await db
			.select()
			.from(stack)
			.where(eq(stack.id, id))
			.limit(1);
		return row ? new StackDTO(row) : null;
	}

	/** Every stack id on the instance : for reconciling against what Docker actually has (see DockerService.findOrphanStackNetworks). */
	static async allIds(): Promise<Set<string>> {
		const rows = await db.select({ id: stack.id }).from(stack);
		return new Set(rows.map((row) => row.id));
	}

	/** Every stack on the instance, newest first. */
	static async list(): Promise<StackDTO[]> {
		const rows = await db.select().from(stack).orderBy(desc(stack.createdAt));
		return rows.map((row) => new StackDTO(row));
	}

	/** Same as `list`, plus each stack's member-service count, for the stacks gallery. */
	static async listWithServiceCounts(): Promise<
		Array<{ stack: StackDTO; serviceCount: number }>
	> {
		const rows = await db
			.select({
				row: stack,
				serviceCount: sql<number>`count(${service.id})`,
			})
			.from(stack)
			.leftJoin(service, eq(service.stackId, stack.id))
			.groupBy(stack.id)
			.orderBy(desc(stack.createdAt));
		return rows.map((r) => ({
			stack: new StackDTO(r.row),
			serviceCount: r.serviceCount,
		}));
	}

	/**
	 * One page of `listWithServiceCounts`, searched server-side, plus the
	 * unpaged total. With `topLevelOnly`, substacks are left out unless a
	 * search is on, so a nested one can still be found.
	 */
	static async listWithServiceCountsPaged(
		query: ListQuery,
		options: { topLevelOnly?: boolean } = {},
	): Promise<PagedResult<{ stack: StackDTO; serviceCount: number }>> {
		const conditions: SQL[] = [];
		const search = searchCondition(query.q, [
			stack.name,
			stack.slug,
			stack.description,
		]);
		if (search) {
			conditions.push(search);
		} else if (options.topLevelOnly) {
			conditions.push(isNull(stack.parentId));
		}
		const where = and(...conditions);

		const [rows, totals] = await Promise.all([
			db
				.select({
					row: stack,
					serviceCount: sql<number>`count(${service.id})`,
				})
				.from(stack)
				.leftJoin(service, eq(service.stackId, stack.id))
				.where(where)
				.groupBy(stack.id)
				.orderBy(
					...sortOrder(
						query.sort,
						{
							created: stack.createdAt,
							name: stack.name,
							updated: stack.updatedAt,
							services: sql`count(${service.id})`,
						},
						desc(stack.createdAt),
					),
				)
				.limit(query.limit)
				.offset(query.offset),
			db.select({ total: count() }).from(stack).where(where),
		]);

		return {
			items: rows.map((r) => ({
				stack: new StackDTO(r.row),
				serviceCount: r.serviceCount,
			})),
			page: query.page,
			perPage: query.perPage,
			total: totals[0]?.total ?? 0,
		};
	}

	/** Whether `slug` is already taken by a *different* stack (for uniqueness checks on create/update). */
	static async slugTaken(slug: string, excludeId?: string): Promise<boolean> {
		const where = excludeId
			? and(eq(stack.slug, slug), ne(stack.id, excludeId))
			: eq(stack.slug, slug);
		const [row] = await db.select().from(stack).where(where).limit(1);
		return Boolean(row);
	}

	/**
	 * Up to `limit` stacks whose name, slug or description matches `q`, newest
	 * first, for global search.
	 */
	static async search(q: string, limit: number): Promise<StackDTO[]> {
		const rows = await db
			.select()
			.from(stack)
			.where(searchCondition(q, [stack.name, stack.slug, stack.description]))
			.orderBy(desc(stack.createdAt))
			.limit(limit);
		return rows.map((row) => new StackDTO(row));
	}

	/**
	 * Inserts a new stack and tries to create its Docker network straight away; a
	 * network failure is only logged, since the first deploy creates it anyway.
	 */
	static async create(input: NewStackInput): Promise<StackDTO> {
		const now = new Date();
		const row: Stack = {
			createdAt: now,
			description: input.description ?? null,
			icon: null,
			id: crypto.randomUUID(),
			name: input.name,
			parentId: input.parentId ?? null,
			slug: input.slug,
			updatedAt: now,
			userId: input.userId,
		};
		await db.insert(stack).values(row);
		await DockerService.ensureStackNetwork(row.id).catch((err) => {
			logger.warn(
				`Stack network for ${row.id} not created yet, it will be on first deploy`,
				err,
			);
		});
		return new StackDTO(row);
	}

	/** Writes the given fields to the row and mirrors them onto this instance. */
	async update(input: StackUpdateInput): Promise<void> {
		await db.update(stack).set(input).where(eq(stack.id, this.row.id));
		Object.assign(this.row, input);
	}

	/** Row-only delete : does not touch member services/containers. Use `cascadeDelete` for that. */
	async delete(): Promise<void> {
		await db.delete(stack).where(eq(stack.id, this.row.id));
	}

	/**
	 * Deletes this stack and everything in it : removes every member
	 * service's container or swarm service, deletes their deployment history,
	 * deletes the services, then the stack itself and its Docker network. Same
	 * explicit-cleanup precedent as account deletion (src/lib/services/auth/index.ts's
	 * beforeDelete hook): DB-level cascade alone would leak running containers.
	 * A workload Docker reports as already gone counts as removed.
	 *
	 * @param options.force Deletes the rows even when some workloads couldn't be
	 * removed.
	 * @throws {WorkloadDetachError} When a workload couldn't be removed and
	 * `force` isn't set; no row is deleted then.
	 */
	async cascadeDelete(options: { force?: boolean } = {}): Promise<void> {
		const services = await ServiceDTO.listByStack(this.row.id);

		const failures = (
			await Promise.all(
				services.map(async (svc) => {
					const failure = await StackDTO.#removeWorkload(svc);
					return failure ? `"${svc.name}" (${failure})` : null;
				}),
			)
		).filter((failure): failure is string => failure !== null);
		if (failures.length > 0 && !options.force) {
			throw new WorkloadDetachError(
				`Couldn't remove the workload for ${failures.join(", ")}. The stack and its services were kept.`,
			);
		}

		const serviceIds = services.map((svc) => svc.id);
		if (serviceIds.length > 0) {
			await db
				.delete(deployment)
				.where(inArray(deployment.serviceId, serviceIds));
		}
		await db.delete(service).where(eq(service.stackId, this.row.id));
		await this.delete();
		await DockerService.removeStackNetwork(this.row.id);
	}

	/**
	 * Removes a member service's swarm service or container, if it has one.
	 *
	 * @returns Null when it's gone, else why the removal failed.
	 */
	static #removeWorkload(svc: ServiceDTO): Promise<string | null> {
		const { containerId, swarmServiceId } = svc;
		if (swarmServiceId) {
			return tryRemoveWorkload(() =>
				DockerService.removeSwarmService(swarmServiceId),
			);
		}
		if (containerId) {
			return tryRemoveWorkload(() =>
				DockerService.removeContainer(containerId, { force: true }),
			);
		}
		return Promise.resolve(null);
	}

	/** The stack's id. */
	get id(): string {
		return this.row.id;
	}
	/** The id of the user who created the stack. */
	get userId(): string {
		return this.row.userId;
	}
	/** The stack's display name. */
	get name(): string {
		return this.row.name;
	}
	/** The stack's free-text description, if any. */
	get description(): string | null {
		return this.row.description;
	}
	/** The stack's icon: a bundled library path, a `di:` Dashboard Icons name or an uploaded data URL; null for the default. */
	get icon(): string | null {
		return this.row.icon;
	}
	/** The stack's URL-safe slug. */
	get slug(): string {
		return this.row.slug;
	}
	/** The stack this one is nested in, null for a top-level stack. */
	get parentId(): string | null {
		return this.row.parentId;
	}

	/**
	 * Nests this stack inside `parentId`, or moves it to the top level with
	 * null.
	 *
	 * @throws Error when the parent doesn't exist, or is this stack or one of
	 *   its own descendants, which would make a loop.
	 */
	async setParent(parentId: string | null): Promise<void> {
		if (parentId) {
			const all = await StackDTO.list();
			if (!all.some((s) => s.id === parentId)) {
				throw new Error("That parent stack doesn't exist.");
			}
			const parents = new Map(all.map((s) => [s.id, s.parentId]));
			if (wouldCycle(this.row.id, parentId, parents)) {
				throw new Error(
					"A stack can't be nested inside itself or one of its own substacks.",
				);
			}
		}
		await this.update({ parentId });
	}
}
