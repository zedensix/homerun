import { MailDomainDTO } from "#lib/dto/mail/domain-dto.js";
import { mailDnsHealth } from "#lib/mail/dns-health.js";
import { MailService } from "#lib/services/mail.service.js";

/** Every mail domain's DNS records as public resolvers see them, summed up. */
async function dnsHealth() {
	return await Promise.all(
		(await MailDomainDTO.list()).map(async (domain) =>
			mailDnsHealth(
				{ id: domain.id, name: domain.name },
				await MailService.checkRecords(domain),
			),
		),
	);
}

export const load = async ({ parent }) => {
	await parent();
	return {
		mailDns: dnsHealth().catch(() => null),
		mailStatus: await MailService.status(),
	};
};
