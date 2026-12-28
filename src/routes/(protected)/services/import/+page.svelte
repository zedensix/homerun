<script lang="ts">
	import { FileUp, Rocket } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Checkbox } from "@zedensix/ui/checkbox";
	import { Input } from "@zedensix/ui/input";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";
	import { Spinner } from "@zedensix/ui/spinner";
	import { Textarea } from "@zedensix/ui/textarea";
	import { onMount, untrack } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import DeployTabs from "#lib/components/delivery/deploy-tabs.svelte";
	import Field from "#lib/components/delivery/field.svelte";
	import SwitchRow from "#lib/components/delivery/switch-row.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import VolumeDiskSelect from "#lib/components/volume/disk-select.svelte";
	import { getHostDisks } from "#lib/remote/volumes.remote.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	onMount(() => title.set("Deploy a service"));

	const plan = $derived(form?.plan ?? null);

	let text = $state("");
	let parsing = $state(false);
	let importing = $state(false);
	let stackId = $state(untrack(() => data.stackId ?? ""));
	let stackName = $state("");
	let deploy = $state(false);
	let selected = $state<Record<string, boolean>>({});
	let volumeDisks = $state<Record<string, string>>({});

	$effect(() => {
		const services = plan?.services ?? [];
		selected = Object.fromEntries(services.map((svc) => [svc.key, true]));
		stackName = services.length > 1 ? "Imported stack" : "";
		volumeDisks = {};
	});

	const hostDisks = getHostDisks();
	const disks = $derived(hostDisks.current ?? []);
	const namedVolumes = $derived([
		...new Set(
			(plan?.services ?? [])
				.filter((svc) => selected[svc.key])
				.flatMap((svc) =>
					svc.volumes
						.filter((vol) => vol.kind === "volume")
						.map((vol) => vol.source),
				),
		),
	]);

	const stackLabel = $derived(
		data.stacks.find((p) => p.id === stackId)?.name ?? "A new stack",
	);
	const selectedCount = $derived(
		Object.values(selected).filter(Boolean).length,
	);
</script>

