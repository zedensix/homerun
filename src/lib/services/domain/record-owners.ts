import { config, serviceDomain } from "#lib/config.js";
import { MailDomainDTO } from "#lib/dto/mail/domain-dto.js";
import { RedirectDTO } from "#lib/dto/redirect-dto.js";
import { ServiceDTO } from "#lib/dto/service/dto.js";
import { StackDTO } from "#lib/dto/stack-dto.js";
import { WorkstationDTO } from "#lib/dto/workstation/dto.js";
import { coreHosts } from "#lib/server/hostname-owner.js";
import { domainHosts, serviceHostnames } from "#lib/service/domains.js";
import { MailService } from "#lib/services/mail.service.js";
import { splitSource } from "#lib/traefik/redirects.js";
import { workstationHostname } from "#lib/workstation/index.js";

/** The part of a DNS record its owner is worked out from. */
export interface OwnedRecord {
	managed: boolean;
	name: string;
	type: string;
}

/** What Homerun answers for: each hostname's label, and the mail records as `TYPE name`. */
export interface RecordOwners {
	hosts: Map<string, string>;
	mail: Set<string>;
}

const ADDRESS_TYPES = new Set(["A", "AAAA", "CNAME"]);

/** What a record exists for: a service, Homerun itself, mail, or someone adding it by hand. */
export function recordOwner(record: OwnedRecord, owners: RecordOwners): string {
	const name = record.name.toLowerCase();
	if (owners.mail.has(`${record.type} ${name}`)) {
		return "Mail";
	}
	const host = ADDRESS_TYPES.has(record.type) ? owners.hosts.get(name) : null;
	if (host) {
		return host;
	}
	if (name.startsWith("_acme-challenge.")) {
		return "Certificates";
	}
	return record.managed ? "Homerun" : "Added by hand";
}

/** A core host's description as a label: `the status page "Acme"` is `Acme`. */
function coreLabel(description: string): string {
	const label =
		/"(?<name>.+)"$/.exec(description)?.groups?.name ??
		description.replace(/^the /, "");
	return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Reads everything that routes a hostname or needs mail records, for `recordOwner`. */
export async function recordOwners(): Promise<RecordOwners> {
	const [core, services, stacks, redirects, workstations, mailDomains] =
		await Promise.all([
			coreHosts(),
			ServiceDTO.list(),
			StackDTO.list(),
			RedirectDTO.list(),
			WorkstationDTO.listAll(),
			MailDomainDTO.list(),
		]);
	const stackSlugs = new Map(
		stacks.map((stack) => [stack.id, stack.toJSON().slug]),
	);
	const hosts = new Map<string, string>();
	for (const workstation of workstations) {
		const row = workstation.toJSON();
		hosts.set(
			workstationHostname(row, config.baseDomain).toLowerCase(),
			row.name,
		);
	}
	for (const redirect of redirects) {
		const host = splitSource(redirect.toJSON().source)?.host;
		if (host) {
			hosts.set(host.toLowerCase(), "Redirect");
		}
	}
	for (const service of services) {
		const row = service.toJSON();
		const entries = serviceHostnames(
			row,
			row.stackId ? stackSlugs.get(row.stackId) : null,
			serviceDomain(),
		);
		for (const host of domainHosts(entries)) {
			hosts.set(host.toLowerCase(), service.name);
		}
	}
	for (const [host, description] of core) {
		hosts.set(host, coreLabel(description));
	}
	const mailRecords = await Promise.all(
		mailDomains.map((domain) => MailService.records(domain)),
	);
	return {
		hosts,
		mail: new Set(
			mailRecords
				.flat()
				.map((record) => `${record.type} ${record.name.toLowerCase()}`),
		),
	};
}
