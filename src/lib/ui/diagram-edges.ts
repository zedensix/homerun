export interface Box {
	bottom: number;
	left: number;
	right: number;
	top: number;
}

type Side = "bottom" | "left" | "right" | "top";

const DIRECTION: Record<Side, [number, number]> = {
	bottom: [0, 1],
	left: [-1, 0],
	right: [1, 0],
	top: [0, -1],
};

/** The sides an edge from `a` to `b` leaves and enters through: left to right where they stand side by side, the facing ones otherwise. */
function sides(a: Box, b: Box): [Side, Side] {
	if (b.left >= a.right) {
		return ["right", "left"];
	}
	if (b.right <= a.left) {
		return ["left", "right"];
	}
	return b.top >= a.bottom ? ["bottom", "top"] : ["top", "bottom"];
}

/** The middle of one side of `box`. */
function middle(box: Box, side: Side): [number, number] {
	return side === "top" || side === "bottom"
		? [(box.left + box.right) / 2, box[side]]
		: [box[side], (box.top + box.bottom) / 2];
}

/**
 * SVG paths for the arrows of a diagram: each edge leaves `from` and enters
 * `to` through the middle of their facing sides, so a service's arrows fan
 * out from one point. Edges whose ends have no box are dropped.
 */
export function edgePaths(
	edges: { from: string; to: string }[],
	boxes: Map<string, Box>,
): { d: string; from: string; key: string; to: string }[] {
	return edges.flatMap(({ from, to }) => {
		const a = boxes.get(from);
		const b = boxes.get(to);
		if (!(a && b)) {
			return [];
		}
		const [leave, enter] = sides(a, b);
		const [x1, y1] = middle(a, leave);
		const [x2, y2] = middle(b, enter);
		const [dx1, dy1] = DIRECTION[leave];
		const [dx2, dy2] = DIRECTION[enter];
		const bend = Math.max(
			Math.abs(leave === "left" || leave === "right" ? x2 - x1 : y2 - y1) / 2,
			24,
		);
		return [
			{
				d: `M ${x1} ${y1} C ${x1 + dx1 * bend} ${y1 + dy1 * bend}, ${x2 + dx2 * bend} ${y2 + dy2 * bend}, ${x2} ${y2}`,
				from,
				key: `${from}>${to}`,
				to,
			},
		];
	});
}
