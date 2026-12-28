/**
 * Minimal ANSI SGR (Select Graphic Rendition) parser for container log
 * lines : Docker doesn't strip color codes from a container's stdout, so a
 * raw log line often contains escape sequences like `\x1b[32mOK\x1b[0m`.
 * Rather than rendering that literally (garbled control characters) or
 * stripping it (losing the color the app itself chose), this splits one
 * line into styled segments the UI renders as `<span>`s : no `{@html}`
 * anywhere, so there's no injection surface even though the source is a
 * live container's own output.
 *
 * Covers the common subset actually seen in practice: reset, bold, dim,
 * italic, underline, the 8 standard + 8 bright foreground/background
 * colors, and default-color resets (39/49). 256-color and truecolor SGR
 * sequences (38;5;n / 38;2;r;g;b) are recognized and skipped over (their
 * text still renders, just without that color) rather than leaking into
 * the visible text : better an uncolored line than a `[38;5;208m` you
 * have to read past.
 */

// oxlint-disable-next-line no-control-regex -- matching the literal ESC control char is the whole point of an ANSI parser
const ANSI_SGR_RE = /\x1b\[([0-9;]*)m/g;

const FG_COLOR_CLASS: Record<number, string> = {
	30: "text-text",
	31: "text-red-700 dark:text-red-400",
	32: "text-green-700 dark:text-green-400",
	33: "text-yellow-700 dark:text-yellow-400",
	34: "text-blue-700 dark:text-blue-400",
	35: "text-fuchsia-700 dark:text-fuchsia-400",
	36: "text-cyan-700 dark:text-cyan-400",
	37: "text-text-muted",
	90: "text-text-subtle",
	91: "text-red-600 dark:text-red-300",
	92: "text-green-600 dark:text-green-300",
	93: "text-yellow-600 dark:text-yellow-300",
	94: "text-blue-600 dark:text-blue-300",
	95: "text-fuchsia-600 dark:text-fuchsia-300",
	96: "text-cyan-600 dark:text-cyan-300",
	97: "text-text",
};

const BG_COLOR_CLASS: Record<number, string> = {
	40: "bg-surface-3",
	41: "bg-red-200 dark:bg-red-900",
	42: "bg-green-200 dark:bg-green-900",
	43: "bg-yellow-200 dark:bg-yellow-900",
	44: "bg-blue-200 dark:bg-blue-900",
	45: "bg-fuchsia-200 dark:bg-fuchsia-900",
	46: "bg-cyan-200 dark:bg-cyan-900",
	47: "bg-surface-2",
	100: "bg-surface-3",
	101: "bg-red-300 dark:bg-red-700",
	102: "bg-green-300 dark:bg-green-700",
	103: "bg-yellow-300 dark:bg-yellow-700",
	104: "bg-blue-300 dark:bg-blue-700",
	105: "bg-fuchsia-300 dark:bg-fuchsia-700",
	106: "bg-cyan-300 dark:bg-cyan-700",
	107: "bg-surface-2",
};

export interface AnsiSegment {
	className: string;
	text: string;
}

interface SgrState {
	bg?: string;
	bold: boolean;
	dim: boolean;
	fg?: string;
	italic: boolean;
	underline: boolean;
}

/** Plain SGR attribute codes : each just mutates one or more flags on the running state. */
const SGR_ATTRIBUTE: Record<number, (state: SgrState) => void> = {
	0: (state) => {
		state.bold = false;
		state.dim = false;
		state.italic = false;
		state.underline = false;
		state.fg = undefined;
		state.bg = undefined;
	},
	1: (state) => {
		state.bold = true;
	},
	2: (state) => {
		state.dim = true;
	},
	3: (state) => {
		state.italic = true;
	},
	4: (state) => {
		state.underline = true;
	},
	22: (state) => {
		state.bold = false;
		state.dim = false;
	},
	23: (state) => {
		state.italic = false;
	},
	24: (state) => {
		state.underline = false;
	},
	39: (state) => {
		state.fg = undefined;
	},
	49: (state) => {
		state.bg = undefined;
	},
};

/**
 * How many trailing params an extended-color code (38/48) consumes, so they
 * don't get misread as separate SGR codes. The actual color isn't rendered
 * (see the module docstring), only skipped over.
 */
function extendedColorSpan(codes: number[], index: number): number {
	const mode = codes[index + 1];
	if (mode === 5) {
		return 2; // 38;5;n
	}
	if (mode === 2) {
		return 4; // 38;2;r;g;b
	}
	return 0;
}

/**
 * Applies a sequence of SGR codes to the running style state: attribute codes
 * toggle bold/dim/italic/underline or reset, basic colour codes set the
 * foreground or background, and extended 256/truecolour codes are skipped along
 * with their parameters.
 */
function applyCodes(state: SgrState, codes: number[]): void {
	let i = 0;
	while (i < codes.length) {
		const code = codes[i];
		const attribute = SGR_ATTRIBUTE[code];
		if (attribute) {
			attribute(state);
		} else if (code === 38 || code === 48) {
			i += extendedColorSpan(codes, i);
		} else if (code in FG_COLOR_CLASS) {
			state.fg = FG_COLOR_CLASS[code];
		} else if (code in BG_COLOR_CLASS) {
			state.bg = BG_COLOR_CLASS[code];
		}
		i += 1;
	}
}

/**
 * Converts the current SGR style state to the Tailwind classes a text span is
 * rendered with.
 */
function classForState(state: SgrState): string {
	const classes: string[] = [];
	if (state.fg) {
		classes.push(state.fg);
	}
	if (state.bg) {
		classes.push(state.bg);
	}
	if (state.bold) {
		classes.push("font-bold");
	}
	if (state.dim) {
		classes.push("opacity-60");
	}
	if (state.italic) {
		classes.push("italic");
	}
	if (state.underline) {
		classes.push("underline");
	}
	return classes.join(" ");
}

/** Drops every ANSI escape code from a string, for text that's stored or rendered as plain text rather than through `AnsiLine`. */
export function stripAnsi(text: string): string {
	return text.replace(ANSI_SGR_RE, "");
}

/** Splits one log line into styled segments, stripping the ANSI escape codes themselves out of the visible text. */
export function parseAnsiLine(line: string): AnsiSegment[] {
	if (!line.includes("\x1b[")) {
		return [{ className: "", text: line }];
	}

	const segments: AnsiSegment[] = [];
	const state: SgrState = {
		bold: false,
		dim: false,
		italic: false,
		underline: false,
	};
	let lastIndex = 0;

	ANSI_SGR_RE.lastIndex = 0;
	let match: RegExpExecArray | null = ANSI_SGR_RE.exec(line);
	while (match) {
		const text = line.slice(lastIndex, match.index);
		if (text) {
			segments.push({ className: classForState(state), text });
		}
		const codes = match[1].length > 0 ? match[1].split(";").map(Number) : [0];
		applyCodes(state, codes);
		lastIndex = ANSI_SGR_RE.lastIndex;
		match = ANSI_SGR_RE.exec(line);
	}

	const rest = line.slice(lastIndex);
	if (rest) {
		segments.push({ className: classForState(state), text: rest });
	}

	return segments.length > 0 ? segments : [{ className: "", text: "" }];
}
