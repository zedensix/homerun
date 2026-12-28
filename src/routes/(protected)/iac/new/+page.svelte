<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { FileCode2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";

	import Field from "#lib/components/delivery/field.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import IacScopePicker from "#lib/components/iac/scope-picker.svelte";
	import IacToolPicker from "#lib/components/iac/tool-picker.svelte";
	import ObjectStoreSelect from "#lib/components/object-store/select.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import type { IacTool } from "#lib/iac/tools.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set("New project"));

	let tool = $state<IacTool>("terraform");
	let scope = $state("");
	let name = $state("");
	let nameEdited = $state(false);
	let storeId = $derived(data.stores[0]?.id ?? "");
	let creating = $state(false);

	const scopeName = $derived(
		data.scopes.find((option) => option.value === scope)?.name ?? "",
	);
	const shownName = $derived(nameEdited ? name : scopeName);
</script>

<div class="page">
	<PageHeader
		description="It keeps the state here and compares it with what runs."
		title="New project"
	/>

	{#if data.stores.length === 0}
		<EmptyState
			icon={FileCode2}
			subtitle="A project keeps its state in a bucket, so turn on object storage first."
			title="No object storage yet"
		>
			<Button href={resolve("object-storage/built-in")} variant="outline"
				>Set up object storage</Button
			>
		</EmptyState>
	{:else}
		<form
			action="?/create"
			class="section-card flex flex-col gap-6"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't create the project.",
					loading: "Creating the project",
					onSettled: () => {
						creating = false;
					},
					onStart: () => {
						creating = true;
					},
					onSuccess: (result) => {
						if (typeof result?.projectId === "string") {
							void goto(
								resolve("/(protected)/iac/[projectId]", {
									projectId: result.projectId,
								}),
							);
						}
					},
					success: "Project created.",
				}),
			)}
		>
			<IacToolPicker name="tool" bind:value={tool} />
			<div class="grid gap-6 sm:grid-cols-2">
				<Field for="iac-scope" label="What it manages">
					<IacScopePicker
						id="iac-scope"
						allowNone
						name="scope"
						scopes={data.scopes}
						bind:value={scope}
					/>
				</Field>
				<Field for="iac-name" label="Name">
					<Input
						id="iac-name"
						autocomplete="off"
						name="name"
						oninput={(event) => {
							name = event.currentTarget.value;
							nameEdited = true;
						}}
						placeholder="homelab"
						required
						value={shownName}
					/>
				</Field>
				<Field for="iac-store" label="Store">
					<ObjectStoreSelect
						id="iac-store"
						name="storeId"
						stores={data.stores}
						bind:value={storeId}
					/>
				</Field>
				<Field
					for="iac-bucket"
					hint="Created if it doesn't exist."
					label="Bucket"
				>
					<Input
						id="iac-bucket"
						autocomplete="off"
						name="bucket"
						placeholder={tool === "pulumi" ? "pulumi-state" : "tfstate"}
						required
					/>
				</Field>
				<Field for="iac-prefix" label="Folder in the bucket" optional>
					<Input
						id="iac-prefix"
						autocomplete="off"
						name="prefix"
						placeholder="iac"
					/>
				</Field>
			</div>
			<div class="flex gap-2">
				<Button disabled={creating} type="submit">Create project</Button>
				<Button href={resolve("iac")} variant="ghost">Cancel</Button>
			</div>
		</form>
	{/if}
</div>
