import { expect, test } from '@playwright/test';

test('records once, reveals drawings on speech cues and replays without another API request', async ({ page }) => {
  let requests = 0;
  await page.addInitScript(() => {
    let utterance: SpeechSynthesisUtterance;
    Object.defineProperty(window.speechSynthesis, 'getVoices', { value: () => [] });
    Object.defineProperty(window.speechSynthesis, 'speak', { value: (next: SpeechSynthesisUtterance) => { utterance = next; } });
    Object.defineProperty(window.speechSynthesis, 'cancel', { value: () => {} });
    document.addEventListener('test-speech-start', () => utterance.onstart?.(new Event('start') as SpeechSynthesisEvent));
    document.addEventListener('test-speech-end', () => utterance.onend?.(new Event('end') as SpeechSynthesisEvent));
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => {
      const audio = new AudioContext();
      await audio.resume();
      const oscillator = audio.createOscillator();
      const output = audio.createMediaStreamDestination();
      oscillator.connect(output);
      oscillator.start();
      const track = output.stream.getAudioTracks()[0];
      const stop = track.stop.bind(track);
      track.stop = () => { stop(); if (audio.state !== 'closed') void audio.close(); };
      return output.stream;
    } });
  });
  await page.route('**/api/voice-turn', route => {
    requests++;
    expect(route.request().headers()['x-boardiq-code']).toBeUndefined();
    expect(route.request().postDataJSON().input).toMatchObject({ kind: 'audio', value: expect.stringMatching(/^UklGR/) });
    return route.fulfill({ json: { transcript: 'Quelle différence entre ces deux temps ?', overview: 'Distinguer le décor et l’action.', challenge: 'Inventez une scène dans une gare.', scenes: [
      { narration: 'Regardons le décor.', boardText: null, diagram: null, illustration: { layout: 'contrast', title: 'Le décor et l’action', panels: [{ icon: 'rain', label: 'Le décor' }, { icon: 'train', label: 'L’action' }] } },
      { narration: 'Regardons la suite.', boardText: null, diagram: { kind: 'flow', title: 'La suite des événements', labels: ['Avant', 'Après'] } },
    ] } });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Le français prend forme.' })).toBeVisible();
  await expect(page.locator('.hero-tutor-mascot')).toHaveAttribute('data-pose', 'explaining');
  await page.getByRole('link', { name: 'Poser une question' }).click();
  const mascot = page.locator('.tutor-panel .tutor-mascot');
  await expect(mascot).toHaveAttribute('data-pose', 'welcome');
  await expect(page.getByLabel('Code d’accès')).toHaveCount(0);
  const recordingView = page.getByRole('complementary', { name: 'Tuteur BoardIQ' });
  const voiceMode = recordingView.getByRole('button', { name: 'Voix', exact: true });
  const textMode = recordingView.getByRole('button', { name: 'Texte', exact: true });
  const composer = recordingView.getByRole('textbox', { name: 'Écrire une question' });
  await expect(voiceMode).toHaveAttribute('aria-pressed', 'true');
  await expect(composer).toHaveCount(0);
  await textMode.click();
  await expect(textMode).toHaveAttribute('aria-pressed', 'true');
  await expect(composer).toBeFocused();
  await composer.fill('Mon brouillon');
  await expect(recordingView.locator('.boardiq-recording-orb')).toHaveCount(0);
  await voiceMode.click();
  await page.getByRole('button', { name: 'Parler', exact: true }).click();
  await expect(recordingView).toHaveAttribute('data-session-state', 'listening');
  await page.getByRole('button', { name: 'Annuler l’enregistrement' }).click();
  await expect(recordingView).toHaveAttribute('data-session-state', 'idle');
  await page.getByRole('button', { name: 'Parler', exact: true }).click();
  await expect(recordingView).toHaveAttribute('data-session-state', 'listening');
  await textMode.click();
  await expect(composer).toHaveValue('Mon brouillon');
  await expect(recordingView).toHaveAttribute('data-session-state', 'idle');
  expect(requests).toBe(0);
  await voiceMode.click();
  await page.getByRole('button', { name: 'Parler', exact: true }).click();
  await expect(page.getByText('Microphone actif')).toBeVisible();
  await expect(recordingView.getByLabel('Durée de l’enregistrement')).toContainText('/ 0:20');
  await expect(recordingView.locator('.boardiq-recording-orb')).toBeVisible();
  await expect(mascot).toHaveAttribute('data-pose', 'listening');
  await page.waitForTimeout(550); // The browser must accumulate a decodable audio clip.
  await page.getByRole('button', { name: 'Envoyer ma question' }).click();
  await expect(page.getByText('Distinguer le décor et l’action.', { exact: false })).toBeVisible();
  await expect(mascot).toHaveAttribute('data-pose', 'analyzing');
  await expect(page.getByRole('img', { name: /Le décor et l’action/ })).toHaveCount(0);
  await page.evaluate(() => document.dispatchEvent(new Event('test-speech-start')));
  await expect(page.getByRole('img', { name: /Le décor et l’action/ })).toBeVisible();
  await expect(mascot).toHaveAttribute('data-pose', 'drawing');
  await expect(page.locator('.story-illustration .story-stroke')).toHaveCount(2);
  await textMode.click();
  await expect(composer).toHaveValue('Mon brouillon');
  await expect(recordingView).toHaveAttribute('data-session-state', 'speaking');
  await expect(recordingView.getByText('Regardons le décor.', { exact: true })).toBeVisible();
  await recordingView.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(recordingView.getByText('Lecture en pause')).toBeVisible();
  await voiceMode.click();
  await recordingView.getByRole('button', { name: 'Reprendre' }).click();
  await expect(recordingView).toHaveAttribute('data-session-state', 'speaking');
  await page.getByRole('button', { name: 'Interrompre' }).click();
  await expect(mascot).toHaveAttribute('data-pose', 'welcome');
  await page.evaluate(() => document.dispatchEvent(new Event('test-speech-end')));
  await expect(page.getByRole('img', { name: /La suite des événements/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Réécouter' }).click();
  await page.evaluate(() => document.dispatchEvent(new Event('test-speech-start')));
  await page.evaluate(() => document.dispatchEvent(new Event('test-speech-end')));
  await page.evaluate(() => document.dispatchEvent(new Event('test-speech-start')));
  await expect(page.getByRole('img', { name: /La suite des événements/ })).toBeVisible();
  expect(requests).toBe(1);
});

test('offers written French questions when microphone access is denied', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => { throw new DOMException('Denied', 'NotAllowedError'); } });
  });
  await page.route('**/api/voice-turn', route => {
    expect(route.request().postDataJSON().input).toEqual({ kind: 'text', value: 'Un exemple ?' });
    return route.fulfill({ json: { transcript: 'Un exemple ?', scenes: [{ narration: 'La chemise est neuve.', boardText: null, diagram: null }] } });
  });
  await page.goto('/learn');
  await page.getByRole('button', { name: 'Parler', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Accès au microphone refusé');
  await expect(page.getByRole('button', { name: 'Texte', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Écrire une question').fill('Un exemple ?');
  await page.getByRole('button', { name: 'Envoyer', exact: true }).click();
  await page.getByText('Conversation', { exact: true }).click();
  await expect(page.getByRole('list', { name: 'Conversation' })).toContainText('La chemise est neuve.');
});

test('passes the original lesson goal and creative exercise into feedback', async ({ page }) => {
  await page.route('**/api/voice-turn', route => {
    const request = route.request().postDataJSON();
    expect(request.intent).toBe('feedback');
    expect(request.context).toContain('Objectif: Distinguer un décor en cours');
    expect(request.context).toContain('Défi: Imaginez votre arrivée dans une gare');
    expect(request.input.value).toBe('Il pleuvait quand le train est arrivé.');
    return route.fulfill({ json: { transcript: request.input.value, overview: 'Distinguer un décor en cours de l’événement qui survient.',
      challenge: null, scenes: [{ narration: 'Les deux formes correspondent bien à votre scène.', boardText: null, diagram: null }] } });
  });
  await page.goto('/learn?demo=imperfect');
  await page.getByRole('button', { name: 'Proposer mon exemple' }).click();
  await expect(page.getByLabel('Votre exemple')).toBeFocused();
  await page.getByLabel('Votre exemple').fill('Il pleuvait quand le train est arrivé.');
  await page.getByRole('button', { name: 'Envoyer', exact: true }).click();
  await page.getByText('Conversation', { exact: true }).click();
  await expect(page.getByRole('list', { name: 'Conversation' })).toContainText('Les deux formes correspondent bien à votre scène.');
});

test('advances the French lesson, offers practice and keeps the dashboard usable on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(window.speechSynthesis, 'getVoices', { value: () => [] });
    Object.defineProperty(window.speechSynthesis, 'speak', { value: (utterance: SpeechSynthesisUtterance) => {
      utterance.onstart?.(new Event('start') as SpeechSynthesisEvent);
      utterance.onend?.(new Event('end') as SpeechSynthesisEvent);
    } });
  });
  await page.goto('/learn?demo=imperfect');
  await expect(page.getByRole('progressbar', { name: 'Étape 1 sur 2' })).toHaveAttribute('value', '1');
  await page.getByRole('navigation', { name: 'Accès rapide' }).getByRole('link', { name: 'Tuteur' }).click();
  await page.getByRole('button', { name: /Étape suivante/ }).click();
  await expect(page.getByRole('progressbar', { name: 'Étape 2 sur 2' })).toHaveAttribute('value', '2');
  await expect(page.getByRole('img', { name: /Une habitude se répète/ })).toBeVisible();
  await page.getByRole('link', { name: /Faire l’exercice/ }).click();
  await expect(page.getByRole('radio', { name: 'lisais' })).toBeFocused();
  await page.getByRole('radio', { name: 'a sonné' }).check();
  await page.getByRole('button', { name: 'Vérifier', exact: true }).click();
  await expect(page.getByText('Quelle action était déjà en cours au moment de la sonnerie ?').first()).toBeVisible();
  await page.getByRole('radio', { name: 'lisais' }).check();
  await page.getByRole('button', { name: 'Vérifier', exact: true }).click();
  await expect(page.getByRole('button', { name: /Choisir une autre leçon/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('draws, erases, zooms, adds a note and restores a French board session', async ({ page }) => {
  await page.goto('/learn?demo=imperfect');
  const board = page.getByRole('region', { name: 'Espace tableau blanc' });
  const illustration = board.getByRole('img', { name: /Une scène en deux temps/ });
  await expect(illustration).toBeVisible();
  const tools = board.getByRole('group', { name: 'Outils du tableau' });
  await tools.getByRole('combobox', { name: 'Formes du tableau' }).selectOption('rectangle');
  const canvas = board.locator('svg.canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Whiteboard canvas unavailable');
  await page.mouse.move(box.x + 24, box.y + 25);
  await page.mouse.down();
  await page.mouse.move(box.x + 100, box.y + 90, { steps: 6 });
  await page.mouse.up();
  const shape = canvas.locator('rect[stroke="#314ee8"]');
  await expect(shape).toHaveCount(1);
  await tools.getByRole('button', { name: 'Gommer mes annotations' }).click();
  await page.mouse.click(box.x + 24, box.y + 54);
  await expect(shape).toHaveCount(0);
  await expect(illustration).toBeVisible();
  await tools.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(shape).toHaveCount(1);
  await tools.getByRole('button', { name: 'Rétablir', exact: true }).click();
  await expect(shape).toHaveCount(0);
  await board.getByRole('button', { name: 'Agrandir le zoom' }).click();
  await expect(board.getByRole('button', { name: /Réinitialiser.*125 %/ })).toBeVisible();
  await board.getByRole('button', { name: /Réinitialiser/ }).click();
  await board.getByRole('button', { name: 'Ouvrir le tableau en plein écran' }).click();
  await board.getByRole('button', { name: 'Quitter le plein écran' }).click();
  await tools.getByRole('button', { name: 'Ajouter du texte' }).click();
  const note = board.getByLabel('Note sur le tableau');
  await expect(note).toBeFocused();
  await note.fill('Le décor dure.');
  await board.getByRole('button', { name: 'Ajouter la note' }).click();
  await expect(canvas.getByText('Le décor dure.')).toHaveCount(1);
  const file = page.waitForEvent('download');
  await board.getByRole('button', { name: 'Exporter le tableau' }).click();
  expect((await file).suggestedFilename()).toBe('boardiq-board.json');
  await page.getByRole('button', { name: 'Session', exact: true }).click();
  await page.getByRole('button', { name: 'Sauvegarder', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Session sauvegardée sur cet appareil.');
  await page.reload();
  await page.getByRole('button', { name: 'Session', exact: true }).click();
  await page.getByRole('button', { name: 'Restaurer', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Session restaurée.');
  await expect(canvas.getByText('Le décor dure.')).toHaveCount(1);
  await page.getByRole('button', { name: 'Supprimer la sauvegarde' }).click();
  await expect(page.getByRole('status')).toContainText('Session sauvegardée supprimée.');
  await page.getByRole('button', { name: 'Restaurer', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Aucune session française sauvegardée');
  await expect(canvas.getByText('Le décor dure.')).toHaveCount(1);
});

test('starts a custom French lesson and keeps a typed question after a request failure', async ({ page }) => {
  const prompt = 'Explique le rôle du complément d’objet direct.';
  await page.addInitScript(() => {
    Object.defineProperty(window.speechSynthesis, 'getVoices', { value: () => [] });
    Object.defineProperty(window.speechSynthesis, 'speak', { value: (utterance: SpeechSynthesisUtterance) => {
      utterance.onstart?.(new Event('start') as SpeechSynthesisEvent);
      utterance.onend?.(new Event('end') as SpeechSynthesisEvent);
    } });
  });
  await page.route('**/api/french-lesson', route => {
    expect(route.request().postDataJSON()).toEqual({ source: { kind: 'text', value: prompt } });
    expect(route.request().headers()['x-boardiq-code']).toBeUndefined();
    return route.fulfill({ json: { kind: 'lesson', lesson: { problem: prompt, topic: 'Le complément d’objet direct',
      subject: 'french', equation: null, graph: null, practice: null, segments: [
        { equation: 'Elle lit un livre.', explanation: 'Un livre complète directement le verbe.', diagram: null },
      ] } } });
  });
  await page.route('**/api/voice-turn', route => route.fulfill({ status: 503, json: { error: 'Réessayez dans un instant.' } }));
  await page.goto('/learn');
  await page.getByRole('button', { name: 'Nouvel exercice', exact: true }).click();
  await page.getByLabel('Votre question ou exercice').fill(prompt);
  await page.getByRole('button', { name: 'Commencer la leçon' }).click();
  await expect(page.getByRole('heading', { name: 'Le complément d’objet direct', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nouvel exercice', exact: true })).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText('Leçon personnalisée')).toBeVisible();
  await page.getByRole('button', { name: 'Texte', exact: true }).click();
  const question = page.getByRole('textbox', { name: 'Écrire une question' });
  await question.fill('Peux-tu donner un exemple ?');
  await page.getByRole('button', { name: 'Envoyer', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Réessayez dans un instant.');
  await expect(question).toHaveValue('Peux-tu donner un exemple ?');
});

test('opens one bottom panel at a time and keeps an exercise draft on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/learn');
  const bar = page.getByRole('group', { name: 'Menu de l’atelier' });
  const exercise = bar.getByRole('button', { name: 'Nouvel exercice' });
  const chooseLesson = page.getByRole('button', { name: /^Choisir une leçon/ });
  await chooseLesson.click();
  await expect(page.getByRole('heading', { name: 'Leçons guidées' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(chooseLesson).toBeFocused();
  await exercise.click();
  const draft = page.getByRole('textbox', { name: 'Votre question ou exercice' });
  await draft.fill('Comment reconnaître le sujet ?');
  await bar.getByRole('button', { name: 'Session', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Session sur cet appareil' })).toBeFocused();
  await expect(draft).toBeHidden();
  await exercise.click();
  await expect(draft).toHaveValue('Comment reconnaître le sujet ?');
  await page.getByRole('heading', { name: 'Votre tableau' }).click();
  await expect(exercise).toHaveAttribute('aria-expanded', 'false');
  await bar.getByRole('button', { name: 'Leçons', exact: true }).click();
  await page.getByRole('button', { name: /Accord de l’adjectif/ }).click();
  await expect(page.getByRole('heading', { name: 'Accord de l’adjectif', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Espace tableau blanc' })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('imports an exercise image from the bottom bar', async ({ page }) => {
  await page.route('**/api/french-lesson', route => {
    expect(route.request().postDataJSON().source).toMatchObject({ kind: 'image', value: expect.stringMatching(/^data:image\/png;base64,/) });
    return route.fulfill({ json: { kind: 'clarify', message: 'Fixture for an unreadable image.' } });
  });
  await page.goto('/learn');
  const exercise = page.getByRole('button', { name: 'Nouvel exercice', exact: true });
  await exercise.click();
  const chooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Importer', exact: true }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles({ name: 'fixture.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWZkAAAAASUVORK5CYII=', 'base64') });
  await expect(page.getByRole('status')).toContainText('importez une image plus lisible');
  await expect(exercise).toHaveAttribute('aria-expanded', 'true');
});
