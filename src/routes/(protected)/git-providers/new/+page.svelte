<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { onMount, tick } from "svelte";

	import Field from "#lib/components/delivery/field.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import Segmented from "#lib/components/segmented.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { form } = $props();

	onMount(() => title.set("Add a git provider"));

	const KINDS = [
		{ id: "github", label: "GitHub" },
		{ id: "gitlab", label: "GitLab" },
		{ id: "gitea", label: "Gitea" },
		{ id: "bitbucket", label: "Bitbucket" },
	];

	let kind = $state("github");
	const isGithub = $derived(kind === "github");
	let submitting = $state(false);

	let githubApp = $state<{ action: string; manifest: string } | null>(null);
	let githubAppForm: HTMLFormElement | null = $state(null);

	async function openGithub(registration: unknown) {
		githubApp = registration as { action: string; manifest: string };
		await tick();
		githubAppForm?.submit();
	}
</script>

<div class="page">
	<PageHeader
		description={isGithub
			? "Homerun creates a GitHub App for you. GitHub asks you to confirm it, then where to install it."
			: "Register an OAuth app on the provider's site, then paste its ID and secret here."}
		title="Add a git provider"
	/>

	<form
		action={isGithub ? "?/createGithubApp" : "?/addProvider"}
		class="section-card flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: isGithub ? "Preparing the GitHub App" : "Adding the provider",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				onSuccess: async (result) => {
					if (result?.githubApp) {
						await openGithub(result.githubApp);
						return;
					}
					if (result?.providerId) {
						await goto(
							resolve("/(protected)/git-providers/[providerId]", {
								providerId: String(result.providerId),
							}),
							{ refreshAll: true },
						);
					}
				},
				success: (result) =>
					result?.githubApp ? "Opening GitHub" : "Provider added.",
			}),
		)}
	>
		{#if form?.error}
			<p class="text-bad">{form.error}</p>
		{/if}
		<input name="kind" type="hidden" value={kind} />
		<Segmented
			active={kind}
			label="Provider"
			onSelect={(id) => (kind = id)}
			segments={KINDS}
		/>
		<div class="grid gap-6 sm:grid-cols-2">
			<Field for="name" label="Name">
				<Input
					id="name"
					name="name"
					placeholder={isGithub ? "homerun-acme" : "Company GitLab"}
					required
				/>
			</Field>
			{#if isGithub}
				<Field
					for="org"
					hint="Leave it empty to create the app on your own account."
					label="Organization"
					optional
				>
					<Input id="org" name="org" placeholder="acme" />
				</Field>
			{:else}
				{#if kind === "gitea"}
					<Field for="baseUrl" label="Address">
						<Input
							id="baseUrl"
							name="baseUrl"
							placeholder="https://git.example.com"
							required
						/>
					</Field>
				{/if}
				<Field for="clientId" label="Client ID">
					<Input id="clientId" name="clientId" required />
				</Field>
				<Field for="clientSecret" label="Client secret">
					<Input
						id="clientSecret"
						name="clientSecret"
						required
						type="password"
					/>
				</Field>
			{/if}
		</div>
		{#if !isGithub}
			<p class="text-text-subtle text-xs">
				The callback URL to give the provider shows on the next page.
			</p>
		{/if}
		<div class="flex gap-2">
			<Button disabled={submitting} type="submit">
				{isGithub ? "Create GitHub App" : "Add provider"}
			</Button>
			<Button href={resolve("git-providers")} variant="ghost">Cancel</Button>
		</div>
	</form>
	{#if githubApp}
		<form
			bind:this={githubAppForm}
			action={githubApp.action}
			class="hidden"
			method="POST"
		>
			<input name="manifest" type="hidden" value={githubApp.manifest} />
		</form>
	{/if}
</div>
