interface JsonSchema {
	anyOf?: JsonSchema[];
	const?: unknown;
	default?: unknown;
	description?: string;
	enum?: unknown[];
	example?: unknown;
	format?: string;
	items?: JsonSchema;
	properties?: Record<string, JsonSchema>;
	required?: string[];
	type?: string | string[];
}

type Content = Record<string, { schema: JsonSchema }>;

interface Operation {
	description?: string;
	operationId: string;
	parameters?: {
		description?: string;
		in: string;
		name: string;
		required?: boolean;
		schema?: JsonSchema;
	}[];
	requestBody?: { content?: Content };
	responses: Record<string, { content?: Content; description?: string }>;
	summary: string;
	tags?: string[];
}

export interface EndpointLink {
	id: string;
	method: string;
	path: string;
	title: string;
}

export interface EndpointGroup {
	endpoints: EndpointLink[];
	name: string;
}

export interface EndpointParameter {
	description: string;
	name: string;
	required: boolean;
}

export interface EndpointReference extends EndpointLink {
	description: string;
	parameters: EndpointParameter[];
	request: string;
	response: string;
	/** Where the endpoint is served, base path included. */
	servedPath: string;
	status: string;
}

export interface OpenApiDocument {
	paths: Record<string, Record<string, Operation>>;
	servers: { url: string }[];
}

const MAX_DEPTH = 5;
const FIRST_GROUPS = [
	"Services",
	"Stacks",
	"Backups",
	"Cron jobs",
	"DNS",
	"Users",
];
const FIRST_KEYS = ["id", "name", "slug"];

/** Compares two names so the ones listed in `first` lead, in that order, and the rest keep theirs. */
function rank(first: string[], name: string): number {
	const at = first.indexOf(name);
	return at === -1 ? first.length : at;
}

function linkOf(
	path: string,
	method: string,
	operation: Operation,
): EndpointLink {
	return {
		id: operation.operationId,
		method: method.toUpperCase(),
		path,
		title: operation.summary,
	};
}

/** Every endpoint of the document by tag: the most used tags first, the rest in alphabetical order. */
export function endpointGroups(document: OpenApiDocument): EndpointGroup[] {
	const groups = new Map<string, EndpointLink[]>();
	for (const [path, methods] of Object.entries(document.paths)) {
		for (const [method, operation] of Object.entries(methods)) {
			const tag = operation.tags?.[0] ?? "Other";
			groups.set(tag, [
				...(groups.get(tag) ?? []),
				linkOf(path, method, operation),
			]);
		}
	}
	return [...groups]
		.map(([name, endpoints]) => ({ endpoints, name }))
		.sort(
			(a, b) =>
				rank(FIRST_GROUPS, a.name) - rank(FIRST_GROUPS, b.name) ||
				a.name.localeCompare(b.name),
		);
}

function typeOf(schema: JsonSchema): string | undefined {
	return Array.isArray(schema.type)
		? schema.type.find((type) => type !== "null")
		: schema.type;
}

/** A made-up value of the schema's shape, its own example, default or first choice when it has one. */
export function sampleOf(schema: JsonSchema, depth = 0): unknown {
	const given = schema.example ?? schema.const ?? schema.default;
	if (given !== undefined) {
		return given;
	}
	if (schema.enum) {
		return schema.enum[0];
	}
	if (schema.anyOf) {
		const option =
			schema.anyOf.find((entry) => entry.type !== "null") ?? schema.anyOf[0];
		return sampleOf(option, depth);
	}
	switch (typeOf(schema)) {
		case "array":
			return schema.items && depth < MAX_DEPTH
				? [sampleOf(schema.items, depth + 1)]
				: [];
		case "boolean":
			return true;
		case "integer":
		case "number":
			return 1;
		case "object":
			return depth < MAX_DEPTH
				? Object.fromEntries(
						Object.entries(schema.properties ?? {})
							.sort(([a], [b]) => rank(FIRST_KEYS, a) - rank(FIRST_KEYS, b))
							.map(([key, value]) => [key, sampleOf(value, depth + 1)]),
					)
				: {};
		case "string":
			return schema.format === "date-time"
				? "2026-01-05T10:00:00.000Z"
				: "string";
		default:
			return null;
	}
}

function typeLabel(schema: JsonSchema): string {
	if (schema.enum) {
		return `One of ${schema.enum.map(String).join(", ")}`;
	}
	const type = typeOf(schema);
	return type ? `A${/^[aeiou]/.test(type) ? "n" : ""} ${type}` : "";
}

function bodyParameters(body: JsonSchema | undefined): EndpointParameter[] {
	return Object.entries(body?.properties ?? {}).map(([name, schema]) => ({
		description: schema.description ?? typeLabel(schema),
		name,
		required: body?.required?.includes(name) ?? false,
	}));
}

function bodySample(body: JsonSchema): unknown {
	const { properties, required } = body;
	const shown =
		properties && required?.length
			? {
					...body,
					properties: Object.fromEntries(
						Object.entries(properties).filter(([name]) =>
							required.includes(name),
						),
					),
				}
			: body;
	return sampleOf(shown);
}

function curlOf(
	method: string,
	url: string,
	contentType: string | undefined,
	body: JsonSchema | undefined,
): string {
	const lines = [
		`curl ${method === "GET" ? "" : `-X ${method} `}${url}`,
		`-H "x-api-key: $HOMERUN_KEY"`,
	];
	if (contentType) {
		lines.push(`-H "content-type: ${contentType}"`);
	}
	if (body && contentType === "application/json") {
		const json = JSON.stringify(bodySample(body), null, 2).replaceAll(
			"'",
			String.raw`'\''`,
		);
		lines.push(`-d '${json}'`);
	}
	return lines.join(" \\\n  ");
}

/** What the API docs page shows for one endpoint, null when `id` names none. */
export function endpointReference(
	document: OpenApiDocument,
	id: string,
): EndpointReference | null {
	const base = document.servers[0]?.url ?? "";
	for (const [path, methods] of Object.entries(document.paths)) {
		for (const [method, operation] of Object.entries(methods)) {
			if (operation.operationId !== id) {
				continue;
			}
			const link = linkOf(path, method, operation);
			const [requestType, request] =
				Object.entries(operation.requestBody?.content ?? {})[0] ?? [];
			const [status, answer] = Object.entries(operation.responses).find(
				([code]) => code.startsWith("2"),
			) ?? ["200", {}];
			const [responseType, response] =
				Object.entries(answer.content ?? {})[0] ?? [];
			return {
				...link,
				description: operation.description ?? "",
				parameters: [
					...(operation.parameters ?? []).map((parameter) => ({
						description:
							parameter.description ?? typeLabel(parameter.schema ?? {}),
						name: parameter.name,
						required: parameter.required ?? false,
					})),
					...bodyParameters(request?.schema),
				],
				request: curlOf(
					link.method,
					`${base}${path}`,
					requestType,
					request?.schema,
				),
				response:
					response && responseType === "application/json"
						? JSON.stringify(sampleOf(response.schema), null, 2)
						: (answer.description ?? ""),
				servedPath: `${URL.canParse(base) ? new URL(base).pathname : base}${path}`,
				status,
			};
		}
	}
	return null;
}
