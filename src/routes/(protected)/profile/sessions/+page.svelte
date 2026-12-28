<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import { browserDeviceName } from "#lib/browser/device.js";
	import Alert from "#lib/components/alert.svelte";
	import SettingsHeading from "#lib/components/settings/heading.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set("Sessions"));
</script>

<SettingsHeading
	description="Every device signed in to your account."
	title="Sessions"
/>

{#if data.sessions === null}
	<Alert title="Couldn't load your sessions" variant="warning">
		This needs a fresh sign-in. Sign out and back in, then come back.
	</Alert>
{:else}
	<TableFrame label="Sessions" minWidth="34rem">
		<thead>
			<tr>
				<th class="w-[40%]">Device</th>
				<th class="w-[24%]">Address</th>
				<th class="w-[20%]">Signed in</th>
				<th class="w-[16%]"><span class="sr-only">Actions</span></th>
			</tr>
		</thead>
		<tbody>
			{#each data.sessions as session (session.id)}
				<tr data-row title={session.userAgent}>
					<th scope="row">
						<TableName
							name={session.userAgent
								? browserDeviceName(session.userAgent)
								: "Unknown device"}
						/>
					</th>
					<td>{session.ipAddress || "Unknown"}</td>
					<td title={new Date(session.createdAt).toLocaleString()}>
						{timeAgo(session.createdAt)}
					</td>
					<td>
						{#if session.id === data.currentSessionId}
							<span class="block text-right text-xs">This device</span>
						{:else}
							<form
								action="?/revoke"
								class="flex justify-end"
								method="POST"
								{@attach enhanced(
									enhanceToast({
										error: "Couldn't revoke that session.",
										loading: "Revoking the session",
										success: "Session revoked.",
									}),
								)}
							>
								<input name="sessionId" type="hidden" value={session.id} />
								<Button size="sm" type="submit" variant="outline"
									>Sign out</Button
								>
							</form>
						{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
{/if}
