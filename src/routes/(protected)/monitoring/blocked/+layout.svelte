<script lang="ts">
	import { resolve } from "$app/paths";

	import BlockedNav from "#lib/components/monitoring/blocked-nav.svelte";
	import { formatBytes } from "#lib/ui/formatting.js";

	const { children, data } = $props();

	const count = (n: number, one: string, many = `${one}s`) =>
		`${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

	const summary = $derived.by(() => {
		const { addresses, baitBytes, baitResponses, requests, topPattern } =
			data.summary;
		if (requests === 0) {
			return `Nothing hit a blocked path in the last ${data.statsDays} days.`;
		}
		return [
			`${count(requests, "request")} from ${count(addresses, "address", "addresses")} blocked in ${data.statsDays} days`,
			topPattern ? `, mostly for ${topPattern.pattern}` : "",
			". ",
			`${count(data.banCount, "address is", "addresses are")} banned now.`,
			baitResponses > 0
				? ` ${count(baitResponses, "request")} got ${formatBytes(baitBytes)} of junk instead of a 403.`
				: "",
		].join("");
	});
</script>

<BlockedNav crowdsec={data.crowdsecConfigured}>
	{#if !data.published}
		<p class="text-warn">
			Nothing is counted or banned until Traefik's dynamic config directory is
			set in
			<a class="underline" href={resolve("settings/networking")}
				>Settings, Networking</a
			>.
		</p>
	{:else if !data.ipBans.enabled}
		<p class="text-text-muted">
			Bans are off, so a blocked path only answers 403.
			<a
				class="text-accent hover:underline"
				href={resolve("/(protected)/settings/ip-bans")}>Turn them on</a
			>
		</p>
	{/if}

	<p class="text-text-muted">{summary}</p>

	{@render children()}
</BlockedNav>
