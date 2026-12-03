import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

const attempts = new Map<string, { started: number; count: number }>();
const frenchAttempts = new Map<string, number>();
let frenchTotal = { started: 0, count: 0 };

export function failure(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function result<T>(data: T) {
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}

export function authorizeFrench(request: Request) {
  if (process.env.BOARDIQ_DEMO_MODE === 'true' || !process.env.DEEPSEEK_API_KEY) {
    return failure('Le tuteur en direct est indisponible. Les leçons guidées restent accessibles.', 503);
  }
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return failure('Cette demande doit venir de BoardIQ.', 403);
  const now = Date.now();
  const hour = 3_600_000;
  const visitor = process.env.VERCEL === '1' ? request.headers.get('x-vercel-forwarded-for') || 'shared' : 'local';
  if (now - frenchTotal.started >= hour) {
    frenchAttempts.clear();
    frenchTotal = { started: now, count: 0 };
  }
  const used = frenchAttempts.get(visitor) ?? 0;
  if (used >= 30 || frenchTotal.count >= 240) return failure('La limite horaire du tuteur est atteinte. Vous pouvez continuer avec une leçon guidée.', 429);
  frenchAttempts.set(visitor, used + 1);
  frenchTotal.count++;
  return null;
}

export function authorize(request: Request, language: 'en' | 'fr' = 'en') {
  const fr = language === 'fr';
  const code = process.env.BOARDIQ_ACCESS_CODE;
  if (process.env.BOARDIQ_DEMO_MODE === 'true' || !code || code.length < 12) {
    return failure(fr ? 'Le tuteur en direct est indisponible. Les leçons guidées restent accessibles.' : 'Live AI is unavailable. You can still use the local demos.', 503);
  }
  const now = Date.now();
  if (attempts.size > 512) {
    for (const [key, entry] of attempts) if (now - entry.started >= 60_000) attempts.delete(key);
    if (attempts.size > 512) return failure(fr ? 'Le service est occupé. Réessayez dans un instant.' : 'Live traffic is temporarily busy.', 429);
  }
  const source = request.headers.get('x-vercel-forwarded-for') ?? 'local';
  const previous = attempts.get(source);
  const current = previous && now - previous.started < 60_000 ? previous : { started: now, count: 0 };
  if (++current.count > 20) return failure(fr ? 'Trop de demandes. Réessayez dans une minute.' : 'Too many live requests. Wait a minute and try again.', 429);
  attempts.set(source, current);
  const supplied = Buffer.from(request.headers.get('x-boardiq-code') ?? '');
  const expected = Buffer.from(code);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return failure(fr ? 'Saisissez le code d’accès au tuteur.' : 'Enter the live AI access code.', 401);
  return null;
}

export async function readJson(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('invalid');
  let size = 0;
  const decoder = new TextDecoder();
  const parts: string[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new Error('size');
    }
    parts.push(decoder.decode(value, { stream: true }));
  }
  return JSON.parse(parts.join('') + decoder.decode()) as unknown;
}

export function validImage(value: string) {
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[2].length > 4_000_000 || match[2].length % 4 !== 0) return false;
  const head = Buffer.from(match[2].slice(0, 24), 'base64');
  if (match[1] === 'png') return head.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (match[1] === 'jpeg') return head[0] === 255 && head[1] === 216 && head[2] === 255;
  return head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WEBP';
}
