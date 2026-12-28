<script lang="ts">
	import { resolve } from "$app/paths";
	import { onMount } from "svelte";

	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import CacheRegistryFields from "#lib/components/registry/cache-fields.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import StatusBadge from "#lib/components/status/badge.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	const registry = $derived(data.registry);

	onMount(() => title.set(registry.name));

	let submitting = $state(false);
</script>

<div class="page">
	<PageHeader
		description="Services using it pick changes up on their next build."
		title={registry.name}
	/>

	<PageSection title="Registry">
		<form
			id="build-cache-registry"
			action="?/update"
			class="flex flex-col gap-6"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Check the form for errors.",
					loading: "Saving the registry",
					onSettled: () => {
						submitting = false;
					},
					onStart: () => {
						submitting = true;
					},
					success: "Registry saved.",
				}),
			)}
		>
			{#if form?.error}
				<p class="text-bad">{form.error}</p>
			{/if}
			<CacheRegistryFields {registry} />
		</form>
		<div>
			<SaveButton
				form="build-cache-registry"
				label="Save changes"
				pending={submitting}
			/>
		</div>
	</PageSection>

	<PageSection class="gap-2" title="Used by">
		{#if data.services.length === 0}
			<p class="text-text-muted">
				No service yet. Pick it in the source settings of a service built from
				git.
			</p>
		{:else}
			<TableFrame label="Services using this registry" minWidth="20rem">
				<thead>
					<tr>
						<th class="w-[60%]" scope="col">Service</th>
						<th class="w-[40%]" scope="col">Status</th>
					</tr>
				</thead>
				<tbody>
					{#each data.services as svc (svc.id)}
						<tr data-row>
							<th scope="row">
								<TableName
									detail={svc.slug}
									href={resolve(
										"/(protected)/services/[serviceId]/environments/source",
										{ serviceId: svc.id },
									)}
									name={svc.name}
								/>
							</th>
							<td><StatusBadge status={svc.currentStatus} /></td>
						</tr>
					{/each}
				</tbody>
			</TableFrame>
		{/if}
	</PageSection>
</div>
