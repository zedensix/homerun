<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import * as Select from "@zedensix/ui/select";

	import { currentHref } from "#lib/ui/mode.js";

	const { serviceId }: { serviceId: string } = $props();

	const base = $derived(
		resolve("/(protected)/services/[serviceId]/observability/errors", {
			serviceId,
		}),
	);
	const views = $derived([
		{ href: base, label: "Issues" },
		{ href: `${base}/board`, label: "Board" },
		{ href: `${base}/failed-deployments`, label: "Failed deployments" },
		{ href: `${base}/app-errors`, label: "Homerun's own errors" },
		{ href: `${base}/setup`, label: "Setup" },
	]);
	const active = $derived(
		currentHref(
			page.url.pathname,
			views.map((view) => view.href),
		),
	);
</script>

<Select.Root
	onValueChange={(href) => void goto(href, { reset: false })}
	type="single"
	value={active}
>
	<Select.Trigger
		class="bg-surface-2 h-9 gap-1.5 border-transparent! px-3 font-semibold"
		aria-label="Error view"
	>
		{views.find((view) => view.href === active)?.label ?? "Issues"}
	</Select.Trigger>
	<Select.Content align="end">
		{#each views as view (view.href)}
			<Select.Item label={view.label} value={view.href} />
		{/each}
	</Select.Content>
</Select.Root>
