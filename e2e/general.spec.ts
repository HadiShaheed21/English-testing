import { test, expect } from "@playwright/test";
import { generalQuestions } from "../lib/assessment/general-english";
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    class Recorder extends EventTarget {
      state = "inactive";
      mimeType = "audio/webm";
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        (this as any).ondataavailable?.({
          data: new Blob(["x"], { type: "audio/webm" }),
        });
        (this as any).onstop?.(new Event("stop"));
      }
    }
    Object.defineProperty(window, "MediaRecorder", { value: Recorder });
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: async () => new MediaStream() },
    });
    speechSynthesis.getVoices = () => [];
    speechSynthesis.speak = (u: any) =>
      queueMicrotask(() => {
        u.onstart?.();
        u.onend?.();
      });
  });
  let next = 0;
  await page.route("**/api/transcribe", (route) =>
    route.fulfill({
      json: { transcript: generalQuestions[next++].accepted[0] },
    }),
  );
});
test("ten questions generate an exact local score and report", async ({
  page,
}) => {
  await page.goto("/");
  await page.screenshot({ path: "test-results/general-home.png" });
  await page.getByRole("button", { name: "Start Free Assessment" }).click();
  await page.screenshot({ path: "test-results/general-preparation.png" });
  await page.getByRole("button", { name: "Check microphone" }).click();
  await expect(page.getByText("Microphone ready · Check again")).toBeVisible();
  await page.getByRole("button", { name: "Meet Ajay Sir" }).click();
  await page.screenshot({ path: "test-results/general-introduction.png" });
  await page.getByRole("button", { name: "Start Assessment" }).click();
  await expect(
    page.getByRole("button", { name: "Finish Assessment" }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/general-first-question.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("button", { name: "Start recording" }),
  ).toBeInViewport();
  await page.screenshot({ path: "test-results/general-mobile-assessment.png" });
  await page.setViewportSize({ width: 1280, height: 720 });
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`Question ${i + 1} of 10`)).toBeVisible();
    await expect(page.getByText(generalQuestions[i].malayalam)).toBeVisible();
    if (i === 2)
      await page.screenshot({
        path: "test-results/general-question-three.png",
      });
    await page.getByRole("button", { name: "Start recording" }).click();
    if (i === 0)
      await page.screenshot({
        path: "test-results/general-active-recording.png",
      });
    await page.getByRole("button", { name: "Stop recording" }).click();
    await page.getByRole("button", { name: "Use answer" }).click();
  }
  await expect(page.getByText("100/100")).toBeVisible();
  await expect(page.getByText("10 attempted · 0 skipped")).toBeVisible();
  await page.screenshot({
    path: "test-results/general-report.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/general-mobile-report.png",
    fullPage: true,
  });
});
test("back confirmation preserves progress until leaving", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start Free Assessment" }).click();
  await page.getByRole("button", { name: "Meet Ajay Sir" }).click();
  await page.getByRole("button", { name: "Start Assessment" }).click();
  await page.getByRole("button", { name: "Back" }).click();
  await page.screenshot({ path: "test-results/general-back-confirmation.png" });
  await expect(
    page.getByRole("dialog", { name: "Do you want to leave this assessment?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue Assessment" }).click();
  await expect(page.getByText("Question 1 of 10")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Leave Assessment" }).click();
  await expect(
    page.getByRole("heading", { name: "Choose how to answer" }),
  ).toBeVisible();
});
test("typed answers complete the same ten-question assessment without microphone access", async ({
  page,
}) => {
  let transcriptionCalls = 0;
  await page.addInitScript(() => {
    (window as any).__microphoneCalls = 0;
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async () => {
          (window as any).__microphoneCalls++;
          throw Error("Microphone should not be requested");
        },
      },
    });
  });
  await page.route("**/api/transcribe", (route) => {
    transcriptionCalls++;
    return route.abort();
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Start Free Assessment" }).click();
  await page.getByRole("radio", { name: "Type answers" }).check();
  await expect(
    page.getByRole("button", { name: "Check microphone" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Meet Ajay Sir" }).click();
  await page.getByRole("button", { name: "Start Assessment" }).click();
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`Question ${i + 1} of 10`)).toBeVisible();
    await page
      .getByRole("textbox", { name: "Your English answer" })
      .fill(generalQuestions[i].accepted[0]);
    await page.getByRole("button", { name: "Submit answer" }).click();
  }
  await expect(page.getByText("100/100")).toBeVisible();
  await expect(
    page.getByText(
      "Based on your typed English translations. Speaking and pronunciation were not assessed.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Your skill scores" }),
  ).toBeVisible();
  await expect(page.getByText("Grammar", { exact: true })).toBeVisible();
  await expect(page.getByText("Seven-day practice plan")).toBeVisible();
  expect(await page.evaluate(() => (window as any).__microphoneCalls)).toBe(0);
  expect(transcriptionCalls).toBe(0);
});
test("transcription failure has a working recording retry", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/transcribe", (route) =>
    route.fulfill(
      ++calls === 1
        ? { status: 503, json: { error: "Transcription unavailable" } }
        : { json: { transcript: generalQuestions[0].accepted[0] } },
    ),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Start Free Assessment" }).click();
  await page.getByRole("button", { name: "Meet Ajay Sir" }).click();
  await page.getByRole("button", { name: "Start Assessment" }).click();
  await page.getByRole("button", { name: "Start recording" }).click();
  await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(page.getByText("Transcription unavailable")).toBeVisible();
  await page.getByRole("button", { name: "Retry Recording" }).click();
  await page.getByRole("button", { name: "Stop recording" }).click();
  await page.getByRole("button", { name: "Use answer" }).click();
  await expect(page.getByText("Question 2 of 10")).toBeVisible();
  expect(calls).toBe(2);
});
test("hands-free mode advances through ten spoken answers", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const Base = (window as any).MediaRecorder;
    (window as any).MediaRecorder = class extends Base {
      start() {
        super.start();
        queueMicrotask(() => this.stop());
      }
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Start Free Assessment" }).click();
  await page.getByText("Hands-free mode").click();
  await page.getByRole("button", { name: "Meet Ajay Sir" }).click();
  await page.getByRole("button", { name: "Start Assessment" }).click();
  await expect(page.getByText("100/100")).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("10 attempted · 0 skipped")).toBeVisible();
});
test("Ajay Sir asks the English prompt and Malayalam question before listening", async ({
  page,
}) => {
  await page.addInitScript(() => {
    (window as any).__spoken = [];
    speechSynthesis.speak = (utterance: SpeechSynthesisUtterance) => {
      (window as any).__spoken.push(utterance);
      queueMicrotask(() =>
        utterance.onstart?.(new Event("start") as SpeechSynthesisEvent),
      );
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Start Free Assessment" }).click();
  await page.getByText("Hands-free mode").click();
  await page.getByRole("button", { name: "Meet Ajay Sir" }).click();
  await page.getByRole("button", { name: "Start Assessment" }).click();
  await expect
    .poll(() => page.evaluate(() => (window as any).__spoken.length))
    .toBe(1);
  expect(await page.evaluate(() => (window as any).__spoken[0].text)).toBe(
    generalQuestions[0].prompt,
  );
  await expect(
    page.getByRole("button", { name: "Start recording" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Stop recording" }),
  ).toHaveCount(0);
  await page.evaluate(() =>
    (window as any).__spoken[0].onend?.(new Event("end")),
  );
  await expect
    .poll(() => page.evaluate(() => (window as any).__spoken.length))
    .toBe(2);
  expect(await page.evaluate(() => (window as any).__spoken[1].text)).toBe(
    generalQuestions[0].malayalam,
  );
  await expect(
    page.getByRole("button", { name: "Stop recording" }),
  ).toHaveCount(0);
  await page.evaluate(() =>
    (window as any).__spoken[1].onend?.(new Event("end")),
  );
  await expect(
    page.getByRole("button", { name: "Stop recording" }),
  ).toBeVisible();
});
test("failed report can be retried without losing ten answers", async ({
  page,
}) => {
  let requests = 0;
  await page.route("**/api/general-evaluate", (route) => {
    requests++;
    if (requests === 1)
      return route.fulfill({
        status: 503,
        json: { error: "Report service unavailable. Your answers are saved." },
      });
    return route.continue();
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Start Free Assessment" }).click();
  await page.getByRole("button", { name: "Meet Ajay Sir" }).click();
  await page.getByRole("button", { name: "Start Assessment" }).click();
  for (let i = 0; i < 10; i++) {
    await page.getByRole("button", { name: "Start recording" }).click();
    await page.getByRole("button", { name: "Stop recording" }).click();
    await page.getByRole("button", { name: "Use answer" }).click();
  }
  await expect(
    page.getByText("Report service unavailable. Your answers are saved."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Retry Report" }).click();
  await expect(page.getByText("100/100")).toBeVisible();
  await expect(page.getByText("10 attempted · 0 skipped")).toBeVisible();
  expect(requests).toBe(2);
});
