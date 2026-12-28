<script lang="ts">
	import PageSection from "#lib/components/page/section.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import type { ImageScanFinding } from "#lib/image/scan.js";

	import { SEVERITY_CLASS } from "./severity-class";

	interface Props {
		scan: {
			findings: ImageScanFinding[];
			imageRef: string;
			totalFindings: number;
		};
	}

	const { scan }: Props = $props();
</script>

<PageSection
	description={scan.totalFindings > scan.findings.length
		? `The ${scan.findings.length} worst of ${scan.totalFindings}.`
		: undefined}
	title="Findings"
>
	{#if scan.findings.length === 0}
		<p class="text-text-muted">
			No known vulnerabilities in {scan.imageRef}.
		</p>
	{:else}
		<TableFrame label="Vulnerabilities" minWidth="48rem">
			<thead>
				<tr>
					<th class="w-[40%]" scope="col">Vulnerability</th>
					<th class="w-[13%]" scope="col">Severity</th>
					<th class="w-[17%]" scope="col">Package</th>
					<th class="w-[15%]" scope="col">Installed</th>
					<th class="w-[15%]" scope="col">Fixed in</th>
				</tr>
			</thead>
			<tbody>
				{#each scan.findings as finding (`${finding.id}|${finding.pkg}|${finding.installedVersion}`)}
					<tr data-row>
						<th scope="row">
							<a
								class="flex min-w-0 flex-col"
								href="https://avd.aquasec.com/nvd/{finding.id.toLowerCase()}"
								rel="noopener noreferrer"
								target="_blank"
							>
								<span class="text-text font-semibold">{finding.id}</span>
								{#if finding.title}
									<span
										class="text-text-subtle line-clamp-2 text-xs"
										title={finding.title}>{finding.title}</span
									>
								{/if}
							</a>
						</th>
						<td>
							<span
								class="font-semibold capitalize {SEVERITY_CLASS[
									finding.severity
								]}">{finding.severity.toLowerCase()}</span
							>
						</td>
						<td class="wrap-anywhere">{finding.pkg}</td>
						<td class="wrap-anywhere">{finding.installedVersion}</td>
						<td class="wrap-anywhere">{finding.fixedVersion ?? "No fix yet"}</td
						>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</PageSection>
