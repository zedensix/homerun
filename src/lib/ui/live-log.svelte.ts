import { appendCapped } from "#lib/ui/log-buffer.js";

export interface LiveLine {
	id: number;
	text: string;
	/** When the container wrote it, ISO 8601, null when the line carried no time. */
	time: string | null;
}

const STAMP = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z) ?/;

/** A container's output as it writes it, read from a plain-text stream. */
export class LiveLog {
	connected = $state(false);
	error = $state<string | null>(null);
	lines = $state.raw<LiveLine[]>([]);
	#abort: AbortController | null = null;
	#nextId = 0;

	/** Opens `url` and collects its lines until `close`, setting `error` when it can't be read or breaks. */
	async open(url: string): Promise<void> {
		this.close();
		const abort = new AbortController();
		this.#abort = abort;
		this.lines = [];
		this.error = null;
		try {
			const res = await fetch(url, { signal: abort.signal });
			if (!(res.ok && res.body)) {
				throw new Error((await res.text()).trim());
			}
			this.connected = true;
			await this.#read(res.body);
		} catch (error) {
			if (!abort.signal.aborted) {
				this.error =
					(error instanceof Error && error.message) || "The stream broke.";
			}
		} finally {
			if (this.#abort === abort) {
				this.connected = false;
			}
		}
	}

	/** Stops reading, keeping the lines collected so far. */
	close(): void {
		this.#abort?.abort();
		this.#abort = null;
		this.connected = false;
	}

	/** Reads complete lines off the stream, holding a partial last one until the rest arrives. */
	async #read(body: ReadableStream<Uint8Array>): Promise<void> {
		const reader = body.getReader();
		const decoder = new TextDecoder();
		let buffer = "";
		for (;;) {
			// oxlint-disable-next-line no-await-in-loop -- stream reads are inherently sequential
			const { done, value } = await reader.read();
			if (done) {
				return;
			}
			buffer += decoder.decode(value, { stream: true });
			const parts = buffer.split("\n");
			buffer = parts.pop() ?? "";
			if (parts.length > 0) {
				this.lines = appendCapped(
					this.lines,
					parts.map((part) => this.#line(part)),
				);
			}
		}
	}

	/** One raw line with its leading timestamp taken off. */
	#line(raw: string): LiveLine {
		const time = STAMP.exec(raw)?.[1] ?? null;
		this.#nextId += 1;
		return { id: this.#nextId, text: raw.replace(STAMP, ""), time };
	}
}
