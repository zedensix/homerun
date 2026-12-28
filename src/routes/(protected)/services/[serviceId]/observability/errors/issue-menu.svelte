<script lang="ts">
	import { CircleCheck, EyeOff, RotateCcw } from "@lucide/svelte";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { IssueStatus } from "#lib/error-tracking/event.js";

	interface Props {
		disabled: boolean;
		issue: { id: string; status: IssueStatus; title: string };
		onStatus: (id: string, status: IssueStatus) => void;
	}

	const { disabled, issue, onStatus }: Props = $props();

	const ACTIONS = [
		{ icon: CircleCheck, label: "Resolve", status: "resolved" },
		{ icon: EyeOff, label: "Ignore", status: "ignored" },
		{ icon: RotateCcw, label: "Reopen", status: "unresolved" },
	] as const;
</script>

<RowMenu {disabled} label="Actions for {issue.title}">
	{#each ACTIONS.filter((action) => action.status !== issue.status) as action (action.status)}
		<DropdownMenu.Item onSelect={() => onStatus(issue.id, action.status)}>
			<action.icon class="size-4" />
			{action.label}
		</DropdownMenu.Item>
	{/each}
</RowMenu>
