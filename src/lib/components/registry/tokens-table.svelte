<script lang="ts">
	import { KeyRound } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import ConfirmForm from "#lib/components/delivery/confirm-form.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import { timeAgo } from "#lib/ui/formatting.js";

	interface Token {
		createdAt: Date;
		id: string;
		username: string;
	}

	interface Props {
		emptyHint: string;
		newHref: string;
		revokeHint: string;
		tokens: Token[];
	}

	const { emptyHint, newHref, revokeHint, tokens }: Props = $props();

	let revoke = $state<ReturnType<typeof ConfirmForm>>();
</script>

{#if tokens.length === 0}
	<EmptyState icon={KeyRound} subtitle={emptyHint} title="No tokens yet">
		<Button href={newHref} variant="outline">New token</Button>
	</EmptyState>
{:else}
	<TableFrame label="Tokens" minWidth="20rem">
		<thead>
			<tr>
				<th class="w-[56%]" scope="col">Token</th>
				<th class="w-[26%]" scope="col">Created</th>
				<th class="w-[18%]" scope="col"><span class="sr-only">Actions</span></th
				>
			</tr>
		</thead>
		<tbody>
			{#each tokens as token (token.id)}
				<tr data-row>
					<th scope="row">
						<span class="text-text font-semibold">{token.username}</span>
					</th>
					<td>{timeAgo(token.createdAt)}</td>
					<td class="text-right!">
						<Button
							aria-label="Revoke {token.username}"
							onclick={() => revoke?.ask(token.id, token.username)}
							variant="outline"
						>
							Revoke
						</Button>
					</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
{/if}

<ConfirmForm
	bind:this={revoke}
	action="?/revoke"
	confirmLabel="Revoke"
	description={() => revokeHint}
	error="Couldn't revoke that token."
	field="id"
	loading={(name) => `Revoking ${name}`}
	success="Token revoked."
	title={(name) => `Revoke ${name}?`}
/>
