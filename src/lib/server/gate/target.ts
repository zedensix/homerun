import type { GateTarget } from "#lib/server/gate/app.js";
import {
	cachedRedirectWall,
	redirectIdOf,
} from "#lib/server/gate/redirect-wall.js";
import { gatedService } from "#lib/server/gate/service-cache.js";
import {
	workstationIdOf,
	WorkstationSignInService,
} from "#lib/services/workstation/sign-in.js";

/**
 * Service `serviceId`'s login wall (on or off) as a gate target, from the
 * 10-second gated-service cache; null when the service is gone.
 */
export async function serviceGateTarget(
	serviceId: string,
): Promise<GateTarget | null> {
	const service = await gatedService(serviceId);
	if (!service) {
		return null;
	}
	return {
		authAllowedEmails: service.authAllowedEmails,
		authAllowedGroups: service.authAllowedGroups,
		authAllowedUserIds: service.authAllowedUserIds,
		authProviders: service.authProviders,
		authRequired: service.authRequired,
		domains: service.domains,
		key: service.id,
		name: service.name,
		ownerId: null,
	};
}

/**
 * The service, workstation or redirect a gate token's `serviceId` names, for
 * `/app-auth` and the sign-in page: `workstation:<id>` resolves to that
 * workstation's wall, `redirect:<id>` to that redirect's, anything else to a
 * service. Null when it's gone.
 */
export async function gateTarget(key: string): Promise<GateTarget | null> {
	const redirectId = redirectIdOf(key);
	if (redirectId !== null) {
		return await cachedRedirectWall(redirectId);
	}
	const workstationId = workstationIdOf(key);
	return workstationId === null
		? await serviceGateTarget(key)
		: await WorkstationSignInService.wall(workstationId);
}
