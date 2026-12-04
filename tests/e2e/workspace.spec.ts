import { expect, test } from '@playwright/test';

test('takes a learner from the coding track through a visual walkthrough, hint, and retry', async ({ page }) => {
  await page.goto('/learn?demo=loop');
  await expect(page.getByRole('button', { name: 'Coding', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('img', { name: /One pass through the loop/ })).toBeVisible();
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByRole('img', { name: /Trace the running total/ })).toBeVisible();
  await page.getByRole('radio', { name: '4', exact: true }).check();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText(/Use just the first two passes/)).toBeVisible();
  await page.getByRole('radio', { name: '6', exact: true }).check();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText(/making the total 6/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('link', { name: 'Change lesson' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'After 4 → 6' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('opens both grammar subjects and preserves the pasted French text', async ({ page }) => {
  await page.goto('/learn?demo=perfect');
  await expect(page.getByRole('img', { name: /A finished time in the past/ })).toBeVisible();
  await page.getByLabel('Mode', { exact: true }).selectOption('solve');
  await page.getByRole('radio', { name: 'I sent the invoice last Friday.' }).check();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText(/so “I sent” fits/)).toBeVisible();
  await page.getByRole('button', { name: 'French grammar', exact: true }).click();
  await page.getByRole('button', { name: /Imparfait et passé composé/ }).click();
  await expect(page.getByRole('img', { name: /Le décor et l’événement/ })).toBeVisible();
  await page.getByRole('radio', { name: 'lisais', exact: true }).check();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText(/La lecture était en cours/)).toBeVisible();
});

test('routes a text question to the selected subject and draws a mocked tutor diagram only when supplied', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/tutor', route => {
    expect(route.request().postDataJSON().subject).toBe('coding');
    requests++;
    return route.fulfill({ json: requests === 1 ? { reply: 'Try tracing a single value.', diagram: null } : {
      reply: 'Follow each event in order.', diagram: { kind: 'flow', title: 'How a value moves', labels: ['Read input', 'Update total'] },
    } });
  });
  await page.goto('/learn?subject=coding');
  await page.getByText('Live AI access', { exact: true }).click();
  await page.getByLabel('Access code').fill('mock-code-only');
  await page.getByLabel('Ask a question').fill('How do I start?');
  await page.getByRole('button', { name: 'Send question' }).click();
  await expect(page.getByRole('list', { name: 'Conversation' })).toContainText('Try tracing a single value.');
  await expect(page.getByRole('img', { name: /How a value moves/ })).toHaveCount(0);
  await page.getByLabel('Ask a question').fill('Can you draw the flow?');
  await page.getByRole('button', { name: 'Send question' }).click();
  await expect(page.getByRole('img', { name: /How a value moves/ })).toBeVisible();
});

test('reads a guided French note with the browser speech engine and can stop it', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window.speechSynthesis, 'getVoices', { value: () => [] });
    Object.defineProperty(window.speechSynthesis, 'speak', { value: (note: SpeechSynthesisUtterance) => {
      document.body.dataset.readingLanguage = note.lang;
      document.body.dataset.readingText = note.text;
      note.onstart?.(new Event('start') as SpeechSynthesisEvent);
    } });
    Object.defineProperty(window.speechSynthesis, 'cancel', { value: () => { delete document.body.dataset.readingLanguage; } });
  });
  await page.goto('/learn?demo=imperfect');
  await page.getByRole('button', { name: 'Écouter l’explication' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-reading-language', 'fr-FR');
  await expect(page.locator('body')).toHaveAttribute('data-reading-text', /Il pleuvait décrit/);
  await page.getByRole('button', { name: 'Interrompre' }).click();
  await expect(page.getByRole('button', { name: 'Réécouter' })).toBeVisible();
});

