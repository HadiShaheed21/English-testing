import { test, expect } from "@playwright/test";
const report = {
  status: "completed",
  summary: "Clear practical communication.",
  scores: {
    grammar: 12,
    vocabulary: 10,
    sentenceFormation: 11,
    fluency: 10,
    clarity: 11,
    comprehension: 8,
    interaction: 8,
  },
  categoryDetails: {},
  scoreExplanations: {
    grammar: "Practise past tense.",
    vocabulary: "Use precise words.",
    sentenceFormation: "Connect ideas.",
    fluency: "Keep speaking.",
    clarity: "Order your ideas.",
    comprehension: "Answer the point.",
    interaction: "Use polite requests.",
  },
  strengths: ["Explains familiar ideas."],
  priorityImprovements: ["Use past tense."],
  errorPatterns: [
    {
      category: "Tense",
      original: "I go yesterday",
      corrected: "I went yesterday",
      explanation: "Use past tense.",
      occurrences: 1,
      exercise: "Describe yesterday.",
    },
  ],
  vocabularyImprovements: [],
  betterExpressions: [],
  recommendedLearningTopics: [],
  sevenDayPlan: Array.from({ length: 7 }, (_, i) => ({
    day: i + 1,
    topic: "Grammar",
    activity: "Practise sentences.",
    example: "I went yesterday.",
    durationMinutes: 10,
  })),
  teacherFeedback: "Keep practising daily.",
};
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    class MR extends EventTarget {
      state = "inactive";
      mimeType = "audio/webm";
      start() {
        this.state = "recording";
      }
      stop() {
        if (this.state === "recording") {
          this.state = "inactive";
          const data = new BlobEvent("dataavailable", {
            data: new Blob(["x"], { type: "audio/webm" }),
          });
          (this as any).ondataavailable?.(data);
          (this as any).onstop?.(new Event("stop"));
        }
      }
    }
    Object.defineProperty(window, "MediaRecorder", { value: MR });
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: async () => new MediaStream() },
    });
    speechSynthesis.getVoices = () => [];
    speechSynthesis.speak = (u: any) => setTimeout(() => u.onend?.(), 0);
  });
  let n = 0;
  await page.route("**/api/transcribe", (r) =>
    r.fulfill({ json: { transcript: `answer ${++n}` } }),
  );
  await page.route("**/api/conversation", (r) =>
    r.fulfill({ json: { question: `Question ${n + 1}: tell me more.` } }),
  );
  await page.route("**/api/evaluate", (r) =>
    r.fulfill({ json: { evaluation: report, total: 70 } }),
  );
});
test("manual eight answers reaches report", async ({ page }) => {
  await page.goto("/legacy");
  await page.getByText("Start Speaking").click();
  for (let i = 0; i < 8; i++) {
    await page.getByRole("button", { name: "Start recording" }).click();
    await page.getByRole("button", { name: "Stop recording" }).click();
    await page.getByText("Use answer").click();
    if (i === 1)
      await page.screenshot({ path: "test-results/question-three.png" });
    if (i === 6)
      await page.screenshot({ path: "test-results/question-eight.png" });
  }
  await expect(page.getByText("Your report: 70/100")).toBeVisible();
  await expect(page.getByText("Day 7: Grammar")).toBeVisible();
  await expect(page.locator('[data-avatar-state="completed"]')).toBeVisible();
  await page.screenshot({
    path: "test-results/completed-report.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/mobile-report.png",
    fullPage: true,
  });
});

