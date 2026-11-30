import { createHmac, timingSafeEqual } from "node:crypto";

import type { GitProviderKind } from "#lib/server/db/schema.js";
import { childSlug } from "#lib/util/slug.js";

export const GIT_WEBHOOK_PATH = "/api/v1/webhooks/git";

export const GIT_CONNECT_RETURN_COOKIE = "homerun_git_connect_return";

export interface PushedBranch {
	branch: string;
	commit: string | null;
	/** The files the push added, changed or removed, null when the payload doesn't list them all. */
	files: string[] | null;
}

export interface PushedTag {
	commit: string | null;
	tag: string;
}

export type PullRequestAction = "open" | "update" | "close";

export interface PullRequestEvent {
	action: PullRequestAction;
	branch: string | null;
	commit: string | null;
	fromFork: boolean;
	number: number;
	title: string;
}

export interface WebhookRequest {
	body: Record<string, unknown>;
	method: "POST";
	path: string;
}

/** The URL a provider delivers `serviceId`'s push events to. */
export function gitWebhookUrl(origin: string, serviceId: string): string {
	return `${origin.replace(/\/+$/, "")}${GIT_WEBHOOK_PATH}/${serviceId}`;
}

function safeEqual(a: string, b: string): boolean {
	const left = Buffer.from(a);
	const right = Buffer.from(b);
	return left.length === right.length && timingSafeEqual(left, right);
}

function hmacHex(secret: string, body: string): string {
	return createHmac("sha256", secret).update(body).digest("hex");
}

/**
 * Whether a delivery really comes from the webhook Homerun registered with
 * `secret`. GitHub, Gitea and Bitbucket sign the raw body with HMAC-SHA256
 * (`X-Hub-Signature-256` / `X-Gitea-Signature` / `X-Hub-Signature`); GitLab
 * echoes the secret back in `X-Gitlab-Token`. `kind` null (a repo that isn't
 * on a configured provider) accepts any of those schemes.
 */
export function verifyGitWebhook(
	kind: GitProviderKind | null,
	headers: Headers,
	rawBody: string,
	secret: string,
): boolean {
	const expected = hmacHex(secret, rawBody);
	const hubSignature = (name: string) => {
		const value = headers.get(name);
		return value?.startsWith("sha256=")
			? safeEqual(value.slice(7), expected)
			: false;
	};
	const checks: Record<GitProviderKind, () => boolean> = {
		bitbucket: () => hubSignature("x-hub-signature"),
		gitea: () => {
			const value = headers.get("x-gitea-signature");
			return value
				? safeEqual(value, expected)
				: hubSignature("x-hub-signature-256");
		},
		github: () => hubSignature("x-hub-signature-256"),
		gitlab: () => {
			const token = headers.get("x-gitlab-token");
			return token ? safeEqual(token, secret) : false;
		},
	};
	if (kind) {
		return checks[kind]();
	}
	return Object.values(checks).some((check) => check());
}

function branchFromRef(ref: unknown): string | null {
	return typeof ref === "string" && ref.startsWith("refs/heads/")
		? ref.slice("refs/heads/".length)
		: null;
}

const ZERO_SHA = /^0+$/;

/**
 * The files a GitHub, Gitea or GitLab push touched, from each commit's
 * `added`, `modified` and `removed` lists. Null when the payload can't vouch
 * for the whole set: no commits listed, fewer commits than the push carried
 * (GitLab and Gitea cap the list), a commit without file lists, or no file
 * at all.
 */
function pushedFiles(body: JsonRecord): string[] | null {
	const commits = Array.isArray(body.commits) ? body.commits : [];
	const total = [body.total_commits_count, body.total_commits].find(
		(value) => typeof value === "number",
	);
	if (
		commits.length === 0 ||
		(typeof total === "number" && total > commits.length)
	) {
		return null;
	}
	const files = new Set<string>();
	for (const commit of commits) {
		const entry = record(commit);
		const lists = [entry.added, entry.modified, entry.removed];
		if (!lists.some(Array.isArray)) {
			return null;
		}
		for (const file of lists.flatMap((list) =>
			Array.isArray(list) ? list : [],
		)) {
			if (typeof file === "string" && file.length > 0) {
				files.add(file);
			}
		}
	}
	return files.size > 0 ? [...files] : null;
}

/**
 * The branches a push delivery updated, with the commit each now points at
 * and the files it touched when the payload lists them (never on Bitbucket).
 * Empty for anything that isn't a branch push: a ping, a tag, a deleted
 * branch, another event type.
 */
