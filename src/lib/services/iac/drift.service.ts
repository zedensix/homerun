import type { IacProjectDTO } from "#lib/dto/iac/project-dto.js";
import { detectDrift, type DriftReport } from "#lib/iac/drift.js";
import type { Inventory } from "#lib/iac/generate.js";
import { detectPulumiDrift } from "#lib/iac/pulumi.js";
import { usesHttpBackend } from "#lib/iac/tools.js";
import { IacInventoryService } from "#lib/services/iac/inventory.service.js";
import { IacStateService } from "#lib/services/iac/state.service.js";

/** One project's state compared with what runs, or why it couldn't be. */
export interface DriftCheck {
	/** Whether there is no state to compare yet, rather than one that can't be read. */
	empty: boolean;
	problem: string | null;
	report: DriftReport | null;
	/** The Pulumi stack compared, and every one the project has. */
	stack: string | null;
	stacks: string[];
}

/** How many managed objects a report says no longer match, gone ones included. */
export function differencesIn(report: DriftReport): number {
	return report.drifted.length + report.missing.length;
}

function failed(problem: string, empty = false): DriftCheck {
	return { empty, problem, report: null, stack: null, stacks: [] };
}

function reason(cause: unknown): string {
	return cause instanceof Error ? cause.message : String(cause);
}

class IacDriftServiceClass {
	/**
	 * Compares a project's state with what's running, its latest version for
	 * Terraform and OpenTofu, stack `stackName` (the most recently written one
	 * by default) for Pulumi. Never throws: a state that can't be read comes
	 * back as a problem.
	 */
	async check(
		project: IacProjectDTO,
		inventory: Inventory,
		stackName: string | null = null,
	): Promise<DriftCheck> {
		return usesHttpBackend(project.tool)
			? await this.#checkState(project, inventory)
			: await this.#checkPulumi(project, inventory, stackName);
	}

	/** Every project's drift by id, against one read of what's running. */
	async checkAll(
		projects: IacProjectDTO[],
		userId: string,
	): Promise<Record<string, DriftCheck>> {
		try {
			const inventory = await IacInventoryService.inventory(userId);
			return Object.fromEntries(
				await Promise.all(
					projects.map(
						async (project) =>
							[project.id, await this.check(project, inventory)] as const,
					),
				),
			);
		} catch (cause) {
			return Object.fromEntries(
				projects.map((project) => [project.id, failed(reason(cause))]),
			);
		}
	}

	async #checkState(
		project: IacProjectDTO,
		inventory: Inventory,
	): Promise<DriftCheck> {
		try {
			const body = await IacStateService.read(project);
			return body
				? {
						empty: false,
						problem: null,
						report: detectDrift(body, inventory),
						stack: null,
						stacks: [],
					}
				: failed("Nothing has been written to this state yet.", true);
		} catch (cause) {
			return failed(`Couldn't read the state: ${reason(cause)}`);
		}
	}

	async #checkPulumi(
		project: IacProjectDTO,
		inventory: Inventory,
		stackName: string | null,
	): Promise<DriftCheck> {
		try {
			const files = await IacStateService.pulumiStacks(project);
			const picked = files.find((file) => file.name === stackName) ?? files[0];
			if (!picked) {
				return failed(
					"No Pulumi stack in this project's folder yet. Run pulumi up once with the login command on the State tab.",
					true,
				);
			}
			const body = await IacStateService.pulumiCheckpoint(project, picked.key);
			return {
				empty: false,
				problem: null,
				report: detectPulumiDrift(body, inventory),
				stack: picked.name,
				stacks: files.map((file) => file.name),
			};
		} catch (cause) {
			return failed(`Couldn't read the checkpoint: ${reason(cause)}`);
		}
	}
}

export const IacDriftService = new IacDriftServiceClass();
