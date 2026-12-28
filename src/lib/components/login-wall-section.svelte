<script lang="ts">
	import { resolve } from "$app/paths";
	import { Textarea } from "@zedensix/ui/textarea";

	import { roleLabel } from "#lib/auth/permissions.js";
	import {
		EMAIL_OTP_METHOD,
		type EmailSignIn,
		MAGIC_LINK_METHOD,
	} from "#lib/auth/providers.js";
	import { isServiceAccount } from "#lib/auth/user-types.js";
	import Alert from "#lib/components/alert.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import Fields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import Toggle from "#lib/components/settings/toggle.svelte";
	import Toggles from "#lib/components/settings/toggles.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		action?: string;
		authError?: string;
		dashboardOrigin: string | null;
		emailSignIn: EmailSignIn;
		embedded?: boolean;
		oauthProviders: { label: string; method: string; name: string }[];
		svc: {
			authAllowedEmails: string[];
			authAllowedGroups: string[];
			authAllowedUserIds: string[];
			authProviders: string[];
			authRequired: boolean;
			dnsResolvable: boolean;
			id: string;
		};
		subject?: "app" | "previews" | "workstation";
		title?: string;
		users: {
			email: string;
			id: string;
			name: string;
			role: string | null;
			type: string;
		}[];
	}

	const {
		action = "?/updateAppAuth",
		authError,
		dashboardOrigin,
		emailSignIn,
		embedded = false,
		oauthProviders,
		subject = "app",
		svc,
		title = "Login wall",
		users,
	}: Props = $props();

	const emailMethods = $derived(
		[
			{
				available: emailSignIn.emailOtp,
				hint: "6 digits, sent to the account's address",
				label: "Emailed code",
				method: EMAIL_OTP_METHOD,
			},
			{
				available: emailSignIn.magicLink,
				hint: "Signs in once, sent to the account's address",
				label: "Emailed link",
				method: MAGIC_LINK_METHOD,
			},
		].filter((entry) => entry.available || methods.includes(entry.method)),
	);

	let submittingAuth = $state(false);
	let authRequired = $derived(svc.authRequired);
	let methods = $derived([...svc.authProviders]);
	let allowedUserIds = $derived([...svc.authAllowedUserIds]);

	function toggleMethod(method: string, checked: boolean) {
		methods = checked
			? [...new Set([...methods, method])]
			: methods.filter((entry) => entry !== method);
	}

	function toggleUser(userId: string, checked: boolean) {
		allowedUserIds = checked
			? [...new Set([...allowedUserIds, userId])]
			: allowedUserIds.filter((entry) => entry !== userId);
	}
</script>

{#snippet description()}
	{#if subject === "previews"}
		{svc.authRequired
			? "Only the people picked below open previews. The service has its own login wall."
			: "Anyone who can reach a preview can open it."}
	{:else if subject === "workstation"}
		{svc.authRequired
			? "You always get in. So do the people picked below."
			: "The editor's own password or git sign-in guards it."}
	{:else}
		{svc.authRequired
			? "Visitors sign in with Homerun before they reach this app."
			: "Anyone who can reach this app can open it."}
	{/if}
{/snippet}

{#if !svc.dnsResolvable}
	<section class="flex flex-col gap-1">
		<h2 class="section-title">{title}</h2>
		<p class="text-text-muted">
			This service has no public address, so there is nothing to guard. Give it
			one in <a
				class="text-accent font-semibold hover:underline"
				href={resolve("/(protected)/services/[serviceId]/networking/network", {
					serviceId: svc.id,
				})}>Networking</a
			>.
		</p>
	</section>
{:else if embedded}
	<div class="flex flex-col gap-7">
		{@render fields()}
	</div>
{:else}
	<SettingsForm
		id="login-wall-{subject}"
		{action}
		disabled={submittingAuth}
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the access rules.",
				loading: "Saving access rules",
				onSettled: () => {
					submittingAuth = false;
				},
				onStart: () => {
					submittingAuth = true;
				},
				success: (data) => {
					if (!(data as { redeploying?: boolean } | undefined)?.redeploying) {
						return "Access rules saved.";
					}
					return subject === "workstation"
						? "Access rules saved. Restarting the workstation so the login wall change reaches Traefik."
						: "Access rules saved. Redeploying so the login wall change reaches Traefik.";
				},
			}),
		)}
	>
		{@render fields()}
	</SettingsForm>
{/if}

