<script lang="ts">
	import { Plus, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { untrack } from "svelte";

	import CodeEditor from "#lib/components/code/editor.svelte";
	import { labelClass } from "#lib/components/form-styles.js";
	import PageSection from "#lib/components/page/section.svelte";
	import type { CronJobFile } from "#lib/cron/job-script.js";
	import { languageFor } from "#lib/ui/highlight.js";

	const { files }: { files: CronJobFile[] } = $props();

	let rows = $state<CronJobFile[]>(
		untrack(() => files.map((file) => ({ ...file, mode: file.mode ?? "" }))),
	);

	function addRow() {
		rows.push({ content: "", mode: "", path: "" });
	}

	function removeRow(i: number) {
		rows.splice(i, 1);
	}
</script>

<PageSection
	description="Written into the container before it starts. The image needs /bin/sh, and its user must be able to write the path."
	title="Config files"
>
	<div class="flex flex-col items-start gap-5">
		{#each rows as row, i (i)}
			<div class="flex w-full flex-col gap-2">
				<div class="flex items-end gap-2">
					<div class="flex-1">
						<label class={labelClass} for="filePath-{i}">Path</label>
						<Input
							id="filePath-{i}"
							name="filePath"
							placeholder="/tmp/config.json"
							type="text"
							bind:value={row.path}
						/>
					</div>
					<div class="w-28">
						<label class={labelClass} for="fileMode-{i}">Permissions</label>
						<Input
							id="fileMode-{i}"
							name="fileMode"
							placeholder="644"
							type="text"
							bind:value={row.mode}
						/>
					</div>
					<Button
						aria-label="Remove file"
						class="text-text-muted shrink-0"
						onclick={() => removeRow(i)}
						size="icon-sm"
						variant="ghost"
					>
						<Trash2 class="size-4" />
					</Button>
				</div>
				<CodeEditor
					aria-label="Content of {row.path || 'the file'}"
					language={languageFor(row.path)}
					name="fileContent"
					bind:value={row.content}
				/>
			</div>
		{/each}
		<Button onclick={addRow} variant="outline">
			<Plus class="size-4" />
			Add file
		</Button>
	</div>
</PageSection>
