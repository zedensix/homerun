import type { NotificationChannelKind } from "#lib/types.js";

export const TARGET_PLACEHOLDER: Record<NotificationChannelKind, string> = {
	browser: "",
	discord: "https://discord.com/api/webhooks/…",
	email: "oncall@example.com",
	slack: "https://hooks.slack.com/services/…",
	telegram: "",
	webhook: "https://hooks.example.com/…",
};
