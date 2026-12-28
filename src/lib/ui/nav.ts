import { resolve } from "$app/paths";
import {
	Activity,
	Archive,
	ArrowRightLeft,
	BookOpen,
	Bot,
	Boxes,
	Cable,
	CalendarClock,
	ChartColumn,
	Clock,
	Container,
	Cylinder,
	Database,
	FileCodeCorner,
	Fingerprint,
	FolderKanban,
	GitBranch,
	Globe,
	HardDrive,
	History,
	KeyRound,
	LaptopMinimal,
	LayoutDashboard,
	LayoutTemplate,
	Mail,
	Network,
	Package,
	ScrollText,
	Server,
	Settings,
	SquareTerminal,
	Trash2,
	Users,
	Workflow,
} from "@lucide/svelte";
import type { Component } from "svelte";

import { mayVisit, type Permissions } from "#lib/auth/permissions.js";
import { currentHref, type UiMode, visibleIn } from "#lib/ui/mode.js";

export type NavCategory = "Data" | "Delivery" | "Networking" | "Operations";

export interface NavItem {
	/** The collapsible sidebar entry it sits under; `Settings` is the one at the bottom, unset is top level. */
	category?: NavCategory | "Settings";
	description: string;
	href: string;
	icon: Component<{ class?: string }>;
	label: string;
	/** The sidebar entry that lights up on this page, when it has none of its own. */
	under?: string;
}

export interface NavEntry extends NavItem {
	active: boolean;
}

export interface NavGroup {
	active: boolean;
	icon: Component<{ class?: string }>;
	items: NavEntry[];
	label: NavCategory;
}

export interface SidebarNav {
	groups: NavGroup[];
	main: NavEntry[];
	settings: NavEntry | undefined;
}

export const NAV_CATEGORIES: {
	icon: Component<{ class?: string }>;
	label: NavCategory;
}[] = [
	{ icon: Activity, label: "Operations" },
	{ icon: Database, label: "Data" },
	{ icon: Package, label: "Delivery" },
	{ icon: Globe, label: "Networking" },
];

