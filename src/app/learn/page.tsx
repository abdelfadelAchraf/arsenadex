import { Workspace } from '@/components/workspace';
import { isExample } from '@/domain/examples';
import { subjectSchema } from '@/domain/subjects';

export default async function Learn({ searchParams }: { searchParams: Promise<{ demo?: string; subject?: string }> }) {
  const { demo, subject } = await searchParams;
  const selected = subjectSchema.safeParse(subject);
  const example = isExample(demo) ? demo : null;
  const initialSubject = selected.success ? selected.data : 'french';
  const frenchFocus = example ? example === 'imperfect' || example === 'adjective' : initialSubject === 'french';
  return <Workspace key={`${demo ?? ''}:${subject ?? ''}`} initialDemo={example} initialSubject={initialSubject} frenchFocus={frenchFocus} />;
}
