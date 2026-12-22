import { createHash, randomBytes } from "node:crypto";

import { desc, eq, inArray } from "drizzle-orm";

import { db } from "#lib/server/db/lib.js";
import { type Site, site } from "#lib/server/db/schema.js";

import { BaseDTO } from "./base-dto";

const ONLINE_WINDOW_MS = 60_000;

export interface SiteView {
	createdAt: Date;
	id: string;
	lastSeenAt: Date | null;
	name: string;
	online: boolean;
}

/** The SHA-256 hex digest a site's secret is stored as. */
export function hashSiteSecret(secret: string): string {
	return createHash("sha256").update(secret).digest("hex");
}

/** Wraps the `site` table: the remote networks a Newt connects to Homerun from. */
export class SiteDTO extends BaseDTO<Site> {
	/** Loads one site by id (its Newt id); null when missing. */
	static async get(id: string): Promise<SiteDTO | null> {
		const [row] = await db.select().from(site).where(eq(site.id, id)).limit(1);
		return row ? new SiteDTO(row) : null;
	}

	/** Every site, newest first. */
	static async list(): Promise<SiteDTO[]> {
		const rows = await db.select().from(site).orderBy(desc(site.createdAt));
		return rows.map((row) => new SiteDTO(row));
	}

	/**
	 * Creates a site with a fresh Newt id and secret. The secret is returned
	 * once and only its hash is stored.
	 */
	static async create(
		name: string,
		userId: string,
	): Promise<{ secret: string; site: SiteDTO }> {
		const secret = randomBytes(24).toString("hex");
		const row: Site = {
			createdAt: new Date(),
			id: randomBytes(8).toString("hex"),
			lastSeenAt: null,
			name,
			secretHash: hashSiteSecret(secret),
			userId,
		};
		await db.insert(site).values(row);
		return { secret, site: new SiteDTO(row) };
	}

	/** Stamps the sites the tunnel reports connected as seen now. */
	static async markSeen(ids: string[]): Promise<void> {
		if (ids.length === 0) {
			return;
		}
		await db
			.update(site)
			.set({ lastSeenAt: new Date() })
			.where(inArray(site.id, ids));
	}

	/** The row without its secret hash, plus whether its Newt reported in this past minute. */
	view(): SiteView {
		const { createdAt, id, lastSeenAt, name } = this.row;
		return {
			createdAt,
			id,
			lastSeenAt,
			name,
			online:
				lastSeenAt !== null &&
				Date.now() - lastSeenAt.getTime() < ONLINE_WINDOW_MS,
		};
	}

	/** Deletes this site; the redirects proxied through it go with it. */
	async delete(): Promise<void> {
		await db.delete(site).where(eq(site.id, this.row.id));
	}
}
