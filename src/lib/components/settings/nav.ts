import { resolve } from "$app/paths";

import { mayVisit, type Permissions } from "#lib/auth/permissions.js";
import type { SideNavItem } from "#lib/components/page/side-nav.svelte";
import { currentHref, type UiMode, visibleIn } from "#lib/ui/mode.js";

interface SettingsArea {
	/** Every page that lights this entry up, the one it opens first. */
	hrefs: string[];
	id: string;
	label: string;
}

const FIELD_AREA: Record<string, string> = {
	authCheckUrl: "general",
	authCrossSubdomainCookies: "general",
	baseDomain: "general",
	dockerNetworkName: "settings/docker",
	dockerSocketPath: "settings/docker",
	smtpFrom: "email",
	smtpHost: "email",
	smtpPassword: "email",
	smtpPort: "email",
	smtpUser: "email",
	traefikDynamicConfigDir: "networking",
};

/** The settings pages, in the order the side navigation lists them. */
function areas(): SettingsArea[] {
	return [
		{ hrefs: [resolve("settings")], id: "general", label: "General" },
		{
			hrefs: [resolve("users"), resolve("service-accounts")],
			id: "people",
			label: "People",
		},
		{
			hrefs: [resolve("authentication"), resolve("idp")],
			id: "sign-in",
			label: "Sign-in",
		},
		{
			hrefs: [
				resolve("settings/networking"),
				resolve("settings/tls"),
				resolve("settings/error-pages"),
				resolve("settings/ip-bans"),
			],
			id: "networking",
			label: "Networking",
		},
		{ hrefs: [resolve("settings/email")], id: "email", label: "Email" },
		{
			hrefs: [resolve("settings/docker")],
			id: "settings/docker",
			label: "Docker",
		},
		{
			hrefs: [resolve("docker-cleanup")],
			id: "/docker-cleanup",
			label: "Cleanup",
		},
		{
			hrefs: [resolve("system-logs")],
			id: "/system-logs",
			label: "System logs",
		},
		{
			hrefs: [resolve("migration"), resolve("settings/migrate")],
			id: "migration",
			label: "Migration",
		},
	];
}

/**
 * The settings side navigation for this account: the pages its permissions and
 * interface mode show, plus the one it is on and any with a setup issue.
 */
export function settingsNav(
	permissions: Permissions,
	mode: UiMode,
	pathname: string,
	issueFields: readonly string[],
): { active: string | undefined; items: SideNavItem[] } {
	const all = areas();
	const at = currentHref(
		pathname,
		all.flatMap((area) => area.hrefs),
	);
	const warned = new Set(issueFields.map((field) => FIELD_AREA[field]));
	let active: string | undefined;
	const items = all.flatMap((area): SideNavItem[] => {
		const current = at !== undefined && area.hrefs.includes(at);
		const href = area.hrefs.find((entry) => mayVisit(permissions, entry));
		const warning = warned.has(area.id);
		if (!href || !(current || warning || visibleIn(mode, area.id))) {
			return [];
		}
		if (current) {
			active = href;
		}
		return [{ href, label: area.label, warning }];
	});
	return { active, items };
}
