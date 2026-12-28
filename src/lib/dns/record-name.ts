/** A record name as shown under its domain: `@` for the domain itself, else the part before it. */
export function shortRecordName(name: string, domain: string): string {
	if (name === domain) {
		return "@";
	}
	return name.endsWith(`.${domain}`)
		? name.slice(0, -(domain.length + 1))
		: name;
}
