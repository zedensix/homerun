import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";

import { db } from "#lib/server/db/lib.js";
import {
	service,
	type UptimeCheck,
	uptimeCheck,
} from "#lib/server/db/schema.js";

import { BaseDTO } from "./base-dto";

export type ProbeKind = "internal" | "external";

export interface ProbeResult {
	detail?: string | null;
	kind: ProbeKind;
	latencyMs?: number | null;
	ok: boolean;
	serviceId: string;
	target?: string | null;
}

/** How a probe did over a range. */
export interface Availability {
	avgLatencyMs: number | null;
	checks: number;
	ok: number;
}

/** One service's internal probes on one day, the UTC date as `YYYY-MM-DD`. */
export interface UptimeDay {
	checks: number;
	day: string;
	ok: number;
	serviceId: string;
}

/** How many beats the heartbeat strip draws, and therefore how many are read back. */
export const BEAT_WINDOW = 40;

/** A week at one beat a minute is ~10k rows per service per probe. */
const RETENTION_MS = 365 * 24 * 60 * 60 * 1000;

/** Wraps `uptime_check` : the appended liveness history behind the heartbeat strips, see schema.ts. */
export class UptimeCheckDTO extends BaseDTO<UptimeCheck> {
	/** Appends one probe result, stamped now. */
	static async record(result: ProbeResult): Promise<void> {
		await db.insert(uptimeCheck).values({
			checkedAt: new Date(),
			detail: result.detail ?? null,
			id: crypto.randomUUID(),
			kind: result.kind,
			latencyMs: result.latencyMs ?? null,
			ok: result.ok,
			serviceId: result.serviceId,
			target: result.target ?? null,
		});
	}

	/**
	 * Appends a batch of probe results in one statement, all stamped with the
	 * same time.
	 */
	static async recordMany(results: ProbeResult[]): Promise<void> {
		if (results.length === 0) {
			return;
		}
		const now = new Date();
		await db.insert(uptimeCheck).values(
			results.map((result) => ({
				checkedAt: now,
				detail: result.detail ?? null,
				id: crypto.randomUUID(),
				kind: result.kind,
				latencyMs: result.latencyMs ?? null,
				ok: result.ok,
				serviceId: result.serviceId,
				target: result.target ?? null,
			})),
		);
	}

	/**
	 * The last `BEAT_WINDOW` beats of one probe, oldest first so the strip
	 * reads left-to-right like every other heartbeat display.
	 */
	static async beats(
		serviceId: string,
		kind: ProbeKind,
		limit = BEAT_WINDOW,
	): Promise<UptimeCheck[]> {
		const rows = await db
			.select()
			.from(uptimeCheck)
			.where(
				and(eq(uptimeCheck.serviceId, serviceId), eq(uptimeCheck.kind, kind)),
			)
			.orderBy(desc(uptimeCheck.checkedAt))
			.limit(limit);
		return rows.reverse();
	}

	/** The newest beat of every probe on the instance, for the dashboard's failing-probe banner. */
	static async latest(): Promise<UptimeCheck[]> {
		return await UptimeCheckDTO.#latestBeats(null);
	}

	/**
	 * The newest beat of each probe kind of the given services, every service
	 * when null. One index lookup per service and kind through a lateral join,
	 * where a `distinct on` would read and sort the whole table.
	 */
	static async #latestBeats(
		serviceIds: string[] | null,
	): Promise<UptimeCheck[]> {
		const kinds: ProbeKind[] = ["internal", "external"];
		const perKind = await Promise.all(
			kinds.map(async (kind) => {
				const beat = db
					.select()
					.from(uptimeCheck)
					.where(
						and(
							eq(uptimeCheck.serviceId, service.id),
							eq(uptimeCheck.kind, kind),
						),
					)
					.orderBy(desc(uptimeCheck.checkedAt))
					.limit(1)
					.as("beat");
				const rows = await db
					.select()
					.from(service)
					.where(serviceIds ? inArray(service.id, serviceIds) : undefined)
					.crossJoinLateral(beat);
				return rows.map((row) => row.beat);
			}),
		);
		return perKind.flat();
	}

	/**
	 * The newest beat of every probe on the given services, keyed
	 * `serviceId:kind`.
	 */
	static async latestByProbe(
		serviceIds: string[],
	): Promise<Map<string, UptimeCheck>> {
		if (serviceIds.length === 0) {
			return new Map();
		}
		const rows = await UptimeCheckDTO.#latestBeats(serviceIds);
		return new Map(rows.map((row) => [`${row.serviceId}:${row.kind}`, row]));
	}

	/** Per probe kind, how many checks of these services ran and passed from `since` on (all history when null), and their average latency. */
	static async availability(
		serviceIds: string[],
		since: Date | null,
		until: Date | null = null,
	): Promise<Record<ProbeKind, Availability>> {
		const services = inArray(uptimeCheck.serviceId, serviceIds);
		const rows = serviceIds.length
			? await db
					.select({
						avgLatencyMs: sql<number | null>`avg(${uptimeCheck.latencyMs})`,
						checks: sql<number>`count(*)`,
						kind: uptimeCheck.kind,
						ok: sql<number>`count(*) filter (where ${uptimeCheck.ok})`,
					})
					.from(uptimeCheck)
					.where(
						and(
							services,
							since ? gte(uptimeCheck.checkedAt, since) : undefined,
							until ? lt(uptimeCheck.checkedAt, until) : undefined,
						),
					)
					.groupBy(uptimeCheck.kind)
			: [];
		const of = (kind: ProbeKind): Availability => {
			const row = rows.find((candidate) => candidate.kind === kind);
			return {
				avgLatencyMs:
					row?.avgLatencyMs === null || row?.avgLatencyMs === undefined
						? null
						: Number(row.avgLatencyMs),
				checks: Number(row?.checks ?? 0),
				ok: Number(row?.ok ?? 0),
			};
		};
		return { external: of("external"), internal: of("internal") };
	}

	/** How many internal probes of these services ran and passed on each day from `since` on; days without a probe have no row. */
	static async daily(serviceIds: string[], since: Date): Promise<UptimeDay[]> {
		if (serviceIds.length === 0) {
			return [];
		}
		const day = sql<string>`to_char(${uptimeCheck.checkedAt}, 'YYYY-MM-DD')`;
		const rows = await db
			.select({
				checks: sql<number>`count(*)`,
				day,
				ok: sql<number>`count(*) filter (where ${uptimeCheck.ok})`,
				serviceId: uptimeCheck.serviceId,
			})
			.from(uptimeCheck)
			.where(
				and(
					inArray(uptimeCheck.serviceId, serviceIds),
					eq(uptimeCheck.kind, "internal"),
					gte(uptimeCheck.checkedAt, since),
				),
			)
			.groupBy(uptimeCheck.serviceId, sql`2`);
		return rows.map((row) => ({
			...row,
			checks: Number(row.checks),
			ok: Number(row.ok),
		}));
	}

	/** Deletes a service's whole uptime history. */
	static async clearForService(serviceId: string): Promise<void> {
		await db.delete(uptimeCheck).where(eq(uptimeCheck.serviceId, serviceId));
	}

	/** Deletes beats older than a year. */
	static async prune(): Promise<void> {
		await db
			.delete(uptimeCheck)
			.where(lt(uptimeCheck.checkedAt, new Date(Date.now() - RETENTION_MS)));
	}
}
