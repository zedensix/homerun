export const HISTORY_DAYS = 60;

const DAY_MS = 24 * 60 * 60 * 1000;

const OUTAGE_SHARE = 0.01;

export interface DayProbes {
	checks: number;
	day: string;
	ok: number;
	serviceId: string;
}

export interface HistoryDay {
	day: string;
	/** Whether at least one in a hundred of the day's probes failed. */
	outage: boolean;
	/** Whether anything probed the service that day. */
	probed: boolean;
}

export interface ServiceHistory {
	days: HistoryDay[];
	/** The share of probes that passed over the whole window, null without any. */
	uptime: number | null;
}

/** Midnight UTC of the first day the history shows. */
export function historyStart(now: Date): Date {
	return new Date(
		Date.UTC(
			now.getUTCFullYear(),
			now.getUTCMonth(),
			now.getUTCDate() - HISTORY_DAYS + 1,
		),
	);
}

/** Every service's last 60 days, oldest first, with the days nothing probed it filled in. */
export function serviceHistories(
	serviceIds: string[],
	rows: DayProbes[],
	now: Date,
): Record<string, ServiceHistory> {
	const start = historyStart(now).getTime();
	const byKey = new Map(
		rows.map((row) => [`${row.serviceId}:${row.day}`, row]),
	);
	return Object.fromEntries(
		serviceIds.map((id) => {
			let checks = 0;
			let ok = 0;
			const days = Array.from({ length: HISTORY_DAYS }, (_, index) => {
				const day = new Date(start + index * DAY_MS).toISOString().slice(0, 10);
				const probes = byKey.get(`${id}:${day}`);
				checks += probes?.checks ?? 0;
				ok += probes?.ok ?? 0;
				return {
					day,
					outage: probes
						? (probes.checks - probes.ok) / probes.checks >= OUTAGE_SHARE
						: false,
					probed: probes !== undefined,
				};
			});
			return [id, { days, uptime: checks ? ok / checks : null }];
		}),
	);
}

/** An uptime share as "99.98%", rounded down so a page never claims 100% after an outage. */
export function uptimeLabel(uptime: number | null): string {
	return uptime === null
		? "Not probed yet"
		: `${Number((Math.floor(uptime * 10_000) / 100).toFixed(2))}%`;
}
