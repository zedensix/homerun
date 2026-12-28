export type EditField = "email" | "permissions" | "role";

export interface Person {
	email: string;
	id: string;
	lastSignInAt: Date | string | null;
	name: string;
	permissions?: unknown;
	role?: string | null;
}

export interface Invite {
	email: string;
	expiresAt: Date;
	id: string;
	role: string;
}
