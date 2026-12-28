import { createCipheriv, randomBytes, scryptSync } from "node:crypto";

import type { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";

import {
	backupRun,
	domain,
	instanceSettings,
	mailAlias,
	mailDomain,
	mailMailbox,
	objectStore,
	publicBucket,
	redirect,
	s3Destination,
	service,
	serviceVolume,
	site,
	storageVolume,
	user,
} from "../../src/lib/server/db/schema";

/** The auth secret design mode runs the app with, which its stored secrets are keyed by. */
const DESIGN_AUTH_SECRET = "design-mode-secret-not-for-production-use-0000";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type Db = ReturnType<typeof drizzle>;

interface Seed {
	db: Db;
	now: number;
	services: Map<string, string>;
	userId: string;
}

/** Encrypts a made-up credential the way the app's own secrets service does. */
function encrypt(plaintext: string): string {
	const key = scryptSync(DESIGN_AUTH_SECRET, "homerun-registry-secrets", 32);
	const iv = randomBytes(12);
	const cipher = createCipheriv("aes-256-gcm", key, iv);
	const text = Buffer.concat([
		cipher.update(plaintext, "utf8"),
		cipher.final(),
	]);
	return [iv, cipher.getAuthTag(), text]
		.map((part) => part.toString("base64"))
		.join(".");
}

async function seedVolumes({ db, now, services, userId }: Seed): Promise<void> {
	const stamps = {
		createdAt: new Date(now - 30 * DAY),
		updatedAt: new Date(now - DAY),
	};
	const offsite = crypto.randomUUID();
	const nas = crypto.randomUUID();
	await db.insert(s3Destination).values([
		{
			...stamps,
			accessKeyId: "AKIAEXAMPLE",
			backupKeep: 14,
			bucket: "backups",
			endpoint: "https://s3.example.com",
			id: offsite,
			name: "Offsite",
			region: "eu-central-1",
			secretAccessKeyEnc: encrypt("example-secret"),
			userId,
		},
		{
			...stamps,
			accessKeyId: "backup",
			bucket: "backups/homerun",
			capacityCheckedAt: new Date(now - HOUR),
			capacityFreeBytes: Math.round(1.4 * 1024 ** 4),
			capacityTotalBytes: 4 * 1024 ** 4,
			capacityUsedBytes: Math.round(2.6 * 1024 ** 4),
			endpoint: "nas.example.com:22",
			id: nas,
			name: "Home NAS",
			region: "",
			secretAccessKeyEnc: encrypt("example-secret"),
			type: "sftp",
			userId,
		},
	]);

	const volumes = [
		{ backup: offsite, name: "analytics-data", uses: ["umami"] },
		{ backup: null, name: "assistant-models", uses: ["assistant"] },
		{ backup: offsite, name: "blog-uploads", uses: ["blog"] },
		{ backup: offsite, name: "drive-files", uses: ["drive", "web"] },
		{ backup: nas, name: "mcp-data", uses: ["mcp"] },
		{ backup: null, name: "old-photos", uses: [] },
		{ backup: offsite, failed: true, name: "server-data", uses: ["server"] },
	];
	for (const [i, volume] of volumes.entries()) {
		const id = crypto.randomUUID();
		await db.insert(storageVolume).values({
			...stamps,
			backupEnabled: volume.backup !== null,
			backupLastRunAt: volume.backup ? new Date(now - 7 * HOUR) : null,
			backupSchedule: volume.backup ? "0 3 * * *" : null,
			createdAt: new Date(now - (i + 1) * DAY),
			id,
			kind: "volume",
			name: volume.name,
			s3DestinationId: volume.backup,
			source: volume.name,
			userId,
		});
		for (const slug of volume.uses) {
			const serviceId = services.get(slug);
			if (serviceId) {
				await db.insert(serviceVolume).values({
					containerPath: "/data",
					createdAt: stamps.createdAt,
					id: crypto.randomUUID(),
					serviceId,
					volumeId: id,
				});
			}
		}
		if (!volume.backup) {
			continue;
		}
		await db.insert(backupRun).values(
			[0, 1, 2].map((day) => {
				const at = now - 7 * HOUR - day * DAY + i * MINUTE;
				const failed = volume.failed === true && day === 0;
				return {
					error: failed ? "Connection to s3.example.com refused" : null,
					finishedAt: new Date(at + (2 + i) * MINUTE),
					id: crypto.randomUUID(),
					key: failed ? null : `snapshot-${day + 1}`,
					sizeBytes: failed ? null : (i + 1) * 310 * 1024 ** 2,
					startedAt: new Date(at),
					success: !failed,
					volumeId: id,
				};
			}),
		);
	}
}

async function seedNetworking({ db, now, userId }: Seed): Promise<void> {
	const createdAt = new Date(now - 20 * DAY);
	const homelab = crypto.randomUUID();
	await db.insert(site).values([
		{
			createdAt,
			id: homelab,
			lastSeenAt: new Date(now + 7 * DAY),
			name: "Homelab",
			secretHash: "design",
			userId,
		},
		{
			createdAt,
			id: crypto.randomUUID(),
			lastSeenAt: new Date(now - 4 * DAY),
			name: "Office",
			secretHash: "design",
			userId,
		},
	]);
	const redirects = [
		{ destination: "https://www.example.com", source: "example.com" },
		{ destination: "https://www.example.com", source: "old.example.com" },
		{
			destination: "https://blog.example.com/2026",
			permanent: false,
			source: "news.example.com",
		},
		{
			destination: "http://192.0.2.4:8123",
			proxy: true,
			siteId: homelab,
			source: "home.example.com",
		},
		{
			destination: "https://www.example.com/sale",
			enabled: false,
			permanent: false,
			source: "sale.example.com",
		},
	];
	await db.insert(redirect).values(
		redirects.map((row, i) => ({
			...row,
			createdAt: new Date(now - (i + 1) * DAY),
			id: crypto.randomUUID(),
			updatedAt: createdAt,
			userId,
		})),
	);
	await db.insert(domain).values(
		["example.com", "example.org"].map((name) => ({
			createdAt,
			id: crypto.randomUUID(),
			name,
			userId,
		})),
	);
}

async function seedMail({ db, now }: Seed): Promise<void> {
	const stamps = {
		createdAt: new Date(now - 12 * DAY),
		updatedAt: new Date(now - DAY),
	};
	await db
		.update(instanceSettings)
		.set({ mailEnabled: true, mailHostname: "mail.example.com" });
	for (const [name, boxes, aliases] of [
		["example.com", ["ada", "support", "noreply"], ["hello", "billing"]],
		["example.org", ["contact"], []],
	] as const) {
		const domainId = crypto.randomUUID();
		await db.insert(mailDomain).values({
			...stamps,
			dkimPrivateKeyEnc: encrypt("design"),
			dkimPublicKey: "MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDdesign",
			id: domainId,
			name,
		});
		await db.insert(mailMailbox).values(
			boxes.map((localPart) => ({
				...stamps,
				domainId,
				id: crypto.randomUUID(),
				kind:
					localPart === "noreply" ? ("noreply" as const) : ("mailbox" as const),
				localPart,
				passwordHash: "design",
				quotaMb: localPart === "ada" ? 5120 : null,
			})),
		);
		if (aliases.length > 0) {
			await db.insert(mailAlias).values(
				aliases.map((localPart) => ({
					...stamps,
					destinations: [`support@${name}`, `ada@${name}`],
					domainId,
					id: crypto.randomUUID(),
					localPart,
				})),
			);
		}
	}
}

async function seedObjectStorage(
	{ db, now, userId }: Seed,
	storePort: number,
): Promise<void> {
	const storeId = crypto.randomUUID();
	const createdAt = new Date(now - 15 * DAY);
	await db.insert(objectStore).values({
		accessKeyId: "AKIAEXAMPLE",
		createdAt,
		endpoint: `http://127.0.0.1:${storePort}`,
		id: storeId,
		kind: "s3",
		name: "Demo store",
		region: "eu-central-1",
		secretAccessKeyEnc: encrypt("example-secret"),
		updatedAt: createdAt,
		userId,
	});
	await db
		.insert(publicBucket)
		.values({ bucket: "public-assets", createdAt, storeId });
}

/**
 * Fills the pages under Data and Networking with made-up data: volumes and
 * their backups, destinations, an object store served by the mock worker on
 * `storePort`, sites, redirects, domains and the mail server's domains,
 * mailboxes and aliases.
 */
export async function seedData(
	pglite: PGlite,
	storePort: number,
): Promise<void> {
	const db = drizzle(pglite);
	const [owner] = await db.select({ id: user.id }).from(user).limit(1);
	const services = await db
		.select({ id: service.id, slug: service.slug })
		.from(service);
	const seed: Seed = {
		db,
		now: Date.now(),
		services: new Map(services.map((row) => [row.slug, row.id])),
		userId: owner.id,
	};
	await seedVolumes(seed);
	await seedNetworking(seed);
	await seedMail(seed);
	await seedObjectStorage(seed, storePort);
}
