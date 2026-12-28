<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";

	import Field from "#lib/components/delivery/field.svelte";
	import State from "#lib/components/status/state.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";

	const { data, form } = $props();

	onMount(() => title.set("Authorize CLI"));

	let code = $state("");

	$effect(() => {
		code = data.prefilledCode;
	});
</script>

<div class="mx-auto flex max-w-md flex-col gap-8 p-6 md:py-16">
	<div class="flex flex-col gap-2">
		<h1 class="text-text text-[1.75rem] leading-tight font-bold tracking-tight">
			Authorize CLI
		</h1>
		{#if !(form?.success || form?.denied)}
			<p class="text-text-muted">
				Check that it's the code <code class="text-text">homerun login</code> shows
				on your machine.
			</p>
		{/if}
	</div>

	{#if form?.success}
		<div class="flex flex-col items-start gap-2">
			<State label="CLI login approved" tone="ok" />
			<p class="text-text-muted">
				You can return to your terminal, it logs you in by itself.
			</p>
		</div>
	{:else if form?.denied}
		<State label="Login request denied" tone="off" />
	{:else}
		<form
			action="?/approve"
			class="flex flex-col gap-6"
			method="POST"
			{@attach enhanced()}
		>
			<Field error={form?.error} for="code" label="Code">
				<Input
					autocapitalize="characters"
					autocomplete="off"
					class="h-10 font-mono tracking-[0.2em] uppercase"
					id="code"
					name="code"
					placeholder="XXXX-XXXX"
					spellcheck="false"
					bind:value={code}
				/>
			</Field>
			<div class="flex gap-2">
				<Button type="submit">Approve</Button>
				<Button formaction="?/deny" type="submit" variant="outline">Deny</Button
				>
			</div>
		</form>
	{/if}
</div>
