import { eq, sql } from "drizzle-orm";

import { DEFAULT_PER_PAGE } from "#lib/list/sorts.js";
import { db } from "#lib/server/db/lib.js";
import {
	type UserPreferences,
	userPreferences,
} from "#lib/server/db/schema.js";
import type { UiMode } from "#lib/ui/mode.js";
import type { Preset } from "#lib/ui/surfaces.js";
import type { TabLayout } from "#lib/ui/tab-layout.js";
import type { EntityViewMode } from "#lib/view/modes.js";

import { BaseDTO } from "./base-dto";

export type ThemePreference = "light" | "dark" | "system";

/**
 * Wraps the `user_preferences` table : one row per user, the /profile/appearance
 * tab's backing store. Unlike InstanceSettingsDTO's single instance-wide
 * singleton row, this is genuinely per-user, keyed by userId itself rather
 * than a separate id + unique index (same reasoning as a join table's
 * composite key).
 */
export class UserPreferencesDTO extends BaseDTO<UserPreferences> {
	/** Selects one user's preferences row, creating a default one on first read. */
	static async get(userId: string): Promise<UserPreferencesDTO> {
		const [existing] = await db
			.select()
			.from(userPreferences)
			.where(eq(userPreferences.userId, userId))
			.limit(1);
		if (existing) {
			return new UserPreferencesDTO(existing);
		}

		const now = new Date();
		const row: UserPreferences = {
			accentColor: null,
			createdAt: now,
			palette: null,
			perPage: DEFAULT_PER_PAGE,
			preset: null,
			tabLayout: "horizontal",
			theme: "system",
			uiMode: null,
			updatedAt: now,
			userId,
			viewModes: {},
		};
		await db.insert(userPreferences).values(row).onConflictDoNothing();
		return new UserPreferencesDTO(row);
	}

	/** Persists the user's light/dark/system theme choice. */
	async updateTheme(theme: ThemePreference): Promise<void> {
		await this.persist({ theme });
	}

	/** Persists the preset (Windows 95, MSN, Retro…) that overrides theme, style and colors, or none. */
	async updatePreset(preset: Preset | null): Promise<void> {
		await this.persist({ preset });
	}

	/** Persists the account's UI mode, or null to follow the instance default. */
	async updateUiMode(uiMode: UiMode | null): Promise<void> {
		await this.persist({ uiMode });
	}

	/** Persists whether page tabs sit above the page or in a column beside it. */
	async updateTabLayout(tabLayout: TabLayout): Promise<void> {
		await this.persist({ tabLayout });
	}

	/**
	 * Persists one list page's list/card choice, merged into the stored map in
	 * the database itself so two pages saved at once don't overwrite each
	 * other.
	 */
	async updateViewMode(key: string, mode: EntityViewMode): Promise<void> {
		await db
			.update(userPreferences)
			.set({
				viewModes: sql`${userPreferences.viewModes} || ${JSON.stringify({ [key]: mode })}::jsonb`,
			})
			.where(eq(userPreferences.userId, this.row.userId));
		this.row.viewModes = { ...this.row.viewModes, [key]: mode };
	}

	/** Persists the account's default page size for every paginated list. */
	async updatePerPage(perPage: number): Promise<void> {
		await this.persist({ perPage });
	}

	/**
	 * Saves the colour choice: a palette by id, or a custom accent colour, or
	 * neither for the built-in default. The two are exclusive, so setting one
	 * clears the other.
	 */
	async updateColors(
		choice: { palette: string } | { accentColor: string } | null,
	): Promise<void> {
		await this.persist({
			accentColor:
				choice && "accentColor" in choice ? choice.accentColor : null,
			palette: choice && "palette" in choice ? choice.palette : null,
		});
	}

	/** Persists a partial field update to this row, in DB and locally. */
	private async persist(
		input: Partial<Omit<UserPreferences, "createdAt" | "updatedAt" | "userId">>,
	): Promise<void> {
		await db
			.update(userPreferences)
			.set(input)
			.where(eq(userPreferences.userId, this.row.userId));
		Object.assign(this.row, input);
	}
}
