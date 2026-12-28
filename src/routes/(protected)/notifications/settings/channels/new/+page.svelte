<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import * as Select from "@zedensix/ui/select";
	import { onMount } from "svelte";

	import PageHeader from "#lib/components/page/header.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { title } from "#lib/store/title.js";
	import type { NotificationChannelKind } from "#lib/types.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import { TARGET_PLACEHOLDER } from "../target-placeholder";

	const { form } = $props();

	onMount(() => title.set("New notification channel"));

	let channelKind = $state<NotificationChannelKind>("discord");
	const kindOptions: { label: string; value: NotificationChannelKind }[] = [
		{ label: "Discord", value: "discord" },
		{ label: "Slack", value: "slack" },
		{ label: "Telegram", value: "telegram" },
		{ label: "Webhook", value: "webhook" },
		{ label: "Email", value: "email" },
	];
	let creating = $state(false);

	const targetError = $derived(
		form?.errors && "target" in form.errors
			? form.errors.target?.[0]
			: undefined,
	);
</script>

<div class="page">
	<PageHeader
		description="It gets build and update failures to begin with. Pick the rest under General."
		title="New channel"
	/>

	<SettingsForm
		id="new-channel"
		disabled={creating}
		submitLabel="Add channel"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't add the channel.",
				loading: "Adding the channel",
				onSettled: () => {
					creating = false;
				},
				onStart: () => {
					creating = true;
				},
				success: "Channel added.",
			}),
		)}
	>
		<SettingsFields>
			<SettingsField for="channelName" label="Name">
				<Input id="channelName" name="name" placeholder="On-call" />
			</SettingsField>
			<SettingsField for="channelKind" label="Kind">
				<Select.Root name="kind" type="single" bind:value={channelKind}>
					<Select.Trigger class="w-full" id="channelKind">
						{kindOptions.find((option) => option.value === channelKind)?.label}
					</Select.Trigger>
					<Select.Content>
						{#each kindOptions as option (option.value)}
							<Select.Item label={option.label} value={option.value} />
						{/each}
					</Select.Content>
				</Select.Root>
			</SettingsField>
		</SettingsFields>
		{#if channelKind === "telegram"}
			<SettingsFields>
				<SettingsField
					error={targetError}
					for="telegramBotToken"
					hint="From @BotFather, once you've created a bot"
					label="Bot token"
				>
					<Input
						autocomplete="off"
						id="telegramBotToken"
						name="telegramBotToken"
						placeholder="123456789:AA…"
						type="password"
					/>
				</SettingsField>
				<SettingsField
					for="telegramChatId"
					hint="Add the bot to the chat first. A public channel's @name works too"
					label="Chat id"
				>
					<Input
						id="telegramChatId"
						name="telegramChatId"
						placeholder="-1001234567890"
					/>
				</SettingsField>
			</SettingsFields>
		{:else}
			<SettingsField
				error={targetError}
				for="channelTarget"
				label={channelKind === "email" ? "Address" : "Webhook URL"}
			>
				<Input
					id="channelTarget"
					name="target"
					placeholder={TARGET_PLACEHOLDER[channelKind]}
				/>
			</SettingsField>
		{/if}
	</SettingsForm>
</div>
