<script lang="ts">
	import State from "#lib/components/status/state.svelte";
	import type { MailCheck } from "#lib/mail/doveadm.js";

	interface Props {
		checks: MailCheck[];
	}

	const { checks }: Props = $props();

	const STATES = {
		fail: { label: "Failed", tone: "bad" },
		ok: { label: "Passed", tone: "ok" },
		warn: { label: "Warning", tone: "busy" },
	} as const;
</script>

<ul class="border-border divide-border divide-y border-y">
	{#each checks as check (check.id)}
		<li class="flex items-start justify-between gap-6 py-3">
			<div class="min-w-0">
				<p class="text-text font-semibold">{check.label}</p>
				<p class="text-text-muted wrap-anywhere">{check.detail}</p>
			</div>
			<State
				label={STATES[check.state].label}
				tone={STATES[check.state].tone}
			/>
		</li>
	{/each}
</ul>
