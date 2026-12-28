import { IacProjectDTO } from "#lib/dto/iac/project-dto.js";
import { IacStateVersionDTO } from "#lib/dto/iac/state-version-dto.js";
import { ObjectStoreDTO } from "#lib/dto/object-store-dto.js";
import {
	differencesIn,
	IacDriftService,
} from "#lib/services/iac/drift.service.js";
import { IacInventoryService } from "#lib/services/iac/inventory.service.js";
import { IacStateService } from "#lib/services/iac/state.service.js";

async function readDrift(projects: IacProjectDTO[], userId: string) {
	const checks = await IacDriftService.checkAll(projects, userId);
	return Object.fromEntries(
		Object.entries(checks).map(([id, check]) => [
			id,
			{
				differences: check.report ? differencesIn(check.report) : null,
				empty: check.empty,
				problem: check.problem,
			},
		]),
	);
}

export const load = async ({ parent }) => {
	const { user } = await parent();
	const [projects, stores, scopes] = await Promise.all([
		IacProjectDTO.list(),
		ObjectStoreDTO.list(),
		IacInventoryService.scopeOptions(),
	]);
	const scopeLabels = new Map(
		scopes.map((scope) => [
			scope.value,
			`${scope.name} ${scope.group === "Stacks" ? "stack" : "service"}`,
		]),
	);
	return {
		drift: readDrift(projects, user.id),
		hasStore: stores.length > 0,
		projects: await Promise.all(
			projects.map(async (project) => {
				const [summary, [latest]] = await Promise.all([
					IacStateService.summary(project),
					IacStateVersionDTO.history(project.id, 1),
				]);
				return {
					...summary,
					changedBy: latest?.userName ?? null,
					scopeLabel: project.scope
						? (scopeLabels.get(project.scope) ?? null)
						: null,
				};
			}),
		),
	};
};
