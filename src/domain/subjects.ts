import { z } from 'zod';

export const subjectSchema = z.enum(['math', 'coding', 'english', 'french']);
export type Subject = z.infer<typeof subjectSchema>;
export const liveSubjectSchema = z.enum(['french', 'math', 'coding']);
export type LiveSubject = z.infer<typeof liveSubjectSchema>;
export const tutorLevelSchema = z.enum(['beginner', 'intermediate', 'advanced']);
export type TutorLevel = z.infer<typeof tutorLevelSchema>;
export const levelGuidance: Record<TutorLevel, string> = {
  beginner: 'Pars d’un exemple concret, définis les mots nouveaux et avance par petits pas.',
  intermediate: 'Rappelle brièvement le principe, puis compare deux cas ou montre une erreur courante.',
  advanced: 'Explique le raisonnement et ses limites, puis pose une question de transfert.',
};
export const liveSubjectGuidance: Record<LiveSubject, string> = {
  french: 'Enseigne la grammaire française avec des exemples naturels. Pour les temps, mets en scène un décor qui dure et un événement, ou transforme une phrase étape par étape. Les exemples restent en français.',
  math: 'Enseigne les mathématiques. Fais apparaître les relations visuelles, les équations ou une frise étape par étape. Pour une transformation linéaire proposée explicitement par l’élève, demande la vérification du tableau avant de donner un verdict.',
  coding: 'Enseigne la programmation. Trace mentalement le flot de contrôle et les changements de variables. Affiche les lignes de code et les valeurs au fil des étapes. N’exécute jamais le code soumis.',
};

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
