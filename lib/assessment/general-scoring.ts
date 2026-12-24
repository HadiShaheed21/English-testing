import {
  generalQuestions,
  isReferenceAnswer,
  practiceLevel,
} from "./general-english";
export type Answer = { id: number; answer: string | null };
export type Mark = {
  grammar: number;
  meaning: number;
  formation: number;
  vocabulary: number;
};
export type GradedAnswer = {
  id: number;
  answer: string | null;
  marks: Mark;
  total: number;
  suggested: string;
  explanation: string;
  practice: string;
  source: "reference" | "groq" | "skipped";
};
export const maxMarks: Mark = {
  grammar: 4,
  meaning: 3,
  formation: 2,
  vocabulary: 1,
};
export function validateMarks(value: unknown): value is Mark {
  if (!value || typeof value !== "object") return false;
  return (Object.keys(maxMarks) as (keyof Mark)[]).every(
    (k) =>
      typeof (value as Mark)[k] === "number" &&
      Number.isInteger((value as Mark)[k]) &&
      (value as Mark)[k] >= 0 &&
      (value as Mark)[k] <= maxMarks[k],
  );
}
export function gradeReference(item: Answer): GradedAnswer | null {
  const q = generalQuestions[item.id - 1];
  if (!q) return null;
  if (!item.answer?.trim())
    return {
      id: item.id,
      answer: null,
      marks: { grammar: 0, meaning: 0, formation: 0, vocabulary: 0 },
      total: 0,
      suggested: q.accepted[0],
      explanation: "Skipped; no answer was assessed.",
      practice: `Practise ${q.objective.toLowerCase()}.`,
      source: "skipped",
    };
  if (!isReferenceAnswer(item.id, item.answer)) return null;
  return {
    id: item.id,
    answer: item.answer,
    marks: { ...maxMarks },
    total: 10,
    suggested: q.accepted[0],
    explanation: "Clear, grammatical expression with the intended meaning.",
    practice: `Try another sentence using ${q.objective.toLowerCase()}.`,
    source: "reference",
  };
}
export function makeReport(graded: GradedAnswer[], name?: string) {
  const score = graded.reduce((n, x) => n + x.total, 0);
  const missed = graded.filter((x) => x.total < 10 && x.source !== "skipped");
  const skipped = graded.filter((x) => x.source === "skipped");
  const skills = (
    [
      ["Grammar", "grammar", 40],
      ["Meaning", "meaning", 30],
      ["Sentence formation", "formation", 20],
      ["Vocabulary", "vocabulary", 10],
    ] as const
  ).map(([name, key, max]) => ({
    name,
    score: graded.reduce((sum, item) => sum + item.marks[key], 0),
    max,
  }));
  const concepts = [
    ...new Set(generalQuestions.flatMap((q) => q.concepts)),
  ].map((concept) => {
    const related = graded.filter(
      (g) =>
        generalQuestions[g.id - 1].concepts.includes(concept) &&
        g.source !== "skipped",
    );
    return {
      name: concept,
      status: related.length
        ? `${Math.round(related.reduce((n, g) => n + g.total, 0) / related.length)}/10 average`
        : "More practice needed to assess",
    };
  });
  const focus = missed
    .slice(0, 3)
    .map((x) => generalQuestions[x.id - 1].objective);
  const skippedTopics = skipped
    .slice(0, 3)
    .map((x) => generalQuestions[x.id - 1].objective);
  const topics = focus.length
    ? focus
    : skippedTopics.length
      ? skippedTopics
      : ["Question formation", "Present perfect", "Sentence construction"];
  return {
    name: name?.trim().slice(0, 40) || "Learner",
    date: new Date().toISOString().slice(0, 10),
    score,
    level: practiceLevel(score),
    attempted: graded.filter((x) => x.source !== "skipped").length,
    skipped: graded.filter((x) => x.source === "skipped").length,
    basic: graded.slice(0, 5).reduce((n, x) => n + x.total, 0),
    practical: graded.slice(5).reduce((n, x) => n + x.total, 0),
    skills,
    concepts,
    answers: graded,
    feedback: missed.length
      ? `Focus on ${topics.join(", ").toLowerCase()}. Practise one short sentence at a time, then try the same idea aloud again.`
      : skippedTopics.length
        ? `You answered ${graded.length - skipped.length} questions accurately. Practise the questions you skipped, especially ${topics.join(", ").toLowerCase()}.`
        : "You expressed the reference meanings clearly. Keep practising with new everyday situations.",
    plan: Array.from({ length: 7 }, (_, i) => ({
      day: i + 1,
      topic: topics[i % topics.length],
      activity: `Say and write three new examples of ${topics[i % topics.length].toLowerCase()}.`,
    })),
  };
}
