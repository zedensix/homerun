import { ServiceDependencyDTO } from "#lib/dto/service/dependency-dto.js";
import { ServiceDTO } from "#lib/dto/service/dto.js";
import { linkKeys } from "#lib/service/graph.js";
import type { ContainerStatus } from "#lib/types.js";

export interface LinkedService {
	id: string;
	/** The variables that point from one service at the other, empty for a recorded dependency only. */
	keys: string[];
	name: string;
	slug: string;
	status: ContainerStatus;
}

/** The services one service needs and those that need it, from its recorded dependencies and the variables that name another's slug. */
export async function serviceLinks(svc: {
	envVars: Record<string, string> | null;
	id: string;
	slug: string;
}): Promise<{ dependsOn: LinkedService[]; usedBy: LinkedService[] }> {
	const [services, recorded] = await Promise.all([
		ServiceDTO.list(),
		ServiceDependencyDTO.map(),
	]);
	const others = services.filter((other) => other.id !== svc.id);
	const linked = (other: ServiceDTO, keys: string[]): LinkedService => ({
		id: other.id,
		keys,
		name: other.name,
		slug: other.slug,
		status: other.currentStatus,
	});
	return {
		dependsOn: others
			.map((other) => linked(other, linkKeys(svc.envVars, other.slug)))
			.filter(
				({ id, keys }) =>
					keys.length > 0 || (recorded.get(svc.id) ?? []).includes(id),
			),
		usedBy: others
			.map((other) => linked(other, linkKeys(other.envVars, svc.slug)))
			.filter(
				({ id, keys }) =>
					keys.length > 0 || (recorded.get(id) ?? []).includes(svc.id),
			),
	};
}
