<script lang="ts">
	import { resolve } from "$app/paths";
	import { Plus, Users } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import { ROLE_OPTIONS } from "#lib/auth/permissions.js";
	import Alert from "#lib/components/alert.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar, {
		type FilterGroup,
	} from "#lib/components/entity/toolbar.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import PeopleShell from "#lib/components/settings/people-shell.svelte";

	import PeopleTable from "./people-table.svelte";

	const { data } = $props();

	const TOOLBAR_FROM = 9;

	const filters: FilterGroup[] = [
		{
			key: "role",
			label: "Role",
			options: ROLE_OPTIONS,
		},
	];
</script>

<PeopleShell active="people">
	{#snippet action()}
		<Button href={resolve("users/new")}>
			<Plus class="size-4" />
			Add someone
		</Button>
	{/snippet}

	{#if !data.smtpEnabled}
		<Alert title="Homerun can't send email" variant="warning">
			Someone new picks their password at their first sign-in. Without an
			emailed code to check it's them, anyone who knows their address can do it
			first.
			{#snippet actions()}
				<Button
					href={resolve("/(protected)/settings/email")}
					size="sm"
					variant="outline">Set up email</Button
				>
			{/snippet}
		</Alert>
	{/if}

	{#if data.total >= TOOLBAR_FROM || data.filtered}
		<EntityToolbar {filters} placeholder="Search people" />
	{/if}

	{#if data.users.length === 0}
		<EmptyState icon={Users} title="Nobody matches" />
	{:else}
		<PeopleTable
			currentUserId={data.currentUserId}
			invites={data.filtered || data.page > 1 ? [] : data.invites}
			users={data.users}
		/>
		<Pagination
			label="people"
			page={data.page}
			perPage={data.perPage}
			total={data.total}
		/>
	{/if}
</PeopleShell>
