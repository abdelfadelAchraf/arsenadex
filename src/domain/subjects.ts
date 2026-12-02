import { z } from 'zod';

export const subjectSchema = z.enum(['math', 'coding', 'english', 'french']);
export type Subject = z.infer<typeof subjectSchema>;

export const subjects = {
  math: { name: 'Math', description: 'Make the reasoning behind each step visible.', placeholder: 'Solve 3x + 5 = 14', tutor: 'Explain the reasoning and check supported linear algebra with the exact verifier.' },
  coding: { name: 'Coding', description: 'Trace a program and see how its values change.', placeholder: 'How does a for loop work?', tutor: 'Teach introductory programming and debugging with short code examples and variable traces. Reason about snippets without executing them.' },
  english: { name: 'English grammar', description: 'Understand the rule and apply it in everyday writing.', placeholder: 'When should I use the present perfect?', tutor: 'Teach English grammar using natural adult examples. Keep English examples intact when explaining in another language. Distinguish usage and register where relevant.' },
  french: { name: 'French grammar', description: 'Practice the patterns behind clear, natural French.', placeholder: 'Quand utilise-t-on l’imparfait ?', tutor: 'Teach French grammar with natural examples, preserving French spelling and accents regardless of explanation language.' },
} satisfies Record<Subject, { name: string; description: string; placeholder: string; tutor: string }>;

export const diagramSchema = z.object({
  kind: z.enum(['flow', 'timeline', 'contrast']),
  title: z.string(),
  labels: z.array(z.string()),
});
export type Diagram = z.infer<typeof diagramSchema>;

export function validDiagram(diagram: Diagram) {
  return diagram.title.trim().length > 0 && diagram.title.length <= 56 && diagram.labels.length >= 2 &&
    diagram.labels.length <= 3 && (diagram.kind !== 'contrast' || diagram.labels.length === 2) &&
    diagram.labels.every(label => label.trim().length > 0 && label.length <= 34);
}
