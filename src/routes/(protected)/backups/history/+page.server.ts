import { fail } from "@sveltejs/kit";

import { BackupRunDTO } from "#lib/dto/backup-run-dto.js";
import { JobDTO } from "#lib/dto/job-dto.js";
import { ServiceVolumeDTO } from "#lib/dto/service/volume-dto.js";
import { Logger } from "#lib/logger.js";
import { parseListQuery } from "#lib/server/list-query.js";
import { redirectToSignIn } from "#lib/server/sign-in-redirect.js";
import { cancelBackupRun } from "#lib/services/backup/queue.js";
import { backupSummary } from "#lib/services/backup/summary.js";

const logger = new Logger("Backups");

export const load = async ({ parent, url }) => {
	const { preferences } = await parent();
	const query = parseListQuery(
		url,
		{ filterKeys: ["kind", "outcome"] },
		preferences.perPage,
	);
	const [runs, volumeUsers, summary] = await Promise.all([
		BackupRunDTO.listPaged(query),
		ServiceVolumeDTO.usersByVolume(),
		backupSummary(),
	]);
	const logs = await JobDTO.logsFor(
		runs.items.map(({ run }) => run.toJSON().jobId),
	);

	return {
		filtered: query.active,
		page: runs.page,
		perPage: runs.perPage,
		runs: runs.items.map(({ run, volumeName }) => {
			const row = run.toJSON();
			return {
				...row,
				log: (row.jobId && logs.get(row.jobId)) || "",
				usedBy: (volumeUsers.get(row.volumeId) ?? [])
					.map((user) => user.serviceName)
					.join(", "),
				volumeName,
			};
		}),
		summary,
		total: runs.total,
	};
};

export const actions = {
	cancelRun: async ({ request, locals }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const run = await BackupRunDTO.get(
			String((await request.formData()).get("runId") ?? ""),
		);
		if (!run) {
			return fail(404, { error: "That run doesn't exist any more." });
		}
		if (!(await cancelBackupRun(run, locals.user.name || locals.user.email))) {
			return fail(400, { error: "That run already finished." });
		}
		logger.info(
			`Backup run cancelled: run=${run.toJSON().id} user=${locals.user.id}`,
		);
		return { cancelled: true };
	},
};
