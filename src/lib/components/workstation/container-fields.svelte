<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import { Textarea } from "@zedensix/ui/textarea";

	import PageSection from "#lib/components/page/section.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import Fields from "#lib/components/settings/fields.svelte";
	import {
		DEFAULT_WORKSTATION_HOME,
		DEFAULT_WORKSTATION_IMAGE,
		DEFAULT_WORKSTATION_PORT,
	} from "#lib/workstation/index.js";

	interface Props {
		values: {
			cpuLimit: number | null;
			env: Record<string, string>;
			homePath: string;
			image: string;
			memoryLimitMb: number | null;
			port: number;
		};
	}

	const { values }: Props = $props();

	const envText = $derived(
		Object.entries(values.env)
			.map(([key, value]) => `${key}=${value}`)
			.join("\n"),
	);
</script>

<PageSection
	description="Any image that serves a web IDE over HTTP works. Its password arrives as PASSWORD."
	title="Container"
>
	<Fields>
		<Field for="image" label="Image">
			<Input
				id="image"
				name="image"
				placeholder={DEFAULT_WORKSTATION_IMAGE}
				type="text"
				value={values.image}
			/>
		</Field>
		<Field for="port" label="IDE port">
			<Input
				id="port"
				max="65535"
				min="1"
				name="port"
				placeholder={String(DEFAULT_WORKSTATION_PORT)}
				type="number"
				value={values.port}
			/>
		</Field>
		<Field
			for="homePath"
			hint="Kept on a volume, so it survives restarts."
			label="Home directory"
		>
			<Input
				id="homePath"
				name="homePath"
				placeholder={DEFAULT_WORKSTATION_HOME}
				type="text"
				value={values.homePath}
			/>
		</Field>
		<Field for="cpuLimit" label="CPU limit, in cores">
			<Input
				id="cpuLimit"
				min="0.1"
				name="cpuLimit"
				placeholder="No limit"
				step="0.1"
				type="number"
				value={values.cpuLimit ?? ""}
			/>
		</Field>
		<Field for="memoryLimitMb" label="Memory limit, in MB">
			<Input
				id="memoryLimitMb"
				min="128"
				name="memoryLimitMb"
				placeholder="No limit"
				step="1"
				type="number"
				value={values.memoryLimitMb ?? ""}
			/>
		</Field>
	</Fields>
	<Field for="env" hint="One per line." label="Environment variables">
		<Textarea
			class="font-mono text-xs"
			value={envText}
			id="env"
			name="env"
			placeholder={"KEY=value\nOTHER=value"}
			rows={4}
		/>
	</Field>
</PageSection>
