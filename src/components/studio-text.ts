import { studioTextEvent } from '@/domain/studio-tutor';
import type { z } from 'zod';

export async function readStudioReply(
  payload: object,
  signal: AbortSignal,
  onEvent: (event: z.infer<typeof studioTextEvent>) => void,
) {
  const response = await fetch('/api/studio-text', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal,
  });
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => null);
    throw new Error(typeof data?.error === 'string' ? data.error : 'Le tuteur écrit est momentanément indisponible.');
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  let finished = false;
  try {
    while (!finished) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      let boundary = buffer.indexOf('\n');
      while (boundary !== -1) {
        const event = studioTextEvent.parse(JSON.parse(buffer.slice(0, boundary)));
        buffer = buffer.slice(boundary + 1);
        if (event.type === 'error') throw new Error(event.message);
        if (event.type === 'done') { finished = true; break; }
        onEvent(event);
        boundary = buffer.indexOf('\n');
      }
      if (buffer.length > 64_000) throw new Error('La réponse reçue est invalide.');
    }
    if (!finished) throw new Error('La réponse a été interrompue. Vous pouvez réessayer.');
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
