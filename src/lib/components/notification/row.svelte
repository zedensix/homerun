<script lang="ts">
	import { X } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import {
		isFailureNotification,
		notificationHref,
	} from "#lib/notification/feed.js";
	import {
		markNotificationRead,
		type NotificationFeedItem,
	} from "#lib/remote/notifications.remote.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	interface Props {
		item: NotificationFeedItem;
		onDelete: (id: string) => void;
	}

	const { item, onDelete }: Props = $props();

	const href = $derived(notificationHref(item));
	const failed = $derived(isFailureNotification(item.type));
	const messageClass = $derived(
		`text-left wrap-anywhere ${item.readAt ? "text-text font-medium" : "text-text font-bold"}`,
	);

	/** Marks the notification read when it isn't yet. */
	function markRead() {
		if (!item.readAt) {
			void markNotificationRead(item.id);
		}
	}
</script>

<li class="border-border flex items-start gap-3 border-b py-3.5">
	<span
		class="mt-1.5 size-2 shrink-0 rounded-full {failed
			? 'bg-bad'
			: item.readAt
				? 'border-text-subtle border-[1.5px]'
				: 'bg-accent'}"
	></span>
	<div class="flex min-w-0 flex-1 flex-col items-start gap-0.5">
		{#if href}
			<a class="{messageClass} hover:underline" {href} onclick={markRead}
				>{item.message}</a
			>
		{:else}
			<button class={messageClass} onclick={markRead} type="button"
				>{item.message}</button
			>
		{/if}
		{#if item.detail}
			<p class="text-text-muted text-xs wrap-anywhere whitespace-pre-line">
				{item.detail}
			</p>
		{/if}
		{#if item.stackName}
			<p class="text-text-subtle text-xs">{item.stackName}</p>
		{/if}
	</div>
	<time
		class="text-text-subtle shrink-0 text-xs leading-5"
		datetime={new Date(item.createdAt).toISOString()}
		>{timeAgo(item.createdAt)}</time
	>
	<Button
		class="text-text-muted -my-1"
		aria-label="Delete notification"
		onclick={() => onDelete(item.id)}
		size="icon-sm"
		variant="ghost"
	>
		<X class="size-4" />
	</Button>
</li>
