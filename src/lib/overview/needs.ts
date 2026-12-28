import { resolve } from "$app/paths";

import type { ActivityAlert } from "#lib/activity/index.js";
import { trialAttempts, type UpdateTrialStatus } from "#lib/image/versions.js";
import type { SetupStatus } from "#lib/remote/setup.remote.js";
import { timeAgo } from "#lib/ui/formatting.js";

export interface NeedsUpdate {
	currentTag: string;
	foundAt: string;
	serviceId: string;
	serviceName: string;
	tag: string;
	trialAttempts: number | null;
	trialStatus: UpdateTrialStatus | null;
}

export interface NeedsProbe {
	detail: string | null;
	kind: string;
	serviceId: string;
	serviceName: string;
	target: string | null;
}

export interface NeedsService {
	detail: string | null;
	id: string;
	name: string;
}

export interface NeedsVolume {
	id: string;
	name: string;
	usedBy: string[];
}

export type NeedAction =
	| { kind: "apply" | "retry"; update: NeedsUpdate }
	| { href: string; kind: "link"; label: string }
	| { kind: "none" }
	| { kind: "reapply" };

/** One thing waiting for the operator: `bad` is broken now, `info` can wait. */
export interface Need {
	action: NeedAction;
	detail: string;
	id: string;
	/** One lowercase word for the phone's "4 more" row. */
	kind: string;
	title: string;
	tone: "bad" | "info";
}

export interface NeedsInput {
	alerts: ActivityAlert[] | undefined;
	canWriteServices: boolean;
	canWriteSettings: boolean;
	failing: NeedsService[] | undefined;
	overCapacity: string[] | undefined;
	readsSettings: boolean;
	setup: SetupStatus | undefined;
	unprotected: NeedsVolume[] | undefined;
	updates: NeedsUpdate[] | undefined;
	uptimeDown: NeedsProbe[] | undefined;
}

/** A service's own page, or one under it. */
function serviceHref(serviceId: string, path = ""): string {
	return `${resolve("services")}/${serviceId}${path}`;
}

/** Where a service's image updates are retried and applied. */
export function updateHref(update: NeedsUpdate): string {
	return serviceHref(update.serviceId, "/environments/source");
}

/** What an available update's trial says, in one line. */
function updateDetail(update: NeedsUpdate): string {
	if (update.trialStatus === "running") {
		return `Trying it now, ${update.currentTag} is still serving`;
	}
	if (update.trialStatus === "passed") {
		return "Its trial passed, ready to roll out";
	}
	return `Found ${timeAgo(update.foundAt)}, running ${update.currentTag}`;
}

/** The setup checks that aren't fine, each with its one-click fix or the settings that fix it. */
function setupNeeds(input: NeedsInput): Need[] {
	return (input.setup?.checks ?? [])
		.filter((check) => check.severity !== "ok")
		.map((check) => {
			const fields = input.setup?.fieldsByCheck[check.id] ?? [];
			let action: NeedAction = { kind: "none" };
			if (check.action === "reapply-traefik" && input.canWriteSettings) {
				action = { kind: "reapply" };
			} else if (input.readsSettings && fields.length > 0) {
				action = {
					href: `${resolve("settings")}?highlight=${fields.join(",")}`,
					kind: "link",
					label: "Set up",
				};
			}
			return {
				action,
				detail: check.detail,
				id: `setup:${check.id}`,
				kind: "setup",
				title: check.label,
				tone: check.severity === "danger" ? "bad" : "info",
			};
		});
}

/** The probes that fail, one row for one service, one row for several. */
function probeNeeds(down: NeedsProbe[]): Need[] {
	const names = [...new Set(down.map((probe) => probe.serviceName))];
	const [first] = down;
	if (!first) {
		return [];
	}
	if (names.length === 1) {
		return [
			{
				action: {
					href: serviceHref(first.serviceId, "/observability/uptime"),
					kind: "link",
					label: "Open",
				},
				detail: first.detail ?? first.target ?? "",
				id: "uptime",
				kind: "uptime",
				title: `${first.serviceName} isn't answering`,
				tone: "bad",
			},
		];
	}
	return [
		{
			action: { href: resolve("monitoring"), kind: "link", label: "Open" },
			detail: names.join(", "),
			id: "uptime",
			kind: "uptime",
			title: `${names.length} services aren't answering`,
			tone: "bad",
		},
	];
}

