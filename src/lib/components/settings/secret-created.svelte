<script lang="ts">
	import { Button } from "@zedensix/ui/button";

	import Alert from "#lib/components/alert.svelte";
	import CommandStrip from "#lib/components/command-strip.svelte";

	interface Props {
		backHref: string;
		backLabel: string;
		label: string;
		value: string;
	}

	const { backHref, backLabel, label, value }: Props = $props();
</script>

<Alert title="{label} created" variant="success">
	Copy it now: it won't be shown again.
</Alert>
<CommandStrip {label} {value} />
<div><Button href={backHref} variant="outline">{backLabel}</Button></div>
