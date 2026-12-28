import {
	createCipheriv,
	createHash,
	randomBytes,
	scryptSync,
} from "node:crypto";

import type { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";

import {
	buildCacheRegistry,
	gitConnection,
	type GitProviderConfig,
	iacProject,
	iacStateVersion,
	instanceSettings,
	objectStore,
	remoteHost,
	service,
	stack,
	user,
} from "../../src/lib/server/db/schema";

const DESIGN_AUTH_SECRET = "design-mode-secret-not-for-production-use-0000";
const HOUR = 3_600_000;
const STATE_BUCKET = "tfstate";

const REPOSITORIES: Record<string, { sizeMb: number; tags: string[] }> = {
	"acme/blog": { sizeMb: 142, tags: ["1.8.0", "1.8.1", "main"] },
	"acme/search": { sizeMb: 88, tags: ["2.3.1", "2.4.0", "latest"] },
	"acme/shop": {
		sizeMb: 210,
		tags: ["2026.10.4", "2026.11.2", "2026.12.1", "latest"],
	},
	"acme/worker": { sizeMb: 64, tags: ["0.9.3"] },
};

const states = new Map<string, string>();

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

function digestOf(value: string): string {
	return `sha256:${createHash("sha256").update(value).digest("hex")}`;
}

function registryAnswer(path: string): Response | null {
	if (path === "/v2/" || path === "/v2") {
		return Response.json({});
	}
	if (path === "/v2/_catalog") {
		return Response.json({ repositories: Object.keys(REPOSITORIES) });
	}
	const tags = /^\/v2\/(.+)\/tags\/list$/.exec(path);
	if (tags) {
		const repository = REPOSITORIES[tags[1]];
		return repository
			? Response.json({ name: tags[1], tags: repository.tags })
			: new Response("", { status: 404 });
	}
	const manifest = /^\/v2\/(.+)\/manifests\/(.+)$/.exec(path);
	if (manifest) {
		const repository = REPOSITORIES[manifest[1]];
		return repository
			? Response.json(
					{
						config: { size: 2048 },
						layers: [{ size: repository.sizeMb * 1024 ** 2 }],
						schemaVersion: 2,
					},
					{
						headers: {
							"docker-content-digest": digestOf(
								`${manifest[1]}:${manifest[2]}`,
							),
						},
					},
				)
			: new Response("", { status: 404 });
	}
	return null;
}

/**
 * Answers what the Delivery pages ask a registry, a Gitea server, an agent
 * and the object store holding the IaC states, or null for any other path.
 */
export function deliveryAnswer(url: URL, method: string): Response | null {
	const path = url.pathname;
	if (path.startsWith("/v2")) {
		return registryAnswer(path);
	}
	if (path === "/api/v1/user/repos") {
		return Response.json(
			Array.from({ length: 27 }, (_, i) => ({
				clone_url: `https://git.example.com/acme/app-${i + 1}.git`,
				default_branch: "main",
				full_name: `acme/app-${i + 1}`,
				private: i % 3 === 0,
			})),
		);
	}
	if (path === "/v1/stats" && method === "GET") {
		return Response.json({
			cpuCount: 8,
			cpuPercent: 34,
			diskPercent: 41,
			diskTotalMb: 512 * 1024,
			diskUsedMb: 210 * 1024,
			gpu: null,
			memPercent: 38,
			memTotalMb: 16 * 1024,
			memUsedMb: 6.1 * 1024,
		});
	}
	const state = method === "GET" ? states.get(path.slice(1)) : undefined;
	return state === undefined ? null : new Response(state);
}

/**
 * Fills the pages under Delivery with made-up data: git providers, build
 * cache registries, IaC projects whose states match or miss what runs, and an
 * agent that answers. Everything they call out to is served by the mock worker
 * on `port`. Runs last: it uses the rows the other seeds made.
 */
export async function seedDelivery(
	pglite: PGlite,
	port: number,
): Promise<void> {
	const db = drizzle(pglite);
	const now = Date.now();
	const origin = `http://127.0.0.1:${port}`;
	const [owner] = await db.select({ id: user.id }).from(user).limit(1);
	const userId = owner.id;
	const stamps = {
		createdAt: new Date(now - 400 * HOUR),
		updatedAt: new Date(now - 30 * HOUR),
	};

	const provider = (
		kind: GitProviderConfig["kind"],
		name: string,
		baseUrl: string | null,
	): GitProviderConfig => ({
		baseUrl,
		clientId: "example-client",
		clientSecretEnc: encrypt("example-secret"),
		enabled: true,
		id: crypto.randomUUID(),
		kind,
		name,
	});
	const gitea = provider("gitea", "Gitea", origin);
	const gitProviders = [
		gitea,
		provider("github", "GitHub", null),
		provider("gitlab", "GitLab", "https://gitlab.example.com"),
	];
	await db.update(instanceSettings).set({ gitProviders });
	await db.insert(gitConnection).values({
		...stamps,
		accessTokenEnc: encrypt("example-token"),
		id: crypto.randomUUID(),
		providerId: gitea.id,
		providerKind: gitea.kind,
		providerUsername: "acme",
		userId,
	});

	const registries = [
		{ name: "GitHub registry", url: "ghcr.io/acme", username: "acme-bot" },
		{ name: "Office registry", url: "registry.example.com", username: "ci" },
	].map(({ name, url, username }) => ({
		...stamps,
		id: crypto.randomUUID(),
		name,
		passwordEnc: encrypt("example-secret"),
		registryUrl: url,
		userId,
		username,
	}));
	await db.insert(buildCacheRegistry).values(registries);
	const services = await db
		.select({ id: service.id, name: service.name, slug: service.slug })
		.from(service);
	for (const slug of ["blog", "shop", "web"]) {
		// oxlint-disable-next-line no-await-in-loop -- three rows, one connection
		await db
			.update(service)
			.set({ buildCacheRegistryId: registries[0].id })
			.where(eq(service.slug, slug));
	}

	await db
		.update(remoteHost)
		.set({ agentTokenEnc: encrypt("example-token"), agentUrl: origin })
		.where(eq(remoteHost.name, "build-01"));

	const [store] = await db
		.select({ id: objectStore.id })
		.from(objectStore)
		.limit(1);
	if (!store) {
		return;
	}
	const stacks = await db
		.select({ id: stack.id, name: stack.name })
		.from(stack)
		.limit(2);
	const projects = [
		{ name: "Homelab", renamed: 2, tool: "terraform" as const },
		{ name: "Staging", renamed: 0, tool: "opentofu" as const },
	];
	for (const [index, { name, renamed, tool }] of projects.entries()) {
		const id = crypto.randomUUID();
		const slug = name.toLowerCase();
		// oxlint-disable-next-line no-await-in-loop -- the versions below reference it
		await db.insert(iacProject).values({
			bucket: STATE_BUCKET,
			createdAt: stamps.createdAt,
			id,
			name,
			scope: stacks[index] ? `stack:${stacks[index].id}` : null,
			slug,
			storeId: store.id,
			tool,
			userId,
		});
		const versions = [3, 2, 1].map((serial) => {
			const objectKey = `${slug}/${serial}.tfstate`;
			const body = JSON.stringify({
				lineage: id,
				resources: services.slice(0, serial + 2).map((svc, i) => ({
					instances: [
						{
							attributes: {
								id: svc.id,
								name: i < renamed ? `${svc.name} old` : svc.name,
							},
						},
					],
					mode: "managed",
					name: svc.slug.replaceAll("-", "_"),
					type: "homerun_service",
				})),
				serial,
				version: 4,
			});
			states.set(`${STATE_BUCKET}/${objectKey}`, body);
			return {
				createdAt: new Date(now - (2 + (3 - serial) * 26 + index * 70) * HOUR),
				id: crypto.randomUUID(),
				lineage: id,
				md5: createHash("md5").update(body).digest("base64"),
				objectKey,
				projectId: id,
				serial,
				sizeBytes: body.length,
				userId,
			};
		});
		// oxlint-disable-next-line no-await-in-loop -- the project above comes first
		await db.insert(iacStateVersion).values(versions);
	}
}
