<script lang="ts">
	import { Server } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as Dialog from "@zedensix/ui/dialog";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";

	import IconPicker from "#lib/components/icon-picker.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import TemplateIcon from "#lib/components/template-icon.svelte";
	import {
		TEMPLATE_CATEGORIES,
		templateCategoryLabel,
	} from "#lib/template/categories.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		icons: { group: string; icon: string; name: string }[];
		svc: { category: string | null; icon: string | null };
	}

	const { icons, svc }: Props = $props();

	let category = $derived(svc.category ?? "");
	let icon = $derived(svc.icon ?? "");
	let picking = $state(false);
	let saving = $state(false);
</script>

<PageSection
	class="gap-7"
	description="How this service shows in every list."
	title="Type and icon"
>
	<SettingsForm
		id="service-identity"
		action="?/updateIdentity"
		disabled={saving}
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the type and icon.",
				loading: "Saving the type and icon",
				onSettled: () => {
					saving = false;
				},
				onStart: () => {
					saving = true;
				},
				success: "Saved.",
			}),
		)}
	>
		<input name="category" type="hidden" value={category} />
		<input name="icon" type="hidden" value={icon} />

		<SettingsFields>
			<SettingsField for="serviceCategory" label="Type">
				<SelectRoot type="single" bind:value={category}>
					<SelectTrigger class="w-full" id="serviceCategory">
						{category ? templateCategoryLabel(category) : "None"}
					</SelectTrigger>
					<SelectContent>
						<SelectItem label="None" value="" />
						{#each TEMPLATE_CATEGORIES as option (option.value)}
							<SelectItem label={option.label} value={option.value} />
						{/each}
					</SelectContent>
				</SelectRoot>
			</SettingsField>
			<SettingsField for="serviceIcon" label="Icon">
				<span class="flex items-center gap-3">
					<TemplateIcon
						{category}
						class="size-9"
						fallback={Server}
						icon={icon || null}
					/>
					<Button
						id="serviceIcon"
						onclick={() => {
							picking = true;
						}}
						type="button"
						variant="outline"
					>
						Choose an icon
					</Button>
				</span>
			</SettingsField>
		</SettingsFields>
	</SettingsForm>
</PageSection>

<Dialog.Root bind:open={picking}>
	<Dialog.Content class="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
		<Dialog.Header>
			<Dialog.Title>Choose an icon</Dialog.Title>
			<Dialog.Description>
				Pick one, then save the type and icon.
			</Dialog.Description>
		</Dialog.Header>
		<div class="flex min-w-0 flex-col gap-5">
			<IconPicker {icons} storedWith="service" bind:icon />
		</div>
		<Dialog.Footer>
			<Button
				onclick={() => {
					picking = false;
				}}
				type="button">Done</Button
			>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
