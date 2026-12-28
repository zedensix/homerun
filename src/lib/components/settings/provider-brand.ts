import { BRAND_LOGOS, type BrandId } from "#lib/ui/brand-logos.js";

/** The logo of a sign-in provider, from its id, when Homerun has one. */
export function providerBrand(name: string): BrandId | undefined {
	return Object.hasOwn(BRAND_LOGOS, name) ? (name as BrandId) : undefined;
}
