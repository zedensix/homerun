import { SiteTunnelService } from "../site-tunnel.service.ts";
import { BaseScheduler } from "./base-scheduler.ts";

/** Ten-second pass handing the sites to the tunnel and reading back which are connected. */
export class SiteTunnelScheduler extends BaseScheduler {
	protected readonly label: string;

	protected readonly intervalMs = 10_000;

	protected readonly runOnStart = true;

	/** Ticks every ten seconds under the `SiteTunnel` label, once at start. */
	constructor() {
		super();
		this.label = "SiteTunnel";
	}

	/** Runs `SiteTunnelService.sync`. */
	protected async tick(): Promise<void> {
		await SiteTunnelService.sync();
	}
}
