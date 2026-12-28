import type { ScanSeverity } from "#lib/image/scan.js";

export const SEVERITY_CLASS: Record<ScanSeverity, string> = {
	CRITICAL: "text-bad",
	HIGH: "text-warn",
	LOW: "text-text-muted",
	MEDIUM: "text-text",
	UNKNOWN: "text-text-muted",
};
