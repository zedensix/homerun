import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "../../..");
const manifest = await Bun.file(join(root, "package.json")).json();
const patches = Object.entries<string>(manifest.patchedDependencies);

describe("patchedDependencies", () => {
	test.each(patches)(
		"%s is the version installed, so its patch applies",
		async (key, patch) => {
			const at = key.lastIndexOf("@");
			const installed = await Bun.file(
				join(root, "node_modules", key.slice(0, at), "package.json"),
			).json();
			expect(installed.version).toBe(key.slice(at + 1));
			expect(existsSync(join(root, patch))).toBe(true);
		},
	);
});
