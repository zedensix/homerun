import { RevisionService } from "#lib/services/revision.service.js";

export const load = async ({ parent }) => {
	const { service } = await parent();
	const revisions = await RevisionService.history(service);
	return { revisions: revisions.map(({ log: _log, ...row }) => row) };
};
