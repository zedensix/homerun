import { z } from "zod";

/** A date as every response carries it: an ISO 8601 string. */
export const isoTimestamp = z.string().meta({
	description: "ISO 8601 timestamp",
	example: "2026-08-20T12:00:00.000Z",
});
