# English House AI

English House AI is a free-tier-friendly English communication assessment MVP. **Speak Better. Grow Confidently.** Learners speak with Ajay Sir, receive an evidence-based communication assessment, and get a locally generated seven-day practice plan.

## Features

- Eight-round voice conversation with manual and hands-free modes
- Browser microphone recording, speech playback, replay, pause, and retry controls
- Groq Whisper transcription and contextual Groq teacher questions
- Evidence-based 0–5 skill ratings with deterministic TypeScript weighting
- Personalised report, corrections, speaking metrics, practice plan, PDF printing, and local history
- Malayalam/Manglish assistance without treating translated help as demonstrated English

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

Browser tests mock microphone, speech synthesis, Groq responses, and printing. Physical-device microphone permissions, real voice selection, autoplay behavior, and live Groq quotas require manual verification. Audio is not stored by the app.
