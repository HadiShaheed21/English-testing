import { expect, test } from "@playwright/test";

test("current homepage renders without browser errors and API routes respond", async ({
  page,
  request,
}) => {
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("requestfailed", (request) =>
    failedRequests.push(
      `${request.method()} ${request.url()}: ${request.failure()?.errorText}`,
    ),
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /How Good Is Your Spoken English/ }),
  ).toBeVisible();
  await expect(page.locator('img[src*="ajay-sir"]')).toBeVisible();
  await page.getByRole("button", { name: "Start Free Assessment" }).click();
  await page.getByRole("button", { name: "Meet Ajay Sir" }).click();
  await page.getByRole("button", { name: "Start Assessment" }).click();
  await expect(page.getByText("Question 1 of 10")).toBeVisible();
  await expect(page.getByText("അവന്റെ പേര് എന്താണ്?")).toBeVisible();
  for (const [route, payload] of [
    ["conversation", {}],
    ["evaluate", {}],
    ["general-evaluate", {}],
  ] as const) {
    const response = await request.post(`/api/${route}`, { data: payload });
    expect(response.status(), `/api/${route}`).toBe(400);
  }
  const transcribe = await request.post("/api/transcribe", { multipart: {} });
  expect(transcribe.status()).toBe(400);
  expect(pageErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
});
