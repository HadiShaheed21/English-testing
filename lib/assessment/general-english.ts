export type GeneralQuestion = {
  id: number;
  section: "Basic English Communication" | "Practical Grammar";
  malayalam: string;
  prompt: string;
  accepted: string[];
  objective: string;
  concepts: string[];
};
export const generalQuestions: GeneralQuestion[] = [
  {
    id: 1,
    section: "Basic English Communication",
    malayalam: "അവന്റെ പേര് എന്താണ്?",
    prompt:
      "Let's start with something simple. How would you ask this in English?",
    accepted: [
      "What is his name?",
      "What's his name?",
      "Could you tell me his name?",
      "Can you tell me his name?",
    ],
    objective: "Basic interrogative sentence formation",
    concepts: ["Question formation", "Sentence construction"],
  },
  {
    id: 2,
    section: "Basic English Communication",
    malayalam: "അവന് സഹോദരി ഉണ്ടോ?",
    prompt:
      "Imagine you're asking a friend about his family. How would you say this in English?",
    accepted: ["Does he have a sister?", "Has he got a sister?"],
    objective: "Auxiliary verbs and possession",
    concepts: ["Question formation", "Auxiliary verbs"],
  },
  {
    id: 3,
    section: "Basic English Communication",
    malayalam: "അവൻ എവിടേക്കാണ് പോയത്?",
    prompt: "Here's another everyday situation. How would you express this?",
    accepted: ["Where did he go?", "Where has he gone?"],
    objective: "Question formation and tense",
    concepts: ["Question formation", "Simple past", "Present perfect"],
  },
  {
    id: 4,
    section: "Basic English Communication",
    malayalam: "നീ ഭക്ഷണം കഴിച്ചോ?",
    prompt: "How would you ask this at home?",
    accepted: [
      "Have you eaten?",
      "Have you had your meal?",
      "Have you had food?",
      "Have you eaten food?",
      "Did you eat?",
    ],
    objective: "Past and present perfect",
    concepts: ["Simple past", "Present perfect"],
  },
  {
    id: 5,
    section: "Basic English Communication",
    malayalam: "അവൻ നിന്നെ വിളിക്കാറുണ്ടോ?",
    prompt: "Think of a regular habit. How would you ask this?",
    accepted: [
      "Does he call you?",
      "Does he usually call you?",
      "Does he call you regularly?",
    ],
    objective: "Habitual simple present",
    concepts: ["Simple present", "Auxiliary verbs"],
  },
  {
    id: 6,
    section: "Practical Grammar",
    malayalam: "അവൻ വന്നപ്പോൾ ഞാൻ തിരക്കിലായിരുന്നു.",
    prompt:
      "You're halfway through! Let's try a few everyday sentences now. How would you say this?",
    accepted: [
      "I was busy when he came.",
      "When he came, I was busy.",
      "I was busy when he arrived.",
    ],
    objective: "Past tense and connecting clauses",
    concepts: ["Simple past", "Sentence construction"],
  },
  {
    id: 7,
    section: "Practical Grammar",
    malayalam: "ഞാൻ ഗോവയിൽ പോയിട്ടില്ല.",
    prompt:
      "Now tell me about a place you haven't visited. How would you say this?",
    accepted: [
      "I haven't been to Goa.",
      "I have never been to Goa.",
      "I haven't visited Goa.",
    ],
    objective: "Present perfect negative",
    concepts: ["Present perfect"],
  },
  {
    id: 8,
    section: "Practical Grammar",
    malayalam: "ഞാനും അവനും ഇന്നലെ അവിടെ പോയിരുന്നു.",
    prompt: "How would you express this past event?",
    accepted: [
      "He and I went there yesterday.",
      "Yesterday, he and I went there.",
    ],
    objective: "Pronouns and simple past",
    concepts: ["Pronouns", "Simple past"],
  },
  {
    id: 9,
    section: "Practical Grammar",
    malayalam: "ഞാൻ നിന്നെ നാളെ സിനിമയ്ക്ക് കൊണ്ടുപോകാം.",
    prompt: "Imagine you're making a friendly offer. How would you say it?",
    accepted: [
      "I will take you to a movie tomorrow.",
      "I'll take you to the movies tomorrow.",
      "I will take you for a movie tomorrow.",
      "I'll take you to the cinema tomorrow.",
      "I can take you to a movie tomorrow.",
    ],
    objective: "Future offers and prepositions",
    concepts: ["Future expressions", "Prepositions"],
  },
  {
    id: 10,
    section: "Practical Grammar",
    malayalam: "ബിജുവിനെ ഇന്ന് രാവിലെ ആശുപത്രിയിൽ കൊണ്ടുപോയി.",
    prompt: "One final practical sentence. How would you tell someone this?",
    accepted: [
      "Biju was taken to hospital this morning.",
      "Biju was taken to the hospital this morning.",
      "They took Biju to the hospital this morning.",
    ],
    objective: "Past tense, passive voice and meaning",
    concepts: ["Simple past", "Passive voice"],
  },
];
export const practiceLevels = [
  { max: 20, label: "Beginner" },
  { max: 40, label: "Basic" },
  { max: 60, label: "Developing" },
  { max: 75, label: "Intermediate" },
  { max: 90, label: "Upper Intermediate" },
  { max: 100, label: "Advanced Grammar Performance" },
] as const;
export function practiceLevel(score: number) {
  return (
    practiceLevels.find((x) => score <= x.max)?.label ??
    "Advanced Grammar Performance"
  );
}
export function normalizedAnswer(value: string) {
  return value
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/[^a-z0-9'\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export function isReferenceAnswer(id: number, answer: string) {
  return (
    generalQuestions[id - 1]?.accepted.some(
      (x) => normalizedAnswer(x) === normalizedAnswer(answer),
    ) ?? false
  );
}
export const assessmentOpening =
  "Hi! I'm Ajay Sir from English House. It's really nice to meet you. Today, we'll have a short English assessment. I'll give you a few everyday situations in Malayalam, and you can tell me how you would say them in English. Don't worry about making mistakes. Just give it a try. Shall we begin?";
