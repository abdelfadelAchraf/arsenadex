import { z } from 'zod';
import { isolateLinear, solveLinear, verifyStep } from './math';
import { diagramSchema, subjectSchema, validDiagram } from './subjects';

export const languageSchema = z.enum(['en', 'fr', 'ary']);
export type Language = z.infer<typeof languageSchema>;
export const modeSchema = z.enum(['teach', 'solve']);
export type Mode = z.infer<typeof modeSchema>;

export const practiceSchema = z.object({
  question: z.string(), choices: z.array(z.string()), answer: z.number().int(), hint: z.string(), explanation: z.string(),
});
const segmentSchema = z.object({ equation: z.string(), explanation: z.string() });
const baseLessonSchema = z.object({
  problem: z.string(), topic: z.string(),
  equation: z.string().nullable(),
  graph: z.object({ a: z.number(), b: z.number(), c: z.number() }).nullable(),
});
export const lessonSchema = baseLessonSchema.extend({
  subject: subjectSchema.optional(), practice: practiceSchema.nullable().optional(),
  segments: z.array(segmentSchema.extend({ diagram: diagramSchema.nullable().optional() })),
});
export const liveLessonSchema = baseLessonSchema.extend({
  subject: subjectSchema, practice: practiceSchema.nullable(),
  segments: z.array(segmentSchema.extend({ diagram: diagramSchema.nullable() })),
});
export type Lesson = z.infer<typeof lessonSchema>;
export type Graph = NonNullable<Lesson['graph']>;

const explanations = {
  en: ['Collect the terms with x on one side and the constants on the other. Whatever you do to one side, do to the other.', 'Divide both sides by the coefficient of x to isolate it.'],
  fr: ['Regroupe les termes en x d’un côté et les constantes de l’autre. Applique la même opération aux deux membres.', 'Divise les deux membres par le coefficient de x pour l’isoler.'],
  ary: ['جمع الحدود اللي فيها x فجهة والأعداد فجهة أخرى. دير نفس العملية فالجهتين.', 'قسم الجهتين على المعامل ديال x باش تخليها بوحدها.'],
};

export function localLesson(input: string, language: Language): Lesson | null {
  const problem = input.trim();
  if (/^f\(x\)\s*=\s*x(?:²|\^2)\s*[-−]\s*4x\s*\+\s*3$/i.test(problem)) {
    const captions = {
      en: ['The curve crosses the horizontal axis at 1 and 3.', 'The vertex is halfway between the roots. At x = 2, the function equals −1.'],
      fr: ['La courbe coupe l’axe horizontal en 1 et 3.', 'Le sommet est à mi-chemin entre les racines. Pour x = 2, la fonction vaut −1.'],
      ary: ['المنحنى كيقطع المحور الأفقي فـ 1 و 3.', 'الرأس كاين فالوسط بين الجذور. ملي x = 2 القيمة هي −1.'],
    }[language];
    return { problem, topic: 'Quadratic functions', equation: null, graph: { a: 1, b: -4, c: 3 }, segments: [
      { equation: 'f(x) = (x-1)(x-3)', explanation: captions[0] },
      { equation: 'V = (2,-1)', explanation: captions[1] },
    ] };
  }
  const solution = solveLinear(problem);
  if (solution === null) return null;
  const [opening, closing] = explanations[language];
  const isolated = isolateLinear(problem);
  const answer = `x = ${solution}`;
  const canonical = (value: string) => value.replace(/\s/g, '').toLowerCase();
  const segments = [
    { equation: problem, explanation: opening },
    ...(isolated && canonical(isolated) !== canonical(problem) && isolated !== answer ? [{ equation: isolated, explanation: closing }] : []),
    { equation: answer, explanation: {
      en: 'Substitute this value into the original equation to check both sides.',
      fr: 'Remplace x par cette valeur dans l’équation de départ pour vérifier les deux membres.',
      ary: 'عوّض x بهاد القيمة فالمعادلة الأصلية باش تتأكد من الجهتين.',
    }[language] },
  ];
  return { problem, topic: 'Linear equations', equation: problem, graph: null, segments };
}

export function validateLesson(lesson: Lesson) {
  if (!lesson.problem.trim() || lesson.problem.length > 500 || !lesson.topic.trim() || lesson.topic.length > 80 || lesson.segments.length < 1 || lesson.segments.length > 8) return false;
  if (lesson.subject && lesson.subject !== 'math' && (lesson.equation !== null || lesson.graph !== null || !lesson.practice)) return false;
  if (lesson.graph && Object.values(lesson.graph).some(value => !Number.isFinite(value) || Math.abs(value) > 100)) return false;
  if (lesson.equation !== null && solveLinear(lesson.equation) === null) return false;
  const practice = lesson.practice;
  if (practice && (!practice.question.trim() || practice.question.length > 260 || practice.choices.length < 2 ||
    practice.choices.length > 4 || new Set(practice.choices.map(choice => choice.trim())).size !== practice.choices.length ||
    practice.choices.some(choice => !choice.trim() || choice.length > 110) || practice.answer < 0 || practice.answer >= practice.choices.length ||
    !practice.hint.trim() || practice.hint.length > 400 || !practice.explanation.trim() || practice.explanation.length > 600)) return false;
  return lesson.segments.every(step => step.equation.trim() && step.equation.length <= 240 && step.explanation.trim() && step.explanation.length <= 1000 &&
    (!step.diagram || validDiagram(step.diagram)) &&
    (!lesson.equation || verifyStep(lesson.equation, step.equation).verdict === 'correct'));
}

export function hint(reason: string, language: Language) {
  const hints: Record<Language, Record<string, string>> = {
    en: { equivalent: 'That step keeps the same solution. What can you do next?', sign: 'Look at the sign. What happens if you apply the same operation to both sides?', arithmetic: 'Calculate each side again and compare the results.', division_by_zero: 'Division by zero is undefined. Try a nonzero operation.', changed_solution: 'This step changes the solution. Check what changed on each side.', unsupported_expression: 'I can check a one-variable linear equation. Try typing the complete equation.' },
    fr: { equivalent: 'Cette étape conserve la solution. Quelle est la prochaine étape ?', sign: 'Vérifie le signe. Que se passe-t-il si tu appliques la même opération aux deux membres ?', arithmetic: 'Recalcule les deux membres et compare les résultats.', division_by_zero: 'La division par zéro est indéfinie.', changed_solution: 'Cette étape change la solution. Vérifie les deux membres.', unsupported_expression: 'Saisis une équation linéaire complète à une inconnue.' },
    ary: { equivalent: 'هاد الخطوة خلات نفس الحل. شنو الخطوة الجاية؟', sign: 'شوف الإشارة. شنو كيوقع إلا درتي نفس العملية فالجهتين؟', arithmetic: 'عاود حسب الجهتين وقارن النتائج.', division_by_zero: 'ما يمكنش تقسم على صفر.', changed_solution: 'هاد الخطوة بدلات الحل. راجع الجهتين.', unsupported_expression: 'كتب معادلة خطية كاملة بمجهول واحد.' },
  };
  return hints[language][reason] ?? hints[language].unsupported_expression;
}
