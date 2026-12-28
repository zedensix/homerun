<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";

	import AsyncBlock from "#lib/components/async-block.svelte";
	import CheckBox from "#lib/components/check-box.svelte";
	import { labelClass as label } from "#lib/components/form-styles.js";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import State from "#lib/components/status/state.svelte";
	import { getNewtContainer } from "#lib/remote/setup.remote.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		settings: {
			pangolinApiBaseUrl: string | null;
			pangolinMainSiteName: string | null;
			pangolinNewtEndpoint: string | null;
			pangolinNewtId: string | null;
			pangolinNewtSecretEnc: string | null;
			pangolinOrgId: string | null;
			pangolinOwnsAuth: boolean | null;
			pangolinTargetHost: string | null;
			pangolinTargetPort: number | null;
		};
	}

	const { settings }: Props = $props();

	const newt = getNewtContainer();
</script>

<PageSection title="Connection">
	{#snippet description()}
		Every service you deploy gets published through this
		<a
			class="text-accent hover:underline"
			href="https://api.pangolin.net/v1/docs/"
			rel="noreferrer"
			target="_blank">Pangolin</a
		>
		server.
	{/snippet}
	<form
		id="pangolin-settings"
		action="?/updatePangolin"
		class="grid gap-6 sm:grid-cols-2"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Saving Pangolin settings",
				success: (data) =>
					data?.pangolinTestOk
						? `Pangolin reachable : ${data.pangolinTestDetail ?? "org access verified"}.`
						: "Pangolin settings saved.",
			}),
		)}
	>
		<div>
			<label class={label} for="pangolinApiBaseUrl">API base URL</label>
			<Input
				class=""
				id="pangolinApiBaseUrl"
				name="pangolinApiBaseUrl"
				placeholder="https://api.pangolin.example.com/v1"
				type="text"
				value={settings.pangolinApiBaseUrl ?? ""}
			/>
			<p class="text-text-subtle mt-1.5 text-xs">
				The Integration API (port 3003 by default, off until you enable it in
				Pangolin), not the dashboard. It ends in <code class="font-mono"
					>/v1</code
				>.
			</p>
		</div>
		<div>
			<label class={label} for="pangolinOrgId">Org ID</label>
			<Input
				class=""
				id="pangolinOrgId"
				name="pangolinOrgId"
				type="text"
				value={settings.pangolinOrgId ?? ""}
			/>
		</div>
		<div>
			<label class={label} for="pangolinMainSiteName">Site name</label>
			<Input
				class=""
				id="pangolinMainSiteName"
				name="pangolinMainSiteName"
				type="text"
				value={settings.pangolinMainSiteName ?? ""}
			/>
			<p class="text-text-subtle mt-1.5 text-xs">
				The site already in Pangolin whose tunnel reaches this server.
			</p>
		</div>
		<div>
			<label class={label} for="pangolinNewtEndpoint">Newt endpoint</label>
			<Input
				id="pangolinNewtEndpoint"
				name="pangolinNewtEndpoint"
				placeholder="https://pangolin.example.com"
				type="text"
				value={settings.pangolinNewtEndpoint ?? ""}
			/>
			<p class="text-text-subtle mt-1.5 text-xs">
				Fill in these three and Homerun runs the tunnel client here. Leave them
				empty when Newt runs somewhere else.
			</p>
		</div>
		<div>
			<label class={label} for="pangolinNewtId">Newt ID</label>
			<Input
				id="pangolinNewtId"
				name="pangolinNewtId"
				type="text"
				value={settings.pangolinNewtId ?? ""}
			/>
		</div>
		<div>
			<label class={label} for="pangolinNewtSecret">Newt secret</label>
			<Input
				id="pangolinNewtSecret"
				name="pangolinNewtSecret"
				placeholder={settings.pangolinNewtSecretEnc ? "Unchanged" : ""}
				type="password"
			/>
		</div>

		<div>
			<label class={label} for="pangolinTargetHost">Target host</label>
			<Input
				id="pangolinTargetHost"
				name="pangolinTargetHost"
				placeholder="Detected automatically"
				type="text"
				value={settings.pangolinTargetHost ?? ""}
			/>
			<p class="text-text-subtle mt-1.5 text-xs">
				Where the tunnel client reaches Traefik. Set it when Newt runs on
				another machine.
			</p>
		</div>

		<div>
			<label class={label} for="pangolinTargetPort">Target port</label>
			<Input
				id="pangolinTargetPort"
				name="pangolinTargetPort"
				placeholder="443"
				type="number"
				value={settings.pangolinTargetPort ?? ""}
			/>
			<p class="text-text-subtle mt-1.5 text-xs">
				The port Traefik answers HTTPS on. Port 80 gives a 404.
			</p>
		</div>
		<div>
			<label class={label} for="pangolinApiToken">API token</label>
			<Input
				id="pangolinApiToken"
				name="pangolinApiToken"
				placeholder={settings.pangolinOrgId ? "Unchanged" : ""}
				type="password"
			/>
		</div>

		<div class="border-border border-t sm:col-span-2">
			<CheckBox
				checked={settings.pangolinOwnsAuth ?? false}
				helperText="Homerun's own login wall steps aside for anything Pangolin publishes."
				id="pangolinOwnsAuth"
				label="Let Pangolin handle sign-in"
				name="pangolinOwnsAuth"
			/>
		</div>
	</form>
	<AsyncBlock
		errorTitle="Couldn't check this host for a tunnel client."
		query={newt}
	>
		{#snippet pending()}
			<Skeleton class="h-9 w-full" />
		{/snippet}
		{#snippet children(container)}
			{#if container}
				<State
					label="{container.service === 'newt'
						? "Homerun's tunnel client"
						: 'A tunnel client'} is on this server ({container.state})"
					title={container.image}
					tone={container.state === "running" ? "ok" : "off"}
				/>
			{:else}
				<State
					label="No tunnel client on this server. Pangolin needs one to reach your services."
					tone="bad"
				/>
			{/if}
		{/snippet}
	</AsyncBlock>
	<div class="flex gap-2">
		<SaveButton form="pangolin-settings" />
		<Button
			form="pangolin-settings"
			formaction="?/testPangolin"
			type="submit"
			variant="outline">Test connection</Button
		>
	</div>
</PageSection>
