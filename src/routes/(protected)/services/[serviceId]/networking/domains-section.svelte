<script lang="ts">
	import { Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { Input } from "@zedensix/ui/input";

	import PageSection from "#lib/components/page/section.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import {
		defaultHostname,
		primaryHostname,
		type ServiceDomainFields,
		serviceHostnames,
	} from "#lib/service/domains.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		networkHref: string;
		serviceDomain: string;
		stackSlug: string | null;
		submitting: boolean;
		svc: ServiceDomainFields & {
			containerPort: number;
			dnsResolvable: boolean;
			domainPorts: Record<string, number>;
			networkMode: string;
			stripPathDomains: string[];
		};
	}

	let {
		networkHref,
		serviceDomain,
		stackSlug,
		submitting = $bindable(),
		svc,
	}: Props = $props();

	const fallbackHost = $derived(
		defaultHostname(svc.slug, stackSlug, serviceDomain),
	);
	const mainHost = $derived(primaryHostname(svc, stackSlug, serviceDomain));
	const routedCount = $derived(
		serviceHostnames(svc, stackSlug, serviceDomain).length,
	);

	let domains = $derived([...svc.domains]);
	let ports = $derived(
		svc.domains.map((domain) => String(svc.domainPorts[domain] ?? "")),
	);
	let strips = $derived(
		svc.domains.map((domain) => svc.stripPathDomains.includes(domain)),
	);
	let defaultEnabled = $derived(svc.defaultDomainEnabled);
	let primary = $derived(mainHost ?? "");
	let conflicts = $state<{ entry: string; owner: string }[]>([]);

	function renameDomain(index: number, value: string) {
		const previous = domains[index];
		domains = domains.map((domain, i) => (i === index ? value : domain));
		if (primary === previous) {
			primary = value;
		}
	}

	function setDefault(enabled: boolean) {
		defaultEnabled = enabled;
		if (!enabled && primary === fallbackHost) {
			primary = "";
		}
	}

	function toggleStrip(index: number) {
		strips = strips.map((strip, i) => (i === index ? !strip : strip));
	}

	function removeDomain(index: number) {
		if (primary === domains[index]) {
			primary = "";
		}
		domains = domains.filter((_, i) => i !== index);
		ports = ports.filter((_, i) => i !== index);
		strips = strips.filter((_, i) => i !== index);
	}
</script>

