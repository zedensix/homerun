<script lang="ts">
	import { Check, ChevronsUpDown, X } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Checkbox } from "@zedensix/ui/checkbox";
	import * as Command from "@zedensix/ui/command";
	import { Input } from "@zedensix/ui/input";
	import * as Popover from "@zedensix/ui/popover";
	import * as Select from "@zedensix/ui/select";

	import CheckBox from "#lib/components/check-box.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import Fields from "#lib/components/settings/fields.svelte";
	import type {
		StatusPagePick,
		StatusPageServiceOption,
	} from "#lib/status/page-members.js";
	import type { StatusPageScope } from "#lib/types.js";

	interface StackOption {
		id: string;
		name: string;
	}

	let {
		stacks,
		services,
		errors,
		name = $bindable(""),
		slug = $bindable(""),
		description = $bindable(""),
		domains = $bindable(""),
		scope = $bindable("global" as StatusPageScope),
		stackId = $bindable(""),
		isPublic = $bindable(false),
		picks = $bindable([] as StatusPagePick[]),
	}: {
		stacks: StackOption[];
		services: StatusPageServiceOption[];
		errors?: Record<string, string[] | undefined> | null;
		name?: string;
		slug?: string;
		description?: string;
		domains?: string;
		scope?: StatusPageScope;
		stackId?: string;
		isPublic?: boolean;
		picks?: StatusPagePick[];
	} = $props();

	const scopeOptions: { label: string; value: StatusPageScope }[] = [
		{ label: "Every service", value: "global" },
		{ label: "One stack", value: "stack" },
		{ label: "Services I pick", value: "custom" },
	];

	let pickerOpen = $state(false);

	const stackNames = $derived(
		new Map(stacks.map((stack) => [stack.id, stack.name])),
	);
	const servicesById = $derived(new Map(services.map((svc) => [svc.id, svc])));
	const pickable = $derived(services.filter((svc) => svc.pickable));
	const pickedIds = $derived(new Set(picks.map((pick) => pick.serviceId)));

	function stackLabel(svc: StatusPageServiceOption): string {
		return svc.stackId
			? (stackNames.get(svc.stackId) ?? "Unknown stack")
			: "No stack";
	}

	function toggleService(id: string) {
		picks = pickedIds.has(id)
			? picks.filter((pick) => pick.serviceId !== id)
			: [...picks, { includeChildren: false, serviceId: id }];
	}

	function setIncludeChildren(id: string, includeChildren: boolean) {
		picks = picks.map((pick) =>
			pick.serviceId === id ? { ...pick, includeChildren } : pick,
		);
	}
</script>

