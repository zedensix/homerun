import { type ActivityEvent, deploymentEvent } from "#lib/activity/lanes.js";
import { DeploymentDTO } from "#lib/dto/deployment-dto.js";
import { ServiceEventDTO } from "#lib/dto/service/event-dto.js";

const DAY_MS = 86_400_000;

/** What happened to a service over a period, deploys and changes together; with no `since`, the window opens at the first event. */
export async function serviceActivity(serviceId: string, since: Date | null) {
	const [events, deploys] = await Promise.all([
		ServiceEventDTO.listForService(serviceId, since),
		DeploymentDTO.listServiceActivity(serviceId, since),
	]);
	const activity: ActivityEvent[] = [
		...deploys.map(deploymentEvent),
		...events.map((event) => {
			const row = event.toJSON();
			return {
				actor: row.actorName,
				at: row.createdAt.getTime(),
				detail: row.detail,
				failed: false,
				lane: row.lane,
				summary: row.summary,
			};
		}),
	];
	const to = Date.now();
	const from =
		since?.getTime() ?? Math.min(to - DAY_MS, ...activity.map(({ at }) => at));
	return { events: activity, window: { from, to } };
}
