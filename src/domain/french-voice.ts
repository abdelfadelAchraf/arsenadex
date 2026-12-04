import { z } from 'zod';
import { diagramSchema, validDiagram } from './subjects';

export const illustrationIcons = ['rain', 'train', 'clock', 'book', 'letter', 'talk', 'person', 'sun', 'pencil', 'check', 'spark', 'shirt'] as const;
export const illustrationSchema = z.object({
  title: z.string(), layout: z.enum(['contrast', 'sequence']),
  panels: z.array(z.object({ icon: z.enum(illustrationIcons), label: z.string() })),
});
export type Illustration = z.infer<typeof illustrationSchema>;
export const validIllustration = (drawing: Illustration) => drawing.title.trim().length > 0 && drawing.title.length <= 64 &&
  drawing.panels.length >= 2 && drawing.panels.length <= 3 && drawing.panels.every(panel => panel.label.trim().length > 0 && panel.label.length <= 42);

const sceneSchema = z.object({ narration: z.string(), boardText: z.string().nullable(), diagram: diagramSchema.nullable(), illustration: illustrationSchema.nullable() });
export const frenchReplySchema = z.object({ overview: z.string(), scenes: z.array(sceneSchema), challenge: z.string().nullable() });
export type FrenchScene = Omit<z.infer<typeof sceneSchema>, 'illustration'> & { illustration?: Illustration | null };

export const maxRecordingSeconds = 20;
export const recordingSampleRate = 16_000;
export const maxWavBytes = 44 + maxRecordingSeconds * recordingSampleRate * 2;

export function usableFrenchScenes(scenes: FrenchScene[]): FrenchScene[] {
  return scenes.slice(0, 3).flatMap(({ narration, boardText, diagram, illustration }) => {
    const spoken = narration.trim();
    if (!spoken || spoken.length > 420) return [];
    return [{ narration: spoken, boardText: boardText?.trim().slice(0, 100) || null, diagram: diagram && validDiagram(diagram) ? diagram : null,
      illustration: illustration && validIllustration(illustration) ? illustration : null }];
  });
}
