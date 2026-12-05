import { Workspace } from '@/components/workspace';
import { StudioEntry } from '@/components/studio-entry';
import { examples, isExample } from '@/domain/examples';
import { subjectSchema } from '@/domain/subjects';
import { languageSchema } from '@/domain/lesson';

export default async function Learn({ searchParams }: { searchParams: Promise<{ demo?: string; subject?: string; language?: string }> }) {
  const { demo, subject, language } = await searchParams;
  const selected = subjectSchema.safeParse(subject);
  const example = isExample(demo) ? demo : null;
  const initialSubject = example ? examples[example].subject : selected.success ? selected.data : 'french';
  const frenchFocus = initialSubject === 'french';
  const parsedLanguage = languageSchema.safeParse(language);
  const initialLanguage = frenchFocus ? 'fr' : parsedLanguage.success ? parsedLanguage.data : initialSubject === 'english' ? 'en' : 'fr';
  if (initialSubject !== 'english') return <StudioEntry initialSubject={initialSubject} initialDemo={example} />;
  return <Workspace key={`${demo ?? ''}:${subject ?? ''}:${initialLanguage}`} initialDemo={example} initialSubject={initialSubject} initialLanguage={initialLanguage} frenchFocus={frenchFocus} />;
}
