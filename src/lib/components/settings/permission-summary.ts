import {
	areaLabel,
	hasAllPermissions,
	type PermissionArea,
	type PermissionLevel,
	type Permissions,
} from "#lib/auth/permissions.js";

const NAMED_AREAS = 2;

/** "services, stacks" up to two areas, "5 areas" past that. */
function areaList(areas: PermissionArea[]): string {
	return areas.length > NAMED_AREAS
		? `${areas.length} areas`
		: areas.map((area) => areaLabel(area).toLowerCase()).join(", ");
}

/** What a set of permissions allows in a few words, such as "Change services, see stacks". */
export function permissionSummary(permissions: Permissions): string {
	if (hasAllPermissions(permissions)) {
		return "Change everything";
	}
	const at = (level: PermissionLevel): PermissionArea[] =>
		(Object.keys(permissions) as PermissionArea[]).filter(
			(area) => permissions[area] === level,
		);
	const parts = [
		{ areas: at("write"), verb: "change" },
		{ areas: at("read"), verb: "see" },
	]
		.filter(({ areas }) => areas.length > 0)
		.map(({ areas, verb }) => `${verb} ${areaList(areas)}`);
	if (parts.length === 0) {
		return "Open apps that let it in";
	}
	const text = parts.join(", ");
	return text.charAt(0).toUpperCase() + text.slice(1);
}
