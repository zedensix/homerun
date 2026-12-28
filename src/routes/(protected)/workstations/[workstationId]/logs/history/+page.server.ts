import { resolve } from "$app/paths";
import { redirect } from "@sveltejs/kit";

export const load = ({ params, url }) => {
	redirect(
		308,
		`${resolve("/(protected)/workstations/[workstationId]/logs", params)}${url.search}`,
	);
};
