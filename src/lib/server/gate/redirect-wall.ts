import { RedirectDTO } from "#lib/dto/redirect-dto.js";
import type { Redirect } from "#lib/server/db/schema.js";
import type { GateTarget } from "#lib/server/gate/app.js";

const CACHE_TTL_MS = 10_000;

const globalForWall = globalThis as unknown as {
	__homerun_redirect_wall_cache?: Map<
		string,
		{ fetchedAt: number; wall: GateTarget | null }
	>;
};

function getCache() {
	if (!globalForWall.__homerun_redirect_wall_cache) {
		globalForWall.__homerun_redirect_wall_cache = new Map();
	}
	return globalForWall.__homerun_redirect_wall_cache;
}

/** The gate key naming redirect `redirectId` in gate tokens. */
export function redirectGateKey(redirectId: string): string {
	return `redirect:${redirectId}`;
}

/** The redirect id a gate token's `serviceId` names, null when it names something else. */
export function redirectIdOf(gateKey: string): string | null {
	const prefix = redirectGateKey("");
	return gateKey.startsWith(prefix) ? gateKey.slice(prefix.length) : null;
}

/**
 * Redirect `row`'s login wall as auth-check and `/app-auth` see it: on only
 * for a proxy, routed at its source, and open to its owner alone.
 */
export function redirectWall(
	row: Pick<Redirect, "authRequired" | "id" | "proxy" | "source" | "userId">,
): GateTarget {
	return {
		authAllowedEmails: [],
		authAllowedGroups: [],
		authAllowedUserIds: [],
		authProviders: [],
		authRequired: row.authRequired && row.proxy,
		domains: [row.source],
		key: redirectGateKey(row.id),
		name: row.source,
		ownerId: row.userId,
	};
}

/**
 * Redirect `redirectId`'s login wall, null when it's gone, cached (a miss
 * included) for 10 seconds since forwardAuth asks on every request.
 */
export async function cachedRedirectWall(
	redirectId: string,
): Promise<GateTarget | null> {
	const cache = getCache();
	const hit = cache.get(redirectId);
	if (hit && Date.now() - hit.fetchedAt < CACHE_TTL_MS) {
		return hit.wall;
	}
	const row = (await RedirectDTO.get(redirectId))?.toJSON();
	const wall = row ? redirectWall(row) : null;
	cache.set(redirectId, { fetchedAt: Date.now(), wall });
	return wall;
}

/** Drops every cached redirect wall, so a saved or deleted redirect applies at once. */
export function forgetRedirectWalls(): void {
	getCache().clear();
}
