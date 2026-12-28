<script lang="ts">
	import * as Select from "@zedensix/ui/select";

	import {
		API_KEY_EXPIRY_OPTIONS,
		type ApiKeyExpiry,
		DEFAULT_API_KEY_EXPIRY,
	} from "#lib/auth/permissions.js";

	import SettingsField from "./field.svelte";

	let expiry = $state<ApiKeyExpiry>(DEFAULT_API_KEY_EXPIRY);
	const label = $derived(
		API_KEY_EXPIRY_OPTIONS.find((option) => option.value === expiry)?.label ??
			"",
	);
</script>

<SettingsField
	for="expiry"
	issue={expiry === "never"
		? "It keeps working until you revoke it. Only for something that can't rotate its key"
		: undefined}
	label="Expires"
>
	<Select.Root name="expiry" type="single" bind:value={expiry}>
		<Select.Trigger class="w-full" id="expiry">{label}</Select.Trigger>
		<Select.Content>
			{#each API_KEY_EXPIRY_OPTIONS as option (option.value)}
				<Select.Item label={option.label} value={option.value}
					>{option.label}</Select.Item
				>
			{/each}
		</Select.Content>
	</Select.Root>
</SettingsField>
