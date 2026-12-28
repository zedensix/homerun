<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { AppWindow, ExternalLink, LogOut } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";
	import { toast } from "svelte-sonner";

	import { signOut } from "#lib/auth/client.js";
	import AuthShell from "#lib/components/auth-shell.svelte";
	import PasskeyPanel from "#lib/components/passkey-panel.svelte";
	import SetPasswordPanel from "#lib/components/set-password-panel.svelte";
	import TwoFactorPanel from "#lib/components/two-factor-panel.svelte";
	import { title } from "#lib/store/title.js";
	import { toastError } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set("Your apps"));

	async function signOutCallback() {
		const { error } = await signOut();
		if (error) {
			throw new Error(error.message ?? "Couldn't sign you out.");
		}
		await refreshAll();
	}

	function handleSignOut() {
		return toast.promise(signOutCallback(), {
			error: (err) => toastError(err, "Couldn't sign you out."),
			loading: "Signing you out",
			success: "Signed out.",
		});
	}
</script>

<AuthShell heading="Your apps" subheading="Signed in as {data.email}.">
	<div class="flex flex-col gap-8">
		{#if data.apps.length === 0}
			<p class="text-text-muted">
				Nothing is shared with you yet. Ask whoever runs this Homerun to let you
				through an app's login wall.
			</p>
		{:else}
			<ul class="border-border border-t">
				{#each data.apps as app (app.id)}
					<li>
						<a
							class="border-border hover:bg-surface-2 flex items-center gap-3 border-b py-3"
							href={app.url}
						>
							<AppWindow class="text-text-muted size-4 shrink-0" />
							<span class="min-w-0 flex-1">
								<span class="text-text block truncate font-semibold">
									{app.name}
								</span>
								{#if app.canary}
									<span class="text-text-muted block truncate text-xs">
										Canary of the next release
									</span>
								{:else if app.pullRequest}
									<span class="text-text-muted block truncate text-xs">
										Preview of PR #{app.pullRequest.number}{app.pullRequest
											.title
											? `: ${app.pullRequest.title}`
											: ""}
									</span>
								{:else}
									<span class="text-text-muted block truncate text-xs">
										{app.url.replace("https://", "")}
									</span>
								{/if}
							</span>
							<ExternalLink class="text-text-muted size-4 shrink-0" />
						</a>
					</li>
				{/each}
			</ul>
		{/if}

		{#if !data.hasPassword}
			<section class="flex flex-col gap-4">
				<h2 class="section-title">Password</h2>
				<SetPasswordPanel email={data.email} emailEnabled={data.smtpEnabled} />
			</section>
		{/if}

		<section class="flex flex-col gap-4">
			<h2 class="section-title">Two-factor authentication</h2>
			<TwoFactorPanel
				enabled={data.twoFactorEnabled}
				hasPassword={data.hasPassword}
			/>
		</section>

		<section class="flex flex-col gap-4">
			<h2 class="section-title">Passkeys</h2>
			<PasskeyPanel passkeys={data.passkeys} />
		</section>
	</div>

	{#snippet footer()}
		<Button onclick={handleSignOut} size="sm" variant="ghost">
			<LogOut class="size-4" />
			Sign out
		</Button>
	{/snippet}
</AuthShell>
