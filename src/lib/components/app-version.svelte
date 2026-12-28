<script lang="ts">
	import { ArrowUpCircle, CircleCheck, RefreshCw } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as Dialog from "@zedensix/ui/dialog";
	import { Spinner } from "@zedensix/ui/spinner";
	import { toast } from "svelte-sonner";

	import Alert from "#lib/components/alert.svelte";
	import AsyncBlock from "#lib/components/async-block.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import UpdateBlockers from "#lib/components/update/blockers.svelte";
	import UpdateProgress from "#lib/components/update/progress.svelte";
	import {
		checkForUpdates,
		getAppVersion,
		getReleaseStatus,
		getUpdatePreflight,
		getUpdateProgress,
		startSelfUpdate,
	} from "#lib/remote/self-update.remote.js";
	import { toastError } from "#lib/ui/toast.js";

	interface Props {
		admin: boolean;
		/** `row` spells the version out with a button, for a settings page; the default only shows up when there's an update. */
		variant?: "nav" | "row";
	}

	const { admin, variant = "nav" }: Props = $props();

	const RELEASE_POLL_MS = 10 * 60 * 1000;

	const version = getAppVersion();
	const release = $derived(admin ? getReleaseStatus() : null);
	const latest = $derived(
		release?.current?.updateAvailable ? release.current.latest : null,
	);

	let open = $state(false);
	let checking = $state(false);
	let starting = $state(false);
	let confirmingForce = $state(false);
	let updatingTo = $state<string | null>(null);
	let updatingFrom = $state("");

	const preflight = $derived(
		open && latest && !updatingTo ? getUpdatePreflight() : null,
	);
	const runningUpdate = $derived(
		open && admin && !updatingTo ? getUpdateProgress() : null,
	);

	$effect(() => {
		const running = runningUpdate?.current;
		if (running?.state === "running" && running.version) {
			updatingFrom = running.currentVersion;
			updatingTo = running.version;
		}
	});
	const status = $derived(release?.current ?? null);
	const blockers = $derived(
		preflight?.current?.supported && !preflight.current.ready
			? preflight.current.blockers
			: [],
	);

	$effect(() => {
		if (!release) {
			return;
		}
		const releaseTimer = setInterval(() => {
			release.refresh().catch(() => undefined);
		}, RELEASE_POLL_MS);
		return () => clearInterval(releaseTimer);
	});

	async function updateCallback(force: boolean) {
		starting = true;
		try {
			const result = await startSelfUpdate({ force });
			updatingFrom = version.current ?? "";
			updatingTo = result.version;
			return result;
		} catch (error) {
			await preflight?.refresh();
			throw error;
		} finally {
			starting = false;
		}
	}

	async function checkCallback() {
		checking = true;
		try {
			const result = await checkForUpdates();
			if (!result.latest) {
				throw new Error(
					`Couldn't reach GitHub to look up the newest ${result.channel} release.`,
				);
			}
			return result;
		} finally {
			checking = false;
		}
	}

	function handleCheck() {
		return toast.promise(checkCallback(), {
			error: (error) => toastError(error, "Couldn't check for updates"),
			loading: "Checking for updates",
			success: (result) =>
				result.updateAvailable && result.latest
					? `v${result.latest.version} is available`
					: `v${result.current} is the newest ${result.channel} release`,
		});
	}

	function handleUpdate(force = false) {
		return toast.promise(updateCallback(force), {
			error: (error) => toastError(error, "Couldn't start the update"),
			loading: "Starting the update",
			success: (result) => `Updating to v${result.version}`,
		});
	}
</script>

