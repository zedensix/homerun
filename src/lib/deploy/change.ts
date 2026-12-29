import { environmentLabel } from "#lib/deploy/release-channels.js";
import { historyTrigger, historyTriggerLabel } from "#lib/deploy/trigger.js";

export interface DeployChange {
	gitCommit: string | null;
	gitMessage: string | null;
	imageRef: string | null;
	rollbackOfDeploymentId?: string | null;
	trigger: string | null;
}

/** An image reference without its registry and owner: `nginx:1.27`. */
export function shortImage(imageRef: string): string {
	return (imageRef.split("@")[0] ?? imageRef).split("/").at(-1) ?? imageRef;
}

/** What a service runs, short: `nginx:1.27`, or that Homerun builds it, whose image name means nothing to a reader. */
export function runsLabel(image: string): string {
	const short = shortImage(image);
	return short.startsWith("homerun-build-") ? "Built from Git" : short;
}

/** What a deploy shipped, in one line: its commit's message, else the commit, the image it ran, or how it was started. */
export function changeLine(change: DeployChange): string {
	const trigger = historyTrigger(
		change.rollbackOfDeploymentId ?? null,
		change.trigger,
	);
	const what =
		change.gitMessage ??
		(change.gitCommit
			? `Commit ${change.gitCommit.slice(0, 7)}`
			: change.imageRef
				? shortImage(change.imageRef)
				: null);
	if (!what) {
		return historyTriggerLabel(trigger);
	}
	return trigger === "rollback" ? `Rollback to ${what}` : what;
}

/** The line under a deploy's change: its branch and commit, or how it was started, and where it went when that isn't production. */
export function changeDetail(
	change: DeployChange & { environment: string; gitRef: string | null },
): string {
	const commit = change.gitMessage ? change.gitCommit?.slice(0, 7) : null;
	const git = [change.gitRef, commit].filter(Boolean).join(", ");
	const trigger = historyTrigger(
		change.rollbackOfDeploymentId ?? null,
		change.trigger,
	);
	return [
		git || historyTriggerLabel(trigger),
		change.environment === "production"
			? null
			: environmentLabel(change.environment),
	]
		.filter(Boolean)
		.join(", ");
}