<Fields>
	<Field error={errors?.name?.[0]} for="name" label="Name">
		<Input
			bind:value={name}
			id="name"
			name="name"
			placeholder="Production"
			required
		/>
	</Field>
	<Field
		error={errors?.slug?.[0]}
		for="slug"
		hint={slug ? `The page is at /status/${slug}.` : undefined}
		label="Slug"
	>
		<Input
			bind:value={slug}
			id="slug"
			name="slug"
			placeholder="production"
			required
		/>
	</Field>
	<Field for="description" label="Description">
		<Input bind:value={description} id="description" name="description" />
	</Field>
	<Field
		error={errors?.domains?.[0]}
		for="domains"
		hint="Separated by spaces or commas. Only the page answers there."
		label="Custom domains"
	>
		<Input
			bind:value={domains}
			id="domains"
			name="domains"
			placeholder="status.example.com"
		/>
	</Field>
	<Field
		for="scope"
		hint={scope === "custom" ? undefined : "New services show up on their own."}
		label="Shows"
	>
		<Select.Root name="scope" type="single" bind:value={scope}>
			<Select.Trigger class="w-full" id="scope">
				{scopeOptions.find((option) => option.value === scope)?.label}
			</Select.Trigger>
			<Select.Content>
				{#each scopeOptions as option (option.value)}
					<Select.Item label={option.label} value={option.value} />
				{/each}
			</Select.Content>
		</Select.Root>
	</Field>
	{#if scope === "stack"}
		<Field error={errors?.stackId?.[0]} for="stackId" label="Stack">
			<Select.Root name="stackId" type="single" bind:value={stackId}>
				<Select.Trigger class="w-full" id="stackId">
					{stacks.find((stack) => stack.id === stackId)?.name ?? "Pick a stack"}
				</Select.Trigger>
				<Select.Content>
					{#each stacks as stack (stack.id)}
						<Select.Item label={stack.name} value={stack.id} />
					{/each}
				</Select.Content>
			</Select.Root>
		</Field>
	{:else if scope === "custom"}
		<Field for="servicePicker" label="Services">
			{#each picks as pick (pick.serviceId)}
				<input name="serviceIds" type="hidden" value={pick.serviceId} />
				{#if pick.includeChildren}
					<input name="includeChildren" type="hidden" value={pick.serviceId} />
				{/if}
			{/each}
			<Popover.Root bind:open={pickerOpen}>
				<Popover.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							class="w-full justify-between"
							disabled={pickable.length === 0}
							id="servicePicker"
							role="combobox"
							type="button"
							variant="outline"
						>
							<span class="text-text-muted truncate">
								{pickable.length === 0
									? "No services to pick from yet."
									: picks.length === 0
										? "Pick services"
										: `${picks.length} picked`}
							</span>
							<ChevronsUpDown class="size-4 shrink-0 opacity-50" />
						</Button>
					{/snippet}
				</Popover.Trigger>
				<Popover.Content class="w-(--bits-popover-anchor-width) p-0">
					<Command.Root>
						<Command.Input placeholder="Search services" />
						<Command.List>
							<Command.Empty>No service matches.</Command.Empty>
							<Command.Group>
								{#each pickable as svc (svc.id)}
									<Command.Item
										keywords={[stackLabel(svc)]}
										onSelect={() => toggleService(svc.id)}
										value="{svc.name} {svc.id}"
									>
										<Check
											class="size-4 shrink-0 {pickedIds.has(svc.id)
												? ''
												: 'opacity-0'}"
										/>
										<span class="flex min-w-0 flex-col">
											<span class="truncate">{svc.name}</span>
											<span class="text-text-subtle truncate text-[0.6875rem]">
												{stackLabel(svc)}
											</span>
										</span>
									</Command.Item>
								{/each}
							</Command.Group>
						</Command.List>
					</Command.Root>
				</Popover.Content>
			</Popover.Root>
		</Field>
	{/if}
</Fields>

{#if scope === "custom" && picks.length > 0}
	<ul class="border-border border-t" aria-label="Picked services">
		{#each picks as pick (pick.serviceId)}
			{const svc = $derived(servicesById.get(pick.serviceId))}
			<li
				class="border-border flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 border-b py-1.5"
			>
				<span class="flex min-w-0 flex-1 flex-col">
					<span class="text-text truncate font-semibold"
						>{svc?.name ?? pick.serviceId}</span
					>
					{#if svc}
						<span class="text-text-subtle truncate text-xs"
							>{stackLabel(svc)}</span
						>
					{/if}
				</span>
				{#if svc?.hasChildren}
					<label class="text-text-muted flex items-center gap-2">
						<Checkbox
							checked={pick.includeChildren}
							onCheckedChange={(on) => setIncludeChildren(pick.serviceId, on)}
						/>
						Include previews and canary
					</label>
				{/if}
				<Button
					aria-label="Remove {svc?.name ?? 'service'}"
					onclick={() => toggleService(pick.serviceId)}
					size="icon-sm"
					type="button"
					variant="ghost"
				>
					<X class="size-4" />
				</Button>
			</li>
		{/each}
	</ul>
{/if}

<div class="border-border border-t">
	<CheckBox
		bind:checked={isPublic}
		helperText="Anyone with the link sees it without signing in: names, up or down and uptime, nothing else."
		id="isPublic"
		label="Publish this page"
		name="isPublic"
	/>
</div>
