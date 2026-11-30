import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { matchingPathPattern } from "#lib/auth/path-patterns.js";
import { config } from "#lib/config.js";
import { BlockedHitDTO } from "#lib/dto/blocked-hit-dto.js";
import { InstanceSettingsDTO } from "#lib/dto/instance-settings/dto.js";
import { IpBanDTO } from "#lib/dto/ip-ban-dto.js";
import {
	abuseReportEmail,
	banExpiry,
	bannableIp,
	BANS_FILE,
	bansConfig,
	BLOCKED_HIT_RETENTION_MS,
	clientIpFrom,
	shouldBan,
} from "#lib/ip/bans.js";
import type { IpIntel } from "#lib/ip/intel.js";
import { Logger } from "#lib/logger.js";

import { CrowdsecService } from "../crowdsec.service.ts";
import { dashboardHostFrom } from "../docker/dashboard.ts";
import {
	BLOCKED_PROOF_HEADER,
	validBlockedProof,
} from "../docker/error-pages.ts";
import { EmailService } from "../email.service.ts";
import { NotificationChannelService } from "../notification/channel.service.ts";
import { ipBanMessage } from "../notification/messages.ts";
import { serviceForHost } from "../service/for-host.ts";
import { IpIntelService } from "./intel.service.ts";

/** Counts requests to services' blocked paths per client address and bans the ones that keep trying, through a Traefik file-provider router. */
class IpBanServiceClass {
	private readonly logger = new Logger("IpBans");

	/**
	 * Records one request a blocked-paths router sent to the blocked page,
	 * with the service and pattern it hit and the bait bytes it got back, and
	 * bans its client address once it crosses the instance's threshold (see
	 * `shouldBan`), rewriting the bans file. Only a request carrying Traefik's
	 * proof header is believed, since the page is reachable without going
	 * through Traefik. Every such request is kept for the blocked-requests
	 * stats; only bans being on and a bannable address lead on to a ban.
	 */
	async recordBlockedHit(
		headers: Headers,
		host: string | null,
		baitBytes: number,
	): Promise<void> {
		if (
			!validBlockedProof(headers.get(BLOCKED_PROOF_HEADER), config.auth.secret)
		) {
			return;
		}
		const ip = clientIpFrom(headers);
		if (!ip || (await IpBanDTO.isBanned(ip))) {
			return;
		}
		const path = headers.get("x-replaced-path")?.slice(0, 500) ?? null;
		const userAgent = headers.get("user-agent")?.slice(0, 500) || null;
		const service = host ? await serviceForHost(host) : null;
		await BlockedHitDTO.record({
			baitBytes,
			host,
			ip,
			path,
			pattern: matchingPathPattern(service?.blockedPaths ?? [], path),
			serviceId: service?.id ?? null,
			userAgent,
		});
		const settings = (await InstanceSettingsDTO.get()).ipBans;
		if (!(settings.enabled && bannableIp(ip))) {
			return;
		}
		const now = new Date();
		const hits = await BlockedHitDTO.countSince(
			ip,
			new Date(now.getTime() - settings.windowMinutes * 60_000),
		);
		if (!shouldBan({ hits, ip, settings })) {
			return;
		}
		const expiresAt = banExpiry(settings, now);
		const reason = `${hits} blocked requests in ${settings.windowMinutes} min${path ? `, last ${path}` : ""}`;
		const banned = await IpBanDTO.ban({
			expiresAt,
			host,
			ip,
			reason,
			userAgent,
		});
		if (banned) {
			this.logger.info(
				`Banned ${ip} after ${hits} blocked requests${host ? ` on ${host}` : ""}`,
			);
			await this.sync();
			void CrowdsecService.ban(ip, settings.durationHours, reason);
			void this.identify(ip).then(async (intel) => {
				if (settings.autoReportAbuse && intel.abuseEmail) {
					await this.reportAbuse(ip).catch((err) =>
						this.logger.error(`Couldn't report ${ip} for abuse`, err),
					);
				}
				NotificationChannelService.notify(
					ipBanMessage(
						{
							expiresAt,
							host,
							intel,
							ip,
							origin: config.auth.origin ?? null,
							reason,
							userAgent,
						},
						now.toISOString(),
					),
				);
			});
		}
	}

	/**
	 * Emails banned address `ip`'s network abuse contact about it over the
	 * instance's SMTP, and records when.
	 *
	 * @returns The address the report went to.
	 * @throws When `ip` isn't banned, already reported, has no known abuse contact, or SMTP isn't set up or refuses.
	 */
	async reportAbuse(ip: string): Promise<string> {
		const ban = (await IpBanDTO.get(ip))?.toJSON();
		if (!ban) {
			throw new Error("That address isn't banned.");
		}
		if (ban.abuseReportedAt) {
			throw new Error(`${ip} was already reported.`);
		}
		const to = ban.intel?.abuseEmail;
		if (!to) {
			throw new Error(`No abuse contact is known for ${ip}.`);
		}
		const email = abuseReportEmail({
			bannedAt: ban.createdAt,
			host: ban.host,
			intel: ban.intel,
			ip,
			reason: ban.reason,
			userAgent: ban.userAgent,
		});
		await new EmailService({ ...email, to }).send();
		await IpBanDTO.markAbuseReported(ip);
		this.logger.info(`Abuse report sent: ip=${ip} to=${to}`);
		return to;
	}

	/** Looks up who is behind banned address `ip` and stores it on the ban. Never throws: a failed lookup still stores what it found. */
	async identify(ip: string): Promise<IpIntel> {
		const intel = await IpIntelService.lookup(ip);
		await IpBanDTO.setIntel(ip, intel).catch((err) =>
			this.logger.error(`Couldn't store what's known about ${ip}`, err),
		);
		return intel;
	}

	/** Lifts the ban on `ip`, rewrites the bans file and deletes the address's CrowdSec decisions. Returns whether there was a ban here. */
	async unban(ip: string): Promise<boolean> {
		const removed = await IpBanDTO.unban(ip);
		if (removed) {
			await this.sync();
			void CrowdsecService.unban(ip);
		}
		return removed;
	}

	/** Drops expired bans (rewriting the bans file when any went) and blocked requests older than the stats keep them, and looks up a few bans nobody looked up yet. */
	async prune(): Promise<void> {
		const now = new Date();
		await Promise.all(
			(await IpBanDTO.unidentifiedIps(5, now)).map((ip) => this.identify(ip)),
		);
		await BlockedHitDTO.deleteBefore(
			new Date(now.getTime() - BLOCKED_HIT_RETENTION_MS),
		);
		if ((await IpBanDTO.deleteExpired(now)) > 0) {
			await this.sync();
		}
	}

	/**
	 * Rewrites `homerun-bans.yml` in Traefik's dynamic config directory from
	 * the bans in force, or removes it when there are none. Does nothing
	 * without a directory; failures are logged, not thrown.
	 */
	async sync(): Promise<void> {
		const dir = config.traefik.dynamicConfigDir;
		if (!dir) {
			return;
		}
		const path = join(dir, BANS_FILE);
		try {
			const content = bansConfig(await IpBanDTO.activeIps(), {
				dashboardHost: dashboardHostFrom(config.auth.origin ?? null),
				entrypoint: config.traefik.entrypoint,
			});
			if (content === null) {
				await rm(path, { force: true });
				return;
			}
			await mkdir(dir, { recursive: true });
			await writeFile(path, content);
		} catch (err) {
			this.logger.error("Couldn't publish the IP bans", err);
		}
	}
}

export const IpBanService = new IpBanServiceClass();