test('walks through a sign error, hint, and verified correction', async ({ page }) => {
  await page.goto('/learn?demo=linear');
  await expect(page.getByText('Step 1 of 3')).toBeVisible();
  await page.getByLabel('Mode', { exact: true }).selectOption('solve');
  await page.getByLabel('Your next equation').fill('3x = 14 + 5');
  await page.getByRole('button', { name: 'Check step' }).click();
  await expect(page.getByText('CHECK THIS STEP', { exact: true })).toBeVisible();
  await expect(page.getByText(/Look at the sign/)).toBeVisible();
  await expect(page.locator('.canvas rect[stroke="#e25068"]')).toHaveCount(1);
  await page.getByLabel('Your next equation').fill('3x = 9');
  await page.getByRole('button', { name: 'Check step' }).click();
  await expect(page.getByText('STEP VERIFIED', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Show summary' }).click();
  await expect(page.getByText('Verified steps: 1 · Corrections: 1')).toBeVisible();
});

test('plots the parabola and keeps the board when changing tutor language', async ({ page }) => {
  await page.goto('/learn?subject=math');
  await page.getByRole('button', { name: /Parabola/ }).click();
  await expect(page.getByRole('img', { name: 'Polynomial graph' })).toBeVisible();
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByText('Step 2 of 2')).toBeVisible();
  await page.getByLabel('Tutor language').selectOption('fr');
  await expect(page.getByText(/sommet est à mi-chemin/)).toBeVisible();
  await expect(page.getByRole('img', { name: 'Polynomial graph' })).toBeVisible();
});

test('renders and draws on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto('/learn?subject=math');
  const board = page.locator('.canvas');
  await board.scrollIntoViewIfNeeded();
  const box = await board.boundingBox();
  if (!box) throw new Error('Board unavailable');
  await page.mouse.move(box.x + 45, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 110, box.y + 115, { steps: 8 });
  await page.mouse.up();
  await expect(board.locator('polyline')).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(board.locator('polyline')).toHaveCount(0);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(board.locator('polyline')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('serves deterministic verification and guards token minting', async ({ request }) => {
  const verified = await request.post('/api/verify', { data: { before: '3x = 9', after: 'x = 3' } });
  expect(verified.status()).toBe(200);
  expect(await verified.json()).toMatchObject({ verdict: 'correct' });
  expect((await request.post('/api/verify', { data: { before: 'x = 1' } })).status()).toBe(400);
  expect([401, 503]).toContain((await request.post('/api/realtime', { data: {} })).status());
});

test('confirms a mocked handwriting result and ignores an older response after new ink', async ({ page }) => {
  let releaseStale: () => void = () => {};
  let reportStarted: () => void = () => {};
  const started = new Promise<void>(resolve => { reportStarted = resolve; });
  const stale = new Promise<void>(resolve => { releaseStale = resolve; });
  let requests = 0;
  await page.route('**/api/observe', async route => {
    const { revision } = route.request().postDataJSON();
    const isFirst = ++requests === 1;
    if (isFirst) { reportStarted(); await stale; }
    await route.fulfill({ json: { kind: 'candidate', revision, transcription: isFirst ? '3x = 19' : '3x = 9', verification: { verdict: 'correct', reason: 'equivalent' } } });
  });

  await page.goto('/learn?demo=linear');
  await page.getByLabel('Mode', { exact: true }).selectOption('solve');
  await page.getByText('Live AI access', { exact: true }).click();
  await page.getByLabel('Access code').fill('mock-code-only');
  const board = page.locator('.canvas');
  const box = await board.boundingBox();
  if (!box) throw new Error('Board unavailable');
  async function ink(offset: number) {
    if (!box) return;
    await page.mouse.move(box.x + 68 + offset, box.y + 105);
    await page.mouse.down();
    await page.mouse.move(box.x + 123 + offset, box.y + 158, { steps: 10 });
    await page.mouse.up();
  }
  await ink(0);
  await page.getByRole('button', { name: 'Check ink' }).click();
  await started;
  await ink(60);
  releaseStale();
  await page.getByRole('button', { name: 'Check ink' }).click();
  await expect(page.getByText('Does this match your writing?')).toBeVisible();
  await expect(page.getByText('3x = 19', { exact: true })).toHaveCount(0);
  await expect(page.getByText('STEP VERIFIED', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText('STEP VERIFIED', { exact: true })).toBeVisible();
});

test('restores an explicitly saved lesson after a reload', async ({ page }) => {
  await page.goto('/learn?demo=graph');
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByText('Local session', { exact: true }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Session saved on this device.');
  await page.goto('/learn?subject=math');
  await page.getByText('Local session', { exact: true }).click();
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.getByText('Step 2 of 2')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Polynomial graph' })).toBeVisible();
});

test('uses the text tutor after a mocked microphone denial', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => { throw new DOMException('Denied', 'NotAllowedError'); } });
  });
  await page.route('**/api/realtime', route => route.fulfill({ json: { secret: 'ek_mock', model: 'gpt-realtime' } }));
  await page.route('**/api/tutor', route => route.fulfill({ json: { reply: 'Think of the equation as a balance: apply the same operation to both sides.' } }));
  await page.goto('/learn?demo=linear');
  await page.getByText('Live AI access', { exact: true }).click();
  await page.getByLabel('Access code').fill('mock-code-only');
  await page.getByRole('button', { name: 'Connect voice' }).click();
  await expect(page.getByRole('status')).toContainText('Microphone access was denied');
  await page.getByLabel('Ask a question').fill('Why both sides?');
  await page.getByRole('button', { name: 'Send question' }).click();
  await expect(page.getByRole('list', { name: 'Conversation' })).toContainText('Think of the equation as a balance');
});
