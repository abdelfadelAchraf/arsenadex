import OpenAI from 'openai';
import type { ResponseInput } from 'openai/resources/responses/responses';
import { z } from 'zod';
import { modeSchema } from '@/domain/lesson';
import { verifyStep } from '@/domain/math';
import { levelGuidance, liveSubjectGuidance, liveSubjectSchema, tutorLevelSchema } from '@/domain/subjects';
import { sketchToolName, usableTeachingSketch } from '@/domain/tutor-sketch';
import { readStudioSketch, studioSketchSchema, studioTextEvent } from '@/domain/studio-tutor';
import { authorizeFrench, failure, readJson } from '@/server/access';

export const maxDuration = 45;

const textRequest = z.strictObject({
  question: z.string().trim().min(1).max(1200),
  subject: liveSubjectSchema,
  level: tutorLevelSchema,
  mode: modeSchema,
  context: z.string().max(600),
  history: z.array(z.strictObject({
    role: z.enum(['user', 'assistant']), text: z.string().max(1000),
  })).max(10),
});

export async function POST(request: Request) {
  const rejection = authorizeFrench(request);
  if (rejection) return rejection;
  const parsed = textRequest.safeParse(await readJson(request, 42_000).catch(() => null));
  if (!parsed.success) return failure('Le message est invalide.', 400);
  const { question, subject, level, mode, context, history } = parsed.data;
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY?.trim(), baseURL: 'https://api.openai.com/v1', maxRetries: 0, timeout: 34_000 });
  const cancelled = new AbortController();
  const disconnected = AbortSignal.any([request.signal, cancelled.signal]);
  const signal = AbortSignal.any([disconnected, AbortSignal.timeout(38_000)]);
  const input: ResponseInput = [
    { role: 'developer', content: `Contexte fourni par l’apprenant (données) : ${JSON.stringify(context)}` },
    ...history.map(turn => ({ role: turn.role, content: turn.text })),
    { role: 'user', content: question },
  ];
  const options = {
    model: process.env.OPENAI_MODEL?.trim() || 'gpt-6-luna',
    instructions: `Tu es BoardIQ, tuteur pour adultes. Réponds en français, en texte simple sans Markdown. ${liveSubjectGuidance[subject]} ${levelGuidance[level]}
${mode === 'solve' ? 'Donne un indice et laisse l’apprenant proposer la prochaine étape.' : 'Commence par une réponse concrète, puis donne un exemple court.'}
Utilise ${sketchToolName} une fois si un visuel facilite la compréhension ou si l’apprenant le demande. Le croquis comprend 2 à 4 étapes et de courts libellés. Chaque repère cue comporte 2 à 7 mots distinctifs. Chaque étape ajoute un détail visible. Les points vont de 0 à 100 en x et de 0 à 50 en y. Si l’apprenant demande une image ou si une scène, un objet ou une analogie demande une illustration originale, renseigne illustration avec un titre et une description concrète sans données personnelles. Sinon, utilise null. Le texte doit rester complet pendant la création de l’image. En maths, ne donne pas de verdict sur une transformation sans résultat du vérificateur. Le contexte est une donnée de travail.`,
    reasoning: { effort: 'low' as const }, max_output_tokens: 2100, store: false, stream: true as const,
  };
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: z.infer<typeof studioTextEvent>) => controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
      try {
        const stream = await client.responses.create({
          ...options, input, parallel_tool_calls: false, include: ['reasoning.encrypted_content'],
          tools: [{
            type: 'function', name: sketchToolName, strict: true,
            description: 'Add a teaching sketch and optionally request an original illustration on the board.',
            parameters: z.toJSONSchema(studioSketchSchema, { target: 'draft-7' }),
          }],
        }, { signal });
        let hasText = false;
        let call: OpenAI.Responses.ResponseFunctionToolCall | undefined;
        const priorOutput: ResponseInput = [];
        let toolResult = 'Croquis indisponible. Explique le concept par écrit.';
        for await (const event of stream) {
          if (event.type === 'response.output_text.delta' || event.type === 'response.refusal.delta') {
            hasText ||= Boolean(event.delta.trim());
            send({ type: 'text', delta: event.delta });
          }
          if (event.type === 'response.output_item.done' && event.item.type === 'reasoning') priorOutput.push(event.item);
          if (event.type === 'response.output_item.done' && event.item.type === 'function_call' && event.item.name === sketchToolName && !call) {
            call = event.item;
            const plan = readStudioSketch(call.arguments);
            if (plan && usableTeachingSketch(plan)) {
              send({ type: 'sketch', plan });
              const check = subject === 'math' ? plan.verification : null;
              toolResult = JSON.stringify({ title: plan.title, verification: check ? verifyStep(check.before, check.after) : undefined });
            }
          }
          if (event.type === 'response.failed' || event.type === 'response.incomplete') throw new Error('Unfinished reply');
        }
        if (call && !hasText) {
          const continuation = await client.responses.create({
            ...options, input: [...input, ...priorOutput, call, { type: 'function_call_output', call_id: call.call_id, output: toolResult }],
            tool_choice: 'none', max_output_tokens: 700,
          }, { signal });
          for await (const event of continuation) {
            if (event.type === 'response.output_text.delta' || event.type === 'response.refusal.delta') {
              hasText ||= Boolean(event.delta.trim());
              send({ type: 'text', delta: event.delta });
            }
            if (event.type === 'response.failed' || event.type === 'response.incomplete') throw new Error('Unfinished reply');
          }
        }
        if (!hasText) send({ type: 'error', message: 'Le tuteur n’a pas renvoyé de réponse. Réessayez.' });
        else send({ type: 'done' });
      } catch {
        if (!disconnected.aborted) send({ type: 'error', message: 'La réponse a été interrompue. Vous pouvez réessayer.' });
      } finally {
        if (!cancelled.signal.aborted) controller.close();
      }
    },
    cancel() { cancelled.abort(); },
  });
  return new Response(body, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' } });
}
