<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";

	import CopyBox from "#lib/components/copy/box.svelte";
	import { labelClass as label } from "#lib/components/form-styles.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	onMount(() => title.set("New Site"));

	let submitting = $state(false);
</script>

<div class="p-5 md:p-6">
	<div class="mb-8">
		<h1 class="text-text text-lg font-semibold tracking-tight">Add a site</h1>
		<p class="text-text-muted mt-1 text-sm">
			Connect another network, like a home server elsewhere, with Newt. It dials
			out to Homerun, so nothing has to be opened on that network.
		</p>
	</div>

	{#if form?.created}
		<section class="panel mb-6 space-y-4 rounded-md p-5">
			<p class="text-text text-sm">
				Run Newt on a machine of that network. The secret isn't shown again.
			</p>
			<CopyBox label="Copy command" value={form.command} />
			<div class="grid gap-3 sm:grid-cols-2">
				<div class="space-y-1.5">
					<p class="text-text-subtle text-xs">Newt id</p>
					<CopyBox label="Copy id" value={form.id} />
				</div>
				<div class="space-y-1.5">
					<p class="text-text-subtle text-xs">Secret</p>
					<CopyBox label="Copy secret" value={form.secret} />
				</div>
			</div>
			{#if form.tunnelError}
				<p class="text-sm text-red-500">
					The site is saved, but the tunnel didn't start: {form.tunnelError}
				</p>
			{/if}
			<p class="text-text-subtle text-xs">
				Newt reaches WireGuard on this server's public address, port
				{data.wireguardPort}/udp: forward it on your router if this server is
				behind one. Then add a redirect with "Proxy instead of redirecting" and
				this site to publish an address of that network.
			</p>
			<div class="flex justify-end">
				<Button href={resolve("sites")} variant="outline">Done</Button>
			</div>
		</section>
	{:else}
		<form
			action="?/create"
			class="panel mb-6 space-y-4 rounded-md p-5"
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
				<p class="text-sm text-red-500">{form.error}</p>
			{/if}
			{#if !data.origin}
				<p class="text-sm text-red-500">
					Set the dashboard's address first (Settings → General): Newt connects
					to it.
				</p>
			{/if}
			<div>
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
			<div class="flex justify-end gap-3">
				<Button
					disabled={submitting || !data.origin}
					type="submit"
					variant="outline"
				>
					Add site
				</Button>
			</div>
		</form>
	{/if}
</div>
