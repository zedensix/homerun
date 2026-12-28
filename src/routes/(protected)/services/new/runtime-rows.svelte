<script lang="ts">
	import { Cpu, Play } from "@lucide/svelte";
	import { Input } from "@zedensix/ui/input";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";
	import { untrack } from "svelte";
	import type { SvelteSet } from "svelte/reactivity";

	import Field from "#lib/components/delivery/field.svelte";
	import { joinShellWords } from "#lib/util/shell-words.js";

	import { Autofill } from "./autofill";
	import type { ServiceDraft } from "./draft.svelte";
	import { fieldGrid } from "./field-classes";
	import OptionRow from "./option-row.svelte";
	import type { DeployTemplate, FieldErrors, FieldValues } from "./types";

	interface Props {
		draft: ServiceDraft;
		errors: FieldErrors;
		opened: SvelteSet<string>;
		swarm: boolean;
		template: DeployTemplate | null;
		values: FieldValues;
	}

	const { draft, errors, opened, swarm, template, values }: Props = $props();

	const RESTART_POLICIES = [
		{ label: "Unless stopped", value: "unless-stopped" },
		{ label: "Always", value: "always" },
		{ label: "On failure", value: "on-failure" },
		{ label: "Never", value: "no" },
	];

	let restartPolicy = $derived(
		values?.restartPolicy ?? template?.restartPolicy ?? "unless-stopped",
	);
	let replicas = $derived(values?.replicas ?? "");
	let cpuLimit = $derived(values?.cpuLimit ?? template?.cpuLimit ?? "");
	let memoryLimitMb = $derived(
		values?.memoryLimitMb ?? String(template?.memoryLimitMb ?? ""),
	);
	let command = $derived(values?.command ?? "");
	let runAsUser = $derived(values?.runAsUser ?? "");
	let healthcheckCommand = $derived(values?.healthcheckCommand ?? "");

	const restartLabel = $derived(
		RESTART_POLICIES.find((p) => p.value === restartPolicy)?.label ??
			"Unless stopped",
	);

	const autofill = new Autofill();

	/** A detected number as the text its input holds. */
	function asText(value: number | undefined): string | null {
		return value === undefined ? null : String(value);
	}

	$effect(() => {
		const prefill = draft.detected?.prefill ?? {};
		untrack(() => {
			restartPolicy = autofill.pick(
				"restartPolicy",
				restartPolicy,
				prefill.restartPolicy,
				"unless-stopped",
			);
			replicas = autofill.pick(
				"replicas",
				String(replicas ?? ""),
				asText(prefill.replicas),
				"",
			);
			cpuLimit = autofill.pick("cpuLimit", cpuLimit, prefill.cpuLimit, "");
			memoryLimitMb = autofill.pick(
				"memoryLimitMb",
				String(memoryLimitMb ?? ""),
				asText(prefill.memoryLimitMb),
				"",
			);
		});
	});

	const imageCommand = $derived([
		...(draft.detected?.entrypoint ?? []),
		...(draft.detected?.command ?? []),
	]);
	const imageHealthcheck = $derived(
		draft.detected?.healthcheck && draft.detected.healthcheck !== "NONE"
			? draft.detected.healthcheck
			: null,
	);

	const limits = $derived.by(() => {
		const count = swarm && replicas !== "" ? Number(replicas) : 1;
		const parts = [
			cpuLimit ? `${cpuLimit} CPU` : "",
			memoryLimitMb ? `${memoryLimitMb} MB` : "",
		].filter(Boolean);
		return `${count} ${count === 1 ? "replica" : "replicas"}, ${parts.join(", ") || "no limits"}`;
	});

	const startup = $derived(
		[
			command ? "your own command" : "the image's command",
			`restarts ${restartLabel.toLowerCase()}`,
		]
			.join(", ")
			.replace(/^./, (first) => first.toUpperCase()),
	);
</script>

<OptionRow
	icon={Cpu}
	id="resources"
	label="Resources"
	{opened}
	summary={limits}
>
	<div class={fieldGrid}>
		<Field error={errors?.cpuLimit?.[0]} for="cpuLimit" label="CPU cores">
			<Input
				id="cpuLimit"
				name="cpuLimit"
				placeholder="No limit"
				type="text"
				bind:value={cpuLimit}
			/>
		</Field>
		<Field
			error={errors?.memoryLimitMb?.[0]}
			for="memoryLimitMb"
			label="Memory (MB)"
		>
			<Input
				id="memoryLimitMb"
				min="1"
				name="memoryLimitMb"
				placeholder="No limit"
				type="number"
				bind:value={memoryLimitMb}
			/>
		</Field>
		{#if swarm}
			<Field error={errors?.replicas?.[0]} for="replicas" label="Replicas">
				<Input
					id="replicas"
					max="50"
					min="0"
					name="replicas"
					placeholder="1"
					type="number"
					bind:value={replicas}
				/>
			</Field>
		{/if}
	</div>
</OptionRow>

<OptionRow icon={Play} id="startup" label="Startup" {opened} summary={startup}>
	<div class={fieldGrid}>
		<Field for="restartPolicy" label="Restart">
			<SelectRoot name="restartPolicy" type="single" bind:value={restartPolicy}>
				<SelectTrigger class="w-full" id="restartPolicy">
					{restartLabel}
				</SelectTrigger>
				<SelectContent>
					{#each RESTART_POLICIES as policy (policy.value)}
						<SelectItem label={policy.label} value={policy.value} />
					{/each}
				</SelectContent>
			</SelectRoot>
		</Field>
		<Field
			error={errors?.runAsUser?.[0]}
			for="runAsUser"
			label="Run as user"
			optional
		>
			<Input
				class="font-mono text-[0.8125rem]"
				id="runAsUser"
				name="runAsUser"
				placeholder={draft.detected?.user ?? "The image's own user"}
				type="text"
				bind:value={runAsUser}
			/>
		</Field>
	</div>
	<Field
		error={errors?.command?.[0]}
		for="command"
		label="Start command"
		optional
	>
		<Input
			class="font-mono text-[0.8125rem]"
			id="command"
			name="command"
			placeholder={imageCommand.length > 0
				? joinShellWords(imageCommand)
				: "The image's own command"}
			type="text"
			bind:value={command}
		/>
	</Field>
	<Field
		error={errors?.healthcheckCommand?.[0]}
		for="healthcheckCommand"
		hint="Runs in the container. A new version gets traffic once it passes."
		label="Health check"
		optional
	>
		<Input
			class="font-mono text-[0.8125rem]"
			id="healthcheckCommand"
			name="healthcheckCommand"
			placeholder={imageHealthcheck ?? "curl -f http://localhost:3000/"}
			type="text"
			bind:value={healthcheckCommand}
		/>
	</Field>
</OptionRow>