{#if variant === "row"}
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div class="flex flex-col gap-0.5">
			<span class="font-semibold"
				>{latest
					? `Version ${latest.version} is available`
					: `Version ${version.current ?? ""}`}</span
			>
			<span class="text-text-subtle text-xs"
				>{latest
					? `You run ${version.current ?? ""}. Updating restarts Homerun, not your services.`
					: "Homerun looks for updates on its own."}</span
			>
		</div>
		{#if admin}
			<Button onclick={() => (open = true)} variant="outline">
				{#if latest}<ArrowUpCircle class="size-4" />{/if}
				{latest ? "Update" : "Check for updates"}
			</Button>
		{/if}
	</div>
{:else if latest}
	<button
		class="text-accent hover:bg-surface-2 flex h-9 items-center gap-2.5 rounded-md px-2.5 text-left font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
		onclick={() => (open = true)}
		title="Version {latest.version}"
		type="button"
	>
		<ArrowUpCircle class="size-4 shrink-0" />
		Update available
	</button>
{/if}

{#if admin}
	<Dialog.Root bind:open>
		<Dialog.Content class={updatingTo ? "sm:max-w-3xl" : undefined}>
			<Dialog.Header>
				<Dialog.Title>
					{updatingTo
						? `Updating to v${updatingTo}`
						: latest
							? `Update to v${latest.version}`
							: `Homerun v${version.current ?? ""}`}
				</Dialog.Title>
				<Dialog.Description>
					{#if updatingTo}
						From v{updatingFrom}. Every step, its log and each container update
						live.
					{:else if latest}
						You're on v{version.current}.
						<a
							class="text-accent underline"
							href={latest.url}
							rel="noreferrer"
							target="_blank"
						>
							Release notes
						</a>
					{:else if status}
						Following the {status.channel} channel.
						{#if status.checkedAt}
							Last checked {new Date(status.checkedAt).toLocaleString()}.
						{/if}
					{/if}
				</Dialog.Description>
			</Dialog.Header>

			{#if updatingTo}
				<UpdateProgress from={updatingFrom} to={updatingTo} />
			{:else if !latest}
				{#if release?.error}
					<Alert title="Couldn't load the update status" variant="warning">
						Try checking again.
					</Alert>
				{:else if !status}
					<Skeleton class="h-10 w-full" />
				{:else if status.latest}
					<p class="text-text-muted flex items-center gap-2 text-sm">
						<CircleCheck class="text-accent size-4 shrink-0" />
						Up to date: v{status.latest.version} is the newest {status.channel} release.
					</p>
				{:else}
					<Alert title="Couldn't reach GitHub" variant="warning">
						The newest {status.channel} release couldn't be looked up. Check again
						in a moment.
					</Alert>
				{/if}
			{:else if preflight}
				<AsyncBlock
					errorTitle="Couldn't check whether Homerun can update."
					query={preflight}
				>
					{#snippet pending()}
						<Skeleton class="h-16 w-full" />
					{/snippet}
					{#snippet children(check)}
						{#if !check.supported}
							<Alert title="Not available here" variant="info"
								>{check.reason}</Alert
							>
						{:else if !check.ready}
							<Alert title="Not right now" variant="warning">
								{check.reason}
								{#if check.blockers.length > 0}
									<div class="mt-2">
										<UpdateBlockers jobs={check.blockers} />
									</div>
								{/if}
								{#snippet actions()}
									<Button
										onclick={() => preflight.refresh()}
										size="sm"
										variant="outline"
									>
										Check again
									</Button>
								{/snippet}
							</Alert>
						{:else}
							<p class="text-text-muted text-sm">
								No new deployments or jobs start while the update runs. A helper
								container pulls the new image and recreates the Homerun
								container, so the dashboard is unavailable for a moment.
							</p>
						{/if}
					{/snippet}
				</AsyncBlock>
			{/if}

			<Dialog.Footer>
				<Button
					onclick={() => {
						open = false;
					}}
					type="button"
					variant="outline"
				>
					Close
				</Button>
				{#if !updatingTo}
					<Button
						disabled={checking}
						onclick={handleCheck}
						type="button"
						variant={latest ? "outline" : "default"}
					>
						{#if checking}
							<Spinner class="size-4" />
						{:else}
							<RefreshCw class="size-4" />
						{/if}
						Check for updates
					</Button>
				{/if}
				{#if !updatingTo && latest && preflight?.current?.ready}
					<Button
						disabled={starting}
						onclick={() => handleUpdate()}
						type="button"
					>
						{#if starting}
							<Spinner class="size-4" />
						{/if}
						Update now
					</Button>
				{/if}
				{#if !updatingTo && latest && blockers.length > 0}
					<Button
						disabled={starting}
						onclick={() => {
							confirmingForce = true;
						}}
						type="button"
						variant="destructive"
					>
						{#if starting}
							<Spinner class="size-4" />
						{/if}
						Update anyway
					</Button>
				{/if}
			</Dialog.Footer>
		</Dialog.Content>
	</Dialog.Root>

	<ConfirmDialog
		confirmLabel="Update anyway"
		description="The restart interrupts these jobs. Once v{latest?.version ??
			''} is up, work that was interrupted runs again or picks up where it stopped, and queued jobs start as usual."
		onConfirm={() => handleUpdate(true)}
		title="Update over running jobs?"
		bind:open={confirmingForce}
	>
		<UpdateBlockers jobs={blockers} />
	</ConfirmDialog>
{/if}
