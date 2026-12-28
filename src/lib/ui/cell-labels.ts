/** Marks each body cell with its column's heading, or as the row's actions, which is what lets a phone show the row stacked. Follows rows added later. */
export function cellLabels(table: HTMLTableElement): () => void {
	const mark = () => {
		const headings = [
			...(table.tHead?.rows[table.tHead.rows.length - 1]?.cells ?? []),
		].map((heading) =>
			heading.querySelector(".sr-only")
				? null
				: (heading.textContent?.trim() ?? ""),
		);
		if (headings.length === 0) {
			return;
		}
		for (const body of table.tBodies) {
			for (const row of body.rows) {
				if (row.cells.length !== headings.length) {
					continue;
				}
				for (const [index, cell] of [...row.cells].entries()) {
					if (index === 0) {
						continue;
					}
					const heading = headings[index];
					cell.toggleAttribute("data-actions", !heading);
					cell.toggleAttribute(
						"data-empty",
						!cell.textContent?.trim() &&
							!cell.querySelector("svg, img, input, button, [data-slot]"),
					);
					if (heading) {
						cell.dataset.label = heading;
					}
				}
			}
		}
	};
	mark();
	const observer = new MutationObserver(mark);
	observer.observe(table, {
		characterData: true,
		childList: true,
		subtree: true,
	});
	return () => observer.disconnect();
}
