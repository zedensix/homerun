import { Logger } from "#lib/logger.js";
import {
	isRow,
	listFrom,
	mapLimit,
	type MigrationConnection,
	type MigrationEntry,
	MigrationHttpClient,
} from "#lib/migrate/common.js";
import {
	dokployEntry,
	dokployIdKey,
	type DokployRef,
	dokployRefs,
} from "#lib/migrate/dokploy/index.js";

const logger = new Logger("Dokploy");

const CONCURRENCY = 6;

class DokployServiceClass {
	readonly label = "Dokploy";

	/** An API-key-authenticated HTTP client scoped to this Dokploy connection. */
	#client(connection: MigrationConnection): MigrationHttpClient {
		return new MigrationHttpClient(connection.baseUrl, {
			headers: { "x-api-key": connection.token },
			label: this.label,
		});
	}

	/** Fetches a single project/application/etc.'s detail row by its ref. @throws When Dokploy's response isn't an object. */
	async #detail(client: MigrationHttpClient, ref: DokployRef) {
		const query = new URLSearchParams({ [dokployIdKey(ref.type)]: ref.id });
		const body = await client.get(`/api/${ref.type}.one?${query}`);
		if (!isRow(body)) {
			throw new Error(
				`Dokploy's answer for ${ref.type} "${ref.name ?? ref.id}" wasn't an object.`,
			);
		}
		return body;
	}

	/**
	 * Reads every project from a Dokploy instance, resolves each into a ref
	 * (`dokployRefs`) and fetches its detail (`#detail`, `CONCURRENCY`-limited
	 * in parallel), and normalizes them into this app's generic
	 * `MigrationEntry` shape for the Migrate tab. When `only` is given,
	 * entries are filtered to just those ids.
	 */
	async listEntries(
		connection: MigrationConnection,
		only?: Set<string>,
	): Promise<MigrationEntry[]> {
		const client = this.#client(connection);
		const projects = listFrom(await client.get("/api/project.all"));
		if (!projects) {
			throw new Error(
				"Dokploy's answer didn't look like a project list : check the URL points at the Dokploy dashboard itself.",
			);
		}
		const refs = dokployRefs(projects).filter(
			(ref) => !only || only.has(ref.id),
		);
		const entries = await mapLimit(refs, CONCURRENCY, async (ref) =>
			dokployEntry(ref, await this.#detail(client, ref)),
		);
		logger.info(
			`Dokploy read: projects=${projects.length} entries=${entries.length}`,
		);
		return entries;
	}
}

export const DokployService = new DokployServiceClass();
