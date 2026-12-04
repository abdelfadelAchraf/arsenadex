import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { performance } from 'node:perf_hooks';

const { BOARDIQ_SMOKE_URL, BOARDIQ_ACCESS_CODE } = process.env;
if (!BOARDIQ_SMOKE_URL || !BOARDIQ_ACCESS_CODE) {
  process.exitCode = 1;
  console.error('Set BOARDIQ_SMOKE_URL and BOARDIQ_ACCESS_CODE in the environment before running the live smoke test.');
} else {
  const base = new URL(BOARDIQ_SMOKE_URL);
  if (base.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(base.hostname)) {
    throw new Error('Use localhost or an HTTPS deployment for the live smoke test.');
  }
  async function check(route, data) {
    const start = performance.now();
    const headers = { 'Content-Type': 'application/json', 'x-boardiq-code': BOARDIQ_ACCESS_CODE };
    const bypass = process.env.BOARDIQ_VERCEL_BYPASS;
    if (bypass) headers['x-vercel-protection-bypass'] = bypass;
    const response = await fetch(new URL(`/api/${route}`, base), {
      method: 'POST', headers, body: JSON.stringify(data), redirect: 'error', signal: AbortSignal.timeout(25_000),
    });
    assert(response.ok, `${route} returned HTTP ${response.status}`);
    console.log(`${route}: ${response.status} in ${Math.round(performance.now() - start)} ms`);
    return response.json();
  }

  if (process.env.BOARDIQ_SMOKE_VOICE === 'true') {
    const credential = await check('realtime', {});
    assert(typeof credential.secret === 'string' && credential.secret.length > 0);
  }
  const reply = await check('tutor', {
    question: 'Why should I do the same thing on both sides?', problem: '3x + 5 = 14',
    mode: 'solve', language: 'en', history: [],
  });
  assert(typeof reply.reply === 'string' && reply.reply.length > 0);

  for (const [subject, language, value] of [
    ['coding', 'en', 'Explain how a running total changes when iterating over [4, 7, 8].'],
    ['english', 'en', 'Explain the difference between since Monday and for two days.'],
    ['french', 'fr', 'Explique la différence entre « ce » et « se » avec deux exemples.'],
  ]) {
    const analysis = await check('analyze', { subject, language, source: { kind: 'text', value } });
    assert.equal(analysis.kind, 'lesson', `${subject} should generate a lesson`);
    assert.equal(analysis.lesson.subject, subject);
    assert(analysis.lesson.segments.length > 0 && analysis.lesson.practice?.choices.length >= 2, `${subject} should include practice`);
  }

  const illustrated = await check('tutor', {
    subject: 'coding', question: 'Please draw a three-stage flow diagram showing input, processing, and output.',
    problem: null, mode: 'teach', language: 'en', history: [],
  });
  assert(illustrated.diagram?.labels.length >= 2, 'Expected a structured tutor diagram for an explicit request');

  const supports = { '.png': 'png', '.jpg': 'jpeg', '.jpeg': 'jpeg', '.webp': 'webp' };
  async function image(path) {
    const type = supports[extname(path).toLowerCase()];
    assert(type, 'Use a PNG, JPEG, or WebP fixture.');
    const content = await readFile(path);
    assert(content.length <= 3_000_000, 'Fixture exceeds the documented upload limit.');
    return `data:image/${type};base64,${content.toString('base64')}`;
  }

  const [exercise, step] = process.argv.slice(2);
  if (exercise) {
    const analysis = await check('analyze', { language: 'en', source: { kind: 'image', value: await image(exercise) } });
    assert.equal(analysis.kind, 'lesson');
    assert.equal(analysis.lesson.equation?.replace(/\s/g, ''), '3x+5=14');
  }
  if (step) {
    const observation = await check('observe', { before: '3x + 5 = 14', image: await image(step), revision: 1 });
    assert.equal(observation.kind, 'candidate');
    assert.equal(observation.revision, 1);
    assert.equal(observation.verification.verdict, 'incorrect');
    assert.equal(observation.verification.reason, 'sign');
  }
  if (!exercise || !step) console.log('Pass both fixture paths to check live exercise and student ink recognition.');
}
