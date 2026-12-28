import { describe, expect, test } from "bun:test";

import {
	endpointGroups,
	endpointReference,
	type OpenApiDocument,
} from "../../../src/lib/openapi/reference";
import { latestTag } from "../../../src/lib/registry/ref";

const DOCUMENT = {
	paths: {
		"/services": {
			get: {
				operationId: "get_services",
				responses: {
					"200": {
						content: {
							"application/json": {
								schema: {
									items: {
										properties: {
											id: { type: "string" },
											running: { type: "boolean" },
										},
										type: "object",
									},
									type: "array",
								},
							},
						},
						description: "The services",
					},
				},
				summary: "List services",
				tags: ["Services"],
			},
			post: {
				operationId: "create_service",
				requestBody: {
					content: {
						"application/json": {
							schema: {
								properties: {
									kind: { enum: ["image", "git"] },
									name: { type: "string" },
									note: { type: "string" },
									owner: { anyOf: [{ type: "null" }, { type: "integer" }] },
								},
								required: ["name", "kind", "owner"],
								type: "object",
							},
						},
					},
				},
				responses: { "204": { description: "Created" } },
				summary: "Create a service",
			},
		},
	},
	servers: [{ url: "https://homerun.example.com/api/v1" }],
} as unknown as OpenApiDocument;

describe("endpointReference", () => {
	test("answers null for an endpoint the document doesn't have", () => {
		expect(endpointReference(DOCUMENT, "nope")).toBeNull();
	});

	test("builds the request and a sample response", () => {
		const reference = endpointReference(DOCUMENT, "get_services");
		expect(reference?.request).toContain(
			"curl https://homerun.example.com/api/v1/services",
		);
		expect(reference?.servedPath).toBe("/api/v1/services");
		expect(reference?.status).toBe("200");
		expect(Array.isArray(JSON.parse(reference?.response ?? ""))).toBe(true);
	});

	test("sends only what a body requires, and says what each field takes", () => {
		const reference = endpointReference(DOCUMENT, "create_service");
		expect(reference?.request).toContain("-X POST");
		expect(reference?.request).toContain('"kind": "image"');
		expect(reference?.request).toContain('"owner": 1');
		expect(reference?.request).not.toContain("note");
		expect(reference?.response).toBe("Created");
		expect(reference?.parameters).toContainEqual({
			description: "One of image, git",
			name: "kind",
			required: true,
		});
	});

	test("lists every endpoint once in its group", () => {
		expect(endpointGroups(DOCUMENT).map((group) => group.name)).toEqual([
			"Services",
			"Other",
		]);
	});
});

describe("latestTag", () => {
	test("orders versions by number and prefers one over latest", () => {
		expect(latestTag(["1.9.0", "latest", "1.10.0"])).toBe("1.10.0");
	});

	test("falls back to the only tag there is", () => {
		expect(latestTag(["latest"])).toBe("latest");
		expect(latestTag([])).toBeNull();
	});
});