{#snippet description()}
	{#if svc.dnsResolvable && mainHost}
		Publicly routed at {mainHost}{#if routedCount > 1}{" "}and {routedCount - 1} more{/if}.
		Changes apply on the next deploy.
	{:else if svc.networkMode === "host"}
		Not public: this service is on the host network, which Traefik can't route
		to. Change it under
		<a class="text-accent hover:underline" href={networkHref}>Network</a>.
	{:else}
		Not public: only other services reach it. Change it under
		<a class="text-accent hover:underline" href={networkHref}>Network</a>.
	{/if}
{/snippet}

{#snippet makeMain(host: string)}
	<DropdownMenu.Item
		disabled={primary === host}
		onSelect={() => {
			primary = host;
		}}>Make main</DropdownMenu.Item
	>
{/snippet}

<PageSection class="gap-7" {description} title="Domains">
	{#if svc.dnsResolvable}
		<SettingsForm
			id="service-domains"
			action="?/updateDomains"
			disabled={submitting}
			{@attach enhanced(
				enhanceToast({
					error: "Check the domains and try again.",
					loading: "Saving the domains",
					onFailure: (data) => {
						conflicts = data?.canTakeOver
							? (data.conflicts as { entry: string; owner: string }[])
							: [];
					},
					onSettled: () => {
						submitting = false;
					},
					onStart: () => {
						submitting = true;
					},
					onSuccess: () => {
						conflicts = [];
					},
					success: (data) => {
						const takenOver = (data?.takenOver as string[] | undefined) ?? [];
						return takenOver.length > 0
							? `Taken over from ${takenOver.join(", ")}. This service is redeploying; ${takenOver.join(", ")} keeps serving it until its own next deploy.`
							: "Saved. Redeploy for it to take effect.";
					},
				}),
			)}
		>
			<input name="primaryDomain" type="hidden" value={primary} />
			{#if defaultEnabled}
				<input name="defaultDomainEnabled" type="hidden" value="on" />
			{/if}
			<div class="flex flex-col gap-4">
				<TableFrame label="Domains" minWidth="36rem">
					<thead>
						<tr>
							<th class="w-[56%]" scope="col">Domain</th>
							<th class="w-[18%]" scope="col">Container port</th>
							<th class="w-[20%]" scope="col">Used as</th>
							<th class="w-[6%]" scope="col"
								><span class="sr-only">Actions</span></th
							>
						</tr>
					</thead>
					<tbody>
						<tr>
							<th scope="row">
								<span class={defaultEnabled ? "text-text" : "text-text-subtle"}
									>{fallbackHost}</span
								>
							</th>
							<td>{svc.containerPort}</td>
							<td>
								{#if !defaultEnabled}
									Off
								{:else if primary === fallbackHost}
									<span class="text-text">Main address</span>
								{:else}
									Also routed
								{/if}
							</td>
							<td>
								<RowMenu label="Actions for {fallbackHost}">
									{#if defaultEnabled}
										{@render makeMain(fallbackHost)}
										<DropdownMenu.Item onSelect={() => setDefault(false)}
											>Turn off</DropdownMenu.Item
										>
									{:else}
										<DropdownMenu.Item onSelect={() => setDefault(true)}
											>Turn on</DropdownMenu.Item
										>
									{/if}
								</RowMenu>
							</td>
						</tr>
						{#each domains as domain, index (index)}
							<tr>
								<th scope="row">
									<Input
										aria-label="Domain"
										name="domains"
										oninput={(event) =>
											renameDomain(index, event.currentTarget.value)}
										placeholder="app.example.com or example.com/api"
										spellcheck="false"
										type="text"
										value={domain}
									/>
								</th>
								<td>
									<Input
										aria-label="Container port for this domain"
										max="65535"
										min="1"
										name="domainPorts"
										placeholder={String(svc.containerPort)}
										oninput={(event) => {
											ports = ports.map((port, i) =>
												i === index ? event.currentTarget.value : port,
											);
										}}
										type="number"
										value={ports[index]}
									/>
									<input
										name="domainStripPaths"
										type="hidden"
										value={strips[index] ? "on" : ""}
									/>
								</td>
								<td>
									{#if primary !== "" && primary === domain}
										<span class="text-text">Main address</span>
									{:else}
										Also routed
									{/if}
									{#if strips[index] && domain.includes("/")}
										<span class="text-text-subtle block text-xs"
											>Path removed</span
										>
									{/if}
								</td>
								<td>
									<RowMenu label="Actions for {domain || 'this domain'}">
										{#if domain}{@render makeMain(domain)}{/if}
										{#if domain.includes("/")}
											<DropdownMenu.Item onSelect={() => toggleStrip(index)}
												>{strips[index]
													? "Keep the path"
													: "Remove the path"}</DropdownMenu.Item
											>
										{/if}
										<DropdownMenu.Item
											onSelect={() => removeDomain(index)}
											variant="destructive">Remove</DropdownMenu.Item
										>
									</RowMenu>
								</td>
							</tr>
						{/each}
					</tbody>
				</TableFrame>
				<div>
					<Button
						onclick={() => {
							domains = [...domains, ""];
							ports = [...ports, ""];
							strips = [...strips, false];
						}}
						type="button"
						variant="outline"
					>
						<Plus class="size-4" />
						Add domain
					</Button>
				</div>
				{#if domains.length > 0}
					<p class="text-text-subtle text-xs">
						Point the domain's DNS at this server first. With a path, like
						example.com/api, only that path comes here; removing the path sends
						/api/v2 to the container as /v2.
					</p>
				{/if}
			</div>
			{#if conflicts.length > 0}
				<div
					class="border-border flex flex-col items-start gap-3 rounded-xl border p-5"
				>
					<p class="text-text font-semibold">
						{#each conflicts as conflict (conflict.entry)}
							<span class="block"
								>{conflict.entry} is already routed to {conflict.owner}.</span
							>
						{/each}
					</p>
					<p class="text-text-muted">
						Taking it over removes it from there and redeploys this service. The
						other service keeps serving it until its own next deploy, a redirect
						stops right away.
					</p>
					<Button
						name="takeOverDomains"
						disabled={submitting}
						type="submit"
						value="on"
						variant="outline"
					>
						Take over and save
					</Button>
				</div>
			{/if}
		</SettingsForm>
	{/if}
</PageSection>
