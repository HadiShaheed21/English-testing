import { NextResponse } from 'next/server';

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
const WINDOW_MS = 60_000;
const LIMITS: Record<string, number> = { transcribe: 12, conversation: 20, evaluate: 6 };

export function rateLimit(request: Request, route: keyof typeof LIMITS) {
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'local';
  const key = `${route}:${ip}`;
  const now = Date.now();
  const bucket = buckets.get(key);
  const current = !bucket || bucket.resetAt <= now ? { count: 0, resetAt: now + WINDOW_MS } : bucket;
  current.count += 1;
  buckets.set(key, current);
  if (current.count > LIMITS[route]) return NextResponse.json({ error: 'Please wait a minute before trying again.' }, { status: 429, headers: { 'Retry-After': String(Math.ceil((current.resetAt - now) / 1000)) } });
  return null;
}

export function safeError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : '';
  if (/API key|unauthorized|authentication|configured/i.test(message)) return 'The AI service is unavailable. Please check the server configuration.';
  if (/rate limit|429/i.test(message)) return 'Ajay Sir is receiving many requests. Please wait a moment and try again.';
  return fallback;
}
