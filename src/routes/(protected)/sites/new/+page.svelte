<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";

	import CopyBox from "#lib/components/copy/box.svelte";
	import { labelClass as label } from "#lib/components/form-styles.js";
	import PageHeader from "#lib/components/page/header.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	onMount(() => title.set("Add a site"));

	let submitting = $state(false);
</script>

<div class="page">
	{#if form?.created}
		<PageHeader
			description="Run this on a machine of that network. The secret isn't shown again."
			title="Connect the site"
		/>
		{#if form.tunnelError}
			<p class="text-bad">
				The site is saved, but the tunnel didn't start: {form.tunnelError}
			</p>
		{/if}
		<div class="flex flex-col gap-6">
			<CopyBox label="Copy command" value={form.command} />
			<div class="grid gap-6 sm:grid-cols-2">
				<div>
					<p class={label}>Newt id</p>
					<CopyBox label="Copy id" value={form.id} />
				</div>
				<div>
					<p class={label}>Secret</p>
					<CopyBox label="Copy secret" value={form.secret} />
				</div>
			</div>
			<p class="text-text-muted">
				Behind a router, forward port {data.wireguardPort}/udp to this server.
				Then add a redirect with "Proxy instead of redirecting" to publish
				something on that network.
			</p>
			<div><Button href={resolve("sites")}>Done</Button></div>
		</div>
	{:else}
		<PageHeader
			description="It connects out to Homerun, so nothing has to be opened on that network."
			title="Add a site"
		/>
		<form
			class="section-card flex flex-col gap-6"
			action="?/create"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't add the site.",
					loading: "Adding the site",
					onSettled: () => {
						submitting = false;
					},
					onStart: () => {
						submitting = true;
					},
					success: "Site added.",
				}),
			)}
		>
			{#if form?.error}
				<p class="text-bad">{form.error}</p>
			{/if}
			{#if !data.origin}
				<p class="text-bad">
					Set the dashboard's address first, in Settings, General.
				</p>
			{/if}
			<div class="sm:w-1/2">
				<label class={label} for="name">Name</label>
				<Input
					id="name"
					maxlength={100}
					name="name"
					placeholder="Parents' house"
					required
					type="text"
				/>
			</div>
			<div class="flex gap-2">
				<Button disabled={submitting || !data.origin} type="submit"
					>Add site</Button
				>
				<Button href={resolve("sites")} variant="ghost">Cancel</Button>
			</div>
		</form>
	{/if}
</div>
