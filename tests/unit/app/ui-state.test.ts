import { describe, expect, test } from "bun:test";

import {
	deploymentState,
	jobState,
	revisionState,
	serviceState,
	serviceStateDetail,
} from "#lib/ui/state.js";

describe("serviceState", () => {
	test("lets the running revision's health refine a running service", () => {
		expect(serviceState("running").label).toBe("Running");
		expect(serviceState("running", "watching").label).toBe("Checking");
		expect(serviceState("running", "unhealthy").tone).toBe("bad");
	});

	test("ignores the health of a service that isn't running", () => {
		expect(serviceState("stopped", "healthy").label).toBe("Stopped");
	});
});

describe("serviceStateDetail", () => {
	test("explains the container status, then the health when it runs", () => {
		expect(serviceStateDetail("stopped", "healthy")).toStartWith("Stopped.");
		expect(serviceStateDetail("running")).toBe(
			"Up. Nothing checks its health.",
		);
		expect(serviceStateDetail("running", "healthy")).toBe(
			"Up and passing its health check.",
		);
	});

	test("ends with the health check's own reason", () => {
		expect(serviceStateDetail("running", "unhealthy", "HTTP 502")).toBe(
			"Up, but failing its health check. HTTP 502",
		);
	});
});

describe("jobState", () => {
	test("reads each status", () => {
		expect(jobState("succeeded")).toEqual({ label: "Done", tone: "ok" });
	});
});

describe("deploymentState", () => {
	test("tells the live deploy from the ones it replaced", () => {
		expect(deploymentState("running", true).label).toBe("Live");
		expect(deploymentState("running", false).label).toBe("Replaced");
	});

	test("reads a failure, a roll back and one still going out", () => {
		expect(deploymentState("failed", false).label).toBe("Failed");
		expect(deploymentState("running", true, "rolled_back").label).toBe(
			"Rolled back",
		);
		expect(deploymentState("pulling", false).label).toBe("Deploying");
	});
});

describe("revisionState", () => {
	test("keeps the running revision live when its redeploy failed", () => {
		expect(
			revisionState({ current: true, health: "healthy", status: "failed" })
				.label,
		).toBe("Live");
		expect(
			revisionState({ current: false, health: null, status: "failed" }).label,
		).toBe("Failed");
	});
});
