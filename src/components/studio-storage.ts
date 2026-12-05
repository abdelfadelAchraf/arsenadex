import { z } from 'zod';
import { boardSchema, emptyBoard } from '@/domain/board';
import { liveSubjectSchema, tutorLevelSchema, type LiveSubject } from '@/domain/subjects';
import { isExample, type Example } from '@/domain/examples';
import { modeSchema } from '@/domain/lesson';
import { accessSessionStore, readSession } from './persistence';

const mediaSchema = z.object({
  name: z.string().max(160),
  image: z.string().max(4_000_050).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/),
  generated: z.boolean().optional(),
  boardId: z.string().uuid().optional(),
});
export const studioHistorySchema = z.object({
  id: z.string().uuid(),
  at: z.number(),
  role: z.enum(['user', 'assistant', 'lesson', 'media']),
  text: z.string().max(2200),
  visual: boardSchema.optional(),
  scene: z.string().max(16_000_000).optional(),
  media: mediaSchema.optional(),
});
export type StudioEntry = z.infer<typeof studioHistorySchema>;
export const studioSessionSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(48),
  subject: liveSubjectSchema,
  level: tutorLevelSchema,
  mode: modeSchema.default('teach'),
  goal: z.string().trim().max(500),
  updated: z.number(),
  scene: z.string().max(16_000_000).default(''),
  board: boardSchema,
  history: z.array(studioHistorySchema).max(180),
  notes: z.string().max(3000),
  reference: z.string().max(500),
  demo: z.custom<Example>(value => typeof value === 'string' && isExample(value)).nullable().default(null),
  step: z.number().int().min(0).max(7).default(0),
});
export type StudioSession = z.infer<typeof studioSessionSchema>;
export type StudioProfile = Pick<StudioSession, 'name' | 'subject' | 'level' | 'goal'>;

const prefix = 'studio:';
const pending = new Map<string, Promise<unknown>>();

function writeStudio<T>(id: string, operation: (store: IDBObjectStore, key: string) => IDBRequest<T>) {
  const key = prefix + id;
  const write = (pending.get(key) ?? Promise.resolve()).catch(() => {}).then(() =>
    accessSessionStore('readwrite', store => operation(store, key)));
  pending.set(key, write);
  const release = () => { if (pending.get(key) === write) pending.delete(key); };
  void write.then(release, release);
  return write;
}

export function saveStudio(session: StudioSession) {
  return writeStudio(session.id, (store, key) => {
    const existing = store.getKey(key);
    // A tab left open before deletion must not recreate the session on autosave.
    existing.onsuccess = () => { if (existing.result !== undefined) store.put(session, key); };
    return existing;
  });
}

export function deleteStudio(id: string) {
  return writeStudio(id, (store, key) => store.delete(key));
}

export async function listStudios() {
  await Promise.allSettled([...pending.values()]);
  const range = IDBKeyRange.bound(prefix, prefix + '\uffff');
  const values = await accessSessionStore('readonly', store => store.getAll(range));
  return values.flatMap(value => {
    const parsed = studioSessionSchema.safeParse(value);
    return parsed.success ? [parsed.data] : [];
  }).sort((a, b) => b.updated - a.updated);
}

export async function createStudio(id: string, profile: StudioProfile, demo: Example | null, restore: boolean): Promise<StudioSession> {
  const previous = restore ? await readSession(profile.subject) : null;
  const session = studioSessionSchema.parse({
    ...profile, id, updated: Date.now(), scene: '', board: previous?.board ?? emptyBoard,
    history: [], notes: previous?.notes ?? '', reference: previous?.lesson?.problem ?? '',
    demo: previous ? null : demo, step: 0,
  });
  await writeStudio(id, (store, key) => store.put(session, key));
  return session;
}

export const studioSubjects: Record<LiveSubject, { label: string; example: string; description: string }> = {
  french: { label: 'Français', example: 'Quand utiliser l’imparfait ?', description: 'Grammaire, conjugaison et expression.' },
  math: { label: 'Maths', example: 'Comment isoler x dans 3x + 5 = 14 ?', description: 'Équations, figures et raisonnement.' },
  coding: { label: 'Code', example: 'Comment une boucle calcule-t-elle un total ?', description: 'Algorithmes, variables et logique.' },
};
export const studioLevels = {
  beginner: { label: 'Débutant', description: 'Découvrir les bases avec un exemple.' },
  intermediate: { label: 'Intermédiaire', description: 'Comparer des méthodes et pratiquer.' },
  advanced: { label: 'Avancé', description: 'Approfondir, justifier et aller plus loin.' },
} as const;