export function parsePushEvent(
	headers: Headers,
	payload: unknown,
): PushedBranch[] {
	const body = (payload ?? {}) as Record<string, unknown>;

	if (headers.get("x-event-key") === "repo:push") {
		const changes =
			((body.push as Record<string, unknown> | undefined)?.changes as
				Array<Record<string, unknown>> | undefined) ?? [];
		return changes.flatMap((change) => {
			const next = change.new as Record<string, unknown> | null | undefined;
			if (next?.type !== "branch" || typeof next.name !== "string") {
				return [];
			}
			const target = next.target as Record<string, unknown> | undefined;
			return [
				{
					branch: next.name,
					commit: typeof target?.hash === "string" ? target.hash : null,
					files: null,
				},
			];
		});
	}

	const event =
		headers.get("x-github-event") ??
		headers.get("x-gitea-event") ??
		headers.get("x-gitlab-event");
	if (!(event === "push" || event === "Push Hook")) {
		return [];
	}
	const branch = branchFromRef(body.ref);
	const after = typeof body.after === "string" ? body.after : null;
	if (!branch || body.deleted === true || (after && ZERO_SHA.test(after))) {
		return [];
	}
	const commit =
		typeof body.checkout_sha === "string" ? body.checkout_sha : after;
	return [{ branch, commit, files: pushedFiles(body) }];
}

/**
 * The tags a delivery created or moved, with the commit each points at.
 * GitHub, Gitea and GitLab send a push whose ref is `refs/tags/<name>`
 * (GitLab as a "Tag Push Hook"), GitHub and Gitea also a `create` event with
 * `ref_type: tag`, and Bitbucket a `repo:push` change of type `tag`. Empty for
 * a deleted tag and for anything that isn't a tag.
 */
export function parseTagPushEvent(
	headers: Headers,
	payload: unknown,
): PushedTag[] {
	const body = record(payload);

	if (headers.get("x-event-key") === "repo:push") {
		const changes = record(body.push).changes;
		return (Array.isArray(changes) ? changes : []).flatMap((change) => {
			const next = record(record(change).new);
			const name = stringOrNull(next.name);
			if (next.type !== "tag" || !name) {
				return [];
			}
			return [{ commit: stringOrNull(record(next.target).hash), tag: name }];
		});
	}

	const event =
		headers.get("x-github-event") ??
		headers.get("x-gitea-event") ??
		headers.get("x-gitlab-event");
	if (event === "create") {
		const tag = stringOrNull(body.ref);
		return body.ref_type === "tag" && tag
			? [{ commit: stringOrNull(body.sha), tag }]
			: [];
	}
	if (!(event === "push" || event === "Tag Push Hook")) {
		return [];
	}
	const ref = stringOrNull(body.ref);
	const after = stringOrNull(body.after);
	if (
		!ref?.startsWith("refs/tags/") ||
		body.deleted === true ||
		(after && ZERO_SHA.test(after))
	) {
		return [];
	}
	return [
		{
			commit: stringOrNull(body.checkout_sha) ?? after,
			tag: ref.slice("refs/tags/".length),
		},
	];
}

const BITBUCKET_PULL_REQUEST_EVENTS = [
	"pullrequest:created",
	"pullrequest:updated",
	"pullrequest:fulfilled",
	"pullrequest:rejected",
];

/**
 * The API call that registers a webhook for `repo` on a provider of `kind`,
 * relative to its API base: push events always, pull request events too when
 * `hook.pullRequests` is set, and tag pushes when `hook.tags` is set. GitHub,
 * Gitea and Bitbucket already deliver tag pushes as push events, only GitLab
 * needs its own flag for them.
 */
export function createWebhookRequest(
	kind: GitProviderKind,
	repo: string,
	hook: {
		pullRequests?: boolean;
		secret: string;
		tags?: boolean;
		url: string;
	},
): WebhookRequest {
	const { pullRequests = false, secret, tags = false, url } = hook;
	const events = pullRequests ? ["push", "pull_request"] : ["push"];
	switch (kind) {
		case "github":
			return {
				body: {
					active: true,
					config: { content_type: "json", insecure_ssl: "0", secret, url },
					events,
					name: "web",
				},
				method: "POST",
				path: `/repos/${repo}/hooks`,
			};
		case "gitea":
			return {
				body: {
					active: true,
					config: { content_type: "json", secret, url },
					events,
					type: "gitea",
				},
				method: "POST",
				path: `/repos/${repo}/hooks`,
			};
		case "gitlab":
			return {
				body: {
					enable_ssl_verification: true,
					merge_requests_events: pullRequests,
					push_events: true,
					tag_push_events: tags,
					token: secret,
					url,
				},
				method: "POST",
				path: `/projects/${encodeURIComponent(repo)}/hooks`,
			};
		case "bitbucket":
			return {
				body: {
					active: true,
					description: "Homerun push-to-deploy",
					events: [
						"repo:push",
						...(pullRequests ? BITBUCKET_PULL_REQUEST_EVENTS : []),
					],
					secret,
					url,
				},
				method: "POST",
				path: `/repositories/${repo}/hooks`,
			};
		default: {
			const exhaustive: never = kind;
			throw new Error(`Unknown git provider kind: ${exhaustive}`);
		}
	}
}

