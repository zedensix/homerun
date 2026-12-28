<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import {
		ChevronRight,
		CircleAlert,
		CircleArrowUp,
		List,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { toast } from "svelte-sonner";

	import {
		type Need,
		type NeedsUpdate,
		updateHref,
	} from "#lib/overview/needs.js";
	import { reapplyTraefikConfig } from "#lib/remote/setup.remote.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast, toastError } from "#lib/ui/toast.js";

	interface Props {
		needs: Need[];
	}

	const { needs }: Props = $props();

	const VISIBLE = 3;
	const VISIBLE_ON_PHONE = 2;

	let expanded = $state(false);
	let busy = $state(false);

	const shown = $derived(expanded ? needs : needs.slice(0, VISIBLE));
	const hidden = $derived(needs.length - VISIBLE);
	const foldedOnPhone = $derived(
		!expanded && needs.length > VISIBLE ? needs.slice(VISIBLE_ON_PHONE) : [],
	);

	/** What the phone's folded row holds, each kind once. */
	function kinds(folded: Need[]): string {
		const text = [...new Set(folded.map((need) => need.kind))].join(", ");
		return text.charAt(0).toUpperCase() + text.slice(1);
	}

	async function reapplyCallback() {
		busy = true;
		try {
			await reapplyTraefikConfig();
		} finally {
			busy = false;
		}
	}

	function handleReapply() {
		return toast.promise(reapplyCallback(), {
			error: (error) =>
				toastError(error, "Couldn't re-apply the Traefik configuration."),
			loading: "Re-applying the Traefik configuration",
			success: "Traefik is back on the settings' configuration.",
		});
	}

	/** The enhance options for an update's retry-trial or apply form. */
	function updateEnhance(kind: "apply" | "retry", update: NeedsUpdate) {
		const retry = kind === "retry";
		return enhanceToast({
			error: retry
				? `Couldn't retry the trial of ${update.serviceName}.`
				: `Couldn't update ${update.serviceName}.`,
			loading: retry
				? `Starting the trial of ${update.serviceName} again`
				: `Queuing the update of ${update.serviceName}`,
			onComplete: () => refreshAll(),
			onSettled: () => {
				busy = false;
			},
			onStart: () => {
				busy = true;
			},
			success: retry
				? `Trying ${update.tag} on ${update.serviceName} again.`
				: `Deploying ${update.serviceName} on ${update.tag}.`,
		});
	}
</script>

{#snippet control(need: Need)}
	{#if need.action.kind === "link"}
		<Button
			class="max-md:hidden"
			aria-label="{need.action.label}: {need.title}"
			href={need.action.href}
			variant="outline">{need.action.label}</Button
		>
		<a
			class="absolute inset-0 md:hidden"
			aria-label="{need.action.label}: {need.title}"
			href={need.action.href}
		></a>
		<ChevronRight class="text-text-muted size-4 shrink-0 md:hidden" />
	{:else if need.action.kind === "reapply"}
		<Button disabled={busy} onclick={handleReapply} variant="outline"
			>Re-apply</Button
		>
	{:else if need.action.kind === "retry" || need.action.kind === "apply"}
		{const { kind, update } = $derived(need.action)}
		<form
			action="{updateHref(update)}?/{kind === 'retry'
				? 'retryTrial'
				: 'applyUpdate'}"
			method="POST"
			{@attach enhanced(updateEnhance(kind, update))}
		>
			<Button disabled={busy} type="submit" variant="outline"
				>{kind === "retry" ? "Try again" : "Update"}</Button
			>
		</form>
	{/if}
{/snippet}

<section
	class="border-border-light overflow-hidden rounded-lg border"
	aria-label="What needs you"
>
	<ul>
		{#each shown as need, index (need.id)}
			<li
				class="border-border relative flex items-center gap-3.5 py-3.5 pr-4 pl-5 not-last:border-b max-md:pl-4 {foldedOnPhone.length &&
				index >= VISIBLE_ON_PHONE
					? 'max-md:hidden'
					: ''}"
			>
				{#if need.tone === "bad"}
					<CircleAlert class="text-bad size-4.5 shrink-0" />
				{:else}
					<CircleArrowUp
						class="text-text-muted size-4.5 shrink-0 {need.kind === 'update'
							? ''
							: 'hidden'}"
					/>
					<CircleAlert
						class="text-text-muted size-4.5 shrink-0 {need.kind === 'update'
							? 'hidden'
							: ''}"
					/>
				{/if}
				<div class="flex min-w-0 flex-1 flex-col">
					<span class="font-semibold wrap-anywhere">{need.title}</span>
					<span class="text-text-subtle line-clamp-2 text-xs wrap-anywhere"
						>{need.detail}</span
					>
				</div>
				{@render control(need)}
			</li>
		{/each}
	</ul>
	{#if foldedOnPhone.length}
		<button
			class="flex w-full items-center gap-3.5 px-4 py-3.5 text-left md:hidden"
			onclick={() => {
				expanded = true;
			}}
			type="button"
		>
			<List class="text-text-muted size-4.5 shrink-0" />
			<span class="flex min-w-0 flex-1 flex-col">
				<span class="font-semibold">{foldedOnPhone.length} more</span>
				<span class="text-text-subtle truncate text-xs"
					>{kinds(foldedOnPhone)}</span
				>
			</span>
			<ChevronRight class="text-text-muted size-4 shrink-0" />
		</button>
	{/if}
	{#if hidden > 0}
		<button
			class="border-border text-text-muted hover:bg-surface-2 h-11 w-full border-t font-semibold transition-colors {expanded
				? ''
				: 'max-md:hidden'}"
			onclick={() => {
				expanded = !expanded;
			}}
			type="button"
		>
			{expanded ? "Show less" : `Show ${hidden} more`}
		</button>
	{/if}
</section>
