import { z } from 'zod';
import { teachingSketchSchema } from './tutor-sketch';

export const imageBriefSchema = z.strictObject({
  title: z.string().trim().min(1).max(100),
  prompt: z.string().trim().min(10).max(900),
});
export type ImageBrief = z.infer<typeof imageBriefSchema>;
export const studioSketchSchema = teachingSketchSchema.extend({ illustration: imageBriefSchema.nullable() });
export function readStudioSketch(value: string) {
  if (value.length > 12_000) return undefined;
  try { return studioSketchSchema.safeParse(JSON.parse(value)).data; }
  catch { return undefined; }
}
export const studioImageSchema = z.string().max(800_000).regex(/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/);
export const studioTextEvent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), delta: z.string().max(4000) }),
  z.object({ type: z.literal('sketch'), plan: studioSketchSchema }),
  z.object({ type: z.literal('error'), message: z.string().max(200) }),
  z.object({ type: z.literal('done') }),
]);
