import { detectLinkEngine, isDatabaseImage } from "#lib/service/link.js";
import { BRAND_LOGOS, type BrandId } from "#lib/ui/brand-logos.js";

const TAG = /:[^/:]*$/;

/** The database or broker an image runs, by the name people use for it; null for anything else. */
export function engineOf(svc: { image: string }): string | null {
	const engine = detectLinkEngine(svc.image.replace(TAG, ""));
	if (engine.id === "generic") {
		return null;
	}
	return engine.id === "postgres" ? "Postgres" : engine.label;
}

/** The logo of the database or broker an image runs, when there is one. */
export function serviceBrand(svc: { image: string }): BrandId | undefined {
	const { id } = detectLinkEngine(svc.image.replace(TAG, ""));
	return id in BRAND_LOGOS ? (id as BrandId) : undefined;
}

/** Whether a service's image is a database or broker, its tag aside: `umami:postgresql-latest` isn't one. */
export function isDatabaseService(svc: { image: string }): boolean {
	return isDatabaseImage(svc.image.replace(TAG, ""));
}
