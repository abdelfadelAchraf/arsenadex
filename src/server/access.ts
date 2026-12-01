import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

const attempts = new Map<string, { started: number; count: number }>();

export function failure(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function result<T>(data: T) {
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}

export function authorize(request: Request) {
  const code = process.env.BOARDIQ_ACCESS_CODE;
  if (process.env.BOARDIQ_DEMO_MODE === 'true' || !process.env.OPENAI_API_KEY || !code || code.length < 12) {
    return failure('Live AI is unavailable. You can still use the local demos.', 503);
  }
  const now = Date.now();
  if (attempts.size > 512) {
    for (const [key, entry] of attempts) if (now - entry.started >= 60_000) attempts.delete(key);
    if (attempts.size > 512) return failure('Live traffic is temporarily busy.', 429);
  }
  const source = request.headers.get('x-vercel-forwarded-for') ?? 'local';
  const previous = attempts.get(source);
  const current = previous && now - previous.started < 60_000 ? previous : { started: now, count: 0 };
  if (++current.count > 20) return failure('Too many live requests. Wait a minute and try again.', 429);
  attempts.set(source, current);
  const supplied = Buffer.from(request.headers.get('x-boardiq-code') ?? '');
  const expected = Buffer.from(code);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return failure('Enter the live AI access code.', 401);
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
