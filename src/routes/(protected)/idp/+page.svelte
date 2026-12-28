<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { AppWindow, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { tick } from "svelte";
	import { toast } from "svelte-sonner";

	import Alert from "#lib/components/alert.svelte";
	import CommandStrip from "#lib/components/command-strip.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import Mark from "#lib/components/mark.svelte";
	import { providerBrand } from "#lib/components/settings/provider-brand.js";
	import SignInShell from "#lib/components/settings/sign-in-shell.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	type App = (typeof data.oauthApps)[number];

	let toggling = $state<App | null>(null);
	let toggleForm = $state<HTMLFormElement>();

	/** The distinct hosts an app sends people back to. */
	function hostsOf(app: App): string {
		return [
			...new Set(app.redirectUris.map((uri) => URL.parse(uri)?.host ?? uri)),
		].join(", ");
	}

	/** Turns an app on or off. */
	async function toggle(app: App) {
		toggling = app;
		await tick();
		toggleForm?.requestSubmit();
	}

	/** Copies an app's client ID, then says so. */
	async function copyClientId(app: App) {
		try {
			await navigator.clipboard.writeText(app.clientId);
			toast.success("Copied the client ID.");
		} catch {
			toast.error("Couldn't copy the client ID.");
		}
	}
</script>

<SignInShell active="apps">
	{#snippet action()}
		{#if data.issuer}
			<Button href={resolve("idp/new")}>
				<Plus class="size-4" />
				Register an app
			</Button>
		{/if}
	{/snippet}

	{#if data.issuer}
		<p class="text-text-muted">
			These apps sign people in with their Homerun account.
		</p>
		{#if data.oauthApps.length === 0}
			<EmptyState
				icon={AppWindow}
				subtitle="Register one to get its client ID and secret."
				title="No apps yet"
			/>
		{:else}
			<TableFrame label="Apps using Homerun" minWidth="35rem">
				<thead>
					<tr>
						<th class="w-[36%]">App</th>
						<th class="w-[20%]">Status</th>
						<th class="w-[14%]">People</th>
						<th class="w-[20%]">Last sign-in</th>
						<th class="w-[10%]"><span class="sr-only">Actions</span></th>
					</tr>
				</thead>
				<tbody>
					{#each data.oauthApps as app (app.id)}
						{const params = $derived({ appId: app.id })}
						<tr data-row>
							<th scope="row">
								<TableName
									detail={hostsOf(app)}
									href={resolve("/(protected)/idp/[appId]", params)}
									name={app.name}
								>
									{#snippet mark()}
										<Mark
											brand={providerBrand(app.name.toLowerCase())}
											glyph={AppWindow}
											name={app.name}
										/>
									{/snippet}
								</TableName>
							</th>
							<td>
								<State
									label={app.disabled ? "Off" : "On"}
									tone={app.disabled ? "off" : "ok"}
								/>
							</td>
							<td class="tabular-nums">{app.users}</td>
							<td>{app.lastUsedAt ? timeAgo(app.lastUsedAt) : "Never"}</td>
							<td class="text-right">
								<RowMenu label="Actions for {app.name}">
									<DropdownMenu.Item onclick={() => copyClientId(app)}
										>Copy client ID</DropdownMenu.Item
									>
									<DropdownMenu.Item
										onclick={() =>
											goto(resolve("/(protected)/idp/[appId]/users", params))}
										>People</DropdownMenu.Item
									>
									<DropdownMenu.Item
										onclick={() =>
											goto(
												resolve("/(protected)/idp/[appId]/settings", params),
											)}>Settings</DropdownMenu.Item
									>
									<DropdownMenu.Separator />
									<DropdownMenu.Item onclick={() => toggle(app)}
										>{app.disabled ? "Turn on" : "Turn off"}</DropdownMenu.Item
									>
								</RowMenu>
							</td>
						</tr>
					{/each}
				</tbody>
			</TableFrame>
		{/if}
		<CommandStrip
			label="Discovery URL"
			value="{data.issuer}/.well-known/openid-configuration"
		/>
	{:else}
		<Alert title="Set the Dashboard URL first" variant="warning">
			It's the address Homerun signs people in as.
			{#snippet actions()}
				<Button
					href="{resolve('settings')}?highlight=authOrigin"
					size="sm"
					variant="outline">Open settings</Button
				>
			{/snippet}
		</Alert>
	{/if}
</SignInShell>

{#if toggling}
	{const app = $derived(toggling)}
	<form
		action="{resolve('/(protected)/idp/[appId]', { appId: app.id })}?/toggle"
		bind:this={toggleForm}
		class="hidden"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: `Couldn't change ${app.name}.`,
				loading: `Changing ${app.name}`,
				success: (result) =>
					result?.disabled
						? `${app.name} is off: it can't start new sign-ins.`
						: `${app.name} is on.`,
			}),
		)}
	></form>
{/if}
