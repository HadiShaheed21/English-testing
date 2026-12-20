import Groq from 'groq-sdk';
export function groq() { const key=process.env.GROQ_API_KEY; if(!key) throw new Error('AI service is not configured. Please add GROQ_API_KEY to .env.local.'); return new Groq({ apiKey:key }); }
export const chatModel=()=>process.env.GROQ_CHAT_MODEL || 'openai/gpt-oss-20b';
export const sttModel=()=>process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo';
