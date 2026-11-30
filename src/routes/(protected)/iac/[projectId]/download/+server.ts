import { can, permissionDeniedMessage } from "#lib/auth/permissions.js";
import { config } from "#lib/config.js";
import { IacProjectDTO } from "#lib/dto/iac/project-dto.js";
import { parseScope } from "#lib/iac/generate.js";
import { IAC_TOOL_INFO, usesHttpBackend } from "#lib/iac/tools.js";
import { IacInventoryService } from "#lib/services/iac/inventory.service.js";
import { IacStateService } from "#lib/services/iac/state.service.js";

export const GET = async ({ locals, params, url }) => {
	if (!locals.user) {
		return Response.json({ error: "Unauthorized" }, { status: 401 });
	}
	if (!can(locals.permissions, "iac", "read")) {
		return Response.json(
			{ error: permissionDeniedMessage("iac", "read") },
			{ status: 403 },
		);
	}
	const project = await IacProjectDTO.get(params.projectId);
	if (!project) {
		return Response.json(
			{ error: "That IaC project doesn't exist." },
			{ status: 404 },
		);
	}
	const scope = parseScope(url.searchParams.get("scope") ?? project.scope);
	if (!scope) {
		return Response.json(
			{ error: "Pick a stack or a service." },
			{ status: 400 },
		);
	}
	const origin = config.auth.origin ?? url.origin;
	const generated = await IacInventoryService.structure(locals.user.id, scope, {
		backendAddress: `${origin}/api/v1/iac/projects/${project.id}`,
		cli: IAC_TOOL_INFO[project.tool].cli,
		endpoint: origin,
		pulumiLogin: usesHttpBackend(project.tool)
			? undefined
			: await IacStateService.pulumiLogin(project),
	});
	if (!generated) {
		return Response.json(
			{ error: "That stack or service doesn't exist." },
			{ status: 404 },
		);
	}
	const archive = IacInventoryService.archive(generated);
	return new Response(archive.body, {
		headers: {
			"cache-control": "no-store",
			"content-disposition": `attachment; filename="${archive.filename}"`,
			"content-type": "application/zip",
		},
	});
};
