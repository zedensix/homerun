/** Where visitors open a status page: its first custom domain, or `/status/<slug>` on the dashboard. */
export function publicAddress(
	page: { domains: string[]; slug: string },
	dashboardOrigin: string,
): { label: string; url: string } {
	const domain = page.domains[0];
	if (domain) {
		return { label: domain, url: `https://${domain}` };
	}
	const url = `${dashboardOrigin}/status/${page.slug}`;
	return { label: url.replace(/^https?:\/\//, ""), url };
}