export const allNavItems: NavItem[] = [
	{
		description: "Health of the instance at a glance",
		href: resolve(""),
		icon: LayoutDashboard,
		label: "Overview",
	},
	{
		description: "Deploy, scale and manage containers",
		href: resolve("services"),
		icon: Server,
		label: "Services",
	},
	{
		description: "Services on a shared network",
		href: resolve("stacks"),
		icon: FolderKanban,
		label: "Stacks",
		under: resolve("services"),
	},
	{
		description: "Every deploy and how it went",
		href: resolve("deployments"),
		icon: History,
		label: "Deployments",
	},
	{
		description: "Ready-made apps",
		href: resolve("templates"),
		icon: LayoutTemplate,
		label: "Templates",
	},
	{
		description: "Dev machines in the browser",
		href: resolve("workstations"),
		icon: LaptopMinimal,
		label: "Workstations",
	},
	{
		category: "Operations",
		description: "Traffic and health of the whole server",
		href: resolve("monitoring"),
		icon: ChartColumn,
		label: "Monitoring",
	},
	{
		category: "Operations",
		description: "CI runs of the repositories you watch",
		href: resolve("pipelines"),
		icon: Workflow,
		label: "Pipelines",
	},
	{
		category: "Operations",
		description: "Public pages that show what is up",
		href: resolve("status-pages"),
		icon: Activity,
		label: "Status pages",
	},
	{
		category: "Operations",
		description: "Everything that runs on a timer",
		href: resolve("scheduling"),
		icon: CalendarClock,
		label: "Schedules",
	},
	{
		description: "Containers and scripts on a schedule",
		href: resolve("cron-jobs"),
		icon: Clock,
		label: "Cron jobs",
		under: resolve("scheduling"),
	},
	{
		category: "Operations",
		description: "A shell on this server or a remote host",
		href: resolve("terminal"),
		icon: SquareTerminal,
		label: "Terminal",
	},
	{
		category: "Data",
		description: "Files your services keep between deploys",
		href: resolve("storage"),
		icon: HardDrive,
		label: "Volumes",
	},
	{
		category: "Data",
		description: "Copies of your volumes",
		href: resolve("backups"),
		icon: Archive,
		label: "Backups",
	},
	{
		description: "Where backups go",
		href: resolve("s3-destinations"),
		icon: Database,
		label: "Backup destinations",
		under: resolve("backups"),
	},
	{
		category: "Data",
		description: "S3 buckets and public files",
		href: resolve("object-storage"),
		icon: Cylinder,
		label: "Object storage",
	},
	{
		category: "Delivery",
		description: "GitHub, GitLab and Gitea accounts",
		href: resolve("git-providers"),
		icon: GitBranch,
		label: "Git providers",
	},
	{
		category: "Delivery",
		description: "Images and packages you pushed",
		href: resolve("registry"),
		icon: Boxes,
		label: "Registries",
	},
	{
		description: "Your private npm registry",
		href: resolve("package-registries/npm"),
		icon: Package,
		label: "npm registry",
		under: resolve("registry"),
	},
	{
		description: "Your private Python package index",
		href: resolve("package-registries/pypi"),
		icon: Package,
		label: "PyPI registry",
		under: resolve("registry"),
	},
	{
		category: "Delivery",
		description: "Machines that build images",
		href: resolve("remote-hosts"),
		icon: Network,
		label: "Remote hosts",
	},
	{
		category: "Delivery",
		description: "Where builds keep their layers",
		href: resolve("build-cache-registries"),
		icon: Container,
		label: "Build cache",
	},
	{
		category: "Delivery",
		description: "Terraform state and projects",
		href: resolve("iac"),
		icon: FileCodeCorner,
		label: "Infrastructure as code",
	},
	{
		category: "Delivery",
		description: "The REST API reference",
		href: resolve("api-docs"),
		icon: BookOpen,
		label: "API docs",
	},
	{
		category: "Networking",
		description: "Records for your domains",
		href: resolve("dns"),
		icon: Globe,
		label: "DNS",
	},
	{
		category: "Networking",
		description: "Send an address somewhere else",
		href: resolve("redirects"),
		icon: ArrowRightLeft,
		label: "Redirects",
	},
	{
		category: "Networking",
		description: "Other networks Homerun can reach",
		href: resolve("sites"),
		icon: Cable,
		label: "Sites",
	},
	{
		category: "Networking",
		description: "Mailboxes and aliases for your domains",
		href: resolve("mail"),
		icon: Mail,
		label: "Mail",
	},
	{
		category: "Settings",
		description: "For everyone on this Homerun",
		href: resolve("settings"),
		icon: Settings,
		label: "Settings",
	},
	{
		description: "Who can open this Homerun",
		href: resolve("users"),
		icon: Users,
		label: "People",
		under: resolve("settings"),
	},
	{
		description: "Accounts for CI and scripts",
		href: resolve("service-accounts"),
		icon: Bot,
		label: "Service accounts",
		under: resolve("settings"),
	},
	{
		description: "Sign-in methods and protected apps",
		href: resolve("authentication"),
		icon: KeyRound,
		label: "Sign-in",
		under: resolve("settings"),
	},
	{
		description: "Apps that sign people in with Homerun",
		href: resolve("idp"),
		icon: Fingerprint,
		label: "Apps using Homerun",
		under: resolve("settings"),
	},
	{
		description: "What Homerun itself logged",
		href: resolve("system-logs"),
		icon: ScrollText,
		label: "System logs",
		under: resolve("settings"),
	},
	{
		description: "Free disk from unused images",
		href: resolve("docker-cleanup"),
		icon: Trash2,
		label: "Cleanup",
		under: resolve("settings"),
	},
	{
		description: "Move services to another server",
		href: resolve("migration"),
		icon: ArrowRightLeft,
		label: "Migration",
		under: resolve("settings"),
	},
];

/**
 * The sidebar for this account: the entries its permissions and interface mode
 * show, each marked active when `pathname` is one of its pages. An entry whose
 * own page is off limits opens the first page under it that isn't.
 */
export function sidebarNav(
	permissions: Permissions,
	mode: UiMode,
	pathname: string,
): SidebarNav {
	const at = allNavItems.find(
		(item) =>
			item.href ===
			currentHref(
				pathname,
				allNavItems
					.filter(
						(candidate) =>
							candidate.href !== resolve("") || pathname === candidate.href,
					)
					.map((candidate) => candidate.href),
			),
	);
	const activeHref = at?.under ?? at?.href;
	const entries = allNavItems.flatMap((item): NavEntry[] => {
		if (item.under) {
			return [];
		}
		const active = item.href === activeHref;
		const target = [
			item,
			...allNavItems.filter((other) => other.under === item.href),
		].find(
			(page) =>
				mayVisit(permissions, page.href) &&
				(active || visibleIn(mode, page.href)),
		);
		return target ? [{ ...item, active, href: target.href }] : [];
	});
	return {
		groups: NAV_CATEGORIES.map(({ icon, label }) => {
			const items = entries.filter((entry) => entry.category === label);
			return { active: items.some((item) => item.active), icon, items, label };
		}).filter((group) => group.items.length > 0),
		main: entries.filter((entry) => !entry.category),
		settings: entries.find((entry) => entry.category === "Settings"),
	};
}
