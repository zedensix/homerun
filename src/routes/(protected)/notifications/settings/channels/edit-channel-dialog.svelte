<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import * as Dialog from "@zedensix/ui/dialog";
	import { Input } from "@zedensix/ui/input";

	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import type { NotificationChannelKind } from "#lib/types.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import { TARGET_PLACEHOLDER } from "./target-placeholder";

	interface Props {
		channel: {
			enabled: boolean;
			id: string;
			kind: NotificationChannelKind;
			name: string;
			target: string;
			telegramChatId?: string | null;
		};
		onClose: () => void;
	}

	const { channel, onClose }: Props = $props();
</script>

<Dialog.Root
	open
	onOpenChange={(open) => {
		if (!open) {
			onClose();
		}
	}}
>
	<Dialog.Content class="max-h-[90dvh] overflow-y-auto">
		<Dialog.Header>
			<Dialog.Title>Edit {channel.name}</Dialog.Title>
		</Dialog.Header>
		<form
			action="?/updateChannel"
			class="flex flex-col gap-6"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't save the channel.",
					loading: "Saving the channel",
					onSuccess: onClose,
					success: "Channel saved.",
				}),
			)}
		>
			<input name="channelId" type="hidden" value={channel.id} />
			<SettingsField for="editChannelName" label="Name">
				<Input id="editChannelName" name="name" value={channel.name} />
			</SettingsField>
			{#if channel.kind === "telegram"}
				<SettingsField for="editTelegramBotToken" label="Bot token">
					<Input
						autocomplete="off"
						id="editTelegramBotToken"
						name="telegramBotToken"
						placeholder="Leave blank to keep the current token"
						type="password"
					/>
				</SettingsField>
				<SettingsField for="editTelegramChatId" label="Chat id">
					<Input
						id="editTelegramChatId"
						name="telegramChatId"
						value={channel.telegramChatId ?? ""}
					/>
				</SettingsField>
			{:else if channel.kind !== "browser"}
				<SettingsField
					for="editChannelTarget"
					label={channel.kind === "email" ? "Address" : "Webhook URL"}
				>
					<Input
						id="editChannelTarget"
						name="target"
						placeholder={TARGET_PLACEHOLDER[channel.kind]}
						value={channel.target}
					/>
				</SettingsField>
			{/if}
			<SettingsToggles>
				<SettingsToggle
					checked={channel.enabled}
					id="editChannelEnabled"
					label="Enabled"
					name="enabled"
				/>
			</SettingsToggles>
			<Dialog.Footer>
				<Button onclick={onClose} type="button" variant="outline">Cancel</Button
				>
				<Button type="submit">Save changes</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
