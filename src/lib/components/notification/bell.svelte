<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Bell } from "@lucide/svelte";
	import { onMount } from "svelte";

	import {
		currentPushSubscription,
		tabNotificationsEnabled,
	} from "#lib/browser/push.js";
	import { notificationHref } from "#lib/notification/feed.js";
	import {
		getUnreadNotifications,
		markNotificationRead,
		type NotificationFeedItem,
	} from "#lib/remote/notifications.remote.js";

	interface Props {
		class?: string;
		/** Whether this bell also raises browser notifications: one on the page does. */
		notify?: boolean;
	}

	const { class: className = "size-9", notify = false }: Props = $props();

	const POLL_MS = 30_000;

	const unread = getUnreadNotifications();
	const unreadCount = $derived(unread.current?.unreadCount ?? 0);

	let seen: Set<string> | null = null;
	let pushActive = false;

	$effect(() => {
		const items = unread.current?.items;
		if (!(items && notify)) {
			return;
		}
		if (seen === null) {
			seen = new Set(items.map((item) => item.id));
			return;
		}
		for (const item of items) {
			if (!seen.has(item.id)) {
				seen.add(item.id);
				showBrowserNotification(item);
			}
		}
	});

	onMount(() => {
		void currentPushSubscription()
			.then((subscription) => {
				pushActive = subscription !== null;
			})
			.catch(() => null);
		const timer = setInterval(() => void unread.refresh(), POLL_MS);
		return () => clearInterval(timer);
	});

	function showBrowserNotification(item: NotificationFeedItem) {
		if (pushActive || !tabNotificationsEnabled()) {
			return;
		}
		const shown = new Notification(
			item.stackName ? `Homerun · ${item.stackName}` : "Homerun",
			{
				body: item.message,
				tag: item.id,
			},
		);
		shown.addEventListener("click", () => {
			window.focus();
			void markNotificationRead(item.id);
			void goto(notificationHref(item) ?? resolve("notifications"));
		});
	}
</script>

<a
	aria-label="Notifications"
	class="text-text-muted hover:bg-surface-2 relative flex shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50 {className}"
	href={resolve("notifications")}
>
	<Bell class="size-5 md:size-4" />
	{#if unreadCount > 0}
		<span
			class="bg-accent ring-side absolute top-[calc(50%-0.5625rem)] right-[calc(50%-0.5625rem)] size-2 rounded-full ring-2"
		></span>
		<span class="sr-only">{unreadCount} unread</span>
	{/if}
</a>
