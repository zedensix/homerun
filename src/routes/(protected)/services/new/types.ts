import type { ComponentProps } from "svelte";

import type GitBuildFields from "#lib/components/git/build-fields.svelte";
import type GitSourceFields from "#lib/components/git/source-fields.svelte";
import type ServiceLinkPicker from "#lib/components/service/link-picker.svelte";

export interface DeployTemplate {
	containerPort: number;
	cpuLimit: string | null;
	envVars: Record<string, string> | null;
	image: string;
	memoryLimitMb: number | null;
	name: string;
	restartPolicy: string;
	tag: string;
	volumes: string[];
}

export interface DeployVolume {
	id: string;
	kind: string;
	name: string;
	source: string;
}

export interface DeployData {
	buildCacheRegistries: ComponentProps<typeof GitBuildFields>["registries"];
	builtinCacheRunning: boolean;
	connectedGitProviders: ComponentProps<typeof GitSourceFields>["providers"];
	linkableServices: ComponentProps<typeof ServiceLinkPicker>["services"];
	serviceDomain: string;
	/** What the form starts on. */
	source: "git" | "image";
	stackId: string | null;
	stacks: { id: string; name: string; slug: string }[];
	swarm: boolean;
	template: DeployTemplate | null;
	volumes: DeployVolume[];
}

export type FieldErrors = Record<string, string[]> | undefined;
export type FieldValues = Record<string, string> | undefined;