{#snippet fields()}
	<div class="flex flex-col gap-1">
		<h2 class="section-title">{title}</h2>
		<p class="text-text-muted">{@render description()}</p>
	</div>

	{#if authError}
		<p class="text-bad text-xs">{authError}</p>
	{/if}

	<Toggles>
		<Toggle
			id="authRequired"
			hint="Send visitors to Homerun's sign-in page first"
			label={subject === "previews"
				? "Require login to open previews"
				: subject === "workstation"
					? "Require login to open this workstation"
					: "Require login to access this app"}
			name="authRequired"
			bind:checked={authRequired}
		/>
	</Toggles>

	{#if authRequired}
		{#if !dashboardOrigin}
			<Alert title="Homerun doesn't know its own address" variant="warning">
				Set the Dashboard URL in Settings, General. The login wall sends
				visitors to the sign-in page there.
			</Alert>
		{/if}

		<div class="flex flex-col gap-4">
			<div class="flex flex-col gap-0.5">
				<h3 class="text-text font-bold">How they sign in</h3>
				<p class="text-text-muted">Turn on at least one.</p>
			</div>
			<Toggles>
				<Toggle
					id="method-password"
					checked={methods.includes("password")}
					hint="The email and password of a Homerun account"
					label="Built-in Homerun login"
					name="method-password"
					onCheckedChange={(v) => toggleMethod("password", v)}
				/>
				{#each emailMethods as entry (entry.method)}
					<Toggle
						id="method-{entry.method}"
						checked={methods.includes(entry.method)}
						hint={entry.available
							? entry.hint
							: "Unavailable: off in Settings, Sign-in, or Homerun can't send email"}
						label={entry.label}
						name="method-{entry.method}"
						onCheckedChange={(v) => toggleMethod(entry.method, v)}
					/>
				{/each}
				{#each oauthProviders as provider (provider.method)}
					<Toggle
						id="method-{provider.name}"
						checked={methods.includes(provider.method)}
						label={provider.label}
						name="method-{provider.name}"
						onCheckedChange={(v) => toggleMethod(provider.method, v)}
					/>
				{/each}
			</Toggles>
			{#if oauthProviders.length === 0}
				<p class="text-text-subtle text-xs">
					Add a provider like Google or GitHub in <a
						class="text-accent font-semibold hover:underline"
						href={resolve("authentication/providers")}>Settings, Sign-in</a
					> to offer it here.
				</p>
			{/if}
			{#each methods as method (method)}
				<input name="authProvider" type="hidden" value={method} />
			{/each}
		</div>

		<div class="flex flex-col gap-4">
			<div class="flex flex-col gap-0.5">
				<h3 class="text-text font-bold">Who gets in</h3>
				<p class="text-text-muted">
					Everyone who signs in, unless you pick people, emails or groups. A
					service account always has to be picked.
				</p>
			</div>
			<div class="max-h-96 overflow-y-auto">
				<Toggles>
					{#each users as u (u.id)}
						<Toggle
							id="user-{u.id}"
							checked={allowedUserIds.includes(u.id)}
							hint={isServiceAccount(u)
								? "Service account, gets in with its API key"
								: `${u.email}, ${roleLabel(u.role)}`}
							label={u.name}
							name="user-{u.id}"
							onCheckedChange={(v) => toggleUser(u.id, v)}
						/>
					{/each}
				</Toggles>
			</div>
			{#each allowedUserIds as userId (userId)}
				<input name="authAllowedUserId" type="hidden" value={userId} />
			{/each}
			<Fields>
				<Field
					for="authAllowedEmails"
					hint="One per line. *@example.com lets in a whole domain"
					label="Emails"
				>
					<Textarea
						id="authAllowedEmails"
						name="authAllowedEmails"
						placeholder={"ada@example.com\n*@example.com"}
						rows={3}
						value={svc.authAllowedEmails.join("\n")}
					/>
				</Field>
				<Field
					for="authAllowedGroups"
					hint="One per line, as your sign-in provider names them. Its scopes have to ask for them"
					label="Groups or roles"
				>
					<Textarea
						id="authAllowedGroups"
						name="authAllowedGroups"
						placeholder={"platform-team\nadmins"}
						rows={3}
						value={svc.authAllowedGroups.join("\n")}
					/>
				</Field>
			</Fields>
		</div>
	{/if}
{/snippet}
