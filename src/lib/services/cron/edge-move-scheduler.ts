import { EdgeMoveService } from "../edge-move.service.ts";
import { BaseScheduler } from "./base-scheduler.ts";

/** Twenty-second pass checking the hostnames on their way off Pangolin and moving the records of those that pass. */
export class EdgeMoveScheduler extends BaseScheduler {
	protected readonly label: string;

	protected readonly intervalMs = 20_000;

	protected readonly runOnStart = true;

	/** Ticks every twenty seconds under the `EdgeMove` label, once at start. */
	constructor() {
		super();
		this.label = "EdgeMove";
	}

	/** Runs `EdgeMoveService.advance`. */
	protected async tick(): Promise<void> {
		await EdgeMoveService.advance();
	}
}
