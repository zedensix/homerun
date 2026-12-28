<script lang="ts">
	import { Input } from "@zedensix/ui/input";

	import Field from "#lib/components/delivery/field.svelte";

	interface Props {
		/** The saved registry, when editing one. */
		registry?: { name: string; registryUrl: string; username: string };
	}

	const { registry }: Props = $props();
</script>

<div class="grid gap-6 sm:grid-cols-2">
	<Field for="name" label="Name">
		<Input
			id="name"
			name="name"
			placeholder="GitHub registry"
			required
			value={registry?.name ?? ""}
		/>
	</Field>
	<Field for="registryUrl" label="Address">
		<Input
			id="registryUrl"
			name="registryUrl"
			placeholder="registry.example.com"
			required
			value={registry?.registryUrl ?? ""}
		/>
		{#snippet hint()}
			No <code>https://</code>. Add the namespace when the registry needs one,
			like
			<code>git.example.com/acme</code>.
		{/snippet}
	</Field>
	<Field for="username" label="Username">
		<Input
			id="username"
			name="username"
			required
			value={registry?.username ?? ""}
		/>
	</Field>
	<Field
		for="password"
		hint={registry ? "Leave it empty to keep the current one." : undefined}
		label="Password or token"
	>
		<Input
			id="password"
			name="password"
			placeholder={registry ? "Unchanged" : undefined}
			required={!registry}
			type="password"
		/>
	</Field>
</div>
