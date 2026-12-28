import {
	Braces,
	CalendarClock,
	ChartColumn,
	Cpu,
	Globe,
	HardDrive,
	History,
	LayoutDashboard,
	Package,
	ScrollText,
	Settings,
	ShieldCheck,
	SlidersHorizontal,
	TriangleAlert,
} from "@lucide/svelte";
import type { Component } from "svelte";

import { currentHref, type UiMode, visibleItems } from "#lib/ui/mode.js";

type Icon = Component<{ class?: string }>;

export type ServiceTabId =
	"deployments" | "logs" | "metrics" | "overview" | "settings";

interface ServicePageContext {
	/** Whether the service is built from a git repository. */
	git: boolean;
	/** Whether the service is a copy of another one: a preview, an environment or a canary. */
	preview: boolean;
}

interface ServicePage {
	href: string;
	id: string;
	label: string;
	tab: ServiceTabId;
}

const TAB_LABELS: Record<ServiceTabId, string> = {
	deployments: "Deployments",
	logs: "Logs",
	metrics: "Metrics",
	overview: "Overview",
	settings: "Settings",
};

const TAB_ICONS: Record<ServiceTabId, Icon> = {
	deployments: History,
	logs: ScrollText,
	metrics: ChartColumn,
	overview: LayoutDashboard,
	settings: Settings,
};

/** The icons of the pages the Settings tab lists in its side navigation. */
const SETTINGS_ICONS: Record<string, Icon> = {
	"service/settings/general": SlidersHorizontal,
	"service/environments/source": Package,
	"service/networking": Globe,
	"service/environments/variables": Braces,
	"service/volumes": HardDrive,
	"service/container": Cpu,
	"service/security": ShieldCheck,
	"service/settings/automation": CalendarClock,
	"service/settings/danger": TriangleAlert,
};

const PAGES: {
	id: string;
	label: string;
	only?: (context: ServicePageContext) => boolean;
	path: string;
	tab: ServiceTabId;
}[] = [
	{ id: "service/overview", label: "Overview", path: "", tab: "overview" },
	{
		id: "service/environments/revisions",
		label: "History",
		path: "/environments/revisions",
		tab: "deployments",
	},
	{
		id: "service/environments/environments",
		label: "Environments",
		path: "/environments",
		tab: "deployments",
	},
	{
		id: "service/environments/previews",
		label: "Previews",
		only: ({ preview }) => !preview,
		path: "/environments/previews",
		tab: "deployments",
	},
	{
		id: "service/environments/channels",
		label: "Channels",
		only: ({ git, preview }) => git && !preview,
		path: "/environments/channels",
		tab: "deployments",
	},
	{
		id: "service/observability/logs",
		label: "Logs",
		path: "/observability/logs",
		tab: "logs",
	},
	{
		id: "service/terminal",
		label: "Terminal",
		path: "/terminal",
		tab: "logs",
	},
	{
		id: "service/observability/monitoring",
		label: "Traffic",
		path: "/observability",
		tab: "metrics",
	},
	{
		id: "service/observability/errors",
		label: "Errors",
		path: "/observability/errors",
		tab: "metrics",
	},
	{
		id: "service/observability/uptime",
		label: "Uptime",
		path: "/observability/uptime",
		tab: "metrics",
	},
	{
		id: "service/observability/health",
		label: "Health",
		path: "/observability/health",
		tab: "metrics",
	},
	{
		id: "service/observability/traces",
		label: "Traces",
		path: "/observability/traces",
		tab: "metrics",
	},
	{
		id: "service/observability/pipelines",
		label: "Pipelines",
		path: "/observability/pipelines",
		tab: "metrics",
	},
	{
		id: "service/observability/blocked",
		label: "Blocked IPs",
		path: "/observability/blocked",
		tab: "metrics",
	},
	{
		id: "service/settings/general",
		label: "General",
		path: "/settings",
		tab: "settings",
	},
	{
		id: "service/environments/source",
		label: "Source",
		path: "/environments/source",
		tab: "settings",
	},
	{
		id: "service/networking",
		label: "Networking",
		path: "/networking",
		tab: "settings",
	},
	{
		id: "service/environments/variables",
		label: "Environment",
		path: "/environments/variables",
		tab: "settings",
	},
	{
		id: "service/volumes",
		label: "Storage",
		path: "/volumes",
		tab: "settings",
	},
	{
		id: "service/container",
		label: "Resources",
		path: "/container",
		tab: "settings",
	},
	{
		id: "service/security",
		label: "Security",
		path: "/security",
		tab: "settings",
	},
	{
		id: "service/settings/automation",
		label: "Automation",
		path: "/settings/automation",
		tab: "settings",
	},
	{
		id: "service/settings/danger",
		label: "Danger zone",
		path: "/settings/danger",
		tab: "settings",
	},
];

/**
 * Where `pathname` sits among a service's pages: the five tabs, each leading
 * to its first page, the pages of the open tab, and the page itself. `base` is
 * the service's own path; pages `mode` hides are left out unless they're open.
 */
export function serviceNav(
	base: string,
	pathname: string,
	mode: UiMode,
	context: ServicePageContext,
) {
	const pages: ServicePage[] = visibleItems(
		mode,
		PAGES.filter((page) => page.only?.(context) ?? true).map(
			({ id, label, path, tab }) => ({
				href: `${base}${path}`,
				id,
				label,
				tab,
			}),
		),
		pathname,
	);
	const activeHref = currentHref(
		pathname,
		pages.map((page) => page.href),
	);
	const tab = pages.find((page) => page.href === activeHref)?.tab ?? "overview";
	const tabs = [...new Set(pages.map((page) => page.tab))].map((id) => ({
		href: pages.find((page) => page.tab === id)?.href ?? base,
		icon: TAB_ICONS[id],
		id,
		label: TAB_LABELS[id],
	}));
	return {
		activeHref,
		pages: pages.filter((page) => page.tab === tab),
		tab,
		tabs,
	};
}

/** The icon of a page of the Settings tab, by its id. */
export function settingsIcon(id: string): Icon {
	return SETTINGS_ICONS[id] ?? Settings;
}
