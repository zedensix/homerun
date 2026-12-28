<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";

	import BuildLimitFields from "#lib/components/build/limit-fields.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import ActionRow from "#lib/components/delivery/action-row.svelte";
	import Field from "#lib/components/delivery/field.svelte";
	import TlsFields from "#lib/components/delivery/tls-fields.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { settings } from "#lib/settings.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	onMount(() => title.set(`${data.host.name}, Settings`));

	let submitting = $state(false);
	let savingBuilds = $state(false);
	let deleteDialogOpen = $state(false);
	let deleteForm: HTMLFormElement | undefined = $state();
</script>

<PageSection title="Connection">
	<form
		id="remote-host-settings"
		class="flex flex-col gap-6"
		action="?/update"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Saving the host",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Remote host updated.",
			}),
		)}
	>
		{#if form?.error}
			<p class="text-bad">{form.error}</p>
		{/if}
		<div class="grid gap-6 sm:grid-cols-2">
			<Field for="name" label="Name">
				<Input id="name" name="name" required value={data.host.name} />
			</Field>
			{#if data.host.kind === "agent"}
				<Field for="agentUrl" label="Agent address">
					<Input
						id="agentUrl"
						name="agentUrl"
						placeholder="http://192.168.1.50:7420"
						required
						value={data.host.agentUrl}
					/>
				</Field>
				<Field
					for="agentToken"
					hint="Leave it empty to keep the current one."
					label="Agent token"
				>
					<Input
						id="agentToken"
						name="agentToken"
						placeholder="Unchanged"
						type="password"
					/>
				</Field>
			{:else}
				<Field for="dockerHost" label="Docker address">
					<Input
						id="dockerHost"
						name="dockerHost"
						placeholder="tcp://192.168.1.50:2376"
						required
						value={data.host.dockerHost}
					/>
					{#snippet hint()}
						<code>tcp://host:port</code>, or <code>ssh://user@host</code> through
						this server's own SSH agent.
					{/snippet}
				</Field>
			{/if}
		</div>
		{#if data.host.kind === "docker"}
			<TlsFields placeholder="Leave blank to keep current" />
		{/if}
	</form>
	<div>
		<SaveButton
			form="remote-host-settings"
			label="Save changes"
			pending={submitting}
		/>
	</div>
</PageSection>

<PageSection description={buildsIntro} title="Builds">
	<form
		id="remote-host-builds"
		class="flex flex-col gap-6"
		action="?/updateBuilds"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the build limits.",
				loading: "Saving the build limits",
				onSettled: () => {
					savingBuilds = false;
				},
				onStart: () => {
					savingBuilds = true;
				},
				success: "Build limits saved.",
			}),
		)}
	>
		<Field
			class="sm:max-w-100"
			for="maxConcurrentBuilds"
			label="Builds at once"
		>
			<Input
				id="maxConcurrentBuilds"
				max={settings.docker.maxBuildConcurrency}
				min={0}
				name="maxConcurrentBuilds"
				placeholder={`${data.buildConcurrency || "No limit"} (default)`}
				type="number"
				value={data.host.maxConcurrentBuilds ?? ""}
			/>
		</Field>
		<BuildLimitFields
			capacity={data.capacity}
			cpuLimit={data.host.buildCpuLimit}
			cpuName="buildCpuLimit"
			memoryLimitMb={data.host.buildMemoryLimitMb}
			memoryName="buildMemoryLimitGb"
			placeholder={{
				cpu: `${data.buildCpuLimit || "No limit"} (default)`,
				memory: `${data.buildMemoryLimitMb ? data.buildMemoryLimitMb / 1024 : "No limit"} (default)`,
			}}
		/>
	</form>
	<div>
		<SaveButton
			form="remote-host-builds"
			label="Save changes"
			pending={savingBuilds}
		/>
	</div>
</PageSection>

{#snippet buildsIntro()}
	What every build here shares. 0 is no limit, empty follows the default in
	<a
		class="text-accent font-semibold hover:underline"
		href={resolve("settings/docker")}>Settings, Docker</a
	>. Memory is at least {settings.docker.minBuildMemoryLimitMb / 1024} GB, and Buildpacks
	builds aren't capped.
{/snippet}

<PageSection class="gap-2" title="Danger zone">
	<form
		action="?/delete"
		method="POST"
		bind:this={deleteForm}
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't delete the host.",
				loading: "Deleting the host",
				success: "Remote host deleted.",
			}),
		)}
	>
		<ActionRow
			description="What runs on it keeps running, you just can't manage it from here anymore."
			title="Delete this host"
		>
			<Button
				onclick={() => {
					deleteDialogOpen = true;
				}}
				type="button"
				variant="destructive"
			>
				Delete
			</Button>
		</ActionRow>
	</form>
</PageSection>

<ConfirmDialog
	bind:open={deleteDialogOpen}
	confirmLabel="Delete"
	description="What runs on it keeps running, you just can't manage it from here anymore."
	onConfirm={() => deleteForm?.requestSubmit()}
	title={`Delete ${data.host.name}?`}
/>
