/**
 * The Tailwind class strings every form page in this app redefines
 * identically (services/new, service settings, stack/storage/remote-host
 * create forms, etc.) : one shared source instead of copy-pasted literals
 * that'd drift out of sync. Import and use directly as a class string
 * (`class={inputClass}`), not a component : most of these pages predate
 * this file and use a plain `<input>`/`<label>` styled this way rather
 * than a wrapper component, so this keeps the existing markup shape
 * intact while still deduplicating the one thing that was actually
 * copy-pasted everywhere.
 */
export const inputClass =
	"w-full rounded-md border border-border-light bg-bg px-3 py-2 text-text placeholder:text-text-subtle outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export const labelClass = "mb-1.5 block font-semibold text-text";

export const errorClass = "mt-1.5 text-xs text-bad";