/** The mounted volumes nothing backs up, folded into one row. */
function backupNeeds(volumes: NeedsVolume[]): Need[] {
	const [first] = volumes;
	if (!first) {
		return [];
	}
	const base = { id: "backup", kind: "backup", tone: "info" as const };
	return volumes.length === 1
		? [
				{
					...base,
					action: {
						href: `${resolve("storage")}/${first.id}`,
						kind: "link",
						label: "Set up",
					},
					detail: `Used by ${first.usedBy.join(", ")}`,
					title: `${first.name} has no backup`,
				},
			]
		: [
				{
					...base,
					action: { href: resolve("storage"), kind: "link", label: "Set up" },
					detail: volumes.map((volume) => volume.name).join(", "),
					title: `${volumes.length} volumes have no backup`,
				},
			];
}

/** An open issue or a logged error, leading to its page. */
function alertNeed(alert: ActivityAlert): Need {
	return {
		action: {
			href: serviceHref(
				alert.serviceId,
				`/observability/errors/${alert.kind === "issue" ? alert.id : "app-errors"}`,
			),
			kind: "link",
			label: "Open",
		},
		detail: `${alert.title}${alert.count > 1 ? `, ${alert.count} times` : ""}, ${timeAgo(alert.at)}`,
		id: `alert:${alert.kind}:${alert.id}`,
		kind: "errors",
		title: `${alert.serviceName} is throwing errors`,
		tone: "bad",
	};
}

/**
 * Everything waiting for the operator, what's broken first: failing services,
 * setup problems, capacity, failed update trials, probes and errors, then what
 * can wait. Sources that haven't loaded yet count for nothing.
 */
export function needsList(input: NeedsInput): Need[] {
	const updates = input.updates ?? [];
	const failing = input.failing ?? [];
	const failingIds = new Set(failing.map((service) => service.id));
	const setup = setupNeeds(input);
	const needs: Need[] = [
		...failing.map((service): Need => ({
			action: {
				href: serviceHref(service.id, "/observability/logs"),
				kind: "link",
				label: "See logs",
			},
			detail: service.detail ?? "Its container isn't running",
			id: `failing:${service.id}`,
			kind: "failing service",
			title: `${service.name} is failing`,
			tone: "bad",
		})),
		...(input.overCapacity?.length
			? [
					{
						action: input.readsSettings
							? {
									href: resolve("settings"),
									kind: "link" as const,
									label: "Open",
								}
							: { kind: "none" as const },
						detail: `${input.overCapacity.join(", ")}. New services are refused until it drops.`,
						id: "capacity",
						kind: "capacity",
						title: "The host is past its limit",
						tone: "bad" as const,
					},
				]
			: []),
		...updates
			.filter((update) => update.trialStatus === "failed")
			.map((update): Need => ({
				action: input.canWriteServices
					? { kind: "retry", update }
					: { href: updateHref(update), kind: "link", label: "Open" },
				detail: `${update.tag} failed its health check (${trialAttempts(update.trialAttempts)}), ${update.currentTag} is still serving`,
				id: `trial:${update.serviceId}`,
				kind: "update",
				title: `${update.serviceName} couldn't update`,
				tone: "bad",
			})),
		...probeNeeds(
			(input.uptimeDown ?? []).filter(
				(probe) => !failingIds.has(probe.serviceId),
			),
		),
		...(input.alerts ?? []).map(alertNeed),
		...setup,
		...backupNeeds(input.unprotected ?? []),
		...updates
			.filter((update) => update.trialStatus !== "failed")
			.map((update): Need => ({
				action:
					input.canWriteServices && update.trialStatus !== "running"
						? { kind: "apply", update }
						: { href: updateHref(update), kind: "link", label: "Open" },
				detail: updateDetail(update),
				id: `update:${update.serviceId}`,
				kind: "update",
				title: `${update.serviceName} can update to ${update.tag}`,
				tone: "info",
			})),
	];
	return [
		...needs.filter((need) => need.tone === "bad"),
		...needs.filter((need) => need.tone === "info"),
	];
}

/** The page's title: how many things wait, or that none do. */
export function needsTitle(count: number): string {
	if (count === 0) {
		return "Everything is fine";
	}
	return count === 1 ? "1 thing needs you" : `${count} things need you`;
}
