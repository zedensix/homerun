<script lang="ts">
	import { Globe } from "@lucide/svelte";
	import { Input } from "@zedensix/ui/input";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";
	import { untrack } from "svelte";
	import type { SvelteSet } from "svelte/reactivity";

	import Field from "#lib/components/delivery/field.svelte";
	import SwitchRow from "#lib/components/delivery/switch-row.svelte";
	import { primaryPort } from "#lib/image/config.js";

	import { Autofill } from "./autofill";
	import type { ServiceDraft } from "./draft.svelte";
	import { fieldGrid } from "./field-classes";
	import OptionRow from "./option-row.svelte";
	import type { FieldErrors, FieldValues } from "./types";

	interface Props {
		draft: ServiceDraft;
		errors: FieldErrors;
		opened: SvelteSet<string>;
		values: FieldValues;
	}

	const { draft, errors, opened, values }: Props = $props();

	const PROTOCOLS = [
		{ label: "TCP", value: "tcp" },
		{ label: "UDP", value: "udp" },
		{ label: "Both", value: "both" },
	];

	let authRequired = $derived(values?.authRequired === "on");
	let networkMode = $derived(
		values?.networkMode === "host" ? "host" : "bridge",
	);
	let portProtocol = $derived(values?.portProtocol ?? "tcp");

	const autofill = new Autofill();

	$effect(() => {
		const { detected } = draft;
		untrack(() => {
			portProtocol = autofill.pick(
				"portProtocol",
				portProtocol,
				primaryPort(detected)?.protocol,
				"tcp",
			);
			authRequired = autofill.pick(
				"authRequired",
				authRequired,
				detected?.prefill.authRequired,
				false,
			);
		});
	});

	const sourced = $derived(
		draft.buildSource === "git" ? draft.gitUrl !== "" : draft.image !== "",
	);
	const missingPort = $derived(!draft.containerPort);
	const summary = $derived.by(() => {
		if (missingPort) {
			return sourced
				? "Set the port it listens on"
				: `Read from the ${draft.buildSource === "git" ? "repository" : "image"}`;
		}
		const port = `Port ${draft.containerPort}`;
		if (networkMode === "host") {
			return `${port}, on the server's network`;
		}
		return draft.published
			? `${port}, public with HTTPS`
			: `${port}, internal only`;
	});
</script>

<OptionRow
	icon={Globe}
	id="networking"
	label="Networking"
	{opened}
	{summary}
	warning={sourced && missingPort}
>
	<div class={fieldGrid}>
		<Field
			error={errors?.containerPort?.[0]}
			for="containerPort"
			hint="The one the app listens on."
			label="Port"
		>
			<Input
				id="containerPort"
				max="65535"
				min="1"
				name="containerPort"
				placeholder="3000"
				required
				type="number"
				bind:value={draft.containerPort}
			/>
		</Field>
		<Field
			error={errors?.slug?.[0]}
			for="slug"
			hint="Other services reach it by this name."
			label="Internal name"
		>
			<Input
				class="font-mono text-[0.8125rem]"
				id="slug"
				maxlength={63}
				name="slug"
				pattern="[a-z0-9\-]+"
				placeholder="my-api"
				required
				type="text"
				bind:value={draft.slug}
			/>
		</Field>
	</div>

	<div class="border-border border-t">
		<SwitchRow
			id="dnsResolvable"
			hint="Off keeps it reachable from other services only."
			label="Public address"
			name="dnsResolvable"
			bind:checked={draft.published}
		/>
		{#if draft.published}
			<SwitchRow
				id="authRequired"
				hint="Visitors sign in with their Homerun account first."
				label="Require sign-in"
				name="authRequired"
				bind:checked={authRequired}
			/>
			{#if errors?.authRequired}
				<p class="text-bad mt-1.5 text-xs">{errors.authRequired[0]}</p>
			{/if}
		{/if}
	</div>

	{#if draft.published}
		<Field
			error={errors?.domain?.[0]}
			for="domain"
			hint="Point its DNS at this server. The certificate comes with the deploy."
			label="Your own domain"
			optional
		>
			<Input
				id="domain"
				name="domain"
				placeholder="app.example.com"
				type="text"
				bind:value={draft.domain}
			/>
		</Field>
	{/if}

	<div class={fieldGrid}>
		<Field
			for="networkMode"
			hint={networkMode === "host"
				? "Shares the server's own network, and gets no public address."
				: undefined}
			label="Network mode"
		>
			<SelectRoot name="networkMode" type="single" bind:value={networkMode}>
				<SelectTrigger class="w-full" id="networkMode">
					{networkMode === "host" ? "Host" : "Bridge"}
				</SelectTrigger>
				<SelectContent>
					<SelectItem label="Bridge" value="bridge" />
					<SelectItem label="Host" value="host" />
				</SelectContent>
			</SelectRoot>
		</Field>
		<Field for="portProtocol" label="Protocol">
			<SelectRoot name="portProtocol" type="single" bind:value={portProtocol}>
				<SelectTrigger class="w-full" id="portProtocol">
					{PROTOCOLS.find((p) => p.value === portProtocol)?.label ?? "TCP"}
				</SelectTrigger>
				<SelectContent>
					{#each PROTOCOLS as protocol (protocol.value)}
						<SelectItem label={protocol.label} value={protocol.value} />
					{/each}
				</SelectContent>
			</SelectRoot>
		</Field>
	</div>
</OptionRow>
