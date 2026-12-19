import { Resolver } from "node:dns/promises";
import { connect as connectTcp, type Socket } from "node:net";
import { connect as connectTls, type TLSSocket } from "node:tls";

import { MailDomainDTO } from "#lib/dto/mail/domain-dto.js";
import {
	isSmtpGreeting,
	type MailCheck,
	queuedMessages,
	stoppedPrograms,
} from "#lib/mail/doveadm.js";
import {
	deliveryFailures,
	parseMailLog,
	summarizeMailLog,
} from "#lib/mail/log.js";

import { DockerService } from "../docker.service.ts";
import { MailService } from "../mail.service.ts";
import { PangolinMailPorts } from "../pangolin/mail-ports.ts";
import { MailRelayService } from "./relay.ts";

const PROBE_TIMEOUT_MS = 8000;
const DAY_MS = 86_400_000;
const EXPIRY_WARN_DAYS = 14;
const OUTBOUND_PROBE_HOST = "gmail-smtp-in.l.google.com";
const PUBLIC_RESOLVERS = ["1.1.1.1", "8.8.8.8"];
const RECENT_LOG_TAIL = 2000;

/** A resolver asking the public resolvers, not whatever this host or Homerun's network would answer. */
function publicResolver(): Resolver {
	const resolver = new Resolver({ timeout: 3000, tries: 2 });
	resolver.setServers(PUBLIC_RESOLVERS);
	return resolver;
}

function message(err: unknown): string {
	return err instanceof Error ? err.message : String(err);
}

/** Resolves with the first line `socket` sends, or rejects on error or after the probe timeout; the socket is closed either way. */
function firstLine(socket: Socket | TLSSocket): Promise<string> {
	return new Promise((resolvePromise, reject) => {
		const timer = setTimeout(() => {
			socket.destroy();
			reject(new Error(`no answer within ${PROBE_TIMEOUT_MS / 1000}s`));
		}, PROBE_TIMEOUT_MS);
		socket.once("data", (chunk: Buffer) => {
			clearTimeout(timer);
			socket.destroy();
			resolvePromise(chunk.toString().split("\r\n")[0] ?? "");
		});
		socket.once("error", (err) => {
			clearTimeout(timer);
			socket.destroy();
			reject(err);
		});
	});
}

/**
 * Runs the mail server's self-test: whether its container runs, whether each
 * port answers at the hostname's public address with a valid certificate
 * (probed from this server, so not proof the whole internet gets through),
 * whether it can send on port 25, its reverse DNS, the queue, and every
 * domain's records. Nothing it does changes anything.
 */
