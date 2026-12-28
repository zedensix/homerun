<script lang="ts">
	import { ChevronRight } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Spinner } from "@zedensix/ui/spinner";
	import type { Snippet } from "svelte";

	import type { CleanupItem } from "#lib/services/docker.service.js";

	import { type CleanupAction, formatBytes } from "./cleanup";

	interface Props {
		action: CleanupAction;
		detail?: string;
		disabled: boolean;
		/** Shown above the items once the row is open. */
		extra?: Snippet;
		frees: string;
		items?: CleanupItem[];
		name: string;
		onRequest: (action: CleanupAction) => void;
		pending: boolean;
		total: string;
	}

	const {
		action,
		detail,
		disabled,
		extra,
		frees,
		items = [],
		name,
		onRequest,
		pending,
		total,
	}: Props = $props();

	let open = $state(false);
	const expandable = $derived(items.length > 0 || extra !== undefined);
</script>

<tr data-row>
	<th scope="row">
		<button
			class="flex min-w-0 items-start gap-2 text-left disabled:cursor-default"
			aria-expanded={expandable ? open : undefined}
			disabled={!expandable}
			onclick={() => (open = !open)}
			type="button"
		>
			<ChevronRight
				class="text-text-subtle mt-0.5 size-4 shrink-0 transition-transform {open
					? 'rotate-90'
					: ''} {expandable ? '' : 'invisible'}"
			/>
			<span class="flex min-w-0 flex-col">
				<span class="text-text font-semibold">{name}</span>
				{#if detail}<span class="text-text-subtle text-xs">{detail}</span>{/if}
			</span>
		</button>
	</th>
	<td>{total}</td>
	<td>{frees}</td>
	<td class="text-right">
		<Button
			aria-label="Clean up {name.toLowerCase()}"
			{disabled}
			onclick={() => onRequest(action)}
			type="button"
			variant="outline"
		>
			{#if pending}<Spinner />{/if}
			Clean up
		</Button>
	</td>
</tr>
{#if open}
	<tr>
		<td colspan="4">
			<div class="flex flex-col gap-3 pl-6">
				{@render extra?.()}
				<ul class="flex max-h-72 flex-col gap-2 overflow-y-auto">
					{#each items as item (item.id)}
						<li class="flex items-baseline justify-between gap-4">
							<span class="flex min-w-0 flex-col">
								<span class="text-text wrap-anywhere">{item.label}</span>
								{#if item.detail}
									<span class="text-text-subtle text-xs wrap-anywhere"
										>{item.detail}</span
									>
								{/if}
							</span>
							{#if item.sizeBytes != null}
								<span class="text-text-subtle shrink-0 tabular-nums"
									>{formatBytes(item.sizeBytes)}</span
								>
							{/if}
						</li>
					{/each}
				</ul>
			</div>
		</td>
	</tr>
{/if}
