import { DomainDnsService } from "../domain/dns.service.ts";
import { BaseScheduler } from "./base-scheduler.ts";

/** Five-minute pass keeping the records of domains that follow the public IP on the current one. */
export class PublicIpScheduler extends BaseScheduler {
	protected readonly label: string;

	protected readonly intervalMs = 5 * 60_000;

	protected readonly runOnStart = true;

	/** Ticks every five minutes under the `PublicIp` label, once at start. */
	constructor() {
		super();
		this.label = "PublicIp";
	}

	/** Runs `DomainDnsService.followPublicIp`. */
	protected async tick(): Promise<void> {
		await DomainDnsService.followPublicIp();
	}
}
