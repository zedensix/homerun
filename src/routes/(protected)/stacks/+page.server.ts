import { StackDTO } from "#lib/dto/stack-dto.js";
import { sortKeysOf, STACK_SORTS } from "#lib/list/sorts.js";
import { parseListQuery } from "#lib/server/list-query.js";
import { descendantIds, stackPath } from "#lib/service/stack-tree.js";

export const load = async ({ parent, url }) => {
	const { preferences } = await parent();

	const query = parseListQuery(
		url,
		{ sortKeys: sortKeysOf(STACK_SORTS) },
		preferences.perPage,
	);
	const [paged, all] = await Promise.all([
		StackDTO.listWithServiceCountsPaged(query, { topLevelOnly: true }),
		StackDTO.list(),
	]);
	const nodes = all.map((s) => ({
		id: s.id,
		name: s.name,
		parentId: s.parentId,
		slug: s.slug,
	}));

	return {
		allStacks: nodes,
		filtered: query.active,
		page: paged.page,
		perPage: paged.perPage,
		stacks: paged.items.map((r) => ({
			...r.stack.toJSON(),
			path: stackPath(r.stack.id, nodes),
			serviceCount: r.serviceCount,
			substackCount: descendantIds(r.stack.id, nodes).length,
		})),
		total: paged.total,
	};
};