<div class="page">
	<PageHeader
		description="Paste a compose file, check what comes out, import it."
		title="Deploy a service"
	/>
	<DeployTabs active="compose" stackId={stackId || null} />

	{#if form?.error}
		<Alert>{form.error}</Alert>
	{/if}

	<form
		action="?/preview"
		class="flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't parse that compose file.",
				loading: "Parsing the compose file",
				onSettled: () => {
					parsing = false;
				},
				onStart: () => {
					parsing = true;
				},
				success: "Parsed : review what gets created below.",
			}),
		)}
	>
		<Field
			for="compose"
			hint="Each service becomes one here, each named volume or absolute path a volume."
			label="compose.yaml"
		>
			<Textarea
				class="h-64 resize-y font-mono text-[0.8125rem]"
				id="compose"
				name="compose"
				placeholder={'services:\n  web:\n    image: nginx:alpine\n    ports:\n      - "8080:80"'}
				bind:value={text}
			/>
		</Field>
		<div>
			<Button
				disabled={parsing || !text.trim()}
				type="submit"
				variant={plan ? "outline" : "default"}
			>
				{#if parsing}
					<Spinner />
				{:else}
					<FileUp class="size-4" />
				{/if}
				{plan ? "Read it again" : "Read the file"}
			</Button>
		</div>
	</form>

	{#if plan}
		<form
			action="?/import"
			class="flex flex-col gap-8"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't import that stack.",
					loading: "Importing the stack",
					onSettled: () => {
						importing = false;
					},
					onStart: () => {
						importing = true;
					},
					success: "Stack imported.",
				}),
			)}
		>
			<input name="compose" type="hidden" value={text} />

			{#if plan.warnings.length > 0}
				<Alert title="Not everything carries over" variant="warning">
					<ul class="ml-4 list-disc">
						{#each plan.warnings as warning (warning)}
							<li>{warning}</li>
						{/each}
					</ul>
				</Alert>
			{/if}

			<PageSection title="Services">
				<TableFrame label="Services in the file" minWidth="45rem">
					<thead>
						<tr>
							<th class="w-[30%]" scope="col">Service</th>
							<th class="w-[26%]" scope="col">Image</th>
							<th class="w-[12%]" scope="col">Port</th>
							<th class="w-[12%]" scope="col">Variables</th>
							<th class="w-[20%]" scope="col">Volumes</th>
						</tr>
					</thead>
					<tbody>
						{#each plan.services as svc (svc.key)}
							<tr data-row>
								<th scope="row">
									<label class="flex items-start gap-3">
										<Checkbox
											class="mt-0.5"
											checked={selected[svc.key] ?? false}
											name="serviceKey"
											onCheckedChange={(checked) => {
												selected = {
													...selected,
													[svc.key]: checked === true,
												};
											}}
											value={svc.key}
										/>
										<span class="flex min-w-0 flex-col">
											<span class="text-text font-semibold">{svc.name}</span>
											<span class="text-text-subtle font-mono text-xs"
												>{svc.slug}</span
											>
											{#each svc.warnings as warning (warning)}
												<span class="text-warn text-xs">{warning}</span>
											{/each}
										</span>
									</label>
								</th>
								<td class="font-mono text-[0.8125rem] wrap-anywhere"
									>{svc.image}:{svc.tag}</td
								>
								<td
									>{svc.containerPort}{svc.portProtocol === "tcp"
										? ""
										: `/${svc.portProtocol}`}{svc.networkMode === "host"
										? ", host network"
										: ""}</td
								>
								<td>{Object.keys(svc.envVars).length || ""}</td>
								<td>
									{#each svc.volumes as vol (vol.containerPath)}
										<span
											class="block font-mono text-xs wrap-anywhere"
											title="{vol.source} at {vol.containerPath}"
											>{vol.source}:{vol.containerPath}{vol.readOnly
												? ":ro"
												: ""}</span
										>
									{/each}
								</td>
							</tr>
						{/each}
					</tbody>
				</TableFrame>
			</PageSection>

			{#if plan.missingEnvFiles.length > 0}
				<PageSection
					description="The file points at these. Paste what's in them, or leave one empty to skip it."
					title="Env files"
				>
					{#each plan.missingEnvFiles as path, index (path)}
						<Field for="envFileContent-{index}" label={path}>
							<input name="envFilePath" type="hidden" value={path} />
							<Textarea
								class="h-28 resize-y font-mono text-[0.8125rem]"
								id="envFileContent-{index}"
								name="envFileContent"
								placeholder="KEY=value"
							/>
						</Field>
					{/each}
				</PageSection>
			{/if}

			{#if disks.length > 1 && namedVolumes.length > 0}
				<PageSection
					description="Where each new volume keeps its data. It can't move once it exists."
					title="Disks"
				>
					<div
						class="grid grid-cols-[repeat(auto-fit,minmax(min(20rem,100%),1fr))] gap-6"
					>
						{#each namedVolumes as source, index (source)}
							<Field for="volumeDisk-{index}" label={source}>
								<input name="volumeDiskSource" type="hidden" value={source} />
								<input
									name="volumeDisk"
									type="hidden"
									value={volumeDisks[source] ?? ""}
								/>
								<VolumeDiskSelect
									id="volumeDisk-{index}"
									{disks}
									bind:value={
										() => volumeDisks[source] ?? "",
										(picked) => {
											volumeDisks = { ...volumeDisks, [source]: picked };
										}
									}
								/>
							</Field>
						{/each}
					</div>
				</PageSection>
			{/if}

			<PageSection title="Where it goes">
				<div
					class="grid grid-cols-[repeat(auto-fit,minmax(min(20rem,100%),1fr))] gap-6"
				>
					<Field for="stackId" label="Stack">
						<SelectRoot name="stackId" type="single" bind:value={stackId}>
							<SelectTrigger class="w-full" id="stackId">
								{stackLabel}
							</SelectTrigger>
							<SelectContent>
								<SelectItem label="A new stack" value="" />
								{#each data.stacks as stack (stack.id)}
									<SelectItem label={stack.name} value={stack.id} />
								{/each}
							</SelectContent>
						</SelectRoot>
					</Field>
					{#if !stackId}
						<Field
							for="stackName"
							hint="Leave it empty to import them without a stack."
							label="Name of the new stack"
						>
							<Input
								id="stackName"
								name="stackName"
								placeholder="Imported stack"
								type="text"
								bind:value={stackName}
							/>
						</Field>
					{/if}
				</div>
				<div class="border-border border-t">
					<SwitchRow
						id="deploy"
						hint="What others depend on starts first."
						label="Deploy them right away"
						name="deploy"
						bind:checked={deploy}
					/>
				</div>
			</PageSection>

			<div>
				<Button disabled={importing || selectedCount === 0} type="submit">
					{#if importing}
						<Spinner />
					{:else}
						<Rocket class="size-4" />
					{/if}
					Import {selectedCount} service{selectedCount === 1 ? "" : "s"}
				</Button>
			</div>
		</form>
	{/if}
</div>
