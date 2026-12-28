<script lang="ts">
	import type { SubmitFunction } from "$app/forms";
	import { resolve } from "$app/paths";
	import {
		Bug,
		CircleCheck,
		EyeOff,
		ListChecks,
		RotateCcw,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import BulkActionBar from "#lib/components/bulk-action-bar.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { IssueStatus } from "#lib/error-tracking/event.js";
	import { ISSUE_STATUS_DONE } from "#lib/error-tracking/state.js";
	import { ListSelection } from "#lib/list/selection.svelte.js";
	import { title } from "#lib/store/title.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import ErrorViews from "./error-views.svelte";
	import IssueStatusForm from "./issue-status-form.svelte";
	import IssuesTable from "./issues-table.svelte";
	import TrackingOff from "./tracking-off.svelte";

	const { data } = $props();
	const serviceId = $derived(data.service.id);

	onMount(() => title.set(`${data.serviceLabel} · Errors`));

	const issues = $derived(data.issues?.items ?? []);
	const selection = new ListSelection(() => issues.map((issue) => issue.id));

	let selecting = $state(false);
	let movingId = $state<string | null>(null);
	let statusForm = $state<IssueStatusForm>();
	let bulkPending = $state(false);
	let bulkStatus = $state<IssueStatus>("resolved");

	const BULK_ACTIONS = [
		{ icon: CircleCheck, label: "Resolve", status: "resolved" },
		{ icon: EyeOff, label: "Ignore", status: "ignored" },
		{ icon: RotateCcw, label: "Reopen", status: "unresolved" },
	] as const;

	function plural(count: number): string {
		return count === 1 ? "issue" : "issues";
	}

	const bulkSubmit: SubmitFunction = (input) => {
		const count = selection.count;
		return enhanceToast({
			error: `Couldn't update the selected ${plural(count)}.`,
			loading: `Updating ${count} ${plural(count)}`,
			onSettled: () => {
				bulkPending = false;
			},
			onStart: () => {
				bulkPending = true;
			},
			onSuccess: () => {
				selection.clear();
			},
			success: (result) => {
				const changed =
					(result as { changed?: number } | undefined)?.changed ?? count;
				return `${changed} ${plural(changed)} ${ISSUE_STATUS_DONE[bulkStatus]}.`;
			},
		})(input);
	};

	function issueHref(issueId: string): string {
		return resolve(
			"/(protected)/services/[serviceId]/observability/errors/[issueId]/[[eventId]]",
			{ issueId, serviceId },
		);
	}

	function setupHref(): string {
		return resolve(
			"/(protected)/services/[serviceId]/observability/errors/setup",
			{ serviceId },
		);
	}

	function toggleSelecting() {
		selecting = !selecting;
		selection.clear();
	}
</script>

{#if !data.project || !data.issues}
	<TrackingOff parentId={data.parentId} {serviceId} />
{:else}
	<div class="flex flex-col gap-5 {selection.count > 0 ? 'pb-24' : ''}">
		<EntityToolbar
			placeholder="Filter by error or place in the code"
			quick={{
				key: "status",
				label: "Status",
				options: [
					{ label: "Open", value: "" },
					{ label: "Resolved", value: "resolved" },
					{ label: "Ignored", value: "ignored" },
					{ label: "All", value: "all" },
				],
			}}
			sorts={[
				{ label: "Last seen", value: "-lastSeen" },
				{ label: "First seen", value: "-firstSeen" },
				{ label: "Most often", value: "-count" },
			]}
		>
			{#snippet trailing()}
				{#if issues.length > 0}
					<RowMenu class="max-md:hidden" label="More actions">
						<DropdownMenu.Item onSelect={toggleSelecting}>
							<ListChecks class="size-4" />
							{selecting ? "Stop selecting" : "Select issues"}
						</DropdownMenu.Item>
					</RowMenu>
				{/if}
				<ErrorViews {serviceId} />
			{/snippet}
		</EntityToolbar>

		{#if !data.project.enabled}
			<p class="text-text-muted">
				Error tracking is off, so new errors are refused. Turn it back on under
				<a class="text-accent font-semibold hover:underline" href={setupHref()}
					>Setup</a
				>.
			</p>
		{/if}

		{#if data.issues.total === 0 && !data.filtered}
			<EmptyState
				icon={Bug}
				subtitle="They show up here as soon as your app reports one."
				title="No open errors"
			>
				<Button href={setupHref()} variant="outline">Set up your app</Button>
			</EmptyState>
		{:else if issues.length === 0}
			<p class="text-text-muted py-6">
				Nothing matches. Try another word or show all.
			</p>
		{:else}
			<IssuesTable
				{issueHref}
				{issues}
				{movingId}
				onStatus={(id, status) => statusForm?.setStatus(id, status)}
				{selecting}
				{selection}
			/>
			<Pagination
				label="issues"
				page={data.issues.page}
				perPage={data.issues.perPage}
				total={data.issues.total}
			/>
		{/if}
	</div>
{/if}

<IssueStatusForm bind:movingId bind:this={statusForm} />

<BulkActionBar
	action="?/status"
	idField="issueId"
	label={plural(selection.count)}
	pending={bulkPending}
	{selection}
	submit={bulkSubmit}
>
	{#each BULK_ACTIONS as action (action.status)}
		<Button
			disabled={bulkPending}
			name="status"
			onclick={() => (bulkStatus = action.status)}
			size="sm"
			type="submit"
			value={action.status}
			variant="outline"
		>
			<action.icon class="size-3.5" />
			{action.label}
		</Button>
	{/each}
</BulkActionBar>
