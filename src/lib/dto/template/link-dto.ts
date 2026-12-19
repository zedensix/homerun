import { eq } from "drizzle-orm";

import { db } from "#lib/server/db/lib.js";
import {
	template,
	type TemplateLink,
	templateLink,
} from "#lib/server/db/schema.js";
import type { PublishedPort } from "#lib/service/published-ports.js";
import {
	runtimeOptionsFrom,
	type ServiceRuntimeOptions,
} from "#lib/service/runtime.js";

import { BaseDTO } from "../base-dto";

export interface NewTemplateLinkInput {
	alias: string;
	linkedTemplateId: string;
	templateId: string;
}

export interface TemplateLinkWithTemplate {
	link: TemplateLinkDTO;
	linkedTemplateContainerPort: number;
	linkedTemplateCpuLimit: string | null;
	linkedTemplateCategory: string | null;
	linkedTemplateEnvVars: Record<string, string>;
	linkedTemplateIcon: string | null;
	linkedTemplateImage: string;
	linkedTemplateMemoryLimitMb: number | null;
	linkedTemplateName: string;
	linkedTemplatePublishedPorts: PublishedPort[];
	linkedTemplateRestartPolicy: string;
	linkedTemplateRuntime: ServiceRuntimeOptions;
	linkedTemplateTag: string;
}

/**
 * Wraps the `template_link` table : a companion template deployed alongside a
 * primary one, addressable from its env vars as `{{alias}}`.
 */
export class TemplateLinkDTO extends BaseDTO<TemplateLink> {
	/**
	 * Every link on a primary template, with the linked template's image,
	 * resources, env vars and runtime options joined in for display and for deploying the
	 * companions.
	 */
	static async listForTemplate(
		templateId: string,
	): Promise<TemplateLinkWithTemplate[]> {
		const rows = await db
			.select({
				linkedTemplateCapAdd: template.capAdd,
				linkedTemplateCommand: template.command,
				linkedTemplateDevices: template.devices,
				linkedTemplateEntrypoint: template.entrypoint,
				linkedTemplateEnvFiles: template.envFiles,
				linkedTemplateLabels: template.labels,
				linkedTemplatePrivileged: template.privileged,
				linkedTemplateRunAsUser: template.runAsUser,
				linkedTemplateContainerPort: template.containerPort,
				linkedTemplateCpuLimit: template.cpuLimit,
				linkedTemplateCategory: template.category,
				linkedTemplateEnvVars: template.envVars,
				linkedTemplateIcon: template.icon,
				linkedTemplateImage: template.image,
				linkedTemplateMemoryLimitMb: template.memoryLimitMb,
				linkedTemplateName: template.name,
				linkedTemplatePublishedPorts: template.publishedPorts,
				linkedTemplateRestartPolicy: template.restartPolicy,
				linkedTemplateTag: template.tag,
				row: templateLink,
			})
			.from(templateLink)
			.innerJoin(template, eq(templateLink.linkedTemplateId, template.id))
			.where(eq(templateLink.templateId, templateId));
		return rows.map((r) => ({
			link: new TemplateLinkDTO(r.row),
			linkedTemplateContainerPort: r.linkedTemplateContainerPort,
			linkedTemplateCpuLimit: r.linkedTemplateCpuLimit,
			linkedTemplateCategory: r.linkedTemplateCategory,
			linkedTemplateEnvVars: r.linkedTemplateEnvVars ?? {},
			linkedTemplateIcon: r.linkedTemplateIcon,
			linkedTemplateImage: r.linkedTemplateImage,
			linkedTemplateMemoryLimitMb: r.linkedTemplateMemoryLimitMb,
			linkedTemplateName: r.linkedTemplateName,
			linkedTemplatePublishedPorts: r.linkedTemplatePublishedPorts,
			linkedTemplateRestartPolicy: r.linkedTemplateRestartPolicy,
			linkedTemplateRuntime: runtimeOptionsFrom({
				capAdd: r.linkedTemplateCapAdd,
				command: r.linkedTemplateCommand,
				devices: r.linkedTemplateDevices,
				entrypoint: r.linkedTemplateEntrypoint,
				envFiles: r.linkedTemplateEnvFiles,
				labels: r.linkedTemplateLabels,
				privileged: r.linkedTemplatePrivileged,
				runAsUser: r.linkedTemplateRunAsUser,
			}),
			linkedTemplateTag: r.linkedTemplateTag,
		}));
	}

	/**
	 * How many companion templates a template links to, used to keep links two
	 * levels deep.
	 */
	static async countForTemplate(templateId: string): Promise<number> {
		const rows = await db
			.select({ id: templateLink.id })
			.from(templateLink)
			.where(eq(templateLink.templateId, templateId));
		return rows.length;
	}

	/**
	 * Inserts a link from a primary template to a companion. Callers must reject
	 * linking to a template that has links of its own.
	 */
	static async create(input: NewTemplateLinkInput): Promise<TemplateLinkDTO> {
		const row: TemplateLink = {
			alias: input.alias,
			createdAt: new Date(),
			id: crypto.randomUUID(),
			linkedTemplateId: input.linkedTemplateId,
			templateId: input.templateId,
		};
		await db.insert(templateLink).values(row);
		return new TemplateLinkDTO(row);
	}

	/** Deletes this link row. */
	async remove(): Promise<void> {
		await db.delete(templateLink).where(eq(templateLink.id, this.row.id));
	}

	/** The link's id. */
	get id(): string {
		return this.row.id;
	}
	/** The name the primary template's env vars reference the companion by. */
	get alias(): string {
		return this.row.alias;
	}
	/** The id of the companion template. */
	get linkedTemplateId(): string {
		return this.row.linkedTemplateId;
	}
	/** The id of the primary template the link belongs to. */
	get templateId(): string {
		return this.row.templateId;
	}
}
