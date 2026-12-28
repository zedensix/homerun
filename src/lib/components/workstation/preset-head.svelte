<script lang="ts">
	import { Input } from "@zedensix/ui/input";

	import Field from "#lib/components/settings/field.svelte";

	interface Props {
		description: string | null;
		name: string;
	}

	const { description, name }: Props = $props();
</script>

<Field for="name" label="Name">
	<Input
		id="name"
		name="name"
		placeholder="Node 22 + my-app"
		required
		type="text"
		value={name}
	/>
</Field>
<Field for="description" label="Description">
	<Input
		id="description"
		name="description"
		placeholder="What a workstation from it is for"
		type="text"
		value={description ?? ""}
	/>
</Field>
