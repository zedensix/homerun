<script lang="ts">
	import { goto } from "$app/navigation";
	import {
		Download,
		Ellipsis,
		Play,
		Rocket,
		RotateCw,
		ScrollText,
		Sparkles,
		Square,
		Terminal,
		Trash2,
		Undo2,
		Zap,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { Spinner } from "@zedensix/ui/spinner";

	import type { DeployProgress } from "#lib/deploy/progress.svelte.js";
	import { isDeployed } from "#lib/service/state.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		actionPath: string;
		canRollBack: boolean;
		progress: DeployProgress;
		service: {
			buildSource: string;
			containerId: string | null;
			desiredState: string;
			image: string | null;
			name: string;
			swarmServiceId: string | null;
			tag: string | null;
		};
	}

	const { actionPath, canRollBack, progress, service }: Props = $props();

	const ACTION_LABELS: Record<
		string,
		{ done: string; progressive: string; verb: string }
	> = {
		kill: { done: "killed", progressive: "Killing", verb: "kill" },
		pull: {
			done: "pulled",
			progressive: "Pulling the image for",
			verb: "pull the image for",
		},
		restart: { done: "restarted", progressive: "Restarting", verb: "restart" },
		start: { done: "started", progressive: "Starting", verb: "start" },
		stop: { done: "stopped", progressive: "Stopping", verb: "stop" },
	};

	function withPending(action: string) {
		const label = ACTION_LABELS[action];
		return enhanceToast({
			error: `Couldn't ${label.verb} ${service.name}.`,
			loading: `${label.progressive} ${service.name}`,
			onSettled: () => {
				progress.pendingAction = null;
			},
			onStart: () => {
				progress.pendingAction = action;
			},
			success: (data) =>
				typeof data?.message === "string"
					? data.message
					: `${service.name} ${label.done}.`,
		});
	}

	let restartForm = $state<HTMLFormElement>();
	let freshForm = $state<HTMLFormElement>();
	let pullForm = $state<HTMLFormElement>();
	let stopForm = $state<HTMLFormElement>();
	let startForm = $state<HTMLFormElement>();
	let rollbackForm = $state<HTMLFormElement>();
	let killForm = $state<HTMLFormElement>();

	const busy = $derived(progress.pendingAction !== null);
	const deployed = $derived(isDeployed(service));
	const git = $derived(service.buildSource === "git");
</script>

