<script lang="ts">
	import type { Snippet } from "svelte";

	import BrandLogo from "#lib/components/brand/logo.svelte";
	import PoweredBy from "#lib/components/powered-by.svelte";
	import {
		type AuthBranding,
		brandAccentStyle,
	} from "#lib/traefik/error-pages.js";

	import ErrorBoundary from "./error/boundary.svelte";

	interface Props {
		below?: Snippet;
		branding?: AuthBranding | null;
		children: Snippet;
		footer?: Snippet;
		heading: string;
		subheading?: string;
	}

	const {
		heading,
		subheading,
		children,
		below,
		footer,
		branding = null,
	}: Props = $props();
</script>

<div
	class="flex min-h-screen flex-col items-center justify-center px-6 py-12"
	style={brandAccentStyle(branding)}
>
	<div class="w-full max-w-md">
		<BrandLogo class="mb-8" {branding} size="lg" />

		<div class="mb-8 flex flex-col gap-2">
			<h1
				class="text-text text-[1.75rem] leading-tight font-bold tracking-tight wrap-anywhere"
			>
				{heading}
			</h1>
			{#if subheading}
				<p class="text-text-muted">{subheading}</p>
			{/if}
		</div>

		<div>
			<ErrorBoundary title="This page hit an error.">
				{@render children()}
			</ErrorBoundary>
		</div>

		{#if below}
			<div class="mt-6">
				{@render below()}
			</div>
		{/if}

		{#if footer}
			<div class="text-text-muted mt-8">
				{@render footer()}
			</div>
		{/if}

		{#if branding?.poweredBy}
			<PoweredBy class="mt-6" />
		{/if}
	</div>
</div>
