import type { ClientEvent } from 'openai/resources/live/live';
import { z } from 'zod';
import { cueWords, sketchToolName, usableTeachingSketch, visibleSketch, type TeachingSketch, type TutorSketch } from '@/domain/tutor-sketch';
import { readStudioSketch, type ImageBrief } from '@/domain/studio-tutor';
import type { Language, Mode } from '@/domain/lesson';
import type { LiveSubject, TutorLevel } from '@/domain/subjects';
import { verifyStep } from '@/domain/math';

export type LiveTutorState = 'off' | 'connecting' | 'listening' | 'drawing' | 'speaking' | 'standby';

type Effects = {
  state: (state: LiveTutorState) => void;
  caption: (text: string) => void;
  turn: (role: 'user' | 'assistant', text: string) => void;
  sketch: (id: string, sketch: TutorSketch, first: boolean) => boolean;
  illustrate?: (brief: ImageBrief) => void;
  missedCues: (available: boolean) => void;
  canSketch: () => boolean;
  notice: (text: string) => void;
  audioBlocked: (blocked: boolean) => void;
  closed: () => void;
};

type LiveContext = { subject: LiveSubject; language: Language; level: TutorLevel; mode: Mode; context: string };
type SketchProgress = {
  id: string; plan: TeachingSketch; offset: number; text: string; matched: number; shown: number;
};
const transcript = z.object({ delta: z.string().max(2000), start_ms: z.number().nonnegative(), end_ms: z.number().nonnegative() });
const delegation = z.object({
  offset_ms: z.number().nonnegative(),
  delegation: z.object({ id: z.string().max(180), target: z.literal('responses') }),
});
const responseEvent = z.object({ delegation_id: z.string(), event: z.object({ type: z.string() }).passthrough() });
const toolCall = z.object({ type: z.literal('function_call'), name: z.literal(sketchToolName),
  call_id: z.string().min(1).max(180), arguments: z.string().max(12_000) });
const answer = z.object({ sdp: z.string().startsWith('v=0') });
const sessionError = z.object({ error: z.string().trim().min(1).max(350) });

function waitForIce(peer: RTCPeerConnection, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const deadline = setTimeout(() => {
      cleanup();
      reject(new Error('La négociation audio a pris trop de temps. Réessayez.'));
    }, 6000);
    function cleanup() {
      clearTimeout(deadline);
      peer.removeEventListener('icegatheringstatechange', check);
      signal.removeEventListener('abort', abort);
    }
    function check() {
      if (peer.iceGatheringState !== 'complete') return;
      cleanup();
      resolve();
    }
    function abort() {
      cleanup();
      reject(signal.reason);
    }
    if (signal.aborted) { abort(); return; }
    peer.addEventListener('icegatheringstatechange', check);
    signal.addEventListener('abort', abort, { once: true });
    check();
  });
}

