import { describe, expect, it } from "vitest";
import { parseGradingItems } from "./parse-grading";

describe("Groq grading response parser", () => {
  it("accepts JSON and fenced JSON", () => {
    expect(parseGradingItems('{"items":[{"id":1}]}')).toEqual([{ id: 1 }]);
    expect(parseGradingItems('```json\n{"items":[{"id":1}]}\n```')).toEqual([
      { id: 1 },
    ]);
  });
  it("rejects incomplete grading data", () => {
    expect(() => parseGradingItems("no grading returned")).toThrow();
    expect(() => parseGradingItems('{"other":[]}')).toThrow();
  });
});
