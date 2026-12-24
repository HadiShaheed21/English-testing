export function parseGradingItems(content: string): unknown[] {
  const trimmed = content.trim();
  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  const start = withoutFence.indexOf("{");
  const end = withoutFence.lastIndexOf("}");
  if (start < 0 || end < start)
    throw new Error("Grading response contained no JSON object");
  const parsed: unknown = JSON.parse(withoutFence.slice(start, end + 1));
  if (
    !parsed ||
    typeof parsed !== "object" ||
    !Array.isArray((parsed as { items?: unknown }).items)
  )
    throw new Error("Grading response contained no items");
  return (parsed as { items: unknown[] }).items;
}
