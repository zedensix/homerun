<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { BellRing, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Checkbox } from "@zedensix/ui/checkbox";
	import { onMount } from "svelte";

	import { currentPushSubscription } from "#lib/browser/push.js";
	import BrowserNotificationsButton from "#lib/components/browser-notifications-button.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingRow from "#lib/components/settings/setting-row.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import { pushEndpointDigest } from "#lib/notification/channel-target.js";
	import { NOTIFICATION_EVENTS } from "#lib/notification/events.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { saveToast } from "#lib/ui/toast.js";

	const { data } = $props();

	let ownDigest = $state<string | null>(null);

	const channels = $derived(
		data.channels.filter(
			(channel) =>
				channel.kind !== "browser" ||
				(ownDigest !== null && channel.endpointDigest === ownDigest),
		),
	);

	async function refreshOwnDigest() {
		const subscription = await currentPushSubscription().catch(() => null);
		ownDigest = subscription
			? await pushEndpointDigest(subscription.endpoint)
			: null;
	}

	async function handleBrowserChange() {
		await refreshAll();
		await refreshOwnDigest();
	}

	onMount(() => {
		title.set("Notification settings");
		void refreshOwnDigest();
	});

	const groups = [...new Set(NOTIFICATION_EVENTS.map((info) => info.group))];
</script>

{#snippet ticks(
	label: string,
	fieldFor: (channel: (typeof channels)[number]) => {
		checked: boolean;
		name: string;
		value: string;
	},
)}
	{#each channels as channel (channel.id)}
		{const field = $derived(fieldFor(channel))}
		<td>
			<div class="flex justify-center">
				<Checkbox aria-label="{label} to {channel.name}" {...field} />
			</div>
		</td>
	{/each}
{/snippet}

{#snippet about(label: string, description: string)}
	<th scope="row">
		<span class="flex flex-col gap-0.5">
			<span class="text-text font-semibold">{label}</span>
			<span class="text-text-subtle text-xs">{description}</span>
		</span>
	</th>
{/snippet}

<div class="border-border border-b">
	<SettingRow
		hint="Notifications arrive even with Homerun closed. Some browsers without a push service only show them while a Homerun tab is open"
		label="This browser"
	>
		<BrowserNotificationsButton
			onchange={() => void handleBrowserChange()}
			showDisable
		/>
	</SettingRow>
</div>

{#if channels.length === 0}
	<EmptyState
		icon={BellRing}
		subtitle="Add Discord, Slack, Telegram, a webhook or an email address, then pick what it gets."
		title="No notification channels yet"
		><Button href={resolve("notifications/settings/channels/new")}
			><Plus class="size-4" />New channel</Button
		></EmptyState
	>
{:else}
	<PageSection title="What to send, and where">
		<SettingsForm
			id="notification-routing"
			action="?/save"
			{@attach enhanced(saveToast("Notification settings"))}
		>
			{#each channels as channel (channel.id)}
				<input name="channels" type="hidden" value={channel.id} />
			{/each}
			<TableFrame
				label="What to send, and where"
				minWidth="{18 + channels.length * 8}rem"
			>
				<thead>
					<tr>
						<th>Event</th>
						{#each channels as channel (channel.id)}
							<th class="w-32"
								><span class="block text-center whitespace-normal"
									>{channel.name}</span
								></th
							>
						{/each}
					</tr>
				</thead>
				<tbody>
					<tr data-row>
						{@render about(
							"Group bursts",
							"Notifications less than a minute apart come as one message",
						)}
						{@render ticks("Group bursts", (channel) => ({
							checked: channel.groupMessages,
							name: `group:${channel.id}`,
							value: "on",
						}))}
					</tr>
					{#each groups as group (group)}
						<tr>
							<td class="pt-7! pb-2!" colspan={channels.length + 1}>
								<h3 class="section-title text-text">{group}</h3>
							</td>
						</tr>
						{#each NOTIFICATION_EVENTS.filter((info) => info.group === group) as info (info.event)}
							<tr data-row>
								{@render about(info.label, info.description)}
								{@render ticks(info.label, (channel) => ({
									checked: channel.events.includes(info.event),
									name: `channel:${channel.id}`,
									value: info.event,
								}))}
							</tr>
						{/each}
					{/each}
				</tbody>
			</TableFrame>
		</SettingsForm>
	</PageSection>
{/if}
