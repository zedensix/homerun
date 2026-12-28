<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import * as Select from "@zedensix/ui/select";
	import { untrack } from "svelte";

	import CheckBox from "#lib/components/check-box.svelte";
	import { labelClass as label } from "#lib/components/form-styles.js";

	interface RedirectValues {
		authRequired: boolean;
		destination: string;
		enabled: boolean;
		keepPath: boolean;
		permanent: boolean;
		proxy: boolean;
		siteId: string | null;
		source: string;
	}

	const {
		sites,
		values,
	}: { sites: { id: string; name: string }[]; values: RedirectValues } =
		$props();

	const THIS_SERVER = "this-server";
	let proxy = $state(untrack(() => values.proxy));
	let siteId = $state(untrack(() => values.siteId ?? THIS_SERVER));
	const siteLabel = $derived(
		sites.find((site) => site.id === siteId)?.name ?? "This server",
	);
</script>

<div class="grid gap-6 sm:grid-cols-2">
	<div>
		<label class={label} for="source">From</label>
		<Input
			id="source"
			name="source"
			placeholder="old.example.com or example.com/blog"
			required
			type="text"
			value={values.source}
		/>
		<p class="text-text-subtle mt-1.5 text-xs">
			Its DNS has to point at this server.
		</p>
	</div>
	<div>
		<label class={label} for="destination">To</label>
		<Input
			id="destination"
			name="destination"
			placeholder={proxy
				? "http://192.168.1.50:8123"
				: "https://new.example.com"}
			required
			type="url"
			value={values.destination}
		/>
		{#if proxy}
			<p class="text-text-subtle mt-1.5 text-xs">
				An address the server or site below can reach. Its path is ignored.
			</p>
		{/if}
	</div>
	{#if proxy}
		<div>
			<label class={label} for="siteId">Reached from</label>
			<input
				name="siteId"
				type="hidden"
				value={siteId === THIS_SERVER ? "" : siteId}
			/>
			<Select.Root type="single" bind:value={siteId}>
				<Select.Trigger id="siteId" class="w-full">{siteLabel}</Select.Trigger>
				<Select.Content>
					<Select.Item label="This server" value={THIS_SERVER} />
					{#each sites as site (site.id)}
						<Select.Item label={site.name} value={site.id} />
					{/each}
				</Select.Content>
			</Select.Root>
		</div>
	{/if}
</div>

<div class="border-border border-t">
	<CheckBox
		helperText="Visitors stay on this address while Homerun relays every request. For an app on another machine."
		id="proxy"
		label="Proxy instead of redirecting"
		name="proxy"
		bind:checked={proxy}
	/>
	{#if proxy}
		<CheckBox
			checked={values.authRequired}
			helperText="Only you, signed in to Homerun, get through."
			id="authRequired"
			label="Login wall"
			name="authRequired"
		/>
		<input name="keepPath" type="hidden" value={values.keepPath ? "on" : ""} />
		<input
			name="permanent"
			type="hidden"
			value={values.permanent ? "on" : ""}
		/>
	{:else}
		<CheckBox
			checked={values.keepPath}
			helperText="old.example.com/a?x=1 goes to /a?x=1 at the new address."
			id="keepPath"
			label="Keep the path and query string"
			name="keepPath"
		/>
		<CheckBox
			checked={values.permanent}
			helperText="Browsers remember it (308), so it's hard to take back."
			id="permanent"
			label="Permanent redirect"
			name="permanent"
		/>
	{/if}
	<CheckBox
		checked={values.enabled}
		id="enabled"
		label="Enabled"
		name="enabled"
	/>
</div>
