import { BUILTIN_BUILD_CACHE } from "#lib/build/cache.js";
import { type BuildMethod, isBuildMethod } from "#lib/build/methods.js";
import { type DetectedConfig, primaryPort } from "#lib/image/config.js";
import { defaultHostname } from "#lib/service/domains.js";
import { isDatabaseImage } from "#lib/service/link.js";
import { slugify, stackScopedSlug } from "#lib/util/slug.js";

import { Autofill } from "./autofill";
import type { DeployData, FieldValues } from "./types";

const TEXT_FIELDS = [
	"buildCacheRegistryId",
	"containerPort",
	"domain",
	"gitBakeFile",
	"gitBuildContext",
	"gitBuildTarget",
	"gitDockerfilePath",
	"gitProviderId",
	"gitRef",
	"gitRepo",
	"gitUrl",
	"image",
	"name",
	"pullPolicy",
	"registryUrl",
	"registryUsername",
	"stackId",
	"tag",
] as const;

/** Splits `ghcr.io/acme/api:1.2` into its image and tag, the tag blank when there is none. */
export function splitReference(reference: string): {
	image: string;
	tag: string;
} {
	const trimmed = reference.trim();
	const colon = trimmed.lastIndexOf(":");
	return colon > trimmed.lastIndexOf("/") && !trimmed.includes("@")
		? { image: trimmed.slice(0, colon), tag: trimmed.slice(colon + 1) }
		: { image: trimmed, tag: "" };
}

/** What the deploy form's two columns share: the source, the name, where the service answers and what was detected about it. */
export class ServiceDraft {
	readonly autofill = new Autofill();
	readonly #data: DeployData;

	buildSource = $state<"git" | "image">("image");
	detected = $state<DetectedConfig | null>(null);
	image = $state("");
	tag = $state("latest");
	pullPolicy = $state("always");
	registryUrl = $state("");
	registryUsername = $state("");
	autoDeployOnPush = $state(false);
	buildCacheRegistryId = $state("");
	gitBakeFile = $state("");
	gitBuildContext = $state("");
	gitBuildMethod = $state<BuildMethod>("dockerfile");
	gitBuildTarget = $state("");
	gitDockerfilePath = $state("");
	gitProviderId = $state("");
	gitRef = $state("main");
	gitRepo = $state("");
	gitUrl = $state("");
	name = $state("");
	stackId = $state("");
	containerPort = $state("");
	domain = $state("");
	#published = $state<boolean | null>(null);
	#slug = $state<string | null>(null);

	constructor(data: DeployData, values: FieldValues) {
		this.#data = data;
		this.buildSource = data.source;
		this.stackId = data.stackId ?? "";
		this.buildCacheRegistryId = data.builtinCacheRunning
			? BUILTIN_BUILD_CACHE
			: "";
		if (data.template) {
			this.image = data.template.image;
			this.tag = data.template.tag;
			this.name = data.template.name;
			this.containerPort = String(data.template.containerPort);
		}
		if (values) {
			this.#restore(values);
		}
	}

	/** Puts back what a refused submit held, for a page rendered after one. */
	#restore(values: NonNullable<FieldValues>): void {
		for (const field of TEXT_FIELDS) {
			this[field] = values[field] ?? this[field];
		}
		this.buildSource = values.buildSource === "git" ? "git" : "image";
		this.autoDeployOnPush = values.autoDeployOnPush === "on";
		if (isBuildMethod(values.gitBuildMethod)) {
			this.gitBuildMethod = values.gitBuildMethod;
		}
		this.#slug = values.slug ?? null;
		this.#published = values.dnsResolvable === "on";
	}

	/** The stack picked for the service, null for none. */
	get stack() {
		return this.#data.stacks.find((s) => s.id === this.stackId) ?? null;
	}

	/** Follows the name and the stack until it is typed over. */
	get slug(): string {
		return (
			this.#slug ??
			stackScopedSlug(this.stack?.slug ?? null, slugify(this.name))
		);
	}

	set slug(value: string) {
		this.#slug = value;
	}

	/** Whether it gets a public address: everything does but a database, until it is switched. */
	get published(): boolean {
		return this.#published ?? !isDatabaseImage(this.image);
	}

	set published(value: boolean) {
		this.#published = value;
	}

	/** The hostname the service answers at once deployed. */
	get hostname(): string {
		return (
			this.domain.trim() ||
			defaultHostname(
				this.slug || "your-app",
				this.stack?.slug ?? null,
				this.#data.serviceDomain,
			)
		);
	}

	/** Fills the fields still untouched with what the image or repository says about itself. */
	applyDetected(): void {
		const { autofill, detected } = this;
		const prefill = detected?.prefill ?? {};
		const port = primaryPort(detected);
		if (!this.#data.template) {
			this.name = autofill.pick("name", this.name, prefill.name, "");
		}
		this.containerPort = autofill.pick(
			"containerPort",
			String(this.containerPort ?? ""),
			port ? String(port.port) : null,
			"",
		);
		this.domain = autofill.pick("domain", this.domain, prefill.domain, "");
		this.pullPolicy = autofill.pick(
			"pullPolicy",
			this.pullPolicy,
			prefill.pullPolicy,
			"always",
		);
		if (prefill.dnsResolvable !== undefined) {
			this.#published = autofill.pick(
				"dnsResolvable",
				this.#published,
				prefill.dnsResolvable,
				null,
			);
		}
		if (this.buildSource === "git") {
			this.#applyBuild(prefill, detected?.build?.method);
		}
	}

	#applyBuild(
		prefill: DetectedConfig["prefill"],
		suggested: BuildMethod | undefined,
	): void {
		const { autofill } = this;
		this.gitBuildMethod = autofill.pick(
			"gitBuildMethod",
			this.gitBuildMethod,
			prefill.gitBuildMethod ?? suggested,
			"dockerfile",
		);
		for (const field of [
			"gitBuildContext",
			"gitDockerfilePath",
			"gitBuildTarget",
			"gitBakeFile",
		] as const) {
			this[field] = autofill.pick(field, this[field], prefill[field], "");
		}
	}
}
