import { MachineTerminalService } from "#lib/services/machine-terminal.service.js";

export const load = async () => {
	const [machines, publicKey] = await Promise.all([
		MachineTerminalService.machines(),
		MachineTerminalService.publicKey(),
	]);
	return { machines, publicKey };
};
