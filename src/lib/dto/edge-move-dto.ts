import { asc, eq, inArray } from "drizzle-orm";

import { db } from "#lib/server/db/lib.js";
import { type EdgeMove, edgeMove } from "#lib/server/db/schema.js";

import { normalizeName } from "../services/dns-providers/http.ts";

/**
 * A hostname on its way from Pangolin to this server's own public address:
 * `preparing` while Traefik gets its certificate and the answer through the
 * public address is checked, `direct` once its DNS record points there.
 * A hostname with no row is still reached through Pangolin.
 */
class EdgeMoveDTOClass {
	/** Every move, by hostname. */
	async list(): Promise<EdgeMove[]> {
		return await db.select().from(edgeMove).orderBy(asc(edgeMove.hostname));
	}

	/** Whether `hostname`'s DNS record points at the public address rather than the domain's target. */
	async isDirect(hostname: string): Promise<boolean> {
		const [row] = await db
			.select({ phase: edgeMove.phase })
			.from(edgeMove)
			.where(eq(edgeMove.hostname, normalizeName(hostname)))
			.limit(1);
		return row?.phase === "direct";
	}

	/** Starts moving `hostnames`; one already on its way starts its checks over, its phase kept. */
	async start(hostnames: string[]): Promise<void> {
		if (hostnames.length === 0) {
			return;
		}
		const now = new Date();
		await db
			.insert(edgeMove)
			.values(
				hostnames.map((hostname) => ({
					hostname: normalizeName(hostname),
					phase: "preparing" as const,
					startedAt: now,
					updatedAt: now,
				})),
			)
			.onConflictDoUpdate({
				set: { error: null, startedAt: now },
				target: edgeMove.hostname,
			});
	}

	/** Records where a move stands: its phase, and the last check's failure (null once it passes). */
	async update(
		hostname: string,
		phase: EdgeMove["phase"],
		error: string | null,
	): Promise<void> {
		await db
			.update(edgeMove)
			.set({ error, phase })
			.where(eq(edgeMove.hostname, normalizeName(hostname)));
	}

	/** Forgets the moves of `hostnames`, which are reached through Pangolin again. */
	async remove(hostnames: string[]): Promise<void> {
		if (hostnames.length === 0) {
			return;
		}
		await db
			.delete(edgeMove)
			.where(inArray(edgeMove.hostname, hostnames.map(normalizeName)));
	}
}

export const EdgeMoveDTO = new EdgeMoveDTOClass();