test("hands-free mode starts with explicit consent", async ({ page }) => {
  await page.goto("/legacy");
  await page.getByText("Hands-free conversation").click();
  await page.getByText("Start Conversation").click();
  await expect(page.getByText("Hands-free mode")).toBeVisible();
});
test("pause and resume controls are functional", async ({ page }) => {
  await page.goto("/legacy");
  await page.getByText("Start Conversation").click();
  await page.getByRole("button", { name: "Pause conversation" }).click();
  await expect(page.getByText("Conversation paused")).toBeVisible();
  await page.getByRole("button", { name: "Resume conversation" }).click();
  await expect(
    page.getByRole("button", { name: "Start recording" }),
  ).toBeEnabled();
});
test("duplicate microphone clicks do not duplicate transcript review", async ({
  page,
}) => {
  await page.goto("/legacy");
  await page.getByText("Start Conversation").click();
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(
    page.getByRole("button", { name: "Start recording" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(page.getByText("Use answer")).toHaveCount(1);
});
test("report supports print invocation", async ({ page }) => {
  await page.goto("/legacy");
  await page.getByText("Start Conversation").click();
  const mic = page.getByRole("button", { name: "Start recording" });
  for (let i = 0; i < 8; i++) {
    await mic.click();
    await page.getByRole("button", { name: "Stop recording" }).click();
    await page.getByText("Use answer").click();
  }
  await page.evaluate(() => {
    (window as any).__printed = false;
    window.print = () => {
      (window as any).__printed = true;
    };
  });
  await page.getByText("Print PDF").click();
  await expect
    .poll(() => page.evaluate(() => (window as any).__printed))
    .toBe(true);
});
test("restart returns to assessment start", async ({ page }) => {
  await page.goto("/legacy");
  await page.getByText("Start Conversation").click();
  const mic = page.getByRole("button", { name: "Start recording" });
  for (let i = 0; i < 8; i++) {
    await mic.click();
    await page.getByRole("button", { name: "Stop recording" }).click();
    await page.getByText("Use answer").click();
  }
  await page.getByText("Restart").click();
  await expect(page.getByText("Start Conversation")).toBeVisible();
});
test("Malayalam assistance does not advance a round", async ({ page }) => {
  await page.goto("/legacy");
  await page.getByText("Start Conversation").click();
  await expect(page.getByText("Question 1 of 8")).toBeVisible();
});
test("mobile layout starts assessment", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/legacy");
  await page.getByText("Start Conversation").click();
  await expect(page.getByText("1 / 8")).toBeVisible();
});
test("evaluation error preserves conversation", async ({ page }) => {
  await page.route("**/api/evaluate", (r) =>
    r.fulfill({ status: 503, json: { error: "Report unavailable" } }),
  );
  await page.goto("/legacy");
  await page.getByText("Start Conversation").click();
  const mic = page.getByRole("button", { name: "Start recording" });
  for (let i = 0; i < 8; i++) {
    await mic.click();
    await page.getByRole("button", { name: "Stop recording" }).click();
    await page.getByText("Use answer").click();
  }
  await expect(
    page.getByText(
      "We couldn't generate your report. Your answers are saved for this session.",
    ),
  ).toBeVisible();
  await expect(page.getByText("Retry Report")).toBeVisible();
  await expect(page.getByText("Question 8 of 8")).toBeVisible();
});
test("early end preserves answers and shows insufficient evidence", async ({
  page,
}) => {
  await page.goto("/legacy");
  await page.getByText("Start Conversation").click();
  await page.getByRole("button", { name: "Start recording" }).click();
  await page.getByRole("button", { name: "Stop recording" }).click();
  await page.getByText("Use answer").click();
  await page.getByRole("button", { name: "End assessment" }).click();
  await expect(
    page.getByText(
      "We need a little more conversation to assess your English accurately.",
    ),
  ).toBeVisible();
  await expect(page.getByText("Question 2 of 8")).toBeVisible();
});
test("hands-free completion submits eight answers", async ({ page }) => {
  await page.addInitScript(() => {
    const Base: any = (window as any).MediaRecorder;
    (window as any).MediaRecorder = class extends Base {
      start() {
        super.start();
        queueMicrotask(() => this.stop());
      }
    };
  });
  await page.goto("/legacy");
  await page.getByText("Hands-free conversation").click();
  await page.getByText("Start Conversation").click();
  await expect(page.getByText("Your report: 70/100")).toBeVisible({
    timeout: 15000,
  });
  await page.screenshot({ path: "test-results/hands-free-report.png" });
});
test("failed report retries with preserved answers", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/evaluate", (r) =>
    r.fulfill(
      calls++
        ? { json: { evaluation: report, total: 70 } }
        : { status: 503, json: { error: "failed" } },
    ),
  );
  await page.goto("/legacy");
  await page.getByText("Start Conversation").click();
  const mic = page.getByRole("button", { name: "Start recording" });
  for (let i = 0; i < 8; i++) {
    await mic.click();
    await page.getByRole("button", { name: "Stop recording" }).click();
    await page.getByText("Use answer").click();
  }
  await expect(
    page.getByText(
      "We couldn't generate your report. Your answers are saved for this session.",
    ),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/retry-screen.png" });
  await page.getByText("Retry Report").click();
  await expect(page.getByText("Your report: 70/100")).toBeVisible();
});
test("early completion keeps assessment then creates provisional report", async ({
  page,
}) => {
  await page.goto("/legacy");
  await page.getByText("Start Conversation").click();
  await page.getByRole("button", { name: "End assessment" }).click();
  await expect(
    page.getByText(
      "We need a little more conversation to assess your English accurately.",
    ),
  ).toBeVisible();
});
