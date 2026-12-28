<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";
	import { untrack } from "svelte";

	import { inputClass, labelClass } from "#lib/components/form-styles.js";
	import PageHeader from "#lib/components/page/header.svelte";
	import { shortRecordName } from "#lib/dns/record-name.js";
	import { DNS_RECORD_TYPES } from "#lib/services/dns-providers/types.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	let type = $state(untrack(() => data.record?.type ?? "A"));

	const domainHref = $derived(
		resolve("/(protected)/dns/domains/[domainId]", {
			domainId: data.domain.id,
		}),
	);
</script>

<div class="page">
	<PageHeader
		description="It's saved at the provider right away."
		title={data.record ? "Edit record" : "New record"}
	/>

	<form
		class="flex flex-col gap-6"
		action="{domainHref}?/saveRecord"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the record.",
				loading: "Saving the record",
				onSuccess: () => {
					void goto(domainHref, { refreshAll: true });
				},
				success: "Record saved.",
			}),
		)}
	>
		<input name="recordId" type="hidden" value={data.record?.id ?? ""} />
		<div class="grid gap-6 sm:grid-cols-2">
			<div>
				<label class={labelClass} for="record-name">Name</label>
				<input
					id="record-name"
					class={inputClass}
					autocomplete="off"
					name="name"
					placeholder="@ or app"
					value={data.record
						? shortRecordName(data.record.name, data.domain.name)
						: ""}
				/>
				<p class="text-text-subtle mt-1.5 text-xs">
					The part before .{data.domain.name}. Use @ for the domain itself.
				</p>
			</div>
			<div>
				<p class={labelClass}>Type</p>
				<SelectRoot name="type" type="single" bind:value={type}>
					<SelectTrigger class="w-full" aria-label="Type">{type}</SelectTrigger>
					<SelectContent>
						{#each DNS_RECORD_TYPES as option (option)}
							<SelectItem label={option} value={option} />
						{/each}
					</SelectContent>
				</SelectRoot>
			</div>
			<div>
				<label class={labelClass} for="record-content">Points to</label>
				<input
					id="record-content"
					class={inputClass}
					autocomplete="off"
					name="content"
					placeholder={type === "A"
						? "203.0.113.10"
						: type === "CNAME"
							? "target.example.com"
							: ""}
					required
					value={data.record?.content ?? ""}
				/>
			</div>
			<div>
				<label class={labelClass} for="record-ttl">Kept in caches for</label>
				<input
					id="record-ttl"
					class={inputClass}
					min="60"
					name="ttl"
					placeholder="Automatic"
					type="number"
					value={data.record?.ttl ?? ""}
				/>
				<p class="text-text-subtle mt-1.5 text-xs">Seconds (TTL).</p>
			</div>
			{#if type === "MX"}
				<div>
					<label class={labelClass} for="record-priority">Priority</label>
					<input
						id="record-priority"
						class={inputClass}
						min="0"
						name="priority"
						placeholder="10"
						type="number"
						value={data.record?.priority ?? ""}
					/>
				</div>
			{/if}
		</div>
		<div class="flex gap-2">
			<Button type="submit"
				>{data.record ? "Save changes" : "Add record"}</Button
			>
			<Button href={domainHref} variant="ghost">Cancel</Button>
		</div>
	</form>
</div>
