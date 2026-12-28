<script lang="ts">
	import { AppWindow } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import Mark from "#lib/components/mark.svelte";
	import SettingsHeading from "#lib/components/settings/heading.svelte";
	import { providerBrand } from "#lib/components/settings/provider-brand.js";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set("Apps"));

	let revoking = $state<{ clientId: string; name: string } | null>(null);
	let revokeOpen = $state(false);
	let revokeForm = $state<HTMLFormElement>();
</script>

<SettingsHeading
	description="You signed in to these with your Homerun account."
	title="Apps"
/>

{#if data.authorizedApps.length === 0}
	<EmptyState
		icon={AppWindow}
		subtitle="Apps you sign in to with Homerun show up here."
		title="No apps yet"
	/>
{:else}
	<TableFrame label="Apps" minWidth="34rem">
		<thead>
			<tr>
				<th class="w-[34%]">App</th>
				<th class="w-[32%]">Can see</th>
				<th class="w-[20%]">Last sign-in</th>
				<th class="w-[14%]"><span class="sr-only">Actions</span></th>
			</tr>
		</thead>
		<tbody>
			{#each data.authorizedApps as app (app.clientId)}
				<tr data-row>
					<th scope="row">
						<TableName name={app.name}>
							{#snippet mark()}
								<Mark
									brand={providerBrand(app.name.toLowerCase())}
									glyph={AppWindow}
									name={app.name}
								/>
							{/snippet}
						</TableName>
					</th>
					<td>{app.scopes.join(", ")}</td>
					<td>
						{app.lastAuthorizedAt ? timeAgo(app.lastAuthorizedAt) : "Unknown"}
					</td>
					<td>
						<div class="flex justify-end">
							<Button
								onclick={() => {
									revoking = app;
									revokeOpen = true;
								}}
								size="sm"
								variant="outline">Revoke</Button
							>
						</div>
					</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
{/if}

<form
	action="?/revokeApp"
	bind:this={revokeForm}
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't revoke that app.",
			loading: "Revoking the app",
			success: "App revoked.",
		}),
	)}
>
	<input name="clientId" type="hidden" value={revoking?.clientId ?? ""} />
</form>

<ConfirmDialog
	bind:open={revokeOpen}
	confirmLabel="Revoke"
	description={`Revoke "${revoking?.name ?? ""}"? It's signed out of your account right away and has to ask for your consent again.`}
	onConfirm={() => revokeForm?.requestSubmit()}
	title="Revoke app access"
/>
