import type { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";

import type { PipelineStatus } from "../../src/lib/pipelines/types";
import {
	backupRun,
	blockedHit,
	cronJob,
	cronJobRun,
	instanceSettings,
	ipBan,
	job,
	pipelineRun,
	remoteHost,
	repository,
	resourceIncident,
	service,
	statSample,
	statusPage,
	statusPageService,
	storageVolume,
	traceSpan,
	uptimeCheck,
	user,
	workstation,
	workstationPreset,
} from "../../src/lib/server/db/schema";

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

/**
 * Fills the pages under Operations and Workstations with made-up data:
 * remote hosts, cron jobs and their runs, backups, status pages with sixty
 * days of checks, watched repositories and their CI runs, workstations,
 * resource incidents, blocked addresses, traces and the job queue.
 */
export async function seedOperations(pglite: PGlite): Promise<void> {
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
	const hosts = await seedHosts(seed);
	await seedCronJobs(seed);
	await seedBackups(seed);
	await seedStatusPages(seed);
	await seedPipelines(seed);
	await seedWorkstations(seed, hosts);
	await seedIncidents(seed, hosts);
	await seedBlocked(seed);
	await seedTracesAndJobs(seed);
}

async function seedHosts({ db, now, userId }: Seed): Promise<string[]> {
	await db
		.update(instanceSettings)
		.set({ sshHost: "host.docker.internal", sshPort: 22, sshUser: "deploy" });
	const existing = await db
		.select({ id: remoteHost.id, name: remoteHost.name })
		.from(remoteHost);
	if (existing.length > 0) {
		return existing.map((row) => row.id);
	}
	const hosts = ["build-01", "build-02", "nas"].map((name, i) => ({
		agentUrl: `https://${name}.example.com:9443`,
		createdAt: new Date(now - (20 - i) * DAY),
		id: crypto.randomUUID(),
		kind: "agent" as const,
		name,
		sshHost: name === "nas" ? null : `${name}.example.com`,
		sshPort: 22,
		sshUser: name === "nas" ? null : "deploy",
		updatedAt: new Date(now),
		userId,
	}));
	await db.insert(remoteHost).values(hosts);
	return hosts.map((row) => row.id);
}

async function seedCronJobs({ db, now, userId }: Seed): Promise<void> {
	const jobs = [
		{
			command: "bun run reminders",
			enabled: true,
			image: "ghcr.io/acme/billing",
			kind: "image" as const,
			name: "Send invoice reminders",
			ranAgo: 5 * HOUR,
			schedule: "0 13 * * 1-5",
			success: false,
			took: 14,
		},
		{
			enabled: true,
			kind: "script" as const,
			name: "Refresh exchange rates",
			ranAgo: 24 * MINUTE,
			runtime: "bun" as const,
			schedule: "0 * * * *",
			source: 'console.log("rates refreshed");',
			success: true,
			took: 2,
		},
		{
			command: "find /tmp -mtime +7 -delete",
			enabled: true,
			kind: "exec" as const,
			name: "Clear old temporary files",
			ranAgo: 2 * DAY,
			schedule: "0 4 * * 0",
			success: true,
			took: 41,
		},
		{
			enabled: false,
			image: "ghcr.io/acme/search",
			kind: "image" as const,
			name: "Rebuild search index",
			ranAgo: 9 * DAY,
			schedule: "0 2 * * 1",
			success: true,
			took: 244,
		},
	];
	for (const [i, entry] of jobs.entries()) {
		const { ranAgo, success, took, ...values } = entry;
		const id = crypto.randomUUID();
		await db.insert(cronJob).values({
			...values,
			createdAt: new Date(now - (i + 12) * DAY),
			id,
			lastRunAt: new Date(now - ranAgo),
			updatedAt: new Date(now),
			userId,
		});
		await db.insert(cronJobRun).values(
			[0, 1, 2, 3].map((n) => {
				const at = now - ranAgo - n * DAY;
				const ok = n > 0 || success;
				return {
					cronJobId: id,
					error: ok ? null : "Exited with code 1",
					exitCode: ok ? 0 : 1,
					finishedAt: new Date(at + (took + n) * 1000),
					id: crypto.randomUUID(),
					output: ok
						? "Starting\nDone\n"
						: "Starting\nConnection to smtp.example.com refused\n",
					startedAt: new Date(at),
					success: ok,
					trigger: n === 2 ? ("manual" as const) : ("cron" as const),
				};
			}),
		);
	}
}

async function seedBackups({ db, now, userId }: Seed): Promise<void> {
	const existing = await db
		.select({ id: storageVolume.id })
		.from(storageVolume);
	if (existing.length > 0) {
		return;
	}
	for (const [i, name] of ["drive-files", "analytics-data"].entries()) {
		const id = crypto.randomUUID();
		const at = now - 9 * HOUR - i * MINUTE;
		await db.insert(storageVolume).values({
			backupEnabled: true,
			backupLastRunAt: new Date(at),
			backupSchedule: "0 3 * * *",
			createdAt: new Date(now - 30 * DAY),
			id,
			kind: "volume",
			name,
			source: name,
			updatedAt: new Date(now),
			userId,
		});
		await db.insert(backupRun).values({
			finishedAt: new Date(at + 4 * MINUTE),
			id: crypto.randomUUID(),
			sizeBytes: 640 * 1024 ** 2,
			startedAt: new Date(at),
			success: true,
			volumeId: id,
		});
	}
}

async function seedStatusPages({
	db,
	now,
	services,
	userId,
}: Seed): Promise<void> {
	const pages = [
		{
			domains: ["status.example.com"],
			isPublic: true,
			members: ["web", "server", "shop"],
			name: "Acme status",
			slug: "acme",
		},
		{
			domains: [],
			isPublic: false,
			members: ["drive", "analytics"],
			name: "Homelab",
			slug: "homelab",
		},
	];
	const down: Record<string, number[]> = {
		analytics: [51],
		server: [38],
		shop: [18, 1, 0],
	};
	for (const page of pages) {
		const { members, ...values } = page;
		const id = crypto.randomUUID();
		await db.insert(statusPage).values({
			...values,
			createdAt: new Date(now - 60 * DAY),
			id,
			scope: "custom",
			updatedAt: new Date(now),
			userId,
		});
		for (const slug of members) {
			const serviceId = services.get(slug);
			if (!serviceId) {
				continue;
			}
			await db.insert(statusPageService).values({
				id: crypto.randomUUID(),
				serviceId,
				statusPageId: id,
			});
			await db.insert(uptimeCheck).values(
				Array.from({ length: 60 * 8 }, (_, i) => {
					const daysAgo = Math.floor(i / 8);
					const ok = !(down[slug]?.includes(daysAgo) && i % 8 < 3);
					return {
						checkedAt: new Date(now - i * 3 * HOUR),
						detail: ok ? null : "connection refused",
						id: crypto.randomUUID(),
						kind: "internal" as const,
						latencyMs: ok ? 12 + (i % 9) : null,
						ok,
						serviceId,
					};
				}),
			);
		}
	}
}

async function seedPipelines({
	db,
	now,
	services,
	userId,
}: Seed): Promise<void> {
	const ids = new Map<string, string>();
	for (const name of ["api", "web", "billing", "docs"]) {
		const id = crypto.randomUUID();
		ids.set(name, id);
		await db.insert(repository).values({
			createdAt: new Date(now - 20 * DAY),
			defaultBranch: "main",
			fullName: `acme/${name}`,
			id,
			pipelinesSyncedAt: new Date(now - 3 * MINUTE),
			providerId: "github",
			providerKind: "github",
			updatedAt: new Date(now),
			userId,
			webUrl: `https://github.com/acme/${name}`,
		});
	}
	const runs: [
		string,
		string,
		string,
		string,
		PipelineStatus,
		number,
		number,
	][] = [
		[
			"Add invoice export endpoint",
			"api",
			"main",
			"Test and build",
			"running",
			MINUTE,
			0,
		],
		[
			"Fix checkout total rounding",
			"web",
			"main",
			"Deploy",
			"success",
			2 * HOUR,
			192,
		],
		[
			"Upgrade queue client",
			"billing",
			"main",
			"Deploy",
			"success",
			3 * HOUR,
			108,
		],
		["New pricing page", "web", "main", "Deploy", "success", 26 * HOUR, 185],
		[
			"Rewrite getting started",
			"docs",
			"docs-rewrite",
			"Test and build",
			"failure",
			4 * DAY,
			22,
		],
	];
	for (const [i, run] of runs.entries()) {
		const [title, repo, branch, name, status, ago, seconds] = run;
		const at = now - ago;
		const finishedAt = seconds ? new Date(at + seconds * 1000) : null;
		await db.insert(pipelineRun).values({
			actor: "ada",
			billableMinutes: Math.ceil(seconds / 60),
			branch,
			commitSha: `a41f9c2${i}d13bb0f7e5a6c98812ab44d0c9e7f21`,
			costUsd: Math.ceil(seconds / 60) * 0.006,
			createdAt: new Date(at),
			durationMs: seconds ? seconds * 1000 : null,
			event: "push",
			externalId: String(9000 + i),
			finishedAt,
			id: crypto.randomUUID(),
			jobs: ["test", "build"].map((jobName, n) => ({
				attempt: 1,
				billableMinutes: Math.ceil(seconds / 120),
				costUsd: Math.ceil(seconds / 120) * 0.006,
				durationMs: seconds ? seconds * 500 : null,
				finishedAt: seconds
					? new Date(at + (n + 1) * seconds * 500).toISOString()
					: null,
				labels: ["ubuntu-latest"],
				name: jobName,
				runner: "GitHub Actions 4",
				stage: null,
				startedAt: new Date(at + n * seconds * 500).toISOString(),
				status: n === 0 && status === "failure" ? "success" : status,
				steps: [],
				url: null,
			})),
			name,
			number: 120 + i,
			provider: "github",
			queueMs: 4000,
			repositoryId: ids.get(repo) ?? "",
			startedAt: new Date(at),
			status,
			title,
			traceServiceId: services.get("web") ?? null,
			updatedAt: new Date(now),
			url: `https://github.com/acme/${repo}/actions/runs/${9000 + i}`,
		});
	}
}

async function seedWorkstations(
	{ db, now, userId }: Seed,
	hosts: string[],
): Promise<void> {
	const rows = [
		{
			branch: "main",
			name: "Storefront",
			repo: "web",
			state: "running",
			used: 0,
		},
		{
			branch: "invoice-export",
			host: hosts[0],
			name: "Invoice export",
			repo: "api",
			state: "running",
			used: 40 * MINUTE,
		},
		{
			branch: "main",
			name: "Docs rewrite",
			repo: "docs",
			state: "stopped",
			used: 4 * DAY,
		},
	] as const;
	const seeded = rows.map((row) => ({ ...row, id: crypto.randomUUID() }));
	await db.insert(workstation).values(
		seeded.map((row, i) => ({
			createdAt: new Date(now - (i + 6) * DAY),
			desiredState: row.state,
			gitBranch: row.branch,
			gitUrl: `https://github.com/acme/${row.repo}.git`,
			id: row.id,
			name: row.name,
			passwordEnc: "",
			remoteHostId: "host" in row ? row.host : null,
			slug: row.name.toLowerCase().replaceAll(" ", "-"),
			updatedAt: new Date(now - row.used),
			userId,
		})),
	);
	await db.insert(statSample).values(
		seeded.flatMap((row) =>
			Array.from({ length: 96 }, (_, i) => ({
				cpuPercent: 12 + 9 * Math.sin(i / 7) + (i % 5) * 2,
				createdAt: new Date(now - row.used - i * 15 * MINUTE),
				id: crypto.randomUUID(),
				memUsedMb: 900 + 220 * Math.sin(i / 11),
				workstationId: row.id,
			})),
		),
	);
	await db.insert(workstationPreset).values({
		createdAt: new Date(now - 8 * DAY),
		description: "Bun, Node and the shared editor settings",
		extensions: ["svelte.svelte-vscode", "bradlc.vscode-tailwindcss"],
		id: crypto.randomUUID(),
		name: "Web project",
		updatedAt: new Date(now - 2 * DAY),
		userId,
	});
}

async function seedIncidents(
	{ db, now }: Seed,
	hosts: string[],
): Promise<void> {
	const incidents = [
		{
			ago: 20 * MINUTE,
			host: null,
			kind: "memory",
			level: "soft",
			open: true,
			peak: 88,
		},
		{
			ago: 26 * HOUR,
			host: hosts[0],
			kind: "cpu",
			level: "hard",
			open: false,
			peak: 97,
		},
		{
			ago: 6 * DAY,
			host: null,
			kind: "disk",
			level: "soft",
			open: false,
			peak: 86,
		},
	] as const;
	await db.insert(resourceIncident).values(
		incidents.map((entry) => ({
			causes: [
				{ amount: "62%, 2.5 cores", label: "web" },
				{ amount: "12%, 0.5 cores", label: "postgres" },
			],
			id: crypto.randomUUID(),
			kind: entry.kind,
			lastNotifiedAt: new Date(now - entry.ago),
			level: entry.level,
			peakPercent: entry.peak,
			remoteHostId: entry.host,
			resolvedAt: entry.open ? null : new Date(now - entry.ago + 18 * MINUTE),
			samples: Array.from({ length: 18 }, (_, i) => ({
				at: now - entry.ago + i * MINUTE,
				percents: {
					cpu: 40 + Math.round(20 * Math.sin(i / 3)),
					[entry.kind]: entry.peak - Math.abs(9 - i),
				},
			})),
			startedAt: new Date(now - entry.ago),
		})),
	);
}

async function seedBlocked({ db, now, services }: Seed): Promise<void> {
	const addresses = [
		{
			asName: "Example Hosting",
			country: "NL",
			ip: "203.0.113.24",
			path: "/.env",
		},
		{
			asName: "Example Cloud",
			country: "US",
			ip: "198.51.100.7",
			path: "/wp-login.php",
		},
		{
			asName: "Example Telecom",
			country: "BR",
			ip: "192.0.2.145",
			path: "/.git/config",
		},
	];
	await db.insert(ipBan).values(
		addresses.map((entry, i) => ({
			createdAt: new Date(now - (i + 1) * 5 * HOUR),
			expiresAt: i === 2 ? null : new Date(now + (i + 1) * DAY),
			host: "blog.homerun.test",
			intel: {
				abuseEmail: "abuse@example.com",
				asn: 64_500 + i,
				asName: entry.asName,
				country: entry.country,
				hostname: null,
				lookedUpAt: new Date(now).toISOString(),
				network: null,
				networkName: null,
				org: entry.asName,
				registry: null,
			},
			ip: entry.ip,
			reason: `Requested ${entry.path}`,
			userAgent: "curl/8.5.0",
		})),
	);
	await db.insert(blockedHit).values(
		addresses.flatMap((entry, i) =>
			Array.from({ length: 12 - i * 3 }, (_, n) => ({
				createdAt: new Date(now - (i + 1) * 5 * HOUR - n * 40 * MINUTE),
				host: "blog.homerun.test",
				ip: entry.ip,
				path: entry.path,
				pattern: entry.path,
				serviceId: services.get(n % 2 ? "blog" : "shop") ?? null,
				userAgent: "curl/8.5.0",
			})),
		),
	);
}

async function seedTracesAndJobs({
	db,
	now,
	services,
	userId,
}: Seed): Promise<void> {
	const jobs = [
		{
			ago: 30_000,
			slug: "blog",
			status: "running",
			title: "Deploy Blog",
			took: 0,
			type: "deploy",
		},
		{
			ago: 2 * HOUR,
			slug: "drive",
			status: "succeeded",
			title: "Deploy Drive",
			took: 48,
			type: "deploy",
		},
		{
			ago: 9 * HOUR,
			slug: null,
			status: "succeeded",
			title: "Back up drive-files",
			took: 240,
			type: "backup",
		},
		{
			ago: 30 * HOUR,
			slug: "web",
			status: "failed",
			title: "Deploy Web",
			took: 74,
			type: "deploy",
		},
		{
			ago: 3 * DAY,
			slug: null,
			status: "succeeded",
			title: "Docker cleanup",
			took: 31,
			type: "docker_cleanup",
		},
	] as const;
	for (const [i, entry] of jobs.entries()) {
		const id = crypto.randomUUID();
		const at = now - entry.ago;
		const failed = entry.status === "failed";
		await db.insert(job).values({
			attempts: 1,
			createdAt: new Date(at - 2000),
			error: failed ? "Health check failed: connection refused on :8080" : null,
			finishedAt: entry.took ? new Date(at + entry.took * 1000) : null,
			heartbeatAt: new Date(now),
			id,
			log: `Pulling the image\nStarting the container\n${failed ? "Health check failed" : "Done"}`,
			payload: {},
			runAt: new Date(at - 2000),
			serviceId: entry.slug ? (services.get(entry.slug) ?? null) : null,
			startedAt: new Date(at),
			status: entry.status,
			title: entry.title,
			type: entry.type,
			userId,
			workerVersion: "0.80.0",
		});
		if (!entry.took) {
			continue;
		}
		const traceId = `${"0".repeat(31)}${i}`;
		const total = entry.took * 1000;
		const spans = [
			{ from: 0, name: entry.type, spanId: `000000000000000${i}`, to: total },
			{
				from: 200,
				name: "pull image",
				spanId: `100000000000000${i}`,
				to: total * 0.6,
			},
			{
				from: total * 0.6,
				name: "start container",
				spanId: `200000000000000${i}`,
				to: total,
			},
		];
		await db.insert(traceSpan).values(
			spans.map((span, n) => ({
				attributes: { "homerun.job.id": id },
				durationMs: span.to - span.from,
				endTime: new Date(at + span.to),
				name: span.name,
				parentSpanId: n === 0 ? null : spans[0].spanId,
				serviceName: "homerun-worker",
				spanId: span.spanId,
				startTime: new Date(at + span.from),
				statusCode: failed && n !== 1 ? 2 : 0,
				statusMessage: failed && n !== 1 ? "health check failed" : null,
				traceId,
			})),
		);
	}
}
