import process from "node:process";

import adapter from "@sveltejs/adapter-bun";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin, type ViteDevServer } from "vite";

import { isIngestPath } from "./src/lib/error-tracking/envelope.ts";

process.env.BUN_FEATURE_FLAG_EXPERIMENTAL_HTTP2_CLIENT = "1";

/**
 * Publishes the port the dev or preview server actually bound to as `PORT`, so
 * `$lib/config.ts` builds the login wall's default auth-check URL against it
 * instead of the production default of 3000. Runs before the first request,
 * which is when SvelteKit first loads the server modules.
 */
function listeningPortPlugin(): Plugin {
	const publish = (httpServer: ViteDevServer["httpServer"]) => {
		httpServer?.once("listening", () => {
			const address = httpServer.address();
			if (address && typeof address === "object") {
				process.env.PORT = String(address.port);
			}
		});
	};
	return {
		configurePreviewServer: (server) => publish(server.httpServer),
		configureServer: (server) => publish(server.httpServer),
		name: "homerun-listening-port",
	};
}

/**
 * Gives a Sentry ingest POST without a `Content-Type` one in dev, since
 * SvelteKit's Node request adapter drops a body without it and the Sentry Node
 * SDK sends none. The built app hands Bun's own request through untouched.
 */
function ingestContentTypePlugin(): Plugin {
	return {
		configureServer: (server) => {
			server.middlewares.use((req, _res, next) => {
				if (
					req.method === "POST" &&
					!req.headers["content-type"] &&
					isIngestPath((req.url ?? "").split("?")[0])
				) {
					req.headers["content-type"] = "application/x-sentry-envelope";
				}
				next();
			});
		},
		name: "homerun-ingest-content-type",
	};
}

export default defineConfig({
	plugins: [
		listeningPortPlugin(),
		ingestContentTypePlugin(),
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
			},
			adapter: adapter({
				buildOptions: { compile: true, sourcemap: "none" },
				serverOptions: { idleTimeout: 0 },
			}),
			csrf: { trustedOrigins: ["*"] },
			experimental: {
				remoteFunctions: true,
			},
			paths: { relative: false },
		}),
	],

	server: {
		// Traefik's forwardAuth middleware (see docker/labels.ts's
		// authRequired) calls this app from inside a container as
		// http://host.docker.internal:<port>/api/v1/auth-check : without
		// this, Vite dev mode's own Host-header guard rejects that request
		// before it reaches any route. Only relevant to `vite dev`; the
		// built app (`bun run start`) has no such restriction.
		allowedHosts: ["host.docker.internal"],
	},
	build: {
		target: "es2022",
		cssMinify: true,
		reportCompressedSize: false,
	},
	environments: {
		client: {
			build: {
				rollupOptions: {
					output: {
						manualChunks(id) {
							if (id.includes("node_modules/svelte")) {
								return "svelte";
							}
							if (id.includes("node_modules")) {
								return "vendor";
							}
						},
					},
				},
			},
		},
	},
});
