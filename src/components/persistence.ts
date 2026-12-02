import { z } from 'zod';
import { boardSchema } from '@/domain/board';
import { languageSchema, lessonSchema, modeSchema } from '@/domain/lesson';
import { subjectSchema } from '@/domain/subjects';

const snapshotSchema = z.object({
  board: boardSchema, lesson: lessonSchema.nullable(), mode: modeSchema, language: languageSchema,
  segment: z.number().int().min(-1).max(7), source: z.enum(['local', 'live']).nullable(),
  caption: z.string().max(2000), previousStep: z.string().max(240).nullable(),
  subject: subjectSchema.optional(),
  progress: z.object({ attempts: z.number().int().min(0).max(3).nullable(), verified: z.number().int().nonnegative(), corrections: z.number().int().nonnegative() }).optional(),
});
type Snapshot = z.infer<typeof snapshotSchema>;

async function access<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('boardiq', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('session');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction('session', mode);
      const request = operation(transaction.objectStore('session'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally { db.close(); }
}

export const saveSession = (snapshot: Snapshot) => access('readwrite', store => store.put(snapshot, 'latest'));
export const clearSession = () => access('readwrite', store => store.delete('latest'));
export async function readSession() {
  const raw: unknown = await access<unknown>('readonly', store => store.get('latest'));
  const parsed = snapshotSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
