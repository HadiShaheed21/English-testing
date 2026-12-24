# English House AI

English House AI is a free-tier-friendly general English practice assessment. **Speak Better. Grow Confidently.** Learners speak or type English responses to ten Malayalam situations and receive a question-by-question report and seven-day practice plan.

## Features

- Ten fixed, progressive general English questions with spoken or typed answers and skips
- Local reference-answer grading and one Groq batch for answers needing semantic review, with validated JSON and a report retry
- Preliminary 100-mark practice level, four skill totals, question-level explanations, and a personalised practice plan
- The original eight-round conversational assessment remains available at `/legacy`
- Browser microphone recording, speech playback, replay, pause, and retry controls
- Groq Whisper transcription and contextual Groq teacher questions
- Evidence-based 0–5 skill ratings with deterministic TypeScript weighting
- Personalised report, corrections, speaking metrics, practice plan, PDF printing, and local history
- Malayalam/Manglish assistance without treating translated help as demonstrated English
- Ajay Sir portrait with browser-local greeting, speaking, listening, thinking, pause, and completion indicators

## Technology

Next.js App Router, TypeScript, Tailwind CSS, Groq SDK, Browser MediaRecorder, Web Audio, SpeechSynthesis, Vitest, and Playwright.

## Installation

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

## Environment configuration

Set server-side values in `.env.local`:

```bash
GROQ_API_KEY=
GROQ_CHAT_MODEL=openai/gpt-oss-20b
GROQ_STT_MODEL=whisper-large-v3-turbo
```

Never commit `.env.local` or expose a `NEXT_PUBLIC_` API key.

## Testing

```bash
npm run lint
npm test
npx tsc --noEmit
npx playwright test --workers=1
npm run build
```

## MVP limitations

Browser tests mock microphone, speech synthesis, Groq responses, and printing. Physical-device microphone permissions, real voice selection, autoplay behavior, and live Groq quotas require manual verification. A controlled live Groq grading request was also tested. Audio is not stored by the app. Typed responses do not assess speaking or pronunciation. Translation tasks do not establish spontaneous fluency, and these levels are not IELTS or CEFR equivalents.

The supplied Ajay Sir artwork is a single portrait composite. The avatar currently uses state-driven status, waveform, and speaking glow around that portrait. Its face does not blink, move its eyes, or lip-sync. Those motions require a consistently rigged GLB/VRM of the same character with eye, brow, and mouth blendshapes, including A/E/I/O/U and M/B/P visemes. Browser SpeechSynthesis does not expose audio samples or reliable phoneme timing, so even with a rig, precise lip-sync would need a voice source that provides timing or accessible audio.
