import type { McpServer } from "@modelcontextprotocol/server";

import {
	type ApiCall,
	asResult,
	change,
	read,
} from "#lib/server/mcp/tool-kit.js";
import { migrateServicesApiBody } from "#lib/server/validation/api/index.js";

/** Registers the tools that show where services run across the swarm's nodes and move them to another node. */
export function registerMigrationTools(server: McpServer, api: ApiCall): void {
	server.registerTool(
		"get_migration",
		{
			annotations: read,
			description:
				"The swarm's nodes and every deployed service: which nodes it runs on, the volumes and host paths it keeps data in, what stops it from moving (blockers), what changes once it's elsewhere (warnings) and how its last migration went.",
		},
		async () => asResult(await api("GET", "/migration")),
	);

	server.registerTool(
		"migrate_services",
		{
			annotations: change,
			description:
				"Move services to another swarm node, one job each: their data is copied while they run, then each stops for the last changes and is redeployed there, pinned to that node. Moving one back is the same call with its old node. Follow each job with get_job.",
			inputSchema: migrateServicesApiBody,
		},
		async (body) => asResult(await api("POST", "/migration", body)),
	);
}
