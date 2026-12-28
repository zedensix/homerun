<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import * as Dialog from "@zedensix/ui/dialog";
	import { Input } from "@zedensix/ui/input";
	import { untrack } from "svelte";

	import {
		parsePermissions,
		type Permissions,
		ROLE_OPTIONS,
	} from "#lib/auth/permissions.js";
	import PermissionPicker from "#lib/components/permission-picker.svelte";
	import SettingsChoice from "#lib/components/settings/choice.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import type { EditField, Person } from "./person";

	interface Props {
		field: EditField;
		onClose: () => void;
		person: Person;
	}

	const { field, onClose, person }: Props = $props();

	const COPY: Record<
		EditField,
		{ action: string; done: string; loading: string; title: string }
	> = {
		email: {
			action: "?/setEmail",
			done: "Email changed.",
			loading: "Changing email",
			title: "Change email",
		},
		permissions: {
			action: "?/setPermissions",
			done: "Permissions saved.",
			loading: "Saving permissions",
			title: "Permissions",
		},
		role: {
			action: "?/setRole",
			done: "Role updated.",
			loading: "Updating role",
			title: "Change role",
		},
	};

	const copy = $derived(COPY[field]);
	let role = $state(untrack(() => person.role ?? "developer"));
	let permissions = $state<Permissions>(
		untrack(() => parsePermissions(person.permissions)),
	);
</script>

<Dialog.Root
	open
	onOpenChange={(open) => {
		if (!open) {
			onClose();
		}
	}}
>
	<Dialog.Content
		class="max-h-[90dvh] overflow-y-auto {field === 'permissions'
			? 'sm:max-w-3xl'
			: ''}"
	>
		<Dialog.Header>
			<Dialog.Title>{copy.title}</Dialog.Title>
			<Dialog.Description>{person.name}</Dialog.Description>
		</Dialog.Header>
		<form
			action={copy.action}
			class="flex flex-col gap-6"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't save that.",
					loading: copy.loading,
					onSuccess: onClose,
					success: copy.done,
				}),
			)}
		>
			<input name="userId" type="hidden" value={person.id} />
			{#if field === "email"}
				<SettingsField for="newEmail" label="Email">
					<Input
						id="newEmail"
						name="email"
						required
						type="email"
						value={person.email}
					/>
				</SettingsField>
			{:else if field === "role"}
				<SettingsChoice
					label="Role"
					name="role"
					options={ROLE_OPTIONS.map(({ description, label, value }) => ({
						hint: description,
						label,
						value,
					}))}
					bind:value={role}
				/>
			{:else}
				<PermissionPicker bind:value={permissions} />
			{/if}
			<Dialog.Footer>
				<Button onclick={onClose} type="button" variant="outline">Cancel</Button
				>
				<Button type="submit">Save changes</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
