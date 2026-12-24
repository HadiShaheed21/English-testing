import { describe, expect, it } from "vitest";
import {
  generalQuestions,
  practiceLevel,
  isReferenceAnswer,
} from "./general-english";
import { gradeReference, makeReport, validateMarks } from "./general-scoring";
describe("general English assessment", () => {
  it("has ten progressive Malayalam tasks", () => {
    expect(generalQuestions).toHaveLength(10);
    expect(
      generalQuestions
        .slice(0, 5)
        .every((q) => q.section === "Basic English Communication"),
    ).toBe(true);
    expect(
      generalQuestions.slice(5).every((q) => q.section === "Practical Grammar"),
    ).toBe(true);
  });
  it("accepts supplied alternatives without punctuation or case penalties", () => {
    expect(isReferenceAnswer(1, "what's his name")).toBe(true);
    expect(
      isReferenceAnswer(10, "They took Biju to the hospital this morning"),
    ).toBe(true);
  });
  it("calculates marks and skipped questions exactly", () => {
    const graded = generalQuestions.map((q) =>
      gradeReference({ id: q.id, answer: q.id === 10 ? null : q.accepted[0] })!,
    );
    const report = makeReport(graded, "Maya");
    expect(report.score).toBe(90);
    expect(report.basic).toBe(50);
    expect(report.practical).toBe(40);
    expect(report.attempted).toBe(9);
    expect(report.skipped).toBe(1);
    expect(report.level).toBe("Upper Intermediate");
    expect(report.skills).toEqual([
      { name: "Grammar", score: 36, max: 40 },
      { name: "Meaning", score: 27, max: 30 },
      { name: "Sentence formation", score: 18, max: 20 },
      { name: "Vocabulary", score: 9, max: 10 },
    ]);
    expect(report.feedback).toContain("skipped");
  });
  it("rejects out-of-range model marks", () => {
    expect(
      validateMarks({ grammar: 5, meaning: 3, formation: 2, vocabulary: 1 }),
    ).toBe(false);
    expect(
      validateMarks({ grammar: 4, meaning: 3, formation: 2, vocabulary: 1 }),
    ).toBe(true);
    expect(practiceLevel(100)).toBe("Advanced Grammar Performance");
  });
});
