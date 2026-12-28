import { serviceDomain } from "#lib/config.js";
import { DeploymentDTO } from "#lib/dto/deployment-dto.js";
import { ServiceDependencyDTO } from "#lib/dto/service/dependency-dto.js";
import { ServiceDTO } from "#lib/dto/service/dto.js";
import { StackDTO } from "#lib/dto/stack-dto.js";
import { primaryHostname } from "#lib/service/domains.js";
import {
	dependencyMap,
	linkKeys,
	mergeDependencies,
	toGraphService,
	toPreviewRow,
} from "#lib/service/graph.js";
import { descendantIds } from "#lib/service/stack-tree.js";

export const load = async ({ params, parent, url }) => {
	await parent();
	const [everything, stacks, recorded] = await Promise.all([
		ServiceDTO.list(),
		StackDTO.list(),
		ServiceDependencyDTO.map(),
	]);
	const stackNodes = stacks.map((s) => ({
		icon: s.icon,
		id: s.id,
		name: s.name,
		parentId: s.parentId,
		slug: s.slug,
	}));
	const services = everything.filter((svc) => !svc.toJSON().previewParentId);
	const previews = everything.filter((svc) => svc.toJSON().previewParentId);
	const inTree = new Set([
		params.stackId,
		...descendantIds(params.stackId, stackNodes),
	]);
	const deps = mergeDependencies(
		dependencyMap(
			services.map((svc) => ({
				envVars: svc.envVars,
				id: svc.id,
				slug: svc.slug,
			})),
		),
		recorded,
	);
	const members = services.filter(
		(svc) => svc.stackId && inTree.has(svc.stackId),
	);
	const referenced = new Set(members.flatMap((svc) => deps.get(svc.id) ?? []));
	const graphServices = services
		.filter((svc) => members.includes(svc) || referenced.has(svc.id))
		.map((svc) => {
			const row = svc.toJSON();
			return {
				...toGraphService(row),
				containerPort: row.containerPort,
				deployed: Boolean(row.containerId ?? row.swarmServiceId),
				domain: primaryHostname(
					row,
					stacks.find((stack) => stack.id === row.stackId)?.slug,
					serviceDomain(),
				),
			};
		});
	const lastDeploy = await DeploymentDTO.lastDeployedAt(
		members.map((svc) => svc.id),
	);

	return {
		allServices: services.map((svc) => ({
			id: svc.id,
			image: svc.image,
			name: svc.name,
			stackId: svc.stackId,
		})),
		graph: {
			previews: previews
				.map((svc) => toPreviewRow(svc.toJSON()))
				.filter((row) => graphServices.some((svc) => svc.id === row.parentId)),
			deps: Object.fromEntries(
				graphServices.map((svc) => [svc.id, deps.get(svc.id) ?? []]),
			),
			links: Object.fromEntries(
				graphServices.map((svc) => {
					const row = services.find((candidate) => candidate.id === svc.id);
					return [
						svc.id,
						(deps.get(svc.id) ?? []).flatMap((targetId) => {
							const target = services.find(
								(candidate) => candidate.id === targetId,
							);
							return target
								? [
										{
											id: target.id,
											keys: linkKeys(row?.envVars ?? null, target.slug),
											name: target.name,
										},
									]
								: [];
						}),
					];
				}),
			),
			services: graphServices,
			stacks: stackNodes.filter((s) => inTree.has(s.id)),
		},
		lastDeploy: Object.fromEntries(lastDeploy),
		stacks: stackNodes,
		view: url.searchParams.get("view") === "diagram" ? "diagram" : "list",
	};
};
