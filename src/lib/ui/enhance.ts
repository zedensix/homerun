import type { SubmitFunction } from "$app/forms";
import { enhance } from "$app/forms";
import type { Attachment } from "svelte/attachments";

/**
 * SvelteKit's `enhance` as an attachment, `{@attach enhanced(submit)}` on a
 * `<form>`: progressively enhances its submission and removes the listener when
 * the attachment is torn down or re-run with a new submit function.
 */
export function enhanced(submit?: SubmitFunction): Attachment<HTMLFormElement> {
	return (form) => {
		const enhancement = enhance(form, submit);
		return () => enhancement.destroy();
	};
}
