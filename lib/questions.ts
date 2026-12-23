import type { Goal } from "./types";
export const opening =
  "Hi! I'm Ajay Sir, your AI English teacher at English House. Let's start with something simple. Could you tell me a little about yourself?";
export const baseQuestions = [
  opening,
  "What does a usual day look like for you? Please tell me about an activity you enjoy.",
  "Please describe a memorable experience from the past. What happened and why do you remember it?",
  "Could you explain how you do something familiar, such as preparing for a class, a meeting, or a meal?",
  "Imagine you need help with a problem in a shop or service. What would you say and do?",
  "Tell me about a problem you faced recently. How did you handle it?",
  "What is one change you would like to see in your community or workplace? Why?",
  "What is one goal you have for the next year? What steps will help you reach it?",
];
export function goalQuestion(goal: Goal) {
  const questions: Record<Goal, string> = {
    "Job interviews":
      "Imagine I am an interviewer. Why should we hire you for a role you want?",
    "Workplace communication":
      "Imagine a colleague misunderstands an important task. How would you explain it clearly?",
    "Academic communication":
      "Please explain a project or topic you learned recently as if I know nothing about it.",
    "Business communication":
      "A customer is unhappy with your service. How would you handle the situation?",
    "Everyday English":
      "You received the wrong order at a restaurant. What would you say?",
    "General assessment": baseQuestions[4],
  };
  return questions[goal];
}
export const simpleQuestions = [
  "Tell me your name, what you do, and where you live.",
  "Tell me what you do every day or what you like doing.",
  "Tell me about a nice day or event you remember.",
  "Tell me the steps you follow to do one familiar thing.",
  "Tell me how you would politely ask for help.",
  "Tell me about one small problem and what you did.",
  "Tell me one thing you think is important and why.",
  "Tell me one future plan and how you will do it.",
];
