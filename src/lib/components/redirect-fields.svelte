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

<div>
	<label class={label} for="source">Source</label>
	<Input
		id="source"
		name="source"
		placeholder="old.example.com or example.com/blog"
		required
		type="text"
		value={values.source}
	/>
	<p class="text-text-subtle mt-1.5 text-xs">
		A hostname, optionally followed by a path prefix. Point its DNS at this
		server: Traefik requests the certificate for it like any other domain.
	</p>
</div>
<div>
	<label class={label} for="destination">Destination</label>
	<Input
		id="destination"
		name="destination"
		placeholder="https://new.example.com"
		required
		type="url"
		value={values.destination}
	/>
	<p class="text-text-subtle mt-1.5 text-xs">
		{proxy
			? "The address requests are relayed to, like http://192.168.1.50:8123, on the network of the site below. Its path is ignored."
			: "Where visitors are sent."}
	</p>
</div>
<CheckBox
	helperText="Traefik serves the source itself and relays every request to the destination, path, query string and Host header as they came, instead of sending the visitor there. For an app on a machine outside this server."
	id="proxy"
	label="Proxy instead of redirecting"
	name="proxy"
	bind:checked={proxy}
/>
{#if proxy}
	<div>
		<label class={label} for="siteId">Reached from</label>
		<input
			name="siteId"
			type="hidden"
			value={siteId === THIS_SERVER ? "" : siteId}
		/>
		<Select.Root type="single" bind:value={siteId}>
			<Select.Trigger class="w-full" id="siteId">{siteLabel}</Select.Trigger>
			<Select.Content>
				<Select.Item label="This server" value={THIS_SERVER} />
				{#each sites as site (site.id)}
					<Select.Item label={site.name} value={site.id} />
				{/each}
			</Select.Content>
		</Select.Root>
		<p class="text-text-subtle mt-1.5 text-xs">
			A site is another network connected to Homerun with Newt (Sites page): the
			destination is an address on it.
		</p>
	</div>
	<CheckBox
		checked={values.authRequired}
		helperText="Homerun's login wall in front of the destination: only you, signed in to Homerun, get through."
		id="authRequired"
		label="Login wall"
		name="authRequired"
	/>
{/if}
{#if !proxy}
	<CheckBox
		checked={values.keepPath}
		helperText="old.example.com/a/b?x=1 goes to the destination's /a/b?x=1. Off sends every request to the destination exactly."
		id="keepPath"
		label="Keep the path and query string"
		name="keepPath"
	/>
	<CheckBox
		checked={values.permanent}
		helperText="Permanent redirects (308) are cached by browsers. Off sends a temporary redirect (307)."
		id="permanent"
		label="Permanent redirect"
		name="permanent"
	/>
{:else}
	<input name="keepPath" type="hidden" value={values.keepPath ? "on" : ""} />
	<input name="permanent" type="hidden" value={values.permanent ? "on" : ""} />
{/if}
<CheckBox
	checked={values.enabled}
	helperText="Turn off to keep the redirect around without serving it."
	id="enabled"
	label="Enabled"
	name="enabled"
/>
