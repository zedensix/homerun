import { error } from "@sveltejs/kit";

export const load = async ({ params, parent }) => {
	const { machines } = await parent();
	const machine = machines.find(({ id }) => id === params.machineId);
	if (!machine) {
		error(404, "Machine not found");
	}
	return { machine };
};
