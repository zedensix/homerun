import { ServiceAccountService } from "#lib/services/service/account.service.js";

export const load = async () => {
	const accounts = await ServiceAccountService.list();
	return {
		accounts: await Promise.all(
			accounts.map(async (account) => {
				const keys = await ServiceAccountService.listKeys(account.id);
				return {
					...account,
					keyCount: keys.length,
					lastUsedAt: keys
						.map((key) => key.lastRequest)
						.reduce<Date | null>(
							(latest, used) =>
								used && (!latest || used > latest) ? used : latest,
							null,
						),
				};
			}),
		),
	};
};
