<script lang="ts">
	import { resolve } from "$app/paths";
	import { KeyRound } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import CopyBox from "#lib/components/copy/box.svelte";
	import DetailColumns from "#lib/components/operations/detail-columns.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import AutoStop from "#lib/components/workstation/auto-stop.svelte";
	import { workstationStatus } from "#lib/remote/workstations.remote.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatMb } from "#lib/ui/metrics-format.js";
	import { enhanceToast } from "#lib/ui/toast.js";
	import { repoDirectory } from "#lib/workstation/index.js";

	const { data } = $props();
	const ws = $derived(data.workstation);

	onMount(() => title.set(ws.name));

	const status = $derived(workstationStatus(ws.id));
	const url = $derived(status.current?.url ?? null);
	const problem = $derived(
		status.current?.status.error ??
			(status.current?.status.state === "running" ? null : ws.lastError),
	);

	const facts = $derived([
		{
			href: url ?? undefined,
			label: "Address",
			value: url?.replace(/^https?:\/\//, "") ?? data.hostname,
		},
		{ label: "Runs on", value: data.hostName ?? "This server" },
		{ label: "Image", mono: true, value: ws.image },
		{ label: "Home directory", mono: true, value: ws.homePath },
		{
			label: "Cloned into",
			mono: true,
			value: ws.gitUrl
				? `${ws.homePath.replace(/\/+$/, "")}/${repoDirectory(ws.gitUrl)}`
				: null,
		},
		{ label: "CPU limit", value: ws.cpuLimit ? `${ws.cpuLimit} cores` : null },
		{
			label: "Memory limit",
			value: ws.memoryLimitMb ? formatMb(ws.memoryLimitMb) : null,
		},
	]);

	const signIn = $derived.by(() => {
		if (data.loginWall) {
			return "Opening it goes through this instance's sign-in page. You get in, and so do the people its rules allow.";
		}
		if (data.gitSignIn) {
			const { account, active, provider } = data.gitSignIn;
			return `Opening it signs you in through ${provider} as ${account}. No other account gets in.${active ? "" : " Applies from the next start."}`;
		}
		return null;
	});

	let resetting = $state(false);
</script>

{#if problem}
	<Alert title="The workstation didn't start">
		<span class="font-mono text-xs wrap-anywhere">{problem}</span>
	</Alert>
{/if}

<DetailColumns {facts}>
	<AutoStop id={ws.id} minutes={ws.autoStopMinutes} mode={ws.autoStopMode} />

	{#if signIn}
		<PageSection class="gap-2" title="Sign-in">
			{#snippet action()}
				<a
					class="text-accent font-semibold hover:underline"
					href={resolve("/(protected)/workstations/[workstationId]/settings", {
						workstationId: ws.id,
					})}>Change who gets in</a
				>
			{/snippet}
			<p class="text-text-muted">{signIn}</p>
		</PageSection>
	{/if}

	{#if data.passwordNeeded}
		<PageSection
			class="gap-4"
			description="The IDE asks for it. A new one applies from the next start."
			title="IDE password"
		>
			{#if data.password}
				<CopyBox label="Copy password" value={data.password} />
			{:else}
				<p class="text-bad">
					The stored password can't be decrypted. Reset it.
				</p>
			{/if}
			<form
				action="?/resetPassword"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't reset the password.",
						loading: "Resetting the password",
						onSettled: () => {
							resetting = false;
						},
						onStart: () => {
							resetting = true;
						},
						success: "Password reset. Recreate the workstation to apply it.",
					}),
				)}
			>
				<Button disabled={resetting} type="submit" variant="outline">
					<KeyRound class="size-4" />Reset password
				</Button>
			</form>
		</PageSection>
	{/if}
</DetailColumns>
