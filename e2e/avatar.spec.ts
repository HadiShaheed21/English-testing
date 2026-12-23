import { expect, test } from "@playwright/test";

test.use({ video: "on" });

test("Ajay Sir portrait follows preview and conversation states", async ({
  page,
}) => {
  await page.addInitScript(() => {
    class Recorder extends EventTarget {
      state = "inactive";
      mimeType = "audio/webm";
      start() {
        this.state = "recording";
      }
      stop() {
        if (this.state !== "recording") return;
        this.state = "inactive";
        (this as any).ondataavailable?.({
          data: new Blob(["audio"], { type: "audio/webm" }),
        });
        (this as any).onstop?.(new Event("stop"));
      }
    }
    Object.defineProperty(window, "MediaRecorder", { value: Recorder });
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: async () => new MediaStream() },
    });
    speechSynthesis.getVoices = () => [];
    (window as any).__speech = null;
    speechSynthesis.speak = (utterance: any) => {
      (window as any).__speech = utterance;
      queueMicrotask(() => utterance.onstart?.());
    };
  });
  let answer = 0;
  let releaseFirstQuestion: (() => void) | undefined;
  await page.route("**/api/transcribe", (route) =>
    route.fulfill({ json: { transcript: `distinct answer ${++answer}` } }),
  );
  await page.route("**/api/conversation", async (route) => {
    if (answer === 1)
      await new Promise<void>((resolve) => {
        releaseFirstQuestion = resolve;
      });
    await route.fulfill({ json: { question: `Question ${answer + 1}` } });
  });
  await page.goto("/legacy");
  const avatar = page.locator("[data-avatar-state]");
  await expect(avatar).toHaveAttribute("data-avatar-state", "idle");
  await page.screenshot({ path: "test-results/avatar-homepage.png" });

  await page.getByRole("button", { name: "Meet Ajay Sir" }).click();
  await expect(avatar).toHaveAttribute("data-avatar-state", "greeting");
  await page.screenshot({ path: "test-results/avatar-greeting.png" });
  await page.evaluate(() => (window as any).__speech.onend?.());
  await expect(avatar).toHaveAttribute("data-avatar-state", "idle");

  await page.getByText("Start Conversation").click();
  await expect(avatar).toHaveAttribute("data-avatar-state", "greeting");
  await page.evaluate(() => (window as any).__speech.onend?.());
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(avatar).toHaveAttribute("data-avatar-state", "listening");
  await page.screenshot({ path: "test-results/avatar-listening.png" });
  await page.getByRole("button", { name: "Stop recording" }).click();
  await page.getByRole("button", { name: "Use answer" }).click();
  await expect(avatar).toHaveAttribute("data-avatar-state", "thinking");
  await page.screenshot({ path: "test-results/avatar-thinking.png" });
  expect(releaseFirstQuestion).toBeDefined();
  releaseFirstQuestion?.();
  await expect(page.getByText("Question 2", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Replay question" }).click();
  await expect(avatar).toHaveAttribute("data-avatar-state", "speaking");
  await page.screenshot({ path: "test-results/avatar-speaking.png" });
  await page.getByRole("button", { name: "Pause conversation" }).click();
  await expect(avatar).toHaveAttribute("data-avatar-state", "paused");
  await page.getByRole("button", { name: "Resume conversation" }).click();
  await expect(avatar).toHaveAttribute("data-avatar-state", "idle");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/avatar-mobile.png" });
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(avatar).toHaveAttribute("data-avatar-state", "listening");
  await page.getByRole("button", { name: "Pause conversation" }).click();
  await expect(avatar).toHaveAttribute("data-avatar-state", "paused");
  expect(answer).toBe(1);

  await page.close();
  await page.video()?.saveAs("test-results/avatar-interaction.webm");
});
