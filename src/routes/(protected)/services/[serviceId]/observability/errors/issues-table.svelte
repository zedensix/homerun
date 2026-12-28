<script lang="ts">
	import { Checkbox } from "@zedensix/ui/checkbox";

	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { cleanCulprit } from "#lib/error-tracking/display.js";
	import type { IssueStatus } from "#lib/error-tracking/event.js";
	import { issueCount, issueState } from "#lib/error-tracking/state.js";
	import type { ListSelection } from "#lib/list/selection.svelte.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	import IssueMenu from "./issue-menu.svelte";

	interface Issue {
		count: number;
		culprit: string | null;
		id: string;
		lastSeen: Date;
		level: string;
		regressedAt: Date | null;
		status: IssueStatus;
		title: string;
		usersAffected: number;
	}

	interface Props {
		issueHref: (issueId: string) => string;
		issues: Issue[];
		movingId: string | null;
		onStatus: (id: string, status: IssueStatus) => void;
		selecting: boolean;
		selection: ListSelection;
	}

	const { issueHref, issues, movingId, onStatus, selecting, selection }: Props =
		$props();

	const where = (issue: Issue) => issue.culprit && cleanCulprit(issue.culprit);
</script>

{#snippet menu(issue: Issue)}
	<IssueMenu disabled={movingId !== null} {issue} {onStatus} />
{/snippet}

<TableFrame class="max-md:hidden" label="Issues">
	<thead>
		<tr>
			<th class="w-[48%]" scope="col">
				{#if selecting}
					<label class="inline-flex items-center gap-3">
						<Checkbox
							aria-label="Select all issues"
							checked={selection.allVisible}
							indeterminate={selection.count > 0 && !selection.allVisible}
							onCheckedChange={() => selection.toggleAllVisible()}
						/>
						Error
					</label>
				{:else}
					Error
				{/if}
			</th>
			<th class="w-[15%]" scope="col">Status</th>
			<th class="w-[18%]" scope="col">Happened</th>
			<th class="w-[13%]" scope="col">Last seen</th>
			<th class="w-[6%]" scope="col"><span class="sr-only">Actions</span></th>
		</tr>
	</thead>
	<tbody>
		{#each issues as issue (issue.id)}
			<tr
				class="[&>*]:py-2.5!"
				data-row
				data-selected={selection.has(issue.id) || undefined}
			>
				<th scope="row">
					<div class="flex items-center gap-3">
						{#if selecting}
							<Checkbox
								aria-label="Select {issue.title}"
								checked={selection.has(issue.id)}
								onCheckedChange={() => selection.toggle(issue.id)}
							/>
						{/if}
						<TableName
							detail={where(issue)}
							href={issueHref(issue.id)}
							name={issue.title}
						/>
					</div>
				</th>
				<td><State {...issueState(issue)} /></td>
				<td>{issueCount(issue.count, issue.usersAffected)}</td>
				<td
					class="whitespace-nowrap"
					title={new Date(issue.lastSeen).toLocaleString()}
					>{timeAgo(issue.lastSeen)}</td
				>
				<td>{@render menu(issue)}</td>
			</tr>
		{/each}
	</tbody>
</TableFrame>

<MobileList
	items={issues.map((issue) => ({
		detail: where(issue),
		href: issueHref(issue.id),
		id: issue.id,
		name: issue.title,
		note: timeAgo(issue.lastSeen),
		state: issueState(issue),
	}))}
/>
