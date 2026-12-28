<script lang="ts">
	import { resolve } from "$app/paths";
	import { Bell } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";
	import { toast } from "svelte-sonner";

	import EmptyState from "#lib/components/empty-state.svelte";
	import NotificationRow from "#lib/components/notification/row.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import {
		deleteAllNotifications,
		deleteNotification,
		getNotifications,
		markAllNotificationsRead,
	} from "#lib/remote/notifications.remote.js";
	import { title } from "#lib/store/title.js";
	import { toastError } from "#lib/ui/toast.js";

	const feed = getNotifications();

	const items = $derived(feed.current?.items ?? []);
	const unreadCount = $derived(feed.current?.unreadCount ?? 0);

	onMount(() => title.set("Notifications"));

	function handleMarkAllRead() {
		return toast.promise(markAllNotificationsRead(), {
			error: (error) => toastError(error, "Couldn't mark them read."),
			loading: "Marking everything read",
			success: "All caught up.",
		});
	}

	function handleClearAll() {
		return toast.promise(deleteAllNotifications(), {
			error: (error) => toastError(error, "Couldn't clear the notifications."),
			loading: "Clearing the notifications",
			success: "Notifications cleared.",
		});
	}

	function handleDelete(id: string) {
		return toast.promise(deleteNotification(id), {
			error: (error) => toastError(error, "Couldn't delete the notification."),
			loading: "Deleting the notification",
			success: "Notification deleted.",
		});
	}
</script>

<div class="page">
	<PageHeader
		description="Deploys, scheduled tasks and alerts, newest first."
		title="Notifications"
	>
		{#snippet actions()}
			{#if unreadCount > 0}
				<Button onclick={handleMarkAllRead} variant="outline"
					>Mark all read</Button
				>
			{/if}
			{#if items.length > 0}
				<Button onclick={handleClearAll} variant="outline">Clear all</Button>
			{/if}
			<Button href={resolve("notifications/settings")} variant="outline"
				>Settings</Button
			>
		{/snippet}
	</PageHeader>

	{#if !feed.ready}
		<div class="flex flex-col gap-2">
			{#each { length: 6 }, i (i)}
				<Skeleton class="h-14 w-full" />
			{/each}
		</div>
	{:else if items.length === 0}
		<EmptyState
			icon={Bell}
			subtitle="Deploys, scheduled tasks and alerts show up here."
			title="No notifications yet"
		/>
	{:else}
		<ul class="border-border border-t" aria-label="Notifications">
			{#each items as item (item.id)}
				<NotificationRow {item} onDelete={handleDelete} />
			{/each}
		</ul>
	{/if}
</div>
