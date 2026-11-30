import { type ListQuery, parseListQuery } from "#lib/server/list-query.js";

const API_DEFAULT_PER_PAGE = 100;

/**
 * Parses a REST API list request's paging, search and `filterKeys` params,
 * defaulting to 100 items a page instead of the dashboard's per-account default.
 */
export function parseApiListQuery(
	url: URL,
	filterKeys: string[] = [],
): ListQuery {
	return parseListQuery(url, { filterKeys, perPage: API_DEFAULT_PER_PAGE });
}

/**
 * Responds with one page of items as a bare JSON array, carrying the paging
 * metadata in `x-page`, `x-per-page` and `x-total-count` headers.
 */
export function jsonPage<T>(
	items: T[],
	meta: { page: number; perPage: number; total: number },
): Response {
	return Response.json(items, {
		headers: {
			"x-page": String(meta.page),
			"x-per-page": String(meta.perPage),
			"x-total-count": String(meta.total),
		},
	});
}
