<script lang="ts">
	import { Input } from "@zedensix/ui/input";

	import AdvancedDisclosure from "#lib/components/advanced-disclosure.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import Fields from "#lib/components/settings/fields.svelte";

	interface Props {
		open?: boolean;
		passwordPlaceholder?: string;
		registryUrl?: string;
		registryUsername?: string;
		urlPlaceholder?: string;
	}

	let {
		open = $bindable(false),
		passwordPlaceholder,
		registryUrl = $bindable(""),
		registryUsername = $bindable(""),
		urlPlaceholder,
	}: Props = $props();
</script>

<AdvancedDisclosure
	description="Only for images that aren't public"
	label="Private registry"
	bind:open
>
	<Fields>
		<Field for="registryUrl" label="Registry URL">
			<Input
				id="registryUrl"
				name="registryUrl"
				placeholder={urlPlaceholder}
				type="text"
				bind:value={registryUrl}
			/>
		</Field>
		<Field for="registryUsername" label="Username">
			<Input
				id="registryUsername"
				name="registryUsername"
				type="text"
				bind:value={registryUsername}
			/>
		</Field>
		<Field for="registryPassword" label="Password or token">
			<Input
				id="registryPassword"
				name="registryPassword"
				placeholder={passwordPlaceholder}
				type="password"
			/>
		</Field>
	</Fields>
</AdvancedDisclosure>
