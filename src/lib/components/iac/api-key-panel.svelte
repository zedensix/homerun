<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import * as Select from "@zedensix/ui/select";

	import {
		API_KEY_EXPIRY_OPTIONS,
		type ApiKeyExpiry,
		DEFAULT_API_KEY_EXPIRY,
	} from "#lib/auth/permissions.js";
	import CopyBox from "#lib/components/copy/box.svelte";
	import Field from "#lib/components/delivery/field.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import type { IacTool } from "#lib/iac/tools.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		backHref: string;
		createdKey: string | null;
		defaultName: string;
		tool: IacTool;
	}

	const { backHref, createdKey, defaultName, tool }: Props = $props();

	let name = $derived(defaultName);
	let expiry = $state<ApiKeyExpiry>(DEFAULT_API_KEY_EXPIRY);
	let creating = $state(false);
	const expiryLabel = $derived(
		API_KEY_EXPIRY_OPTIONS.find((option) => option.value === expiry)?.label ??
			"",
	);
</script>

{#if createdKey}
	<PageSection
		description="This is the only time it's shown, so copy it now."
		title="Your key is ready"
	>
		<CopyBox
			value={tool === "pulumi"
				? `pulumi config set --secret homerun:apiKey ${createdKey}`
				: `export HOMERUN_API_KEY=${createdKey}\nexport TF_HTTP_PASSWORD=${createdKey}`}
		/>
		<div>
			<Button href={backHref} variant="outline">Back to credentials</Button>
		</div>
	</PageSection>
{:else}
	<PageSection
		description="It can do what your account can do today."
		title="New API key"
	>
		<form
			class="flex flex-col gap-6"
			action="?/createApiKey"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't create the key.",
					loading: "Creating the key",
					onSettled: () => {
						creating = false;
					},
					onStart: () => {
						creating = true;
					},
					success: "Key created.",
				}),
			)}
		>
			<div class="grid gap-6 sm:grid-cols-2">
				<Field for="iac-key-name" label="Name">
					<Input
						id="iac-key-name"
						autocomplete="off"
						name="name"
						required
						bind:value={name}
					/>
				</Field>
				<Field
					for="iac-key-expiry"
					hint={expiry === "never"
						? "It works until you revoke it. Pick an end unless something can't change it."
						: undefined}
					label="Expires"
				>
					<Select.Root name="expiry" type="single" bind:value={expiry}>
						<Select.Trigger id="iac-key-expiry" class="w-full"
							>{expiryLabel}</Select.Trigger
						>
						<Select.Content>
							{#each API_KEY_EXPIRY_OPTIONS as option (option.value)}
								<Select.Item label={option.label} value={option.value} />
							{/each}
						</Select.Content>
					</Select.Root>
				</Field>
			</div>
			<div class="flex gap-2">
				<Button disabled={creating} type="submit">Create key</Button>
				<Button href={backHref} variant="ghost">Cancel</Button>
			</div>
		</form>
	</PageSection>
{/if}
