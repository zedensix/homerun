import { describe, expect, mock, test } from "bun:test";

mock.module("$app/env", () => ({
	browser: false,
	building: false,
	dev: false,
}));

const { resticRepository } =
	await import("../../../src/lib/services/backup/restic");

function destination(type: "s3" | "sftp") {
	return {
		accessKeyId: "bob",
		backupKeep: 3,
		bucket: "backups",
		decryptSecretAccessKey: () => "hunter2",
		endpoint: type === "s3" ? "https://s3.example.com" : "nas.local:2222",
		region: "us-east-1",
		resticPassword: async () => "restic-password",
		type,
	} as never;
}

const volume = { backupPrefix: "homerun", id: "vol-1" } as never;

describe("resticRepository", () => {
	test("an S3 destination names its bucket so a missing one fails fast", async () => {
		const repository = await resticRepository(destination("s3"), volume);
		expect(repository.repository).toBe(
			"rclone:dest:backups/homerun/restic/vol-1",
		);
		expect(repository.env).toMatchObject({
			HOMERUN_BUCKET: "backups",
			RCLONE_CONFIG_DEST_NO_CHECK_BUCKET: "true",
			RCLONE_CONFIG_DEST_TYPE: "s3",
		});
	});

	test("an SFTP destination's folder is created on demand, not checked", async () => {
		const repository = await resticRepository(destination("sftp"), volume);
		expect(repository.env.HOMERUN_BUCKET).toBeUndefined();
		expect(repository.repository).toBe(
			"rclone:dest:backups/homerun/restic/vol-1",
		);
	});
});
