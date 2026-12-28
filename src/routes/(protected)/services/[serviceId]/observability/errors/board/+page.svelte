<script lang="ts">
	import { resolve } from "$app/paths";
	import { onMount } from "svelte";

	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import State from "#lib/components/status/state.svelte";
	import type { IssueStatus } from "#lib/error-tracking/event.js";
	import {
		ISSUE_STATUS_LABELS,
		issueCount,
		issueState,
	} from "#lib/error-tracking/state.js";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	import ErrorViews from "../error-views.svelte";
	import IssueMenu from "../issue-menu.svelte";
	import IssueStatusForm from "../issue-status-form.svelte";
	import TrackingOff from "../tracking-off.svelte";

	const { data } = $props();
	const serviceId = $derived(data.service.id);

	onMount(() => title.set(`${data.serviceLabel} · Errors board`));

	const EMPTY: Record<IssueStatus, string> = {
		ignored: "Nothing ignored",
		resolved: "Nothing resolved yet",
		unresolved: "No open errors",
	};

	let statusForm = $state<IssueStatusForm>();
	let movingId = $state<string | null>(null);
	let dragging = $state<{ id: string; status: IssueStatus } | null>(null);
	let over = $state<IssueStatus | null>(null);

	function issueHref(issueId: string): string {
		return resolve(
			"/(protected)/services/[serviceId]/observability/errors/[issueId]/[[eventId]]",
			{ issueId, serviceId },
		);
	}

	function listHref(status: IssueStatus): string {
		return `${resolve("/(protected)/services/[serviceId]/observability/errors", { serviceId })}?status=${status}`;
	}

	function onDrop(event: DragEvent, status: IssueStatus) {
		event.preventDefault();
		over = null;
		const card = dragging;
		dragging = null;
		if (card && card.status !== status) {
			void statusForm?.setStatus(card.id, status);
		}
	}

	function onDragOver(event: DragEvent, status: IssueStatus) {
		if (dragging && dragging.status !== status) {
			event.preventDefault();
			over = status;
		}
	}
</script>

{#if !data.columns}
	<TrackingOff parentId={data.parentId} {serviceId} />
{:else}
	<div class="flex flex-col gap-5">
		<EntityToolbar
			placeholder="Filter by error or place in the code"
			sorts={[
				{ label: "Last seen", value: "-lastSeen" },
				{ label: "First seen", value: "-firstSeen" },
				{ label: "Most often", value: "-count" },
			]}
		>
			{#snippet trailing()}<ErrorViews {serviceId} />{/snippet}
		</EntityToolbar>

		<div class="grid grid-cols-1 gap-x-14 gap-y-8 lg:grid-cols-3">
			{#each data.columns as column (column.status)}
				{const label = $derived(ISSUE_STATUS_LABELS[column.status])}
				<section
					class="-mx-3 flex min-h-48 min-w-0 flex-col rounded-md px-3 pt-1 {over ===
					column.status
						? 'bg-surface-2'
						: ''}"
					aria-label="{label} issues"
					ondragleave={(event) => {
						if (
							over === column.status &&
							!event.currentTarget.contains(event.relatedTarget as Node | null)
						) {
							over = null;
						}
					}}
					ondragover={(event) => onDragOver(event, column.status)}
					ondrop={(event) => onDrop(event, column.status)}
					role="group"
				>
					<h2 class="section-title border-border border-b pb-2">
						{label}
						<span class="text-text-muted text-sm font-medium"
							>{column.total}</span
						>
					</h2>

					<ul class="flex flex-1 flex-col">
						{#each column.items as issue (issue.id)}
							<li
								class="border-border flex cursor-grab items-start gap-2 border-b py-3 active:cursor-grabbing {movingId ===
								issue.id
									? 'opacity-50'
									: ''}"
								draggable="true"
								ondragend={() => {
									dragging = null;
									over = null;
								}}
								ondragstart={(event) => {
									event.dataTransfer?.setData("text/plain", issue.id);
									dragging = { id: issue.id, status: column.status };
								}}
							>
								<div class="flex min-w-0 flex-1 flex-col gap-1">
									<a
										class="text-text font-semibold wrap-anywhere"
										draggable="false"
										href={issueHref(issue.id)}
										title={issue.culprit}>{issue.title}</a
									>
									<div
										class="text-text-subtle flex flex-wrap items-center gap-x-3 text-xs"
									>
										{#if column.status === "unresolved"}
											<State {...issueState(issue)} class="text-xs" />
										{/if}
										<span>{issueCount(issue.count, issue.usersAffected)}</span>
										<span title={new Date(issue.lastSeen).toLocaleString()}
											>{timeAgo(issue.lastSeen)}</span
										>
									</div>
								</div>
								<IssueMenu
									disabled={movingId !== null}
									{issue}
									onStatus={(id, status) => statusForm?.setStatus(id, status)}
								/>
							</li>
						{:else}
							<li class="text-text-muted py-4">{EMPTY[column.status]}</li>
						{/each}
					</ul>

					{#if column.total > column.items.length}
						<a
							class="text-accent py-3 font-semibold hover:underline"
							href={listHref(column.status)}>See all {column.total}</a
						>
					{/if}
				</section>
			{/each}
		</div>
	</div>
	<IssueStatusForm bind:movingId bind:this={statusForm} />
{/if}
