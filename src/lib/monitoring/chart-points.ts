interface TrafficPoint {
	at: Date;
	avgResponseMs: number | null;
	requests: number;
}

interface ResourcePoint {
	at: Date;
	cpuPercent: number | null;
	memUsedMb: number | null;
}

/** How many of a summary's buckets one drawn point covers: about a dozen points a chart, so it reads as a trend. */
const BUCKETS_PER_POINT = 4;

/** `rows` in runs of `size`, counted from the end; an oldest run that comes out short is dropped, since its sum would read as a dip. */
function runs<T>(rows: T[], size: number): T[][] {
	const lead = rows.length % size;
	const groups = rows.length < size && lead ? [rows] : [];
	for (let i = lead; i < rows.length; i += size) {
		groups.push(rows.slice(i, i + size));
	}
	return groups;
}

/** The average of the values that are there, null when none is. */
function average(values: (number | null)[]): number | null {
	const known = values.filter((value) => value !== null);
	return known.length
		? known.reduce((sum, value) => sum + value, 0) / known.length
		: null;
}

/** Traffic buckets summed into fewer points, response times weighted by their requests. */
export function mergeTraffic(
	rows: TrafficPoint[],
	size = BUCKETS_PER_POINT,
): TrafficPoint[] {
	return runs(rows, size).map((group) => {
		const timed = group.filter((row) => row.avgResponseMs !== null);
		const weight = timed.reduce((sum, row) => sum + row.requests, 0);
		return {
			at: group[0]?.at ?? new Date(0),
			avgResponseMs: weight
				? timed.reduce(
						(sum, row) => sum + (row.avgResponseMs ?? 0) * row.requests,
						0,
					) / weight
				: null,
			requests: group.reduce((sum, row) => sum + row.requests, 0),
		};
	});
}

/** CPU and memory buckets averaged into fewer points. */
export function mergeResources(
	rows: ResourcePoint[],
	size = BUCKETS_PER_POINT,
): ResourcePoint[] {
	return runs(rows, size).map((group) => ({
		at: group[0]?.at ?? new Date(0),
		cpuPercent: average(group.map((row) => row.cpuPercent)),
		memUsedMb: average(group.map((row) => row.memUsedMb)),
	}));
}
