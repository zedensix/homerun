import { describe, expect, test } from "bun:test";

import {
	acceptsEmailSignIn,
	accountProviderIdFor,
	EMAIL_OTP_METHOD,
	emailMatchesPattern,
	emailOnlyStep,
	isOauthMethod,
	MAGIC_LINK_METHOD,
	methodForAccountProviderId,
	OAUTH_PRESETS,
	oauthMethod,
	oauthProviderName,
	PASSWORD_METHOD,
	signInMethodAvailable,
} from "../../../src/lib/auth/providers";

describe("emailed sign-in methods", () => {
	const email = { emailOtp: true, magicLink: false };
	const available = { email, oauthProviders: new Set(["keycloak"]) };

	test("a method is available only while the instance offers it", () => {
		expect(signInMethodAvailable(PASSWORD_METHOD, available)).toBe(true);
		expect(signInMethodAvailable(EMAIL_OTP_METHOD, available)).toBe(true);
		expect(signInMethodAvailable(MAGIC_LINK_METHOD, available)).toBe(false);
		expect(signInMethodAvailable(oauthMethod("keycloak"), available)).toBe(
			true,
		);
		expect(signInMethodAvailable(oauthMethod("gone"), available)).toBe(false);
		expect(signInMethodAvailable("typo", available)).toBe(false);
	});

	test("a wall accepts email sign-in only for an allowed, available method", () => {
		expect(acceptsEmailSignIn([EMAIL_OTP_METHOD], email)).toBe(true);
		expect(acceptsEmailSignIn([MAGIC_LINK_METHOD], email)).toBe(false);
		expect(
			acceptsEmailSignIn([MAGIC_LINK_METHOD], {
				emailOtp: false,
				magicLink: true,
			}),
		).toBe(true);
		expect(acceptsEmailSignIn([PASSWORD_METHOD], email)).toBe(false);
	});
});

describe("emailOnlyStep", () => {
	const both = { emailOtp: true, magicLink: true };
	const codes = { emailOtp: true, magicLink: false };
	const links = { emailOtp: false, magicLink: true };
	const none = { emailOtp: false, magicLink: false };

	test("codes alone are sent straight away", () => {
		expect(emailOnlyStep(codes, false)).toBe("code");
		expect(emailOnlyStep(codes, true)).toBe("code");
	});

	test("with links on, the visitor chooses instead of getting an auto-sent code", () => {
		expect(emailOnlyStep(both, false)).toBe("choose");
		expect(emailOnlyStep(links, false)).toBe("choose");
	});

	test("Sign in with Homerun hides links, so codes are sent or nothing is left", () => {
		expect(emailOnlyStep(both, true)).toBe("code");
		expect(emailOnlyStep(links, true)).toBe("password");
		expect(emailOnlyStep(none, false)).toBe("password");
	});
});

describe("method encoding", () => {
	test("round-trips an oauth provider name", () => {
		const method = oauthMethod("keycloak");
		expect(method).toBe("oauth:keycloak");
		expect(isOauthMethod(method)).toBe(true);
		expect(oauthProviderName(method)).toBe("keycloak");
	});

	test("the password method is not an oauth method", () => {
		expect(isOauthMethod(PASSWORD_METHOD)).toBe(false);
		expect(oauthProviderName(PASSWORD_METHOD)).toBeNull();
	});

	test("a provider name containing a colon survives the round trip", () => {
		expect(oauthProviderName(oauthMethod("a:b"))).toBe("a:b");
	});

	test("maps to and from better-auth's account.providerId", () => {
		expect(accountProviderIdFor(PASSWORD_METHOD)).toBe("credential");
		expect(accountProviderIdFor(oauthMethod("authelia"))).toBe("authelia");
		expect(methodForAccountProviderId("credential")).toBe(PASSWORD_METHOD);
		expect(methodForAccountProviderId("authelia")).toBe("oauth:authelia");
	});
});

describe("email patterns", () => {
	test("matches an exact address regardless of case and padding", () => {
		expect(emailMatchesPattern("Ada@Example.com", " ada@example.com ")).toBe(
			true,
		);
	});

	test("matches a domain wildcard but not a different domain", () => {
		expect(emailMatchesPattern("ada@example.com", "*@example.com")).toBe(true);
		expect(emailMatchesPattern("ada@other.com", "*@example.com")).toBe(false);
	});

	test("a wildcard doesn't match a lookalike suffix domain", () => {
		expect(emailMatchesPattern("ada@notexample.com", "*@example.com")).toBe(
			false,
		);
	});

	test("empty input never matches", () => {
		expect(emailMatchesPattern("", "*@example.com")).toBe(false);
		expect(emailMatchesPattern("ada@example.com", "")).toBe(false);
	});
});

describe("presets", () => {
	test("every preset has a unique id and a discovery template", () => {
		const ids = OAUTH_PRESETS.map((p) => p.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const preset of OAUTH_PRESETS) {
			expect(preset.template).toContain("/.well-known/openid-configuration");
			expect(preset.scopes).toContain("openid");
		}
	});

	test("covers every provider the feature promised", () => {
		const ids = OAUTH_PRESETS.map((p) => p.id).sort((a, b) =>
			a.localeCompare(b),
		);
		expect(ids).toEqual([
			"authelia",
			"authentik",
			"google",
			"kanidm",
			"keycloak",
			"logto",
			"pocket-id",
			"zitadel",
		]);
	});
});
