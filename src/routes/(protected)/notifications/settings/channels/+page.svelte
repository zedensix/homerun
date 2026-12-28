<script lang="ts">
	import { resolve } from "$app/paths";
	import {
		BellRing,
		Hash,
		Mail,
		MessageCircle,
		Monitor,
		Plus,
		Send,
		Webhook,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { type Component, onMount, tick } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import Mark from "#lib/components/mark.svelte";
	import SettingsHeading from "#lib/components/settings/heading.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { NOTIFICATION_EVENTS } from "#lib/notification/events.js";
	import { title } from "#lib/store/title.js";
	import type { NotificationChannelKind } from "#lib/types.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import EditChannelDialog from "./edit-channel-dialog.svelte";

	const { data } = $props();

	type Channel = (typeof data.channels)[number];

	onMount(() => title.set("Notification channels"));

	let editing = $state<Channel | null>(null);
	let removing = $state<Channel | null>(null);
	let removeOpen = $state(false);
	let removeForm = $state<HTMLFormElement>();
	let testing = $state("");
	let testForm = $state<HTMLFormElement>();

	const KINDS: Record<
		NotificationChannelKind,
		{ glyph: Component<{ class?: string }>; label: string }
	> = {
		browser: { glyph: Monitor, label: "Browser" },
		discord: { glyph: MessageCircle, label: "Discord" },
		email: { glyph: Mail, label: "Email" },
		slack: { glyph: Hash, label: "Slack" },
		telegram: { glyph: Send, label: "Telegram" },
		webhook: { glyph: Webhook, label: "Webhook" },
	};

	/** The names of the events a channel gets, the first three when there are many. */
	function eventSummary(events: string[]): string {
		const labels = NOTIFICATION_EVENTS.filter((info) =>
			events.includes(info.event),
		).map((info) => info.label);
		if (labels.length === 0) {
			return "Nothing";
		}
		return labels.length > 4
			? `${labels.slice(0, 3).join(", ")} and ${labels.length - 3} more`
			: labels.join(", ");
	}

	/** Sends a test notification to a channel. */
	async function sendTest(id: string) {
		testing = id;
		await tick();
		testForm?.requestSubmit();
	}
</script>

<SettingsHeading title="Channels">
	{#snippet action()}
		<Button href={resolve("/(protected)/notifications/settings/channels/new")}>
			<Plus class="size-4" />
			New channel
		</Button>
	{/snippet}
</SettingsHeading>

{#if data.channels.length === 0}
	<EmptyState
		icon={BellRing}
		subtitle="Add Discord, Slack, Telegram, a webhook or an email address."
		title="No notification channels yet"
	/>
{:else}
	<TableFrame label="Notification channels" minWidth="44rem">
		<thead>
			<tr>
				<th class="w-[32%]">Channel</th>
				<th class="w-[34%]">Gets</th>
				<th class="w-[26%]">Status</th>
				<th class="w-[8%]"><span class="sr-only">Actions</span></th>
			</tr>
		</thead>
		<tbody>
			{#each data.channels as channel (channel.id)}
				{const kind = $derived(KINDS[channel.kind])}
				<tr data-row>
					<th scope="row">
						<TableName name={channel.name}>
							{#snippet mark()}
								<Mark glyph={kind.glyph} name={channel.name} />
							{/snippet}
							{#snippet detail()}
								{kind.label}, <span>{channel.target}</span>
							{/snippet}
						</TableName>
					</th>
					<td>{eventSummary(channel.events)}</td>
					<td>
						{#if !channel.enabled}
							<State label="Off" tone="off" />
						{:else if channel.lastError}
							<State label="Failing" title={channel.lastError} tone="bad" />
							<span class="text-text-subtle block text-xs wrap-anywhere"
								>{channel.lastError}</span
							>
						{:else}
							<State label="On" tone="ok" />
						{/if}
					</td>
					<td class="text-right">
						<RowMenu label="Actions for {channel.name}">
							<DropdownMenu.Item onclick={() => sendTest(channel.id)}
								>Send test</DropdownMenu.Item
							>
							<DropdownMenu.Item onclick={() => (editing = channel)}
								>Edit</DropdownMenu.Item
							>
							<DropdownMenu.Separator />
							<DropdownMenu.Item
								onclick={() => {
									removing = channel;
									removeOpen = true;
								}}
								variant="destructive">Remove</DropdownMenu.Item
							>
						</RowMenu>
					</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
{/if}

<form
	action="?/testChannel"
	bind:this={testForm}
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't send the test notification.",
			loading: "Sending a test notification",
			success: "Test notification sent.",
		}),
	)}
>
	<input name="channelId" type="hidden" value={testing} />
</form>
<form
	action="?/deleteChannel"
	bind:this={removeForm}
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't remove the channel.",
			loading: "Removing the channel",
			success: "Channel removed.",
		}),
	)}
>
	<input name="channelId" type="hidden" value={removing?.id ?? ""} />
</form>

{#if editing}
	<EditChannelDialog channel={editing} onClose={() => (editing = null)} />
{/if}

<ConfirmDialog
	bind:open={removeOpen}
	confirmLabel="Remove"
	description={`Remove "${removing?.name ?? ""}"? It stops receiving notifications.`}
	onConfirm={() => removeForm?.requestSubmit()}
	title="Remove notification channel"
/>
