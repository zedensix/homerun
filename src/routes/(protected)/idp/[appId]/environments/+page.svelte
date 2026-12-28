<script lang="ts">
	import { Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as Dialog from "@zedensix/ui/dialog";

	import Alert from "#lib/components/alert.svelte";
	import CommandStrip from "#lib/components/command-strip.svelte";
	import OauthEnvironmentFields, {
		type OauthEnvironmentFieldValues,
	} from "#lib/components/oauth/environment-fields.svelte";
	import OauthEnvironmentSection from "#lib/components/oauth/environment-section.svelte";
	import SettingsHeading from "#lib/components/settings/heading.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	let adding = $state(false);
	const draft = $state<OauthEnvironmentFieldValues>({
		allowedOrigins: [""],
		allowLocalhost: true,
		name: "development",
		redirectUris: [""],
	});

	const newSecret = $derived(form && "secret" in form ? form.secret : null);
</script>

{#if newSecret}
	<div class="flex flex-col gap-3">
		<Alert
			title="New client secret for {newSecret.environment}"
			variant="success"
		>
			Copy it into {data.app.name} now: it won't be shown again.
		</Alert>
		<CommandStrip label="Client secret" value={newSecret.value} />
	</div>
{/if}

<SettingsHeading
	description="Each has its own callbacks and secrets, and a secret only works with its own environment's callbacks."
	title="Environments"
>
	{#snippet action()}
		<Button
			onclick={() => {
				adding = true;
			}}
			variant="outline"
		>
			<Plus class="size-4" />
			Add environment
		</Button>
	{/snippet}
</SettingsHeading>

{#each data.environments as environment (environment.id)}
	<OauthEnvironmentSection
		canDelete={data.environments.length > 1}
		confidential={data.app.confidential}
		{environment}
		secrets={data.secrets.filter(
			(secret) => secret.environmentId === environment.id,
		)}
	/>
{/each}

<Dialog.Root bind:open={adding}>
	<Dialog.Content class="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
		<Dialog.Header>
			<Dialog.Title>New environment</Dialog.Title>
		</Dialog.Header>
		<form
			action="?/createEnvironment"
			class="flex flex-col gap-6"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't add the environment.",
					loading: "Adding the environment",
					onSuccess: () => {
						adding = false;
					},
					success: (result) =>
						result && "secret" in result
							? "Environment added. Copy its first secret from the top of the page."
							: "Environment added.",
				}),
			)}
		>
			<OauthEnvironmentFields idPrefix="new" values={draft} />
			<Dialog.Footer>
				<Button
					onclick={() => {
						adding = false;
					}}
					type="button"
					variant="outline">Cancel</Button
				>
				<Button type="submit">Add environment</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