/** The API path that deletes webhook `hookId` from `repo`, relative to the provider's API base. */
export function deleteWebhookPath(
	kind: GitProviderKind,
	repo: string,
	hookId: string,
): string {
	if (kind === "gitlab") {
		return `/projects/${encodeURIComponent(repo)}/hooks/${hookId}`;
	}
	if (kind === "bitbucket") {
		return `/repositories/${repo}/hooks/${encodeURIComponent(hookId)}`;
	}
	return `/repos/${repo}/hooks/${hookId}`;
}

/**
 * The id of the hook among `hooks` (a GitHub or Gitea hook listing) that
 * already delivers to `url`, null when none does. GitHub refuses a second
 * hook with the same URL, so a re-linked repo keeps the one created before.
 */
export function existingWebhookId(hooks: unknown, url: string): string | null {
	if (!Array.isArray(hooks)) {
		return null;
	}
	const match = hooks.find((hook) => record(record(hook).config).url === url);
	return match ? webhookIdFrom("github", record(match)) : null;
}

/** The id a provider's create-webhook response gives the new hook. */
export function webhookIdFrom(
	kind: GitProviderKind,
	response: Record<string, unknown>,
): string | null {
	const id = kind === "bitbucket" ? response.uuid : response.id;
	return typeof id === "string" || typeof id === "number" ? String(id) : null;
}

const GITHUB_PULL_REQUEST_ACTIONS: Record<string, PullRequestAction> = {
	closed: "close",
	opened: "open",
	reopened: "open",
	synchronize: "update",
	synchronized: "update",
};

const GITLAB_MERGE_REQUEST_ACTIONS: Record<string, PullRequestAction> = {
	close: "close",
	merge: "close",
	open: "open",
	reopen: "open",
	update: "update",
};

const BITBUCKET_PULL_REQUEST_ACTIONS: Record<string, PullRequestAction> = {
	"pullrequest:created": "open",
	"pullrequest:fulfilled": "close",
	"pullrequest:rejected": "close",
	"pullrequest:updated": "update",
};

type JsonRecord = Record<string, unknown>;

function record(value: unknown): JsonRecord {
	return value && typeof value === "object" ? (value as JsonRecord) : {};
}

function stringOrNull(value: unknown): string | null {
	return typeof value === "string" && value.length > 0 ? value : null;
}

/** Whether a pull request's head and base repo identifiers are both known and equal: anything missing counts as a fork. */
function sameRepo(head: unknown, base: unknown): boolean {
	const known = (value: unknown) =>
		(typeof value === "string" && value.length > 0) ||
		(typeof value === "number" && Number.isFinite(value));
	return known(head) && known(base) && String(head) === String(base);
}

function pullRequestEvent(
	action: PullRequestAction | undefined,
	fields: {
		branch: unknown;
		commit: unknown;
		headRepo: unknown;
		baseRepo: unknown;
		number: unknown;
		title: unknown;
	},
): PullRequestEvent | null {
	const number = Number(fields.number);
	if (!(action && Number.isInteger(number) && number > 0)) {
		return null;
	}
	return {
		action,
		branch: stringOrNull(fields.branch),
		commit: stringOrNull(fields.commit),
		fromFork: !sameRepo(fields.headRepo, fields.baseRepo),
		number,
		title: stringOrNull(fields.title) ?? `#${number}`,
	};
}

/**
 * The pull request a delivery opened, updated or closed, with the head
 * branch and commit a preview builds. Null for anything else: a push, a
 * label change, a review. GitHub and Gitea share one payload shape, GitLab
 * sends a "Merge Request Hook" and Bitbucket a `pullrequest:*` event key.
 * Bitbucket only sends an abbreviated commit hash, which can't be fetched, so
 * its previews build the branch. `fromFork` is true unless the head repo is
 * positively the base repo, so a payload missing either counts as a fork.
 */
