<script lang="ts">
	import type { Permissions } from "#lib/auth/permissions.js";
	import PageSection from "#lib/components/page/section.svelte";
	import PermissionPicker from "#lib/components/permission-picker.svelte";

	import SettingsToggle from "./toggle.svelte";
	import SettingsToggles from "./toggles.svelte";

	interface Props {
		all: boolean;
		grantable: Permissions;
		permissions: Permissions;
	}

	let {
		all = $bindable(),
		grantable,
		permissions = $bindable(),
	}: Props = $props();
</script>

<PageSection title="What it can do">
	<SettingsToggles>
		<SettingsToggle
			hint="Everything your account can do, including what you're given later. Pick only what the key needs unless you really mean it"
			id="allPermissions"
			label="Allow all permissions"
			name="allPermissions"
			bind:checked={all}
		/>
	</SettingsToggles>
	{#if !all}
		<PermissionPicker {grantable} bind:value={permissions} />
	{/if}
</PageSection>
