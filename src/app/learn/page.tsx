import { Workspace } from '@/components/workspace';
import { isExample } from '@/domain/examples';
import { subjectSchema } from '@/domain/subjects';

export default async function Learn({ searchParams }: { searchParams: Promise<{ demo?: string; subject?: string }> }) {
  const { demo, subject } = await searchParams;
  const selected = subjectSchema.safeParse(subject);
  return <Workspace key={`${demo ?? ''}:${subject ?? ''}`} initialDemo={isExample(demo) ? demo : null} initialSubject={selected.success ? selected.data : 'math'} />;
}
