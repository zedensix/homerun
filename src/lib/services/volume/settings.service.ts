import type { JobDTO } from "#lib/dto/job-dto.js";
import { S3DestinationDTO } from "#lib/dto/s3-destination-dto.js";
import { StorageVolumeDTO } from "#lib/dto/storage-volume-dto.js";
import { Logger } from "#lib/logger.js";
import {
	backupConfigError,
	volumeBackupGuard,
} from "#lib/server/volume-backup-form.js";
import { storageVolumeProblem } from "#lib/storage-volume-input.js";

import { enqueueBackupPurge } from "../backup/queue.ts";
import { repositoryPath } from "../backup/restic.ts";
import { HostDiskService } from "../host-disk.service.ts";

const logger = new Logger("Storage");

/** A volume change refused for the caller's input; nothing was saved. */
export class VolumeSettingsError extends Error {}

export interface VolumeSettingsInput {
	backupEnabled?: boolean;
	backupPreCommand?: string | null;
	backupPreCommandServiceId?: string | null;
	backupPrefix?: string | null;
	backupSchedule?: string | null;
	backupStopServices?: boolean;
	description?: string | null;
	name?: string;
	s3DestinationId?: string | null;
}

/**
 * Creating storage volumes and changing their name and backup settings,
 * shared by the Storage pages and the REST API.
 */
class VolumeSettingsServiceClass {
	/**
	 * Registers a volume (a host path or a Docker volume) and applies any
	 * backup settings given with it. A Docker volume given a `disk` (a host
	 * mount point) is created on that disk right away, so nothing mounting it
	 * first can create it under Docker's own data root.
	 *
	 * @throws {VolumeSettingsError} When a field is invalid; nothing is
	 *   created then.
	 */
	async create(
		input: VolumeSettingsInput & {
			disk?: string | null;
			kind: string | null;
			name: string;
			source: string;
		},
		userId: string,
	): Promise<StorageVolumeDTO> {
		const problem = storageVolumeProblem(input);
		if (problem) {
			throw new VolumeSettingsError(problem);
		}
		const { kind, name, source, description, disk, ...settings } = input;
		const placedOn = kind === "volume" ? disk?.trim() || null : null;
		const volume = await StorageVolumeDTO.create({
			description: description?.trim() || null,
			disk: placedOn,
			kind: kind === "bind" ? "bind" : "volume",
			name: name.trim(),
			source: source.trim(),
			userId,
		});
		try {
			await this.apply(volume, settings);
			if (placedOn) {
				await HostDiskService.place(source.trim(), placedOn).catch(
					(err: unknown) => {
						throw new VolumeSettingsError(
							`Couldn't create the volume on ${placedOn}: ${err instanceof Error ? err.message : String(err)}`,
						);
					},
				);
			}
		} catch (err) {
			await volume.delete();
			throw err;
		}
		logger.info(
			`Storage volume created: volume=${volume.id} kind=${kind} disk=${placedOn ?? "default"} user=${userId}`,
		);
		return volume;
	}

	/**
	 * Registers a new Docker volume that starts as a copy of `from` (a volume
	 * name or host path). Only the row is written: the worker fills it from
	 * `from` on the first deploy that mounts it, leaving `from` untouched. A
	 * `disk` places the copy on that host disk, like the volume it copies.
	 *
	 * @throws {VolumeSettingsError} When the name is blank.
	 */
	async duplicate(input: {
		disk?: string | null;
		from: string;
		name: string;
		serviceSlug: string;
		userId: string;
	}): Promise<StorageVolumeDTO> {
		const name = input.name.trim();
		if (!name) {
			throw new VolumeSettingsError("Name is required.");
		}
		const safe = name.toLowerCase().replaceAll(/[^a-z0-9_.-]+/g, "-");
		const suffix = crypto.randomUUID().slice(0, 8);
		const volume = await StorageVolumeDTO.create({
			description: `Copy of ${input.from}`,
			disk: input.disk ?? null,
			kind: "volume",
			name,
			seedFrom: input.from,
			source:
				`homerun-${input.serviceSlug}-${safe}`.slice(0, 180) + `-${suffix}`,
			userId: input.userId,
		});
		logger.info(
			`Storage volume duplicated: volume=${volume.id} from=${input.from} user=${input.userId}`,
		);
		return volume;
	}

	/**
	 * Deletes `volume`'s row (its mounts go with it, the Docker volume or host
	 * path stays) and, with `deleteBackups`, queues the deletion of its restic
	 * repository on its backup destination, which nothing else would ever
	 * clean up once the volume is gone.
	 *
	 * @returns The queued deletion job, or null when nothing was queued.
	 */
	async delete(
		volume: StorageVolumeDTO,
		options: { deleteBackups: boolean; userId: string },
	): Promise<JobDTO | null> {
		const destination =
			options.deleteBackups && volume.s3DestinationId
				? await S3DestinationDTO.get(volume.s3DestinationId)
				: null;
		const repository = repositoryPath(volume);
		await volume.delete();
		logger.info(
			`Storage volume deleted: volume=${volume.id} backups=${destination ? "deleted" : "kept"} user=${options.userId}`,
		);
		if (!destination) {
			return null;
		}
		return await enqueueBackupPurge(
			destination,
			[repository],
			`Delete the backups of ${volume.name}`,
			options.userId,
		);
	}

	/**
	 * Applies the fields `input` carries to `volume`. Turning backups on
	 * without a schedule picks the default nightly one.
	 *
	 * @throws {VolumeSettingsError} When the name is blank or the backup
	 *   settings don't hold together; nothing is saved then.
	 */
	async apply(
		volume: StorageVolumeDTO,
		input: VolumeSettingsInput,
	): Promise<void> {
		if (input.name !== undefined && !input.name.trim()) {
			throw new VolumeSettingsError("Name is required.");
		}
		const row = volume.toJSON();
		const backupEnabled = input.backupEnabled ?? row.backupEnabled;
		const backupSchedule =
			input.backupSchedule === undefined
				? row.backupSchedule
				: input.backupSchedule?.trim() || null;
		const s3DestinationId =
			input.s3DestinationId === undefined
				? row.s3DestinationId
				: input.s3DestinationId || null;
		const configError = await backupConfigError({
			enabled: backupEnabled,
			s3DestinationId,
			schedule: backupSchedule,
		});
		if (configError) {
			throw new VolumeSettingsError(configError);
		}
		const guard = await volumeBackupGuard(
			{
				backupPreCommand:
					input.backupPreCommand === undefined
						? row.backupPreCommand
						: input.backupPreCommand,
				backupPreCommandServiceId:
					input.backupPreCommandServiceId === undefined
						? row.backupPreCommandServiceId
						: input.backupPreCommandServiceId,
				backupStopServices: input.backupStopServices ?? row.backupStopServices,
			},
			volume,
		);
		if (guard.error !== null) {
			throw new VolumeSettingsError(guard.error);
		}
		await volume.update({
			backupEnabled,
			backupPrefix:
				input.backupPrefix === undefined
					? row.backupPrefix
					: input.backupPrefix?.trim() || null,
			backupSchedule,
			s3DestinationId,
			...guard.fields,
			...(input.name === undefined ? {} : { name: input.name.trim() }),
			...(input.description === undefined
				? {}
				: { description: input.description?.trim() || null }),
		});
	}
}

export const VolumeSettingsService = new VolumeSettingsServiceClass();
