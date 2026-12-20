import { describe, expect, it } from 'vitest';
import { level, metrics, reliable, totalScore, weightedScores } from './metrics';

describe('assessment metrics', () => {
  it('calculates spoken-word observations', () => {
    const result = metrics([{ question: 'q', answer: 'Um, I like reading books and I like science.', duration: 30 }]);
    expect(result.totalWords).toBe(9);
    expect(result.unique).toBeGreaterThan(4);
    expect(result.wpm).toBe(18);
  });
  it('requires sufficient evidence before a score', () => {
    expect(reliable([{ question:'q', answer:'one two', duration:2 }]).sufficient).toBe(false);
  });
  it('keeps the scoring model deterministic', () => {
    expect(totalScore({ grammar: 20, vocabulary: 15, sentenceFormation: 15, fluency: 15, clarity: 15, comprehension: 10, interaction: 10 })).toBe(100);
    expect(level(76)).toBe('Upper Intermediate');
  });
  it('converts half-point rubric ratings to category weights', () => {
    expect(weightedScores({ grammar: 3.5, vocabulary: 4, sentenceFormation: 3, fluency: 2.5, clarity: 4.5, comprehension: 3, interaction: 5 })).toEqual({ grammar: 14, vocabulary: 12, sentenceFormation: 9, fluency: 7.5, clarity: 13.5, comprehension: 6, interaction: 10 });
  });
});
