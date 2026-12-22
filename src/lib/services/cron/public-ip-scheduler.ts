import { CrowdsecBuiltinService } from "../crowdsec-builtin.service.ts";
import { DomainDnsService } from "../domain/dns.service.ts";
import { EdgeMoveService } from "../edge-move.service.ts";
import { BaseScheduler } from "./base-scheduler.ts";

/** Five-minute pass keeping the records of domains that follow the public IP, and the built-in CrowdSec's whitelist, on the current address. */
export class PublicIpScheduler extends BaseScheduler {
	protected readonly label: string;

	protected readonly intervalMs = 5 * 60_000;

	protected readonly runOnStart = true;

	#lastIp: string | null = null;

	/** Ticks every five minutes under the `PublicIp` label, once at start. */
	constructor() {
		super();
		this.label = "PublicIp";
	}

	/** Runs `DomainDnsService.followPublicIp`, and moves the hostnames moved off Pangolin and CrowdSec's whitelist when the address changed since the last tick. */
	protected async tick(): Promise<void> {
		const ip = await DomainDnsService.publicIp(true);
		if (this.#lastIp && ip && ip !== this.#lastIp) {
			await EdgeMoveService.repointDirect();
			await CrowdsecBuiltinService.reassert().catch((err: unknown) => {
				this.logger.warn(
					"Couldn't move CrowdSec's whitelist to the new address",
					err,
				);
			});
		}
		this.#lastIp = ip ?? this.#lastIp;
		await DomainDnsService.followPublicIp();
	}
}
