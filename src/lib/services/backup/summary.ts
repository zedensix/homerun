import type { VolumeBackupOutcome } from "#lib/dto/backup-run-dto.js";
import { BackupRunDTO } from "#lib/dto/backup-run-dto.js";
import { S3DestinationDTO } from "#lib/dto/s3-destination-dto.js";
import { StorageVolumeDTO } from "#lib/dto/storage-volume-dto.js";

export interface BackupSummary {
	/** Volumes with backups turned on. */
	backedUp: number;
	/** Of those, how many failed the last time they ran. */
	failed: number;
	/** Whether any destination deletes old backups, so a cleanup has something to do. */
	prunable: boolean;
	/** Volumes a service uses that nothing backs up. */
	unbacked: number;
}

/**
 * The counts behind the Backups pages' summary sentence and header buttons.
 * `outcomes` takes `BackupRunDTO.outcomeByVolume()` when the page loaded it
 * already.
 */
export async function backupSummary(
	outcomes?: Map<string, VolumeBackupOutcome>,
): Promise<BackupSummary> {
	const [enabled, counts, destinations, results] = await Promise.all([
		StorageVolumeDTO.listBackupEnabled(),
		StorageVolumeDTO.counts(),
		S3DestinationDTO.list(),
		outcomes ?? BackupRunDTO.outcomeByVolume(),
	]);
	return {
		backedUp: enabled.length,
		failed: enabled.filter((volume) => results.get(volume.id)?.failed).length,
		prunable: destinations.some((destination) => destination.backupKeep),
		unbacked: counts.unbacked,
	};
}