export function parsePullRequestEvent(
	headers: Headers,
	payload: unknown,
): PullRequestEvent | null {
	const body = record(payload);
	const eventKey = headers.get("x-event-key");
	if (eventKey?.startsWith("pullrequest:")) {
		const pullRequest = record(body.pullrequest);
		const source = record(pullRequest.source);
		return pullRequestEvent(BITBUCKET_PULL_REQUEST_ACTIONS[eventKey], {
			branch: record(source.branch).name,
			commit: null,
			headRepo: record(source.repository).full_name,
			baseRepo: record(record(pullRequest.destination).repository).full_name,
			number: pullRequest.id,
			title: pullRequest.title,
		});
	}
	if (headers.get("x-gitlab-event") === "Merge Request Hook") {
		const attributes = record(body.object_attributes);
		return pullRequestEvent(
			GITLAB_MERGE_REQUEST_ACTIONS[String(attributes.action)],
			{
				branch: attributes.source_branch,
				commit: record(attributes.last_commit).id,
				headRepo: attributes.source_project_id,
				baseRepo: attributes.target_project_id,
				number: attributes.iid,
				title: attributes.title,
			},
		);
	}
	const event = headers.get("x-github-event") ?? headers.get("x-gitea-event");
	if (event !== "pull_request") {
		return null;
	}
	const pullRequest = record(body.pull_request);
	const head = record(pullRequest.head);
	return pullRequestEvent(GITHUB_PULL_REQUEST_ACTIONS[String(body.action)], {
		branch: head.ref,
		commit: head.sha,
		headRepo: record(head.repo).full_name,
		baseRepo: record(record(pullRequest.base).repo).full_name,
		number: body.number ?? pullRequest.number,
		title: pullRequest.title,
	});
}

/** The provider API path listing `repo`'s open pull requests (merge requests on GitLab), first page only. */
export function openPullRequestsPath(
	kind: GitProviderKind,
	repo: string,
): string {
	return {
		bitbucket: `/repositories/${repo}/pullrequests?state=OPEN&pagelen=50`,
		gitea: `/repos/${repo}/pulls?state=open&limit=50`,
		github: `/repos/${repo}/pulls?state=open&per_page=100`,
		gitlab: `/projects/${encodeURIComponent(repo)}/merge_requests?state=opened&per_page=100`,
	}[kind];
}

/**
 * The open pull requests in a provider's answer to `openPullRequestsPath`,
 * as `update` events: replayed through `PreviewService.handle`, one with no
 * preview yet gets created and one already building its head is left alone.
 * Same fork rule and Bitbucket short-hash caveat as `parsePullRequestEvent`.
 */
export function parseOpenPullRequests(
	kind: GitProviderKind,
	payload: unknown,
): PullRequestEvent[] {
	const rows =
		kind === "bitbucket"
			? record(payload).values
			: Array.isArray(payload)
				? payload
				: [];
	if (!Array.isArray(rows)) {
		return [];
	}
	return rows
		.map((row) => {
			const pullRequest = record(row);
			if (kind === "bitbucket") {
				const source = record(pullRequest.source);
				return pullRequestEvent("update", {
					branch: record(source.branch).name,
					commit: null,
					headRepo: record(source.repository).full_name,
					baseRepo: record(record(pullRequest.destination).repository)
						.full_name,
					number: pullRequest.id,
					title: pullRequest.title,
				});
			}
			if (kind === "gitlab") {
				return pullRequestEvent("update", {
					branch: pullRequest.source_branch,
					commit: pullRequest.sha,
					headRepo: pullRequest.source_project_id,
					baseRepo: pullRequest.target_project_id,
					number: pullRequest.iid,
					title: pullRequest.title,
				});
			}
			const head = record(pullRequest.head);
			return pullRequestEvent("update", {
				branch: head.ref,
				commit: head.sha,
				headRepo: record(head.repo).full_name,
				baseRepo: record(record(pullRequest.base).repo).full_name,
				number: pullRequest.number,
				title: pullRequest.title,
			});
		})
		.filter((event): event is PullRequestEvent => event !== null);
}

/**
 * The slug of pull request `number`'s preview of a service: `<slug>-pr-<n>`,
 * with the parent slug cut short so the whole thing stays a valid 63
 * character DNS label.
 */
export function previewSlug(parentSlug: string, number: number): string {
	return childSlug(parentSlug, `pr-${number}`);
}
