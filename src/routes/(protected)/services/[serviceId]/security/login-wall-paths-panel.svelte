<script lang="ts">
	import * as Select from "@zedensix/ui/select";
	import { Textarea } from "@zedensix/ui/textarea";

	import type { AuthPathsMode } from "#lib/auth/path-patterns.js";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		authPaths: string[];
		authPathsMode: AuthPathsMode;
		authRequired: boolean;
	}

	const { authPaths, authPathsMode, authRequired }: Props = $props();

	const MODES: { description: string; label: string; value: AuthPathsMode }[] =
		[
			{
				description: "The whole app is behind the login wall.",
				label: "Every path",
				value: "all",
			},
			{
				description:
					"Only paths matching a pattern ask for a login; the rest is public.",
				label: "Only these paths",
				value: "only",
			},
			{
				description:
					"Everything asks for a login except paths matching a pattern, like a public API or a health check.",
				label: "Every path except these",
				value: "except",
			},
		];

	let saving = $state(false);
	let mode = $derived<string>(authPathsMode);
	const selected = $derived(
		MODES.find((entry) => entry.value === mode) ?? MODES[0],
	);
</script>

<PageSection
	class="gap-7"
	description={authRequired
		? "Which paths of this app the login wall covers."
		: "Applies once the login wall above is on."}
	title="Login wall paths"
>
	<SettingsForm
		id="login-wall-paths"
		action="?/updateAuthPaths"
		disabled={saving}
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the login wall paths.",
				loading: "Saving login wall paths",
				onSettled: () => {
					saving = false;
				},
				onStart: () => {
					saving = true;
				},
				success: (data) =>
					(data as { redeploying?: boolean } | undefined)?.redeploying
						? "Login wall paths saved. Redeploying so Traefik picks them up."
						: "Login wall paths saved.",
			}),
		)}
	>
		<SettingsFields>
			<SettingsField
				for="authPathsMode"
				hint={selected.description}
				label="Covers"
			>
				<Select.Root name="authPathsMode" type="single" bind:value={mode}>
					<Select.Trigger class="w-full" id="authPathsMode">
						{selected.label}
					</Select.Trigger>
					<Select.Content>
						{#each MODES as entry (entry.value)}
							<Select.Item label={entry.label} value={entry.value} />
						{/each}
					</Select.Content>
				</Select.Root>
			</SettingsField>
			<div
				class={mode === "all"
					? "invisible h-0 overflow-hidden max-sm:hidden"
					: ""}
			>
				<SettingsField for="authPaths" label="Patterns">
					{#snippet hint()}
						One per line, <code>*</code> matches anything and a leading
						<code>/</code> starts at the root. The sign-in callback always stays behind
						the wall.
					{/snippet}
					<Textarea
						class="font-mono"
						id="authPaths"
						name="authPaths"
						placeholder={mode === "only"
							? "/admin\n/dashboard"
							: "/api\n/health"}
						rows={4}
						value={authPaths.join("\n")}
					/>
				</SettingsField>
			</div>
		</SettingsFields>
	</SettingsForm>
</PageSection>
