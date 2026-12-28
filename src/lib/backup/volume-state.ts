import type { StateTone } from "#lib/components/status/state.svelte";

export interface VolumeBackupFacts {
	backupEnabled: boolean;
	error: string | null;
	failed: boolean;
	lastSuccessAt: Date | string | null;
	used: boolean;
}

export interface VolumeBackupState {
	label: string;
	title?: string;
	tone: StateTone;
}

const DAY_MS = 86_400_000;

/** Midnight of the day `date` falls on, as a timestamp. */
function startOfDay(date: Date): number {
	return new Date(date).setHours(0, 0, 0, 0);
}

/** A moment as a table shows it: "Today, 03:00", "Yesterday, 03:00", "Tomorrow, 03:00", then "Dec 19, 03:00". */
export function dayAndTime(value: Date | string, now = new Date()): string {
	const date = new Date(value);
	const time = date.toLocaleTimeString("en-GB", {
		hour: "2-digit",
		minute: "2-digit",
	});
	const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS);
	if (days === 0) {
		return `Today, ${time}`;
	}
	if (days === 1) {
		return `Yesterday, ${time}`;
	}
	if (days === -1) {
		return `Tomorrow, ${time}`;
	}
	const day = date.toLocaleDateString("en-US", {
		day: "numeric",
		month: "short",
		...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
	});
	return `${day}, ${time}`;
}

/**
 * How a volume's backups read in a list: when the last one worked, or what's
 * wrong. A volume no service mounts isn't at risk, so having none is only "Off".
 */
export function volumeBackupState(facts: VolumeBackupFacts): VolumeBackupState {
	const last = facts.lastSuccessAt ? dayAndTime(facts.lastSuccessAt) : null;
	if (!facts.backupEnabled) {
		return facts.used && !last
			? { label: "Never", tone: "bad" }
			: {
					label: "Off",
					title: last ? `Last backup: ${last}` : undefined,
					tone: "off",
				};
	}
	if (facts.failed) {
		return {
			label: "Failed",
			title: [facts.error, last && `Last good backup: ${last}`]
				.filter(Boolean)
				.join("\n"),
			tone: "bad",
		};
	}
	return last
		? { label: last, tone: "ok" }
		: { label: "Not yet", title: "Waiting for its first run", tone: "off" };
}

export interface BackupHeadline {
	backedUp: number;
	failed: number;
	unbacked: number;
}

const NUMBERS = [
	"no",
	"one",
	"two",
	"three",
	"four",
	"five",
	"six",
	"seven",
	"eight",
	"nine",
	"ten",
];

/** `count` as a word up to ten, digits past it. */
function inWords(count: number): string {
	return NUMBERS[count] ?? String(count);
}

/** `text` starting with a capital. */
function capitalize(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The Backups page's one-sentence summary: what has no backup or failed, and how the rest is doing. */
export function backupHeadline(headline: BackupHeadline): string {
	const { backedUp, failed, unbacked } = headline;
	const good = backedUp - failed;
	const total = backedUp + unbacked;
	if (total === 0) {
		return "Copies of your volumes, kept somewhere else.";
	}
	const problems = [
		...(unbacked > 0
			? [
					`${inWords(unbacked)} ${unbacked === 1 ? "volume has" : "volumes have"} no backup`,
				]
			: []),
		...(failed > 0
			? [
					`${inWords(failed)} ${unbacked > 0 ? "" : failed === 1 ? "volume " : "volumes "}failed last time`,
				]
			: []),
	];
	if (problems.length === 0) {
		return total === 1
			? "Your volume is backed up."
			: `All ${inWords(total)} volumes in use are backed up.`;
	}
	const rest =
		good === 0
			? ""
			: good === 1
				? " The other one is backed up."
				: ` The other ${inWords(good)} are backed up.`;
	return `${capitalize(problems.join(" and "))}.${rest}`;
}