export function liveTutor(effects: Effects, context: LiveContext) {
  const peer = new RTCPeerConnection();
  const channel = peer.createDataChannel('oai-events');
  const audio = new Audio();
  let remoteAudio: MediaStream | undefined;
  let waitingForLearner = false;
  let startup: AbortController | undefined;
  let mic: MediaStream | undefined;
  let closing = false;
  let closed = false;
  let ready = false;
  let muted = false;
  let waiting: { id: string; offset: number; call?: z.infer<typeof toolCall>; continued: boolean; cancelled: boolean } | undefined;
  let sketch: SketchProgress | undefined;
  let latestInputEnd = 0;
  let inputTurnStart = 0;
  let transcriptEnd = 0;
  let sketches = 0;
  let transcriptTurn: { role: 'user' | 'assistant'; text: string } | undefined;
  let transcriptTimer: ReturnType<typeof setTimeout> | undefined;
  let missedTimer: ReturnType<typeof setTimeout> | undefined;
  let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
  let revealTimer: ReturnType<typeof setTimeout> | undefined;
  let revealTarget = 0;
  let endTimer: ReturnType<typeof setTimeout> | undefined;
  let standbyTimer: ReturnType<typeof setTimeout> | undefined;

  function send(payload: ClientEvent) {
    if (channel.readyState !== 'open') return false;
    try { channel.send(JSON.stringify(payload)); return true; }
    catch { return false; }
  }

  function resetSketch() {
    waiting = undefined;
    sketch = undefined;
    clearTimeout(missedTimer);
    clearTimeout(fallbackTimer);
    clearTimeout(revealTimer);
    fallbackTimer = undefined;
    revealTimer = undefined;
    revealTarget = 0;
    effects.missedCues(false);
  }

  function cancelSketch() {
    if (waiting) waiting.cancelled = true;
    sketch = undefined;
    clearTimeout(missedTimer);
    clearTimeout(fallbackTimer);
    clearTimeout(revealTimer);
    fallbackTimer = undefined;
    revealTimer = undefined;
    revealTarget = 0;
    effects.missedCues(false);
  }

  function flushTranscript() {
    clearTimeout(transcriptTimer);
    const turn = transcriptTurn;
    transcriptTurn = undefined;
    if (turn?.text.trim()) effects.turn(turn.role, turn.text.trim());
  }

  function revealSketch(count: number) {
    if (closing || !sketch || count <= sketch.shown) return;
    if (!effects.sketch(sketch.id, visibleSketch(sketch.plan, count), sketch.shown === 0)) {
      cancelSketch();
      return;
    }
    sketch.shown = count;
    if (count === sketch.plan.steps.length) effects.missedCues(false);
  }

  function queueSketchReveal(count: number) {
    if (closing || !sketch) return;
    revealTarget = Math.max(revealTarget, count);
    if (revealTimer) return;
    const active = sketch;
    const revealNext = () => {
      revealTimer = undefined;
      if (closing || sketch !== active || active.shown >= revealTarget) return;
      revealSketch(active.shown + 1);
      if (active.shown < revealTarget) revealTimer = setTimeout(revealNext, 300);
    };
    revealTimer = setTimeout(revealNext, active.shown === 0 ? 0 : 300);
  }

  function scheduleSketchFallback() {
    if (fallbackTimer || !sketch || sketch.shown >= sketch.plan.steps.length) return;
    const active = sketch;
    fallbackTimer = setTimeout(() => {
      fallbackTimer = undefined;
      if (sketch !== active || closing) return;
      if (!audio.paused && audio.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
        && active.shown < active.plan.steps.length && revealTarget <= active.shown) {
        queueSketchReveal(active.shown + 1);
      }
      scheduleSketchFallback();
    }, active.shown === 0 ? 450 : 1800);
  }

  function followSpeech(delta: string, end: number) {
    if (!sketch || end <= sketch.offset) return;
    sketch.text = (sketch.text + delta).slice(-600);
    const words = ' ' + cueWords(sketch.text).join(' ') + ' ';
    let cursor = 0;
    while (sketch.matched < sketch.plan.steps.length) {
      const cue = ' ' + cueWords(sketch.plan.steps[sketch.matched].cue).join(' ') + ' ';
      const match = words.indexOf(cue, cursor);
      if (match < 0) break;
      sketch.matched++;
      cursor = match + cue.length - 1;
    }
    if (cursor > 0) sketch.text = words.slice(cursor) + (/[\s\p{P}]$/u.test(sketch.text) ? ' ' : '');
    // A blocked media element should not advance the board ahead of audible narration.
    if (!audio.paused && audio.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      if (sketch.matched > sketch.shown) queueSketchReveal(sketch.matched);
      else if (/[.!?;:…]\s*$/u.test(delta.trim())) queueSketchReveal(sketch.shown + 1);
    }
  }

  function cleanup() {
    if (closed) return;
    closed = true;
    startup?.abort(new DOMException('Connexion annulée.', 'AbortError'));
    resetSketch();
    clearTimeout(endTimer);
    clearTimeout(standbyTimer);
    flushTranscript();
    mic?.getTracks().forEach(track => track.stop());
    audio.pause();
    audio.srcObject = null;
    channel.close();
    peer.close();
    effects.closed();
  }

  function close(graceful = true) {
    if (closed) return;
    if (!graceful) { cleanup(); return; }
    if (closing) return;
    closing = true;
    resetSketch();
    mic?.getTracks().forEach(track => track.stop());
    audio.pause();
    clearTimeout(endTimer);
    clearTimeout(standbyTimer);
    if (ready && send({ type: 'session.close' })) endTimer = setTimeout(cleanup, 3000);
    else cleanup();
  }

  function fail(message: string) {
    if (!closing && !closed) effects.notice(message);
    cleanup();
  }

  async function playAudio() {
    try {
      await audio.play();
      if (!closed) effects.audioBlocked(false);
    }
    catch { if (!closing && !closed) effects.audioBlocked(true); }
  }

  function stopForLearner() {
    if (waitingForLearner) return;
    waitingForLearner = true;
    audio.pause();
    audio.srcObject = null;
    if (ready) send({ type: 'session.instructions.append', delegation_id: null,
      content: 'L’apprenant vient de commencer à parler. Arrête ta réponse en cours, écoute sans répondre ni parler jusqu’à la fin de son intervention, puis réponds uniquement à sa demande la plus récente.' });
  }

  function resumeAfterLearner() {
    if (!waitingForLearner) return;
    audio.srcObject = remoteAudio ?? null;
    waitingForLearner = false;
    void playAudio();
  }

  function handleBackend(raw: unknown) {
    const envelope = responseEvent.safeParse(raw);
    if (!envelope.success || !waiting || envelope.data.delegation_id !== waiting.id) return;
    const { event } = envelope.data;
    if (event.type === 'response.output_item.done' && !waiting.continued) {
      const parsed = toolCall.safeParse(event.item);
      if (parsed.success) waiting.call = parsed.data;
      return;
    }
    if (event.type !== 'response.completed') {
      if (['response.failed', 'response.incomplete', 'response.cancelled'].includes(event.type)) {
        resetSketch();
        effects.state('listening');
        effects.notice('Le croquis n’a pas pu être préparé. Vous pouvez poursuivre la conversation.');
      }
      return;
    }
    const call = waiting.call;
    if (!call || waiting.continued) {
      // The continuation is complete. The next spoken fragment can reveal its sketch.
      waiting = undefined;
      return;
    }
    const task = waiting;
    task.continued = true;
    waiting.call = undefined;
    const plan = readStudioSketch(call.arguments);
    if (!task.cancelled && plan && usableTeachingSketch(plan) && sketches < 16 && effects.canSketch()) {
      sketch = { plan, id: `live-sketch-${crypto.randomUUID()}`, offset: task.offset, text: '', matched: 0, shown: 0 };
      sketches++;
      if (plan.illustration) effects.illustrate?.(plan.illustration);
    }
    const check = context.subject === 'math' ? sketch?.plan.verification : null;
    const verification = check ? verifyStep(check.before, check.after) : undefined;
    const note = sketch
      ? JSON.stringify({ title: sketch.plan.title, steps: sketch.plan.steps.map(step => ({
        cue: step.cue, labels: step.labels.map(label => label.text), equation: step.equation, trace: step.trace, line: step.activeLine,
      })), verification })
      : task.cancelled ? 'Explication interrompue. Attends la nouvelle demande.' : 'Croquis indisponible. Poursuis avec une explication orale.';
    const acknowledged = send({ type: 'response.item.create', item: {
      type: 'function_call_output', call_id: call.call_id, output: note,
    } });
    if (!acknowledged || (!task.cancelled && !send({ type: 'response.create' }))) {
      resetSketch();
      return;
    }
  }

  channel.addEventListener('message', ({ data }) => {
    if (closed || typeof data !== 'string' || data.length > 128_000) return;
    let event: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(data);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
      event = parsed as Record<string, unknown>;
    } catch { return; }
    if (event.type === 'session.closed') { cleanup(); return; }
    if (closing) return;
    switch (event.type) {
      case 'session.started':
        ready = true;
        clearTimeout(endTimer);
        endTimer = setTimeout(close, 15 * 60_000);
        effects.state('listening');
        break;
      case 'session.paused':
        effects.state('standby');
        clearTimeout(standbyTimer);
        standbyTimer = setTimeout(close, 90_000);
        break;
      case 'session.resumed':
        clearTimeout(standbyTimer);
        effects.state('listening');
        break;
      case 'session.delegation.created': {
        const parsed = delegation.safeParse(event);
        if (!parsed.success) break;
        resetSketch();
        waiting = { id: parsed.data.delegation.id, offset: parsed.data.offset_ms, continued: false,
          cancelled: inputTurnStart > parsed.data.offset_ms + 300 };
        effects.state('drawing');
        break;
      }
      case 'response.event':
        handleBackend(event);
        break;
      case 'session.input_transcript.delta':
      case 'session.output_transcript.delta': {
        const parsed = transcript.safeParse(event);
        if (!parsed.success || !parsed.data.delta) break;
        const role = event.type === 'session.input_transcript.delta' ? 'user' : 'assistant';
        // Transcript deltas from the response being interrupted can arrive after local
        // playback has been detached. Never mistake that tail for the new answer.
        if (role === 'assistant' && waitingForLearner && parsed.data.start_ms <= latestInputEnd) break;
        const drawingOffset = waiting?.offset ?? sketch?.offset;
        if (role === 'user') {
          // Transcript deltas are the first user-speech signal exposed on this WebRTC channel.
          const gap = parsed.data.start_ms - latestInputEnd;
          const newInputTurn = latestInputEnd === 0 || gap >= 1800 || Boolean(sketch?.matched && gap >= 900);
          if (parsed.data.delta.trim() && (transcriptTurn?.role === 'assistant' || (newInputTurn && drawingOffset !== undefined))) stopForLearner();
          if (newInputTurn) inputTurnStart = parsed.data.start_ms;
          latestInputEnd = Math.max(latestInputEnd, parsed.data.end_ms);
          if (drawingOffset !== undefined && parsed.data.start_ms >= drawingOffset + 300) cancelSketch();
          effects.state('listening');
        } else if (parsed.data.end_ms > transcriptEnd) {
          transcriptEnd = parsed.data.end_ms;
          followSpeech(parsed.data.delta, transcriptEnd);
        }
        if (transcriptTurn?.role !== role) flushTranscript();
        transcriptTurn = { role, text: ((transcriptTurn?.text ?? '') + parsed.data.delta).slice(-1800) };
        if (role === 'assistant') {
          resumeAfterLearner();
          scheduleSketchFallback();
          effects.caption(transcriptTurn.text.trim());
          effects.state('speaking');
          clearTimeout(missedTimer);
          effects.missedCues(false);
          if (sketch) missedTimer = setTimeout(() => {
            if (!closing && sketch && sketch.shown < sketch.plan.steps.length) effects.missedCues(true);
          }, 2700);
        } else effects.state(waiting && !waiting.continued ? 'drawing' : 'listening');
        clearTimeout(transcriptTimer);
        transcriptTimer = setTimeout(() => {
          flushTranscript();
          if (!closing) effects.state(waiting && !waiting.continued ? 'drawing' : 'listening');
        }, 1450);
        break;
      }
      case 'error':
        if (!ready) fail('Impossible de démarrer le direct. Vous pouvez continuer par texte.');
        else {
          resetSketch();
          effects.state('listening');
          effects.notice('Le direct a rencontré un problème. Vous pouvez continuer ou relancer la session.');
        }
        break;
    }
  });
  channel.addEventListener('close', () => fail('La connexion audio a été interrompue.'));
  channel.addEventListener('error', () => fail('La connexion audio a été interrompue.'));
  peer.addEventListener('connectionstatechange', () => {
    if (peer.connectionState === 'failed') fail('La connexion audio a été interrompue.');
  });
  peer.addEventListener('track', event => {
    if (closing || closed) return;
    remoteAudio = new MediaStream([event.track]);
    if (!waitingForLearner) {
      audio.srcObject = remoteAudio;
      void playAudio();
    }
  });

  return {
    async start() {
      mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (closed) { mic.getTracks().forEach(track => track.stop()); return; }
      for (const track of mic.getAudioTracks()) peer.addTrack(track, mic);
      const offer = await peer.createOffer();
      if (closed) return;
      await peer.setLocalDescription(offer);
      if (closed) return;
      const controller = new AbortController();
      startup = controller;
      const deadline = setTimeout(() => controller.abort(new DOMException('Délai de connexion dépassé.', 'TimeoutError')), 24_000);
      let response: Response;
      let data: unknown;
      try {
        await waitForIce(peer, controller.signal);
        response = await fetch('/api/live-session', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
          body: JSON.stringify({ sdp: peer.localDescription?.sdp, ...context }),
        });
        data = await response.json().catch(() => {
          controller.signal.throwIfAborted();
          return null;
        });
      } finally {
        // A finished response no longer needs cancellation when the tutor is closed.
        clearTimeout(deadline);
        startup = undefined;
      }
      if (closed) return;
      if (!response.ok) {
        const error = sessionError.safeParse(data);
        throw new Error(error.success ? error.data.error : 'Le direct est momentanément indisponible. Réessayez ou continuez avec une leçon guidée.');
      }
      const parsed = answer.safeParse(data);
      if (!parsed.success) throw new Error('Le tuteur n’a pas reçu de connexion audio valide. Réessayez dans un instant.');
      endTimer = setTimeout(() => fail('Le tuteur n’a pas pu rejoindre le direct.'), 10_000);
      await peer.setRemoteDescription({ type: 'answer', sdp: parsed.data.sdp });
    },
    close,
    finishTranscript: flushTranscript,
    updateContext(text: string) {
      return ready && !closing && send({ type: 'session.thinking.append', delegation_id: null, content: text.slice(0, 700) });
    },
    playAudio,
    cancelSketch,
    showFullSketch() {
      if (sketch) {
        clearTimeout(revealTimer);
        clearTimeout(fallbackTimer);
        revealTimer = undefined;
        fallbackTimer = undefined;
        revealTarget = sketch.plan.steps.length;
        revealSketch(sketch.plan.steps.length);
      }
    },
    mute() {
      muted = !muted;
      mic?.getAudioTracks().forEach(track => { track.enabled = !muted; });
      return muted;
    },
    narrate(context: string, text: string) {
      if (!ready || closing) return false;
      resetSketch();
      send({ type: 'session.thinking.append', delegation_id: null, content: context.slice(0, 700) });
      return send({ type: 'session.commentary.append', delegation_id: null, content: text.slice(0, 700) });
    },
  };
}
