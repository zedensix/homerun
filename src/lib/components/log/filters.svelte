<script lang="ts" module>
	export interface LogHistoryDeployment {
		createdAt: Date;
		gitCommit: string | null;
		id: string;
		imageRef: string | null;
	}
</script>

<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import * as Select from "@zedensix/ui/select";

	import CheckBox from "#lib/components/check-box.svelte";
	import { labelClass } from "#lib/components/form-styles.js";
	import type { LogHistoryView } from "#lib/logs/history.js";
	import { formatDate } from "#lib/ui/formatting.js";

	interface Props {
		deployments?: LogHistoryDeployment[];
		history: LogHistoryView;
		instanceLabel: string;
		/** Sets search parameters and reloads the lines; an empty value takes the parameter out. */
		onSet: (params: Record<string, string>) => void;
	}

	const { deployments, history, instanceLabel, onSet }: Props = $props();

	const ANY = "any";
	const { filters } = $derived(history);

	/** An ISO time as a datetime-local input's value, in the browser's time zone. */
	function toLocalInput(iso: string): string {
		const date = new Date(iso);
		if (!iso || Number.isNaN(date.getTime())) {
			return "";
		}
		const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
		return local.toISOString().slice(0, 16);
	}

	/** A datetime-local input's value as an ISO time, empty when it's blank. */
	function toIso(local: string): string {
		const date = new Date(local);
		return !local || Number.isNaN(date.getTime()) ? "" : date.toISOString();
	}

	/** A deployment as the filter names it: when, and the commit or image it ran. */
	function deploymentLabel(id: string): string {
		const dep = deployments?.find((row) => row.id === id);
		if (!dep) {
			return id.slice(0, 8);
		}
		const what = dep.gitCommit?.slice(0, 7) ?? dep.imageRef;
		return [formatDate(dep.createdAt), what].filter(Boolean).join(", ");
	}

	interface Choice {
		all: string;
		id: string;
		label: string;
		options: { label: string; value: string }[];
		param: string;
		value: string;
	}

	const choices = $derived<Choice[]>([
		...(deployments
			? [
					{
						all: "Any deployment",
						id: "log-deployment",
						label: "Deployment",
						options: deployments.map((dep) => ({
							label: deploymentLabel(dep.id),
							value: dep.id,
						})),
						param: "deploymentId",
						value: filters.deploymentId,
					},
				]
			: []),
		{
			all: `Any ${instanceLabel.toLowerCase()}`,
			id: "log-instance",
			label: instanceLabel,
			options: history.instances.map((name) => ({ label: name, value: name })),
			param: "instance",
			value: filters.instance,
		},
		{
			all: "Both",
			id: "log-stream",
			label: "Output",
			options: ["stdout", "stderr"].map((name) => ({
				label: name,
				value: name,
			})),
			param: "stream",
			value: filters.stream,
		},
	]);
</script>

<div
	class="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] items-end gap-x-6 gap-y-4 pb-2"
>
	<div>
		<label class={labelClass} for="log-from">From</label>
		<Input
			id="log-from"
			onchange={(event) => onSet({ from: toIso(event.currentTarget.value) })}
			type="datetime-local"
			value={toLocalInput(filters.from)}
		/>
	</div>
	<div>
		<label class={labelClass} for="log-to">To</label>
		<Input
			id="log-to"
			onchange={(event) => onSet({ to: toIso(event.currentTarget.value) })}
			type="datetime-local"
			value={toLocalInput(filters.to)}
		/>
	</div>
	{#each choices as choice (choice.id)}
		<div class="min-w-0">
			<label class={labelClass} for={choice.id}>{choice.label}</label>
			<Select.Root
				onValueChange={(value) =>
					onSet({ [choice.param]: value === ANY ? "" : value })}
				type="single"
				value={choice.value || ANY}
			>
				<Select.Trigger id={choice.id} class="w-full">
					<span class="truncate"
						>{choice.value
							? (choice.options.find((option) => option.value === choice.value)
									?.label ?? choice.value)
							: choice.all}</span
					>
				</Select.Trigger>
				<Select.Content>
					<Select.Item label={choice.all} value={ANY} />
					{#each choice.options as option (option.value)}
						<Select.Item label={option.label} value={option.value} />
					{/each}
				</Select.Content>
			</Select.Root>
		</div>
	{/each}
</div>
<CheckBox
	checked={filters.regex}
	helperText="Reads the search as a pattern, upper and lower case alike."
	id="log-regex"
	label="Search with a regular expression"
	name="regex"
	onCheckedChange={(checked) => onSet({ regex: checked ? "true" : "" })}
/>
