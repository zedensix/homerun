import { resolve } from "$app/paths";
import { fail, redirect } from "@sveltejs/kit";

import { can } from "#lib/auth/permissions.js";
import { StackDTO } from "#lib/dto/stack-dto.js";
import { TemplateDTO } from "#lib/dto/template/dto.js";
import { BASE_SORTS, sortKeysOf } from "#lib/list/sorts.js";
import { parseListQuery } from "#lib/server/list-query.js";
import { redirectToSignIn } from "#lib/server/sign-in-redirect.js";
import { quickDeployFromTemplate } from "#lib/services/template-links.js";

export const load = async ({ parent, url }) => {
	const { preferences } = await parent();

	const builtinQuery = parseListQuery(
		url,
		{
			filterKeys: ["category"],
			pageParam: "bpage",
			sortKeys: sortKeysOf(BASE_SORTS),
		},
		preferences.perPage,
	);
	const customQuery = parseListQuery(
		url,
		{
			filterKeys: ["category"],
			pageParam: "cpage",
			sortKeys: sortKeysOf(BASE_SORTS),
		},
		preferences.perPage,
	);

	const rawStackId = url.searchParams.get("stackId");
	const [builtins, custom, categories, stack] = await Promise.all([
		TemplateDTO.listPaged("builtin", builtinQuery),
		TemplateDTO.listPaged("custom", customQuery),
		TemplateDTO.categoryCounts(builtinQuery.q),
		rawStackId ? StackDTO.get(rawStackId) : null,
	]);

	return {
		builtins: builtins.items.map((t) => t.toJSON()),
		filtered: builtinQuery.active,
		builtinsPage: builtins.page,
		builtinsPerPage: builtins.perPage,
		builtinsTotal: builtins.total,
		categories,
		custom: custom.items.map((t) => t.toJSON()),
		customPage: custom.page,
		customPerPage: custom.perPage,
		customTotal: custom.total,
		stack: stack?.toJSON() ?? null,
	};
};

export const actions = {
	quickDeploy: async ({ request, locals }) => {
		if (!locals.user) {
			redirectToSignIn();
		}

		const formData = await request.formData();
		const templateId = formData.get("templateId") as string | null;
		const rawStackId = formData.get("stackId") as string | null;
		if (!templateId) {
			return fail(400, { error: "Missing template." });
		}

		const stackId =
			rawStackId && (await StackDTO.get(rawStackId)) ? rawStackId : null;
		const result = await quickDeployFromTemplate(templateId, {
			hostAccess: can(locals.permissions, "system", "write"),
			stackId,
			userId: locals.user.id,
		});

		if (!result.ok) {
			return fail(result.status, { error: result.error });
		}

		redirect(
			303,
			result.stackId
				? `${resolve("stacks")}/${result.stackId}`
				: `${resolve("services")}/${result.serviceId}`,
		);
	},
};
