<script lang="ts">
	import { Button } from "@zedensix/ui/button";

	import MailCheckList from "#lib/components/mail/check-list.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import { type MailCheck, overallState } from "#lib/mail/doveadm.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	let checks = $state<MailCheck[] | null>(null);
	let testing = $state(false);

	const OUTCOMES = {
		fail: "Something is broken, see what failed.",
		ok: "Everything passed.",
		warn: "It works, with warnings worth fixing.",
	} as const;
</script>

<PageSection
	description={checks
		? OUTCOMES[overallState(checks)]
		: "Checks the ports, certificate, sending and DNS without changing anything. A router can fail the port checks from here while others connect fine."}
	title="Self-test"
>
	{#snippet action()}
		<form
			action="?/selfTest"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't run the self-test.",
					loading: "Testing the mail server",
					onSettled: () => {
						testing = false;
					},
					onStart: () => {
						testing = true;
					},
					onSuccess: (result) => {
						checks = Array.isArray(result?.checks)
							? (result.checks as MailCheck[])
							: null;
					},
					success: "Self-test finished.",
				}),
			)}
		>
			<Button disabled={testing} type="submit" variant="outline"
				>{testing ? "Testing" : "Run self-test"}</Button
			>
		</form>
	{/snippet}
	{#if checks}<MailCheckList {checks} />{/if}
</PageSection>
