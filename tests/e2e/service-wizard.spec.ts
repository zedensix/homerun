import { expect, test } from "./support/test";

/**
 * Depends on `onboarding.spec.ts` having already finished onboarding for
 * this suite's shared instance (see playwright.config.ts's own note on why
 * every spec file here shares one app/database), so signing in lands on the
 * dashboard and `/services/new` is reachable.
 *
 * The regression this guards: a submit button that disables itself from its
 * own `onclick` never submits, since Svelte flushes the DOM before the browser
 * runs the button's activation behavior. Nothing is deployed here, so this
 * needs no Docker socket.
 */
test.describe.serial("deploy form", () => {
	test.beforeEach(async ({ page }) => {
		await page.goto("/auth/sign-in");
		await page.locator("#email").fill("ada@example.com");
		await page.getByRole("button", { exact: true, name: "Continue" }).click();
		await page.locator("#password").fill("a-real-strong-password-123");
		await page.getByRole("button", { name: "Sign in" }).click();
		await expect(page).toHaveURL(/^http:\/\/127\.0\.0\.1:4310\/$/);
	});

	test("'Create without deploying' actually submits and lands on the new service", async ({
		page,
	}) => {
		await page.goto("/services/new");

		await page.locator("#name").fill("wizard-check");
		await page.locator("#image").fill("nginx");
		await page
			.getByRole("button", { name: /^Networking/ })
			.last()
			.click();
		await page.locator("#containerPort").fill("80");

		const create = page.getByRole("button", {
			name: "Create without deploying",
		});
		await expect(create).toBeEnabled();
		await create.click();

		await expect(page).toHaveURL(/\/services\/[0-9a-f-]{36}$/);
		await expect(
			page.getByRole("heading", { name: "wizard-check" }),
		).toBeVisible();
	});

	test("a missing port opens its row and leaves the button usable", async ({
		page,
	}) => {
		await page.goto("/services/new");

		await page.locator("#name").fill("form-invalid");
		await page.locator("#image").fill("nginx");
		await expect(page.locator("#containerPort")).toBeHidden();
		const create = page.getByRole("button", {
			name: "Create without deploying",
		});
		await create.click();

		await expect(page.locator("#containerPort")).toBeFocused();
		await expect(create).toBeEnabled();
		await expect(page).toHaveURL(/\/services\/new$/);
	});
});
