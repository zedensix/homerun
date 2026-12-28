import { InstanceSettingsDTO } from "#lib/dto/instance-settings/dto.js";
import { JobDTO } from "#lib/dto/job-dto.js";
import type { ServiceDTO } from "#lib/dto/service/dto.js";
import { wakeRedirectTarget } from "#lib/service/scale-to-zero.js";
import {
	ScaleToZeroService,
	WAKE_GRACE_MS,
} from "#lib/services/scale-to-zero.service.js";
import { serviceForHost } from "#lib/services/service/for-host.js";
import {
	ERROR_PAGE_HEADER,
	type ErrorPageKind,
	errorPageKind,
	type ErrorPagesSettings,
	renderErrorPage,
} from "#lib/traefik/error-pages.js";

const WAKE_HOLD_MS = 25_000;

/** The parts of the request Traefik sent to the error pages that a wake needs. */
export interface ErrorPageRequest {
	replacedPath: string | null;
	search: string;
}

/**
 * Serves the branded pages Traefik shows instead of its own errors: the
 * catch-all router's 404 for a host no router claims, and the `errors`
 * middleware's 502, 503 and 504 for a service whose container can't answer.
 * A request for a service scale to zero put to sleep wakes it here, and one
 * for a service between two copies during a deploy is told to come back.
 */
class ErrorPageServiceClass {
	/**
	 * The error page for `status` as a response with that status, for the
	 * request's original host. A 404 on a host one of the services routes
	 * says the app is on its way rather than that nothing lives there; one
	 * on a sleeping service's host wakes it (see `#wakeResponse`), and one on
	 * a service a deploy is replacing is a 503 (see `#redeploying`). `preview`
	 * forces a page, for the settings tab's preview links. Every page carries
	 * `ERROR_PAGE_HEADER`, so a deploy's route check tells Traefik's answer
	 * apart from the app's own.
	 */
	async respond(
		status: number,
		host: string | null,
		preview: ErrorPageKind | null = null,
		request: ErrorPageRequest | null = null,
	): Promise<Response> {
		const settings = (await InstanceSettingsDTO.get()).errorPages;
		const owner =
			!preview && host && (status === 404 || status >= 502)
				? await serviceForHost(host)
				: null;
		const waking = owner
			? await this.#wakeResponse(owner, status, request, settings)
			: null;
		if (waking) {
			return waking;
		}
		if (owner && status === 404 && (await this.#redeploying(owner))) {
			return this.#page(settings, "unavailable", 503, {
				headers: { "Retry-After": "2", [ERROR_PAGE_HEADER]: "404" },
				refreshSeconds: 2,
			});
		}
		return this.#page(
			settings,
			preview ?? errorPageKind(status, status === 404 && owner !== null),
			status,
		);
	}

	/**
	 * The answer for a request to a scale to zero service, or null when it's
	 * neither asleep nor waking. The request that finds it asleep, and any
	 * other while that wake is under way, is held until the service is up (at
	 * most `WAKE_HOLD_MS`) and sent back to the same URL with a 307, which
	 * keeps its method and body. A request that can't be sent back (the
	 * `errors` middleware doesn't pass the original path) or that outlasts the
	 * hold gets the self-reloading "waking up" page, as does one that lands
	 * here right after a wake, while Traefik catches up.
	 */
	async #wakeResponse(
		svc: ServiceDTO,
		status: number,
		request: ErrorPageRequest | null,
		settings: ErrorPagesSettings,
	): Promise<Response | null> {
		const { scaleToZeroMinutes, sleepingSince, wokenAt } = svc.toJSON();
		if (!scaleToZeroMinutes) {
			return null;
		}
		const asleep =
			sleepingSince !== null || ScaleToZeroService.isWaking(svc.id);
		const justWoken =
			wokenAt !== null && Date.now() - wokenAt.getTime() < WAKE_GRACE_MS;
		if (!(asleep || justWoken)) {
			return null;
		}
		const target =
			asleep && status === 404 && request
				? wakeRedirectTarget(request.replacedPath, request.search)
				: null;
		if (asleep) {
			const wake = ScaleToZeroService.wake(svc);
			if (target) {
				const ready = await Promise.race([
					wake,
					Bun.sleep(WAKE_HOLD_MS).then(() => false),
				]);
				if (ready) {
					return new Response(null, {
						headers: {
							"Cache-Control": "no-store",
							Location: target,
							[ERROR_PAGE_HEADER]: "307",
						},
						status: 307,
					});
				}
			}
		}
		return this.#page(settings, "waking", 503, {
			headers: { "Retry-After": "2" },
		});
	}

	/**
	 * Whether a deploy is replacing a copy this service already had, the only
	 * one gone because the two can't share a volume. A first deploy has no
	 * copy to replace, so it stays "not available yet".
	 */
	async #redeploying(svc: ServiceDTO): Promise<boolean> {
		const { containerId, swarmServiceId } = svc.toJSON();
		if (!(containerId || swarmServiceId)) {
			return false;
		}
		const jobs = await JobDTO.listActiveForServices([svc.id]);
		return jobs.some(
			({ status, type }) => status === "running" && type === "deploy",
		);
	}

	/** One error page as a response, `refreshSeconds` replacing the page's own reload interval. */
	#page(
		settings: ErrorPagesSettings,
		kind: ErrorPageKind,
		status: number,
		{
			headers = {},
			refreshSeconds,
		}: { headers?: Record<string, string>; refreshSeconds?: number } = {},
	): Response {
		return new Response(
			renderErrorPage(settings, kind, status, refreshSeconds),
			{
				headers: {
					"Cache-Control": "no-store",
					"Content-Type": "text/html; charset=utf-8",
					[ERROR_PAGE_HEADER]: String(status),
					...headers,
				},
				status,
			},
		);
	}
}

export const ErrorPageService = new ErrorPageServiceClass();
