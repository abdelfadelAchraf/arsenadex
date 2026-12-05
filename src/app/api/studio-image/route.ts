import OpenAI from 'openai';
import { imageBriefSchema, studioImageSchema } from '@/domain/studio-tutor';
import { authorizeFrench, failure, readJson, result, validImage } from '@/server/access';

export const maxDuration = 60;

export async function POST(request: Request) {
  const rejection = authorizeFrench(request);
  if (rejection) return rejection;
  const parsed = imageBriefSchema.safeParse(await readJson(request, 6000).catch(() => null));
  if (!parsed.success) return failure('La demande d’illustration est invalide.', 400);
  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY?.trim(), baseURL: 'https://api.openai.com/v1', maxRetries: 0, timeout: 48_000 });
    const response = await client.images.generate({
      model: process.env.OPENAI_STUDIO_IMAGE_MODEL?.trim() || 'gpt-image-2.6-flare',
      prompt: `Illustration pédagogique pour adultes, claire et lisible sur un tableau blanc. Composition simple, fond crème doux, sans texte ni filigrane. Sujet : ${parsed.data.prompt}`,
      n: 1, size: '1024x1024', quality: 'low', output_format: 'webp', output_compression: 75,
    }, { signal: request.signal });
    const image = studioImageSchema.safeParse(`data:image/webp;base64,${response.data?.[0]?.b64_json ?? ''}`);
    if (!image.success || !validImage(image.data)) return failure('L’illustration reçue est inutilisable.', 502);
    return result({ image: image.data });
  } catch (error) {
    if (!request.signal.aborted) console.warn('[boardiq/studio-image]', error instanceof OpenAI.APIError ? error.code : 'generation_failed');
    return failure('L’illustration n’a pas pu être générée.', 502);
  }
}
