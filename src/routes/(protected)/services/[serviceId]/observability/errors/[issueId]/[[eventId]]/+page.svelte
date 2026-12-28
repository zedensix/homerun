<script lang="ts">
	import { resolve } from "$app/paths";
	import { ArrowLeft, ChevronLeft, ChevronRight } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import DetailColumns from "#lib/components/operations/detail-columns.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import { environmentLabel } from "#lib/deploy/release-channels.js";
	import { cleanCulprit, shortRelease } from "#lib/error-tracking/display.js";
	import type { IssueStatus } from "#lib/error-tracking/event.js";
	import { issueCount, issueState } from "#lib/error-tracking/state.js";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	import IssueMenu from "../../issue-menu.svelte";
	import IssueStatusForm from "../../issue-status-form.svelte";
	import EventDetails from "./event-details.svelte";
	import LinkedText from "./linked-text.svelte";
	import StackTrace from "./stack-trace.svelte";

	const { data } = $props();
	const serviceId = $derived(data.service.id);
	const issue = $derived(data.issue);
	const payload = $derived(data.payload);

	onMount(() => title.set(`${data.serviceLabel} · ${data.issue.title}`));

	let statusForm = $state<IssueStatusForm>();
	let movingId = $state<string | null>(null);

	const next = $derived<IssueStatus>(
		issue.status === "unresolved" ? "resolved" : "unresolved",
	);

	function eventHref(eventId: string | null): string | undefined {
		return eventId
			? resolve(
					"/(protected)/services/[serviceId]/observability/errors/[issueId]/[[eventId]]",
					{ eventId, issueId: issue.id, serviceId },
				)
			: undefined;
	}

	const release = (value: string | null) =>
		value ? shortRelease(value) : null;

	const facts = $derived([
		{ label: "Happened", value: issueCount(issue.count, data.usersAffected) },
		{ label: "First seen", value: timeAgo(issue.firstSeen) },
		{ label: "Last seen", value: timeAgo(issue.lastSeen) },
		{
			label: "Came back",
			value: issue.regressedAt ? timeAgo(issue.regressedAt) : null,
		},
		{
			label: "Where",
			value: payload?.environment
				? environmentLabel(payload.environment)
				: null,
		},
		{
			label: "First release",
			mono: true,
			value: release(issue.firstRelease),
		},
		{ label: "Last release", mono: true, value: release(issue.lastRelease) },
		{
			label: "Code from",
			mono: true,
			value: data.source
				? `${data.source.repoUrl.replace(/^https?:\/\//, "")} ${data.source.commit.slice(0, 7)}`
				: null,
		},
	]);
</script>

<div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
	<div class="flex min-w-0 flex-[1_1_24rem] flex-col gap-1">
		<a
			class="text-text-subtle hover:text-text inline-flex w-fit items-center gap-1 text-xs"
			href={resolve("/(protected)/services/[serviceId]/observability/errors", {
				serviceId,
			})}
		>
			<ArrowLeft class="size-3.5" />
			All errors
		</a>
		<div class="flex flex-wrap items-center gap-x-3.5 gap-y-1">
			<h2 class="text-text text-lg leading-7 font-bold wrap-anywhere">
				<LinkedText text={issue.title} />
			</h2>
			<State {...issueState(issue)} />
		</div>
		{#if issue.culprit}
			<p class="text-text-muted font-mono text-[0.8125rem] break-all">
				{cleanCulprit(issue.culprit)}
			</p>
		{/if}
	</div>
	<div class="flex items-center gap-2">
		<IssueMenu
			disabled={movingId !== null}
			{issue}
			onStatus={(id, status) => statusForm?.setStatus(id, status)}
		/>
		{#if data.traceHref}
			<Button href={data.traceHref} variant="outline">See trace</Button>
		{/if}
		<Button
			disabled={movingId !== null}
			onclick={() => statusForm?.setStatus(issue.id, next)}
			variant="outline">{next === "resolved" ? "Resolve" : "Reopen"}</Button
		>
	</div>
</div>

<DetailColumns {facts}>
	{#if !payload}
		<p class="text-text-muted">
			None of its reports are kept any more, only the totals.
		</p>
	{:else}
		<PageSection
			description="{timeAgo(payload.timestamp)}{payload.release
				? `, release ${shortRelease(payload.release)}`
				: ''}"
			title="What happened"
		>
			{#snippet action()}
				{#if data.neighbours && data.neighbours.total > 1}
					<div class="flex items-center gap-1">
						<span class="text-text-subtle mr-1 text-xs"
							>{data.neighbours.total} kept</span
						>
						<Button
							aria-label="Older event"
							disabled={!data.neighbours.older}
							href={eventHref(data.neighbours.older)}
							size="icon"
							variant="ghost"
						>
							<ChevronLeft class="size-4" />
						</Button>
						<Button
							aria-label="Newer event"
							disabled={!data.neighbours.newer}
							href={eventHref(data.neighbours.newer)}
							size="icon"
							variant="ghost"
						>
							<ChevronRight class="size-4" />
						</Button>
					</div>
				{/if}
			{/snippet}
			{#if payload.exceptions.length === 0 && payload.message}
				<pre
					class="bg-side border-border text-text overflow-x-auto rounded-xl border px-5 py-4 font-mono text-[0.8125rem] whitespace-pre-wrap">{payload.message}</pre>
			{/if}
			<StackTrace exceptions={payload.exceptions} links={data.links} />
		</PageSection>

		<EventDetails {payload} />
	{/if}
</DetailColumns>

<IssueStatusForm bind:movingId bind:this={statusForm} />
