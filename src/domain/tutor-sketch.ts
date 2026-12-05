import { z } from 'zod';

export const sketchToolName = 'draw_teaching_sketch';
const sketchPoint = z.strictObject({ x: z.number().int().min(0).max(100), y: z.number().int().min(0).max(50) });
const stroke = z.strictObject({
  color: z.enum(['green', 'violet', 'amber', 'ink']),
  points: z.array(sketchPoint).min(2).max(14),
});
const label = z.strictObject({
  x: z.number().int().min(15).max(85),
  y: z.number().int().min(3).max(47),
  text: z.string().trim().min(1).max(26),
});
const codeLines = z.array(z.string().max(72)).max(6);

export const tutorSketchSchema = z.strictObject({
  title: z.string().trim().min(1).max(64),
  progress: z.strictObject({ current: z.number().int().min(1).max(4), total: z.number().int().min(2).max(4) }).optional(),
  strokes: z.array(stroke).max(16),
  labels: z.array(label).max(8),
  details: z.strictObject({
    code: codeLines,
    split: z.boolean().optional(),
    activeLine: z.number().int().min(1).max(6).nullable(),
    trace: z.array(z.string().max(72)).max(4),
    equations: z.array(z.string().max(72)).max(4),
  }).optional(),
});

export type TutorSketch = z.infer<typeof tutorSketchSchema>;

export const teachingSketchSchema = z.strictObject({
  title: tutorSketchSchema.shape.title,
  code: codeLines,
  steps: z.array(z.strictObject({
    cue: z.string().trim().min(5).max(48),
    strokes: z.array(stroke).max(4),
    labels: z.array(label).max(2),
    activeLine: z.number().int().min(1).max(6).nullable(),
    trace: z.string().trim().min(1).max(72).nullable(),
    equation: z.string().trim().min(1).max(72).nullable(),
  })).min(2).max(4),
  verification: z.strictObject({
    before: z.string().min(1).max(240),
    after: z.string().min(1).max(240),
  }).nullable(),
});

export type TeachingSketch = z.infer<typeof teachingSketchSchema>;

export function cueWords(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function usableTeachingSketch(sketch: TeachingSketch) {
  const cues = sketch.steps.map(step => cueWords(step.cue));
  return cues.every(words => words.length >= 2 && words.length <= 7)
    && new Set(cues.map(words => words.join(' '))).size === cues.length
    && sketch.steps.every(step => (step.activeLine === null || step.activeLine <= sketch.code.length)
      && Boolean(step.strokes.length || step.labels.length || step.equation || step.trace || step.activeLine));
}

export function visibleSketch(plan: TeachingSketch, count: number): TutorSketch {
  const steps = plan.steps.slice(0, count);
  const hasDetails = plan.code.length > 0 || plan.steps.some(step => step.trace || step.equation);
  const hasDrawing = plan.steps.some(step => step.strokes.length || step.labels.length);
  return {
    title: plan.title,
    progress: { current: count, total: plan.steps.length },
    strokes: steps.flatMap(step => step.strokes),
    labels: steps.flatMap(step => step.labels),
    details: {
      code: plan.code,
      split: hasDetails && hasDrawing,
      activeLine: steps.findLast(step => step.activeLine !== null)?.activeLine ?? null,
      trace: steps.flatMap(step => step.trace ? [step.trace] : []),
      equations: steps.flatMap(step => step.equation ? [step.equation] : []),
    },
  };
}
