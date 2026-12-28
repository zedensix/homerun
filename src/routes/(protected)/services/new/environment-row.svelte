<script lang="ts">
	import { KeyRound, Plus, ScanSearch, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import type { SvelteSet } from "svelte/reactivity";

	import EnvPasteButton from "#lib/components/env/paste-button.svelte";
	import ServiceLinkPicker from "#lib/components/service/link-picker.svelte";
	import { detectedFrom, overridableEnv } from "#lib/image/config.js";
	import { mergeEnvRows, type ParsedEnvVar } from "#lib/service/env-parse.js";

	import type { ServiceDraft } from "./draft.svelte";
	import OptionRow from "./option-row.svelte";
	import type { DeployData } from "./types";

	interface Props {
		data: DeployData;
		draft: ServiceDraft;
		opened: SvelteSet<string>;
	}

	const { data, draft, opened }: Props = $props();
	const detected = $derived(draft.detected);

	const detectedEnv = $derived(
		Object.entries(overridableEnv(detected?.env ?? {})).map(([key, value]) => ({
			key,
			value,
		})),
	);

	function envRowsFromTemplate(): ParsedEnvVar[] {
		const entries = data.template
			? Object.entries(data.template.envVars ?? {}).map(([key, value]) => ({
					key,
					value,
				}))
			: [];
		return entries.length > 0 ? entries : [{ key: "", value: "" }];
	}

	let envRows = $state<ParsedEnvVar[]>(envRowsFromTemplate());
	const count = $derived(envRows.filter((row) => row.key.trim()).length);
	const summary = $derived.by(() => {
		if (count === 0) {
			return "No variables";
		}
		return count === 1 ? "1 variable" : `${count} variables`;
	});

	function removeEnvRow(i: number) {
		envRows.splice(i, 1);
		if (envRows.length === 0) {
			envRows.push({ key: "", value: "" });
		}
	}

	function importEnvRows(imported: ParsedEnvVar[]) {
		envRows = mergeEnvRows(envRows, imported, (row) => row);
	}
</script>

<OptionRow
	icon={KeyRound}
	id="environment"
	label="Environment"
	{opened}
	{summary}
>
	<div class="flex flex-col gap-2.5">
		{#each envRows as row, i}
			<div class="flex items-center gap-2">
				<Input
					class="font-mono text-[0.8125rem]"
					aria-label="Variable name"
					name="envKey"
					placeholder="KEY"
					type="text"
					bind:value={row.key}
				/>
				<Input
					class="font-mono text-[0.8125rem]"
					aria-label="Value"
					name="envValue"
					placeholder="value"
					type="text"
					bind:value={row.value}
				/>
				<Button
					class="text-text-muted shrink-0"
					aria-label="Remove"
					onclick={() => removeEnvRow(i)}
					size="icon"
					variant="ghost"
				>
					<Trash2 class="size-4" />
				</Button>
			</div>
		{/each}
	</div>
	<div class="flex flex-wrap items-center gap-4">
		<Button
			onclick={() => envRows.push({ key: "", value: "" })}
			variant="outline"
		>
			<Plus class="size-4" />
			Add variable
		</Button>
		<EnvPasteButton onImport={importEnvRows} />
		{#if detected && detectedEnv.length > 0}
			<Button
				class="mt-1 h-auto p-0"
				onclick={() => importEnvRows(detectedEnv)}
				title={detectedEnv.map((row) => row.key).join(", ")}
				variant="link"
			>
				<ScanSearch class="size-3.5" />
				Import {detectedEnv.length} from {detectedFrom(detected)}
			</Button>
		{/if}
		<ServiceLinkPicker
			onImport={importEnvRows}
			services={data.linkableServices}
			stackId={draft.stackId || null}
			stacks={data.stacks}
		/>
	</div>
</OptionRow>
