<script lang="ts">
	import Facts, { type Fact } from "#lib/components/operations/facts.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import { breadcrumbText } from "#lib/error-tracking/display.js";
	import type { StoredErrorEvent } from "#lib/error-tracking/event.js";

	const { payload }: { payload: StoredErrorEvent } = $props();

	const USER_LABELS: Record<string, string> = {
		id: "ID",
		ipAddress: "address",
		username: "name",
	};

	/** An object's values as facts, objects inside it written as JSON. */
	function facts(entries: object | null | undefined): Fact[] {
		return Object.entries(entries ?? {}).map(([label, value]) => ({
			label,
			mono: true,
			value:
				value === null || value === undefined
					? null
					: typeof value === "object"
						? JSON.stringify(value)
						: String(value),
		}));
	}

	const groups = $derived(
		[
			{
				facts: payload.request
					? [
							{
								label: "Request",
								mono: true,
								value:
									`${payload.request.method ?? ""} ${payload.request.url ?? ""}`.trim(),
							},
							...facts(payload.user).map((fact) => ({
								...fact,
								label: `User ${USER_LABELS[fact.label] ?? fact.label}`,
							})),
						]
					: facts(payload.user),
				title: payload.request ? "Request" : "User",
			},
			{
				facts: [
					...payload.tags.map(([label, value]) => ({
						label,
						mono: true,
						value,
					})),
					{ label: "Server", mono: true, value: payload.serverName },
					{
						label: "Reported by",
						value: payload.exceptions.at(-1)?.mechanism,
					},
					{ label: "SDK", mono: true, value: payload.sdk },
					{ label: "Event", mono: true, value: payload.eventId },
				],
				title: "Tags",
			},
			...Object.entries(payload.contexts).map(([title, context]) => ({
				facts: facts(context),
				title: `${title.charAt(0).toUpperCase()}${title.slice(1)}`,
			})),
		].filter((group) => group.facts.some((fact) => fact.value)),
	);
</script>

{#if payload.breadcrumbs.length > 0}
	<PageSection class="gap-3" title="Before it happened">
		<ol class="border-border border-t">
			{#each payload.breadcrumbs.toReversed() as crumb, i (i)}
				<li
					class="border-border flex flex-wrap gap-x-4 gap-y-0.5 border-b py-2.5"
				>
					<span class="text-text-subtle w-20 shrink-0 text-xs leading-5">
						{crumb.timestamp
							? new Date(crumb.timestamp).toLocaleTimeString()
							: ""}
					</span>
					<span class="text-text-muted w-24 shrink-0 truncate"
						>{crumb.category ?? crumb.type ?? ""}</span
					>
					<span
						class="min-w-0 flex-[1_1_16rem] font-mono text-[0.8125rem] break-all {crumb.level ===
						'error'
							? 'text-bad'
							: 'text-text'}">{breadcrumbText(crumb)}</span
					>
				</li>
			{/each}
		</ol>
	</PageSection>
{/if}

<div class="grid gap-x-14 gap-y-10 xl:grid-cols-2">
	{#each groups as group (group.title)}
		<PageSection class="gap-2" title={group.title}>
			<Facts facts={group.facts} />
		</PageSection>
	{/each}
</div>
