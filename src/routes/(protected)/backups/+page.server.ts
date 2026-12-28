import { fail } from "@sveltejs/kit";

import { BackupRunDTO } from "#lib/dto/backup-run-dto.js";
import { S3DestinationDTO } from "#lib/dto/s3-destination-dto.js";
import { ServiceVolumeDTO } from "#lib/dto/service/volume-dto.js";
import { StorageVolumeDTO } from "#lib/dto/storage-volume-dto.js";
import { Logger } from "#lib/logger.js";
import { parseListQuery } from "#lib/server/list-query.js";
import { redirectToSignIn } from "#lib/server/sign-in-redirect.js";
import {
	enqueueBackupPrune,
	enqueueVolumeBackup,
} from "#lib/services/backup/queue.js";
import { backupSummary } from "#lib/services/backup/summary.js";
import { nextCronRun } from "#lib/services/cron/expression.js";

const logger = new Logger("Backups");

export const load = async ({ parent, url }) => {
	const { preferences } = await parent();
	const query = parseListQuery(
		url,
		{ filterKeys: ["show"] },
		preferences.perPage,
	);
	const [volumes, destinations, volumeUsers, outcomes] = await Promise.all([
		StorageVolumeDTO.list(),
		S3DestinationDTO.list(),
		ServiceVolumeDTO.usersByVolume(),
		BackupRunDTO.outcomeByVolume(),
	]);
	const byId = new Map(destinations.map((d) => [d.id, d]));
	const q = query.q.toLowerCase();
	const rows = volumes
		.map((volume) => {
			const row = volume.toJSON();
			const destination = byId.get(row.s3DestinationId ?? "");
			return {
				backupEnabled: row.backupEnabled,
				destination: destination
					? { keep: destination.backupKeep, name: destination.name }
					: null,
				id: row.id,
				name: row.name,
				nextRunAt:
					row.backupEnabled && row.backupSchedule
						? nextCronRun(row.backupSchedule, new Date())
						: null,
				outcome: outcomes.get(row.id) ?? null,
				users: (volumeUsers.get(row.id) ?? []).map((user) => user.serviceName),
			};
		})
		.filter((row) => row.backupEnabled || row.users.length > 0)
		.sort(
			(a, b) =>
				Number(a.backupEnabled) - Number(b.backupEnabled) ||
				a.name.localeCompare(b.name),
		);
	const shown = rows.filter(
		(row) =>
			(!query.filters.show?.includes("unbacked") || !row.backupEnabled) &&
			[row.name, ...row.users].some((text) => text.toLowerCase().includes(q)),
	);

	return {
		listed: rows.length,
		page: query.page,
		perPage: query.perPage,
		summary: await backupSummary(outcomes),
		total: shown.length,
		unbacked: rows.filter((row) => !row.backupEnabled).length,
		volumes: shown.slice(query.offset, query.offset + query.limit),
	};
};

export const actions = {
	prune: async ({ locals }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const destinations = await S3DestinationDTO.list();
		if (!destinations.some((destination) => destination.backupKeep)) {
			return fail(400, {
				error:
					"Every destination keeps all its backups: set Backups to keep per volume on a destination first.",
			});
		}
		const entry = await enqueueBackupPrune(locals.user.id);
		logger.info(
			`Backup cleanup queued: job=${entry.id} user=${locals.user.id}`,
		);
		return { queued: true };
	},

	runAll: async ({ locals }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const volumes = (await StorageVolumeDTO.list()).filter(
			(volume) => volume.backupEnabled && volume.s3DestinationId,
		);
		if (volumes.length === 0) {
			return fail(400, { error: "No volume has backups enabled." });
		}
		const now = new Date();
		await Promise.all(
			volumes.map(async (volume) => {
				await volume.update({ backupLastRunAt: now });
				await enqueueVolumeBackup(volume);
			}),
		);
		logger.info(
			`All backups queued: volumes=${volumes.length} user=${locals.user.id}`,
		);
		return { queued: volumes.length };
	},
};
