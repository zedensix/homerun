<script lang="ts">
	import { resolve } from "$app/paths";
	import { ShieldBan, ShieldCheck } from "@lucide/svelte";
	import { Input } from "@zedensix/ui/input";

	import CheckBox from "#lib/components/check-box.svelte";
	import { labelClass as label } from "#lib/components/form-styles.js";
	import PanelHeader from "#lib/components/panel-header.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	let saving = $state(false);
	let savingCrowdsec = $state(false);
	let savingBuiltin = $state(false);
	let enabled = $derived(data.ipBans.enabled);
</script>

<div class="space-y-6">
	{#if !data.published}
		<p
			class="rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-600"
		>
			Traefik's dynamic config directory isn't set (Settings → Networking), so
			blocked requests aren't counted and bans aren't enforced.
		</p>
	{/if}

	<section class="panel rounded-md">
		<PanelHeader
			description="Bans an address that keeps requesting a service's blocked paths, on every service at once. The dashboard's own address is never blocked, so a ban can't lock you out of lifting it."
			icon={ShieldBan}
			title="IP bans"
		>
			{#snippet trailing()}
				<SaveButton form="ip-ban-settings" pending={saving} />
			{/snippet}
		</PanelHeader>
		<form
			id="ip-ban-settings"
			action="?/updateIpBans"
			class="space-y-4 p-5"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't save the IP ban settings.",
					loading: "Saving IP ban settings",
					onSettled: () => {
						saving = false;
					},
					onStart: () => {
						saving = true;
					},
					success: "IP ban settings saved.",
				}),
			)}
		>
			<CheckBox
				helperText="Off still blocks the paths, it only stops counting towards a ban."
				id="enabled"
				label="Ban addresses that keep hitting blocked paths"
				name="enabled"
				bind:checked={enabled}
			/>
			<div class="grid gap-4 sm:grid-cols-3">
				<div>
					<label class={label} for="threshold">Blocked requests</label>
					<Input
						id="threshold"
						max="1000"
						min="1"
						name="threshold"
						placeholder={String(data.defaults.threshold)}
						type="number"
						value={data.ipBans.threshold}
					/>
				</div>
				<div>
					<label class={label} for="windowMinutes">Within (minutes)</label>
					<Input
						id="windowMinutes"
						max={data.maxWindowMinutes}
						min="1"
						name="windowMinutes"
						placeholder={String(data.defaults.windowMinutes)}
						type="number"
						value={data.ipBans.windowMinutes}
					/>
				</div>
				<div>
					<label class={label} for="durationHours">Ban for (hours)</label>
					<Input
						id="durationHours"
						max="8760"
						min="0"
						name="durationHours"
						placeholder={String(data.defaults.durationHours)}
						type="number"
						value={data.ipBans.durationHours}
					/>
				</div>
			</div>
			<div class="grid gap-3 sm:grid-cols-2">
				<CheckBox
					checked={data.ipBans.meanMode}
					helperText="A blocked request for a secret-shaped path (.env, .git/config, wp-config.php, .aws/credentials, an SSH key, a SQL dump, an archive) gets a 200 and a fake file: realistic-looking random keys, or half a megabyte of junk for an archive."
					id="meanMode"
					label="Mean mode"
					name="meanMode"
				/>
				<CheckBox
					checked={data.ipBans.disrespectMode}
					helperText="Same fake files, every secret in them an insult (PROD_API_KEY=fuckyou), and any other blocked request gets an insult instead of the blocked page."
					id="disrespectMode"
					label="Disrespect mode"
					name="disrespectMode"
				/>
				<CheckBox
					checked={data.ipBans.autoReportAbuse}
					helperText="Once a ban's lookup finds the network's abuse contact, email it the address, when it was banned and what it asked for, over this instance's SMTP. Off, you can still report one by hand from Monitoring → Blocked IPs."
					id="autoReportAbuse"
					label="Email the abuse contact automatically"
					name="autoReportAbuse"
				/>
			</div>
			<p class="text-text-subtle text-xs">
				0 hours bans for good. The address is the one Traefik sees the request
				come from: behind Homerun's own Pangolin tunnel that's the visitor,
				behind any other proxy such as Cloudflare it's the proxy, so private and
				loopback addresses and requests through Cloudflare are never banned.
			</p>
		</form>
	</section>

	<section class="panel rounded-md">
		<PanelHeader
			description="Runs CrowdSec on this server: it reads Traefik's access log, bans what its scenarios catch along with the community blocklist, and a bouncer in Traefik turns those addresses away from every service. Homerun's own bans go to it too. Private addresses are never blocked."
			icon={ShieldCheck}
			title="Built-in CrowdSec"
		>
			{#snippet trailing()}
				<SaveButton form="crowdsec-builtin" pending={savingBuiltin} />
			{/snippet}
		</PanelHeader>
		<form
			id="crowdsec-builtin"
			action="?/updateCrowdsecBuiltin"
			class="space-y-4 p-5"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't change the built-in CrowdSec.",
					loading: "Applying CrowdSec, Traefik restarts",
					onSettled: () => {
						savingBuiltin = false;
					},
					onStart: () => {
						savingBuiltin = true;
					},
					success: "Built-in CrowdSec saved.",
				}),
			)}
		>
			<CheckBox
				checked={data.crowdsec.builtin}
				helperText="Saving restarts Traefik, a few seconds without routing. Its bouncer plugin downloads when Traefik starts."
				id="crowdsecBuiltin"
				label="Run CrowdSec with a Traefik bouncer"
				name="crowdsecBuiltin"
			/>
			{#if data.crowdsec.builtin}
				{#await data.crowdsecRunning then running}
					<p class="text-xs {running ? 'text-text-subtle' : 'text-amber-600'}">
						{running
							? "Its container runs."
							: "Its container isn't running: check it under System Logs."}
					</p>
				{/await}
			{/if}
		</form>
	</section>

	{#if !data.crowdsec.builtin}
		<section class="panel rounded-md">
			<PanelHeader
				description="Also hands every ban to a CrowdSec Local API as a decision, so its bouncers (the firewall on a Pangolin server) drop the address before it reaches this host. Unbanning here deletes the address's decisions there too."
				icon={ShieldCheck}
				title="CrowdSec"
			>
				{#snippet trailing()}
					<SaveButton form="crowdsec-settings" pending={savingCrowdsec} />
				{/snippet}
			</PanelHeader>
			<form
				id="crowdsec-settings"
				action="?/updateCrowdsec"
				class="space-y-4 p-5"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't save the CrowdSec settings.",
						loading: "Checking the CrowdSec login",
						onSettled: () => {
							savingCrowdsec = false;
						},
						onStart: () => {
							savingCrowdsec = true;
						},
						success: "CrowdSec settings saved.",
					}),
				)}
			>
				<div class="grid gap-4 sm:grid-cols-3">
					<div>
						<label class={label} for="crowdsecUrl">LAPI URL</label>
						<Input
							id="crowdsecUrl"
							name="crowdsecUrl"
							placeholder="https://crowdsec.example.com"
							type="url"
							value={data.crowdsec.url ?? ""}
						/>
					</div>
					<div>
						<label class={label} for="crowdsecMachineId">Machine id</label>
						<Input
							id="crowdsecMachineId"
							name="crowdsecMachineId"
							placeholder="homerun"
							value={data.crowdsec.machineId ?? ""}
						/>
					</div>
					<div>
						<label class={label} for="crowdsecPassword">Machine password</label>
						<Input
							id="crowdsecPassword"
							autocomplete="new-password"
							name="crowdsecPassword"
							placeholder={data.crowdsec.passwordSet ? "Unchanged" : ""}
							type="password"
						/>
					</div>
				</div>
				<p class="text-text-subtle text-xs">
					Register a machine on the CrowdSec host with
					<code>cscli machines add homerun --password &lt;password&gt;</code>; a
					bouncer key can't add decisions. Saving logs in first and refuses
					credentials that don't work. Clear the URL to stop pushing.
				</p>
			</form>
		</section>
	{/if}

	<p class="text-text-muted text-sm">
		The banned addresses, with an Unban button each, and the ones being counted
		towards a ban are under
		<a
			class="text-accent hover:underline"
			href={resolve("/(protected)/monitoring/blocked")}
		>
			Monitoring → Blocked IPs
		</a>.
	</p>
</div>
