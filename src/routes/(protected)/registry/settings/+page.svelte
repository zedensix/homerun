<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";
	import { toast } from "svelte-sonner";

	import Alert from "#lib/components/alert.svelte";
	import CommandStrip from "#lib/components/command-strip.svelte";
	import Fact from "#lib/components/delivery/fact.svelte";
	import Field from "#lib/components/delivery/field.svelte";
	import SwitchRow from "#lib/components/delivery/switch-row.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import SelfTestChecks from "#lib/components/self-test-checks.svelte";
	import type { RegistryCheck } from "#lib/registry/self-test.js";
	import { testRegistry } from "#lib/remote/registry.remote.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatBytes } from "#lib/ui/formatting.js";
	import { queuedJobToast } from "#lib/ui/job-toast.js";
	import { toastError } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set("Registries, settings"));

	let publicHost = $state("");
	$effect(() => {
		publicHost = data.status.publicHost ?? "";
	});
	let authEnabled = $state(false);
	$effect(() => {
		authEnabled = data.status.authEnabled;
	});
	let savingAuth = $state(false);

	let checks = $state<RegistryCheck[] | null>(null);
	let testing = $state(false);
	let publishing = $state(false);

	async function selfTestCallback() {
		testing = true;
		try {
			checks = await testRegistry();
		} finally {
			testing = false;
		}
		const failed = checks.filter((check) => !check.ok).length;
		if (failed > 0) {
			throw new Error(
				failed === 1 ? "1 check failed." : `${failed} checks failed.`,
			);
		}
	}

	function handleSelfTest() {
		return toast.promise(selfTestCallback(), {
			error: (error) => toastError(error, "Couldn't run the self-test."),
			loading: "Testing the registry",
			success: "Every check passed.",
		});
	}
</script>

<PageSection action={selfTest} class="gap-2" title="Status">
	<dl>
		<Fact label="Container"
			>{data.status.running ? "Running" : "Not running"}</Fact
		>
		<Fact label="Disk used">
			{data.status.sizeBytes === null
				? "Unknown"
				: formatBytes(data.status.sizeBytes)}
		</Fact>
		<Fact label="Internal address">
			<span class="font-mono text-[0.8125rem]"
				>{data.status.internalEndpoint}</span
			>
		</Fact>
		<Fact label="Tokens">{data.status.tokenCount}</Fact>
	</dl>
	{#if checks}
		<SelfTestChecks {checks} class="pt-3" />
	{/if}
</PageSection>

{#snippet selfTest()}
	<Button disabled={testing} onclick={handleSelfTest} variant="outline">
		Self-test
	</Button>
{/snippet}

<PageSection title="Require a token">
	<form
		id="registry-auth"
		action="?/setAuth"
		method="POST"
		{@attach enhanced(
			queuedJobToast({
				error: "Couldn't change the registry's sign-in.",
				loading: "Queueing the change",
				onSettled: () => {
					savingAuth = false;
				},
				onStart: () => {
					savingAuth = true;
				},
				success: "The registry's sign-in is being changed in the background.",
			}),
		)}
	>
		<SwitchRow
			class="border-y py-5"
			hint="Only a token can pull or push. Homerun keeps one of its own, so its scans and deploys go on working."
			id="registryAuthEnabled"
			label="Only allow tokens"
			name="enabled"
			bind:checked={authEnabled}
		/>
	</form>
	<div>
		<SaveButton
			disabled={authEnabled === data.status.authEnabled}
			form="registry-auth"
			label="Save changes"
			pending={savingAuth}
		/>
	</div>
</PageSection>

<PageSection
	description="Gives the registry an address of its own, so other machines can push to it."
	title="Publish it"
>
	{#if !data.status.authEnabled}
		<Alert title="Require a token first." variant="warning">
			Publishing is refused while the registry accepts anonymous writes.
		</Alert>
	{/if}

	<form
		id="registry-public-host"
		action="?/setPublicHost"
		method="POST"
		{@attach enhanced(
			queuedJobToast({
				error: "Couldn't publish the registry.",
				loading: "Queueing the change",
				onSettled: () => {
					publishing = false;
				},
				onStart: () => {
					publishing = true;
				},
				success:
					"The registry's route is being reconfigured in the background.",
			}),
		)}
	>
		<Field
			class="sm:max-w-100"
			for="publicHost"
			hint="Point this name's DNS at this server first."
			label="Public hostname"
		>
			<Input
				id="publicHost"
				autocomplete="off"
				bind:value={publicHost}
				name="publicHost"
				placeholder={data.suggestedHost || "registry.example.com"}
			/>
		</Field>
	</form>
	<div>
		<SaveButton
			disabled={!data.status.authEnabled}
			form="registry-public-host"
			label="Save changes"
			pending={publishing}
		/>
	</div>

	{#if data.status.publicHost}
		<div>
			<CommandStrip
				label="Push an image"
				value={`docker push ${data.status.publicHost}/myapp:latest`}
			/>
		</div>
	{/if}
</PageSection>
