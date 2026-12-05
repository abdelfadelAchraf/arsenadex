import { z } from 'zod';
import { boardSchema } from '@/domain/board';
import { languageSchema, lessonSchema, modeSchema } from '@/domain/lesson';
import { subjectSchema, tutorLevelSchema, type Subject } from '@/domain/subjects';

const snapshotSchema = z.object({
  board: boardSchema, lesson: lessonSchema.nullable(), mode: modeSchema, language: languageSchema,
  segment: z.number().int().min(-1).max(7), source: z.enum(['local', 'live']).nullable(),
  caption: z.string().max(2000), previousStep: z.string().max(240).nullable(),
  notes: z.string().max(3000).optional(),
  subject: subjectSchema.optional(),
  level: tutorLevelSchema.optional(),
  progress: z.object({ attempts: z.number().int().min(0).max(3).nullable(), verified: z.number().int().nonnegative(), corrections: z.number().int().nonnegative() }).optional(),
});
type Snapshot = z.infer<typeof snapshotSchema>;

export async function accessSessionStore<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>) {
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

const access = accessSessionStore;

const sessionKey = (subject: Subject) => `latest:${subject}`;

function parseSnapshot(raw: unknown, subject: Subject) {
  const parsed = snapshotSchema.safeParse(raw);
  if (!parsed.success) return null;
  const savedSubject = parsed.data.lesson?.subject ?? parsed.data.subject ?? 'math';
  return savedSubject === subject ? parsed.data : null;
}

export const saveSession = (subject: Subject, snapshot: Snapshot) =>
  access('readwrite', store => store.put(snapshot, sessionKey(subject)));

export const clearSession = (subject: Subject) => access('readwrite', store => {
  const legacy = store.get('latest');
  legacy.onsuccess = () => {
    if (parseSnapshot(legacy.result, subject)) store.delete('latest');
  };
  return store.delete(sessionKey(subject));
});

export async function readSession(subject: Subject) {
  const current = await access<unknown>('readonly', store => store.get(sessionKey(subject)));
  if (current !== undefined) return parseSnapshot(current, subject);
  const legacy = await access<unknown>('readonly', store => store.get('latest'));
  return parseSnapshot(legacy, subject);
}