<div class="flex flex-wrap items-center gap-2 max-md:w-full max-md:gap-2.5">
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button
					{...props}
					class="text-text-muted max-md:order-last max-md:size-11"
					aria-label="More actions"
					disabled={busy}
					size="icon"
					variant="ghost"
				>
					{#if busy && progress.pendingAction !== "deploy" && progress.pendingAction !== "restart"}
						<Spinner />
					{:else}
						<Ellipsis class="size-4" />
					{/if}
				</Button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end" class="w-60">
			{#if deployed}
				<DropdownMenu.Item
					class="md:hidden"
					onSelect={() => restartForm?.requestSubmit()}
				>
					<RotateCw class="size-4" />
					Restart
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => goto(`${actionPath}/terminal`)}>
					<Terminal class="size-4" />
					Open terminal
				</DropdownMenu.Item>
			{/if}
			{#if git}
				<DropdownMenu.Item onSelect={() => freshForm?.requestSubmit()}>
					<Sparkles class="size-4" />
					Build again without cache
				</DropdownMenu.Item>
			{:else}
				<DropdownMenu.Item onSelect={() => pullForm?.requestSubmit()}>
					<Download class="size-4" />
					Pull image
				</DropdownMenu.Item>
			{/if}
			{#if deployed && canRollBack}
				<DropdownMenu.Item onSelect={() => rollbackForm?.requestSubmit()}>
					<Undo2 class="size-4" />
					Roll back to the previous version
				</DropdownMenu.Item>
			{/if}
			{#if deployed}
				{#if service.desiredState === "running"}
					<DropdownMenu.Item onSelect={() => stopForm?.requestSubmit()}>
						<Square class="size-4" />
						Stop
					</DropdownMenu.Item>
				{:else}
					<DropdownMenu.Item onSelect={() => startForm?.requestSubmit()}>
						<Play class="size-4" />
						Start
					</DropdownMenu.Item>
				{/if}
				{#if service.containerId}
					<DropdownMenu.Item
						onSelect={() => killForm?.requestSubmit()}
						title="Stops it at once, with no time to shut down"
						variant="destructive"
					>
						<Zap class="size-4" />
						Kill
					</DropdownMenu.Item>
				{/if}
			{/if}
			<DropdownMenu.Item
				onSelect={() => goto(`${actionPath}/settings/danger`)}
				variant="destructive"
			>
				<Trash2 class="size-4" />
				Delete
			</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Root>

	{#if progress.pendingAction === "deploy"}
		<form
			class="max-md:flex-1"
			action="{actionPath}?/cancel"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't cancel the deploy.",
					loading: `Cancelling the deploy of ${service.name}`,
					success: "Deploy cancelled.",
				}),
			)}
		>
			<Button class="max-md:h-11 max-md:w-full" type="submit" variant="outline">
				Cancel
			</Button>
		</form>
	{:else if deployed}
		<Button
			class="flex-1 max-md:order-2 max-md:h-11 md:hidden"
			href="{actionPath}/observability/logs"
			variant="outline"
		>
			<ScrollText class="size-4" />
			Logs
		</Button>
		<form
			class="max-md:hidden"
			action="{actionPath}?/restart"
			method="POST"
			{@attach enhanced(withPending("restart"))}
			bind:this={restartForm}
		>
			<Button disabled={busy} type="submit" variant="outline">
				{#if progress.pendingAction === "restart"}<Spinner />{/if}
				Restart
			</Button>
		</form>
	{/if}

	<form
		class="max-md:order-1 max-md:flex-1"
		action="{actionPath}?/deploy"
		method="POST"
		{@attach enhanced(progress.deployEnhance())}
	>
		<Button class="max-md:h-11 max-md:w-full" disabled={busy} type="submit">
			{#if progress.pendingAction === "deploy"}
				<Spinner />
				{git ? "Building" : "Deploying"}
			{:else}
				<Rocket class="size-4" />
				{deployed ? "Redeploy" : "Deploy"}
			{/if}
		</Button>
	</form>
</div>

<div class="hidden">
	{#if git}
		<form
			action="{actionPath}?/deploy"
			method="POST"
			{@attach enhanced(progress.deployEnhance())}
			bind:this={freshForm}
		>
			<input name="noCache" type="hidden" value="1" />
		</form>
	{:else}
		<form
			action="{actionPath}?/pull"
			method="POST"
			{@attach enhanced(withPending("pull"))}
			bind:this={pullForm}
		></form>
	{/if}
	<form
		action="{actionPath}?/stop"
		method="POST"
		{@attach enhanced(withPending("stop"))}
		bind:this={stopForm}
	></form>
	<form
		action="{actionPath}?/start"
		method="POST"
		{@attach enhanced(withPending("start"))}
		bind:this={startForm}
	></form>
	<form
		action="{actionPath}?/kill"
		method="POST"
		{@attach enhanced(withPending("kill"))}
		bind:this={killForm}
	></form>
	<form
		action="{actionPath}?/rollback"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't roll back.",
				loading: `Rolling ${service.name} back to the previous version`,
				onFailure: () => {
					progress.pendingAction = null;
				},
				onStart: () => {
					progress.pendingAction = "rollback";
				},
				onSuccess: (result) => {
					progress.pendingAction = "deploy";
					if (typeof result?.deploymentId === "string") {
						progress.watchProgress(result.deploymentId);
					}
				},
				success: "Rollback queued.",
			}),
		)}
		bind:this={rollbackForm}
	></form>
</div>
