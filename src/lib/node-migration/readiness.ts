import {
	normalizePlacementConstraint,
	type SwarmPlacement,
	swarmPlacementFrom,
} from "#lib/deploy/swarm-placement.js";

export const MIGRATION_NODE_LABEL = "homerun.node";

const SYSTEM_PATHS = [
	"/var/run/",
	"/run/",
	"/proc/",
	"/sys/",
	"/dev/",
	"/etc/localtime/",
	"/etc/timezone/",
	"/etc/hosts/",
	"/etc/hostname/",
	"/etc/resolv.conf/",
	"/etc/machine-id/",
	"/usr/share/zoneinfo/",
];

/** One volume or host path a service keeps data in, as a node migration copies it. */
export interface MigrationMount {
	kind: "bind" | "volume";
	source: string;
}

/** What a service's row on the Migration page is made of. */
export interface MigrationCandidate {
	backedUpVolumes: string[];
	buildCacheRegistryId: string | null;
	gitRepo: string | null;
	mounts: { disk: string | null; source: string }[];
	swarmServiceId: string | null;
}

/** Whether a service can move to another node, and what to know first. */
export interface MigrationReadiness {
	blockers: string[];
	warnings: string[];
}

/** Whether `path` is a socket, device, kernel interface or one of the host's own time zone, name and network files, which hold no data to move and belong to each node. */
export function isSystemPath(path: string): boolean {
	return SYSTEM_PATHS.some(
		(prefix) => `${path}/` === prefix || path.startsWith(prefix),
	);
}

/**
 * The mounts a migration copies: every named volume and every host path
 * that isn't a system path (`isSystemPath`), once each.
 */
export function migrationMounts(
	mounts: { source: string }[],
): MigrationMount[] {
	const seen = new Set<string>();
	const result: MigrationMount[] = [];
	for (const { source } of mounts) {
		const trimmed = source.trim().replace(/:$/, "");
		if (!trimmed || trimmed === "/" || seen.has(trimmed)) {
			continue;
		}
		if (trimmed.startsWith("/") && isSystemPath(trimmed)) {
			continue;
		}
		seen.add(trimmed);
		result.push({
			kind: trimmed.startsWith("/") ? "bind" : "volume",
			source: trimmed,
		});
	}
	return result;
}

/** Whether the service's image is a git build only the node Homerun runs on has, since it's never pushed to a registry. */
export function buildsOnlyOnManager(candidate: {
	buildCacheRegistryId: string | null;
	gitRepo: string | null;
}): boolean {
	return Boolean(candidate.gitRepo) && !candidate.buildCacheRegistryId;
}

/** What stops a service from moving to another node, and what changes once it's there. */
export function migrationReadiness(
	candidate: MigrationCandidate,
): MigrationReadiness {
	const blockers: string[] = [];
	const warnings: string[] = [];
	if (!candidate.swarmServiceId) {
		blockers.push(
			"Not running as a swarm service : deploy it once in swarm mode first.",
		);
	}
	if (buildsOnlyOnManager(candidate)) {
		warnings.push(
			"Its image is built by Homerun and never pushed, so it can only move to the node Homerun runs on, which builds it again there : the new server once --promote made it the manager. Set a build cache registry on the Source tab to move it anywhere.",
		);
	}
	for (const mount of candidate.mounts) {
		if (mount.disk) {
			blockers.push(
				`Volume ${mount.source} lives on a dedicated disk of this host, which can't be copied.`,
			);
		}
	}
	const ignored = candidate.mounts
		.map((mount) => mount.source.replace(/:$/, ""))
		.filter((source) => source.startsWith("/") && isSystemPath(source));
	if (ignored.length > 0) {
		warnings.push(
			`Binds ${ignored.join(", ")}, which the other node provides itself.`,
		);
	}
	if (candidate.backedUpVolumes.length > 0) {
		warnings.push(
			`Backups of ${candidate.backedUpVolumes.join(", ")} only run on the manager's node : they pause while it runs elsewhere.`,
		);
	}
	return { blockers, warnings };
}

/** The node a placement pins the service to with the migration label, null when it isn't pinned. */
export function pinnedNode(
	placement: Partial<SwarmPlacement> | null | undefined,
): string | null {
	for (const raw of swarmPlacementFrom(placement).constraints) {
		const constraint = normalizePlacementConstraint(raw);
		const prefix = `${MIGRATION_NODE_LABEL}==`;
		if (constraint?.startsWith(prefix)) {
			return constraint.slice(prefix.length);
		}
	}
	return null;
}

/** `placement` pinned to node `nodeId` instead of wherever it was pinned, every other rule kept. */
export function placementOnNode(
	placement: Partial<SwarmPlacement> | null | undefined,
	nodeId: string,
): SwarmPlacement {
	const current = swarmPlacementFrom(placement);
	const constraints = current.constraints.filter((raw) => {
		const key = normalizePlacementConstraint(raw)?.split(/[=!]=/)[0];
		return key !== MIGRATION_NODE_LABEL;
	});
	return {
		...current,
		constraints: [...constraints, `${MIGRATION_NODE_LABEL}==${nodeId}`],
		roles: ["manager", "worker"],
	};
}
