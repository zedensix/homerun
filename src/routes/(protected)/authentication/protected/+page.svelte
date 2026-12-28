<script lang="ts">
	import { resolve } from "$app/paths";
	import { LockKeyhole } from "@lucide/svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import Mark from "#lib/components/mark.svelte";
	import SignInShell from "#lib/components/settings/sign-in-shell.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";

	const { data } = $props();
</script>

<SignInShell active="protected">
	<p class="text-text-muted">
		These apps ask people to sign in first. Who gets in is on each app's
		Security tab.
	</p>
	{#if data.gatedServices.length === 0}
		<EmptyState
			icon={LockKeyhole}
			subtitle="Turn on Require login on a service's Security tab."
			title="No protected apps yet"
		/>
	{:else}
		<TableFrame label="Protected apps" minWidth="24rem">
			<thead>
				<tr>
					<th class="w-[45%]">App</th>
					<th>Sign in with</th>
				</tr>
			</thead>
			<tbody>
				{#each data.gatedServices as svc (svc.id)}
					<tr data-row>
						<th scope="row">
							<TableName
								href={resolve("/(protected)/services/[serviceId]/security", {
									serviceId: svc.id,
								})}
								name={svc.name}
							>
								{#snippet mark()}<Mark
										icon={svc.icon}
										name={svc.name}
									/>{/snippet}
							</TableName>
						</th>
						{#if svc.methods.length === 0}
							<td class="text-bad!">Nothing picked, nobody can get in</td>
						{:else}
							<td>{svc.methods.join(", ")}</td>
						{/if}
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</SignInShell>
