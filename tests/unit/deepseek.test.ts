import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { requestFlash } from '../../src/server/deepseek';

const options = { schema: z.object({ reply: z.string() }), name: 'reply', instructions: 'Explain briefly.', input: [{ role: 'user', content: 'Help' }] as const, tokenLimit: 500 };
const message = (text: string) => ({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] });
const response = (...output: object[]) => Response.json({ object: 'response', status: 'completed', output });

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('uses the DeepSeek key and Flash Responses payload for a multimodal request', async () => {
  vi.stubEnv('DEEPSEEK_API_KEY', 'example-deepseek-key');
  const image = { type: 'input_image' as const, detail: 'auto' as const, image_url: 'data:image/png;base64,AA==' };
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    expect(url).toBe('https://api.deepseek.com/responses');
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer example-deepseek-key');
    expect(JSON.parse(String(init.body))).toMatchObject({
      model: 'deepseek-flash', reasoning: { effort: 'none' }, max_output_tokens: 500,
      input: [{ role: 'user', content: [image] }], text: { format: { type: 'json_schema', name: 'reply' } },
    });
    return response(message('{"reply":"Hint"}'));
  });
  vi.stubGlobal('fetch', fetch);
  await expect(requestFlash({ ...options, input: [{ role: 'user', content: [image] }] })).resolves.toEqual({ reply: 'Hint' });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('passes exact verification results back with tools disabled on the final turn', async () => {
  vi.stubEnv('DEEPSEEK_API_KEY', 'example-deepseek-key');
  const toolCall = { type: 'function_call', name: 'check_solution_step', call_id: 'call_1', arguments: '{"before":"3x + 5 = 14","after":"3x = 14 + 5"}' };
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
    .mockResolvedValueOnce(response(toolCall))
    .mockResolvedValueOnce(response(message('{"reply":"Check the sign."}')));
  vi.stubGlobal('fetch', fetch);
  await requestFlash({ ...options, input: [...options.input], allowVerifier: true });
  expect(fetch).toHaveBeenCalledTimes(2);
  const body = JSON.parse(String(fetch.mock.calls[1][1].body));
  expect(body.tool_choice).toBe('none');
  expect(body.input.slice(-2)).toEqual([toolCall, { type: 'function_call_output', call_id: 'call_1', output: '{"verdict":"incorrect","reason":"sign"}' }]);
});

it('rejects provider output that fails the response schema without retrying', async () => {
  vi.stubEnv('DEEPSEEK_API_KEY', 'example-deepseek-key');
  const fetch = vi.fn().mockResolvedValue(response(message('{"reply":42}')));
  vi.stubGlobal('fetch', fetch);
  await expect(requestFlash({ ...options, input: [...options.input] })).rejects.toThrow(z.ZodError);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('never falls back to the OpenAI key for DeepSeek', async () => {
  vi.stubEnv('DEEPSEEK_API_KEY', undefined);
  vi.stubEnv('OPENAI_API_KEY', 'example-openai-key');
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  await expect(requestFlash({ ...options, input: [...options.input] })).rejects.toThrow('Missing DeepSeek API key');
  expect(fetch).not.toHaveBeenCalled();
});