class MailSelfTestServiceClass {
	/** Every check, in the order the Server tab shows them. */
	async run(): Promise<MailCheck[]> {
		const hostname = await MailService.hostname();
		const health = await DockerService.mailHealth().catch(() => null);
		const stopped = health?.running ? await this.#stoppedPrograms() : [];
		const running = health?.running === true && stopped.length === 0;
		const checks: MailCheck[] = [
			{
				detail: running
					? "The container runs."
					: stopped.length > 0
						? `The container runs but ${stopped.join(" and ")} didn't start: see the Logs tab.`
						: health?.restarting
							? `The container keeps restarting (${health.restartCount} restarts${health.exitCode === null ? "" : `, last exit code ${health.exitCode}`}): see the Logs tab.`
							: "The container isn't running: turn the server on and add a mailbox.",
				id: "container",
				label: "Mail server container",
				state: running ? "ok" : "fail",
			},
		];
		if (!hostname) {
			return [
				...checks,
				{
					detail: "Set the mail hostname on this tab first.",
					id: "hostname",
					label: "Hostname",
					state: "fail",
				},
			];
		}
		const [address, relay, blocked] = await Promise.all([
			this.#publicAddress(hostname),
			MailRelayService.relay().catch(() => null),
			this.#outboundBlockedHere(),
		]);
		const probes = await Promise.all([
			this.#certificate(hostname, address),
			this.#incoming({ address, hostname }, blocked),
			this.#smtp(
				{ address, hostname },
				465,
				"Submission over TLS (port 465)",
				true,
			),
			this.#smtp(
				{ address, hostname },
				587,
				"Submission with STARTTLS (port 587)",
				false,
			),
			this.#reverseDns(hostname, address),
			...(running
				? [
						relay
							? this.#outbound(relay.host, relay.port, true)
							: this.#outbound(OUTBOUND_PROBE_HOST, 25, false),
						this.#queue(),
						this.#recentDeliveries(),
					]
				: []),
			this.#domains(),
		]);
		const pangolin = await this.#pangolin();
		return [...checks, ...(pangolin ? [pangolin] : []), ...probes];
	}

	/** Whether Pangolin forwards every mail port, when Pangolin routes this instance; null otherwise. */
	async #pangolin(): Promise<MailCheck | null> {
		const label = "Forwarded through Pangolin";
		try {
			const missing = await PangolinMailPorts.missing();
			if (missing === null) {
				return null;
			}
			return missing.length === 0
				? {
						detail:
							"Pangolin has a raw TCP resource for 25, 465, 587 and 993. The port checks below go through it.",
						id: "pangolin",
						label,
						state: "ok",
					}
				: {
						detail: `No raw TCP resource for ${missing.join(", ")}: turn the mail server off and on, or save its hostname, to create them, and read the job's log for what Pangolin answered.`,
						id: "pangolin",
						label,
						state: "fail",
					};
		} catch (err) {
			return {
				detail: `Couldn't list Pangolin's resources: ${err instanceof Error ? err.message : String(err)}`,
				id: "pangolin",
				label,
				state: "warn",
			};
		}
	}

	/**
	 * The hostname's address as public resolvers give it. The probes connect
	 * there rather than to the name, which Homerun's own network resolves to
	 * the mail container directly and would make them pass without the
	 * internet ever being involved.
	 */
	async #publicAddress(hostname: string): Promise<string | null> {
		const resolver = publicResolver();
		const [address] = await resolver.resolve4(hostname).catch(() => []);
		return address ?? null;
	}

	/** The check every probe returns when the hostname has no public address to probe. */
	#noAddress(hostname: string, id: string, label: string): MailCheck {
		return {
			detail: `${hostname} has no A record in public DNS, so there's nothing to probe.`,
			id,
			label,
			state: "fail",
		};
	}

	/** The certificate IMAP serves on 993: valid for the hostname, and how long until it expires. */
	async #certificate(
		hostname: string,
		address: string | null,
	): Promise<MailCheck> {
		const base = {
			id: "certificate",
			label: "TLS certificate (IMAP, port 993)",
		};
		if (!address) {
			return this.#noAddress(hostname, base.id, base.label);
		}
		try {
			const socket = connectTls({
				host: address,
				port: 993,
				servername: hostname,
			});
			const ready = new Promise<TLSSocket>((resolvePromise, reject) => {
				const timer = setTimeout(
					() => reject(new Error("no TLS handshake within 8s")),
					PROBE_TIMEOUT_MS,
				);
				socket.once("secureConnect", () => {
					clearTimeout(timer);
					resolvePromise(socket);
				});
				socket.once("error", (err) => {
					clearTimeout(timer);
					reject(err);
				});
			});
			const peer = (await ready).getPeerCertificate();
			socket.destroy();
			const days = Math.floor(
				(new Date(peer.valid_to).getTime() - Date.now()) / DAY_MS,
			);
			const issuer = peer.issuer?.O ?? peer.issuer?.CN ?? "unknown issuer";
			return {
				...base,
				detail: `Valid for ${hostname}, issued by ${issuer}, expires in ${days} days.`,
				state: days < EXPIRY_WARN_DAYS ? "warn" : "ok",
			};
		} catch (err) {
			return {
				...base,
				detail: `Couldn't get a valid certificate for ${hostname}: ${message(err)}.`,
				state: "fail",
			};
		}
	}

	/** Whether `port` on the hostname answers with an SMTP greeting, as a client out there would reach it. */
	async #smtp(
		target: { address: string | null; hostname: string },
		port: number,
		label: string,
		tls: boolean,
	): Promise<MailCheck> {
		const { address, hostname } = target;
		const id = `smtp-${port}`;
		if (!address) {
			return this.#noAddress(hostname, id, label);
		}
		try {
			const socket = tls
				? connectTls({ host: address, port, servername: hostname })
				: connectTcp({ host: address, port });
			const line = await firstLine(socket);
			return isSmtpGreeting(line)
				? { detail: line, id, label, state: "ok" }
				: { detail: `Unexpected greeting: ${line}`, id, label, state: "warn" };
		} catch (err) {
			return {
				detail: `${hostname} (${address}):${port} didn't answer: ${message(err)}. Check the firewall, or your router's port forwarding.`,
				id,
				label,
				state: "fail",
			};
		}
	}

	/**
	 * Whether this server can open any connection out on port 25. When it
	 * can't, its ISP blocks outbound 25 and a probe of the server's own port
	 * 25 never leaves, so it says nothing about whether the internet gets in.
	 */
	async #outboundBlockedHere(): Promise<boolean> {
		const socket = connectTcp({ host: OUTBOUND_PROBE_HOST, port: 25 });
		return await new Promise<boolean>((resolvePromise) => {
			const timer = setTimeout(() => {
				socket.destroy();
				resolvePromise(true);
			}, PROBE_TIMEOUT_MS);
			socket.once("connect", () => {
				clearTimeout(timer);
				socket.destroy();
				resolvePromise(false);
			});
			socket.once("error", () => {
				clearTimeout(timer);
				socket.destroy();
				resolvePromise(true);
			});
		});
	}

	/** The incoming port 25 check, which can't tell anything when this server's own outbound 25 is blocked. */
	async #incoming(
		target: { address: string | null; hostname: string },
		outboundBlocked: boolean,
	): Promise<MailCheck> {
		const check = await this.#smtp(
			target,
			25,
			"Incoming mail (port 25)",
			false,
		);
		if (check.state !== "fail" || !target.address || !outboundBlocked) {
			return check;
		}
		return {
			...check,
			detail: `Can't tell from here: this server can't open any connection out on port 25, so your ISP most likely blocks outbound 25 and the probe never left. Other servers may still reach ${target.hostname} fine: check from outside, with an online SMTP test against it.`,
			state: "warn",
		};
	}

	/** Whether the server's address has a PTR record naming the hostname, which most receivers want. */
	async #reverseDns(
		hostname: string,
		address: string | null,
	): Promise<MailCheck> {
		const base = { id: "ptr", label: "Reverse DNS (PTR)" };
		const resolver = publicResolver();
		if (!address) {
			return {
				...base,
				detail: `${hostname} has no A record yet.`,
				state: "fail",
			};
		}
		const names = await resolver.reverse(address).catch(() => []);
		if (names.some((name) => name.toLowerCase() === hostname)) {
			return { ...base, detail: `${address} → ${hostname}`, state: "ok" };
		}
		return {
			...base,
			detail: names.length
				? `${address} points at ${names.join(", ")}, not ${hostname}. Ask your hosting provider to change it.`
				: `${address} has no PTR record. Ask your hosting provider for one naming ${hostname}.`,
			state: "warn",
		};
	}

	/**
	 * Whether the container can open a connection to where its mail leaves:
	 * the outbound relay when one is set, else another mail server on port
	 * 25, which many providers block.
	 */
	async #outbound(
		host: string,
		port: number,
		relay: boolean,
	): Promise<MailCheck> {
		const base = {
			id: "outbound",
			label: relay
				? `Sending out (relay, port ${port})`
				: "Sending out (port 25)",
		};
		const result = await DockerService.execInMail([
			"bash",
			"-c",
			'timeout 8 bash -c "</dev/tcp/$0/$1"',
			host,
			String(port),
		]).catch(() => null);
		if (result?.exitCode === 0) {
			return {
				...base,
				detail: relay
					? `Reached the relay ${host} on port ${port}. Outgoing mail goes through it.`
					: `Reached ${host} on port 25.`,
				state: "ok",
			};
		}
		return {
			...base,
			detail: relay
				? `Couldn't reach the relay ${host} on port ${port}: check its host and port on this tab.`
				: "Couldn't reach another mail server on port 25: your provider most likely blocks it. Ask them to lift it, or set an outbound relay on this tab.",
			state: "fail",
		};
	}

	/** Which of Postfix and Dovecot aren't running inside the container, which stays up when docker-mailserver's setup fails. */
	async #stoppedPrograms(): Promise<string[]> {
		const result = await DockerService.execInMail([
			"supervisorctl",
			"status",
			"postfix",
			"dovecot",
		]).catch(() => null);
		return result ? stoppedPrograms(result.stdout) : [];
	}

	/** How many messages sit in Postfix's queue: a growing queue means mail isn't leaving. */
	async #queue(): Promise<MailCheck> {
		const base = { id: "queue", label: "Outgoing queue" };
		const result = await DockerService.execInMail(["mailq"]).catch(() => null);
		if (!result || result.exitCode !== 0) {
			return { ...base, detail: "Couldn't read the queue.", state: "warn" };
		}
		const count = queuedMessages(result.stdout);
		return count === 0
			? { ...base, detail: "Empty.", state: "ok" }
			: {
					...base,
					detail: `${count} messages waiting to be delivered.`,
					state: "warn",
				};
	}

	/** Whether the recent log shows bounced or deferred messages, and to whom. */
	async #recentDeliveries(): Promise<MailCheck> {
		const base = { id: "deliveries", label: "Recent deliveries" };
		const logs = await DockerService.mailLogs(RECENT_LOG_TAIL).catch(
			() => null,
		);
		if (logs === null) {
			return { ...base, detail: "Couldn't read the mail log.", state: "warn" };
		}
		const lines = parseMailLog(logs);
		const summary = summarizeMailLog(lines);
		if (summary.bounced === 0 && summary.deferred === 0) {
			return {
				...base,
				detail: "No bounce or delay in the recent log.",
				state: "ok",
			};
		}
		const last = deliveryFailures(lines).at(-1);
		return {
			...base,
			detail: `${summary.bounced} bounced, ${summary.deferred} deferred lately.${last ? ` Last: ${last.recipient}, ${last.reason}` : ""} See the Logs tab.`,
			state: summary.bounced > 0 ? "fail" : "warn",
		};
	}

	/** One line summing up every domain's DNS records. */
	async #domains(): Promise<MailCheck> {
		const base = { id: "dns", label: "Domain records" };
		const domains = await MailDomainDTO.list();
		if (domains.length === 0) {
			return { ...base, detail: "No mail domain yet.", state: "warn" };
		}
		const results = await Promise.all(
			domains.map(async (domain) => {
				const checks = await MailService.checkRecords(domain);
				const missing = checks
					.filter((check) => check.state !== "ok")
					.map((check) => check.record.type);
				return { missing, name: domain.name };
			}),
		);
		const broken = results.filter((result) => result.missing.length > 0);
		return broken.length === 0
			? {
					...base,
					detail: `MX, SPF, DKIM and DMARC are in place for ${domains.length} domains.`,
					state: "ok",
				}
			: {
					...base,
					detail: broken
						.map((result) => `${result.name}: ${result.missing.join(", ")}`)
						.join(" · "),
					state: "fail",
				};
	}
}

export const MailSelfTestService = new MailSelfTestServiceClass();
