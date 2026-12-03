import OpenAI from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import type { ResponseInput } from 'openai/resources/responses/responses';
import { z } from 'zod';
import { verifyStep } from '../domain/math';

const verificationInput = z.object({ before: z.string().min(1).max(240), after: z.string().min(1).max(240) }).strict();
const verifier = {
  type: 'function', name: 'check_solution_step', strict: true,
  description: 'Compare the exact solution sets of two supported linear equations.',
  parameters: z.toJSONSchema(verificationInput),
} as const;

function executeVerification(value: string) {
  const invalid = { verdict: 'unsupported', reason: 'invalid_arguments' };
  if (value.length > 4096) return invalid;
  try {
    const args = verificationInput.safeParse(JSON.parse(value));
    return args.success ? verifyStep(args.data.before, args.data.after) : invalid;
  } catch {
    return invalid;
  }
}

export async function requestFlash<S extends z.ZodType>({ schema, name, instructions, input, tokenLimit, allowVerifier = false, signal: callerSignal, onUsage }: {
  schema: S; name: string; instructions: string; input: ResponseInput; tokenLimit: number; allowVerifier?: boolean;
  signal?: AbortSignal; onUsage?: (usage: { inputTokens: number; outputTokens: number }) => void;
}): Promise<z.output<S>> {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) throw new Error('Missing DeepSeek API key');
  const client = new OpenAI({ apiKey, baseURL: 'https://api.deepseek.com', organization: null, project: null, maxRetries: 0 });
  const timeout = AbortSignal.timeout(18_000);
  const signal = callerSignal ? AbortSignal.any([callerSignal, timeout]) : timeout;
  const options = {
    model: 'deepseek-flash', instructions, input, reasoning: { effort: 'none' as const },
    max_output_tokens: tokenLimit, text: { format: zodTextFormat(schema, name) },
  };
  let response = await client.responses.create({ ...options, ...(allowVerifier && { tools: [verifier] }) }, { signal });
  if (response.usage) onUsage?.({ inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens });
  const calls = response.output.flatMap(item => item.type === 'function_call' ? [item] : []);
  if (calls.length) {
    if (!allowVerifier || calls.length > 8 || new Set(calls.map(call => call.call_id)).size !== calls.length ||
      calls.some(call => call.name !== verifier.name)) throw new Error('Unexpected verification calls');
    response = await client.responses.create({ ...options, tools: [verifier], tool_choice: 'none', input: [
      ...input, ...calls,
      ...calls.map(call => ({ type: 'function_call_output' as const, call_id: call.call_id, output: JSON.stringify(executeVerification(call.arguments)) })),
    ] }, { signal });
  }
  if (response.status !== 'completed' || !response.output_text?.trim() || response.output.some(item => item.type === 'function_call')) {
    throw new Error('DeepSeek did not complete a structured reply');
  }
  return schema.parse(JSON.parse(response.output_text));
}
