import { resolve } from "$app/paths";
import { redirect } from "@sveltejs/kit";

export const load = ({ params, url }) => {
	redirect(
		308,
		`${resolve("/(protected)/services/[serviceId]/observability/logs", params)}${url.search}`,
	);
};
