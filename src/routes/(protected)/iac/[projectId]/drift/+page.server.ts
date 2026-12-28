import { IacProjectDTO } from "#lib/dto/iac/project-dto.js";
import { IacDriftService } from "#lib/services/iac/drift.service.js";
import { IacInventoryService } from "#lib/services/iac/inventory.service.js";

export const load = async ({ parent, url }) => {
	const { project, user } = await parent();
	const row = await IacProjectDTO.get(project.id);
	if (!row) {
		return { problem: null, report: null, stack: null, stacks: [] };
	}
	return await IacDriftService.check(
		row,
		await IacInventoryService.inventory(user.id),
		url.searchParams.get("stack"),
	);
};
