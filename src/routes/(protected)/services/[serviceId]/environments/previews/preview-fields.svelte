<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import { Textarea } from "@zedensix/ui/textarea";

	import CheckBox from "#lib/components/check-box.svelte";
	import { errorClass, labelClass } from "#lib/components/form-styles.js";

	interface Props {
		/** The hostname a preview gets when no template is set. */
		defaultHostname: string;
		errors: Record<string, string[]> | undefined;
		git: boolean;
		/** The form's fields by name, switches as `"on"` or empty. */
		values: Record<string, string>;
	}

	const { defaultHostname, errors, git, values }: Props = $props();

	const switches = $derived([
		{
			help: `Next to the template's domain. It's always there without a template.`,
			id: "previewDefaultDomain",
			label: `Answer at ${defaultHostname}`,
		},
		{
			help: "This service's own hostnames in them point at the preview. Off, it only gets the variables above.",
			id: "previewInheritEnv",
			label: "Copy this service's variables",
		},
		{
			help: "Made on the first deploy, removed with the preview. Large volumes take their space again.",
			id: "previewCopyVolumes",
			label: "Copy this service's volumes",
		},
		{
			help: "With its down and recovered alerts, from the preview's next deploy.",
			id: "previewUptimeEnabled",
			label: "Check each preview's uptime",
		},
		...(git
			? [
					{
						help: "A fork's code runs here and can read the preview's variables: only if you trust everyone who can fork the repo. Turning it off removes their open previews.",
						id: "previewForks",
						label: "Preview pull requests from forks",
					},
				]
			: []),
	]);
</script>

{#snippet error(id: string)}
	{#if errors?.[id]}<p class={errorClass}>{errors[id][0]}</p>{/if}
{/snippet}

<div class="flex flex-col gap-6">
	<div>
		<label class={labelClass} for="previewDomainTemplate">Domain template</label
		>
		<Input
			id="previewDomainTemplate"
			name="previewDomainTemplate"
			placeholder={"pr-{pr}.preview.example.com"}
			type="text"
			value={values.previewDomainTemplate}
		/>
		{@render error("previewDomainTemplate")}
		<p class="text-text-subtle mt-1.5 text-xs">
			<code>{"{pr}"}</code>, <code>{"{branch}"}</code> and
			<code>{"{slug}"}</code> are filled in. Needs a wildcard DNS record, or the DNS
			automation. Changing it redeploys the open previews.
		</p>
	</div>

	<div class="grid gap-6 md:grid-cols-2">
		<div>
			<label class={labelClass} for="previewBranchInclude"
				>Only these branches</label
			>
			<Textarea
				class="font-mono text-[0.8125rem]"
				id="previewBranchInclude"
				name="previewBranchInclude"
				placeholder={"feature/*\nfix/*"}
				rows={3}
				value={values.previewBranchInclude}
			/>
			{@render error("previewBranchInclude")}
			<p class="text-text-subtle mt-1.5 text-xs">
				One pattern a line, <code>*</code> matches anything. Blank for all.
			</p>
		</div>
		<div>
			<label class={labelClass} for="previewBranchExclude"
				>Never these branches</label
			>
			<Textarea
				class="font-mono text-[0.8125rem]"
				id="previewBranchExclude"
				name="previewBranchExclude"
				placeholder={"dependabot/*\nrenovate/*"}
				rows={3}
				value={values.previewBranchExclude}
			/>
			{@render error("previewBranchExclude")}
			<p class="text-text-subtle mt-1.5 text-xs">
				Saving deletes the open previews these two leave out.
			</p>
		</div>
	</div>

	<div>
		<label class={labelClass} for="previewEnvOverrides"
			>Their own variables</label
		>
		<Textarea
			class="font-mono text-[0.8125rem]"
			id="previewEnvOverrides"
			name="previewEnvOverrides"
			placeholder={"DATABASE_URL=postgres://app@db/app_pr_{pr}\nFEATURE_FLAGS=preview"}
			rows={3}
			value={values.previewEnvOverrides}
		/>
		{@render error("previewEnvOverrides")}
		<p class="text-text-subtle mt-1.5 text-xs">
			One KEY=value a line, over what they copy. <code>{"{pr}"}</code>,
			<code>{"{branch}"}</code> and <code>{"{slug}"}</code> are filled in.
		</p>
	</div>

	<div class="border-border border-t">
		{#each switches as row (row.id)}
			<CheckBox
				checked={values[row.id] === "on"}
				helperText={row.help}
				id={row.id}
				label={row.label}
				name={row.id}
			/>
		{/each}
	</div>
</div>
