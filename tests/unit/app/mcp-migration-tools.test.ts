import { describe, expect, test } from "bun:test";

import { createMcpHandler } from "@modelcontextprotocol/server";

import { createHomerunMcpServer } from "../../../src/lib/server/mcp/server";

interface Call {
	body?: unknown;
	method: string;
	path: string;
}

function harness() {
	const calls: Call[] = [];
	const handler = createMcpHandler(() =>
		createHomerunMcpServer(async (method, path, body) => {
			calls.push({ body, method, path });
			return Response.json({ jobs: [], nodes: [], services: [] });
		}),
	);
	async function call(name: string, args: Record<string, unknown> = {}) {
		const res = await handler.fetch(
			new Request("http://localhost/api/v1/mcp", {
				body: JSON.stringify({
					id: 1,
					jsonrpc: "2.0",
					method: "tools/call",
					params: { arguments: args, name },
				}),
				headers: {
					accept: "application/json, text/event-stream",
					"content-type": "application/json",
				},
				method: "POST",
			}),
		);
		const data = (await res.text())
			.split("\n")
			.find((line) => line.startsWith("data: "));
		return JSON.parse(data?.slice(6) ?? "{}") as {
			result?: { isError?: boolean };
		};
	}
	return { call, calls };
}

describe("migration MCP tools", () => {
	test("get_migration reads the overview", async () => {
		const { call, calls } = harness();
		const message = await call("get_migration");
		expect(message.result?.isError).toBeFalsy();
		expect(calls).toEqual([
			{ body: undefined, method: "GET", path: "/migration" },
		]);
	});

	test("migrate_services posts the services and the target node", async () => {
		const { call, calls } = harness();
		const args = { serviceIds: ["svc1", "svc2"], targetNodeId: "node2" };
		const message = await call("migrate_services", args);
		expect(message.result?.isError).toBeFalsy();
		expect(calls).toEqual([{ body: args, method: "POST", path: "/migration" }]);
	});

	test("migrate_services refuses an empty batch without calling the API", async () => {
		const { call, calls } = harness();
		const message = await call("migrate_services", {
			serviceIds: [],
			targetNodeId: "node2",
		});
		expect(message.result?.isError).toBe(true);
		expect(calls).toEqual([]);
	});
});
