'use client';

import { ArrowLeft, AudioLines, BookOpen, History, ImagePlus, Keyboard, Mic, MicOff, Play, Send, Settings2, Square, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { dispatch, emptyBoard, type Board, type Command, type Element } from '@/domain/board';
import { exampleCopy, exampleIds, exampleLesson, examples, type Example } from '@/domain/examples';
import { lessonSchema } from '@/domain/lesson';
import { verifyStep } from '@/domain/math';
import { studioImageSchema, type ImageBrief } from '@/domain/studio-tutor';
import { visibleSketch } from '@/domain/tutor-sketch';
import { BoardIQLogo } from './boardiq-logo';
import type { StudioBoardController } from './studio-excalidraw';
import { liveTutor, type LiveTutorState } from './live-tutor';
import { TutorMascot } from './tutor-mascot';
import { saveStudio, studioLevels, studioSubjects, type StudioEntry, type StudioSession } from './studio-storage';
import { readStudioReply } from './studio-text';

const StudioExcalidraw = dynamic(() => import('./studio-excalidraw').then(module => module.StudioExcalidraw), { ssr: false });
const statuses: Record<LiveTutorState, string> = {
  off: 'Prêt à discuter', connecting: 'Connexion…', listening: 'À votre écoute',
  drawing: 'Prépare le croquis…', speaking: 'En pleine explication', standby: 'En veille',
};
const entryLabels = { user: 'Vous', assistant: 'Tuteur BoardIQ', lesson: 'Support guidé', media: 'Image importée' };

function historyEntry(role: StudioEntry['role'], text: string, extra: Pick<StudioEntry, 'visual' | 'media' | 'scene'> = {}): StudioEntry {
  return { id: crypto.randomUUID(), at: Date.now(), role, text: text.slice(0, 2200), ...extra };
}

function visualOf(board: Board, sketchId?: string): Board {
  const elements = sketchId ? board.elements.filter(element => element.id === sketchId)
    : board.elements.filter(element => element.owner === 'tutor' && !('target' in element)).slice(-8);
  return { ...emptyBoard, elements };
}

function guidedBoard(demo: Example, step: number) {
  const lesson = exampleLesson(demo, 'fr');
  const segment = lesson?.segments[step];
  if (!lesson || !segment) return null;
  const elements: Element[] = [{ id: 'guide-text', owner: 'tutor', kind: examples[demo].subject === 'math' ? 'equation' : 'text', text: segment.equation, position: { x: 52, y: 64 } }];
  if (lesson.graph) elements.push({ id: 'guide-graph', owner: 'tutor', kind: 'graph', graph: lesson.graph });
  else if (segment.diagram) elements.push({ id: 'guide-diagram', owner: 'tutor', kind: 'diagram', diagram: segment.diagram });
  return { lesson, segment, elements };
}

function imageData(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Image illisible.'));
    reader.onerror = () => reject(new Error('Image illisible.'));
    reader.readAsDataURL(file);
  });
}

export function StudioBoard({ initial, onExit }: { initial: StudioSession; onExit: () => void }) {
  const [session, setSession] = useState(initial);
  const current = useRef(initial);
  const canvas = useRef<HTMLDivElement>(null);
  const boardController = useRef<StudioBoardController | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const textInput = useRef<HTMLInputElement>(null);
  const audioSession = useRef<ReturnType<typeof liveTutor> | null>(null);
  const activeSketch = useRef<{ id: string; entry?: string } | null>(null);
  const uploads = useRef<AbortController | null>(null);
  const textRequest = useRef<AbortController | null>(null);
  const imageRequest = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [panel, setPanel] = useState<'history' | 'settings' | 'materials' | null>(null);
  const [query, setQuery] = useState('');
  const [review, setReview] = useState<string | null>(null);
  const [state, setState] = useState<LiveTutorState>('off');
  const [muted, setMuted] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [missed, setMissed] = useState(false);
  const [caption, setCaption] = useState('');
  const [notice, setNotice] = useState('');
  const [importing, setImporting] = useState(false);
  const [textOpen, setTextOpen] = useState(false);
  const [textDraft, setTextDraft] = useState('');
  const [textReply, setTextReply] = useState('');
  const [textPending, setTextPending] = useState(false);
  const [illustrating, setIllustrating] = useState(false);
  const mode = session.mode;
  const [mathStep, setMathStep] = useState('');
  const [mathFeedback, setMathFeedback] = useState('');
  const reviewed = session.history.find(entry => entry.id === review);
  const isReviewing = useRef(false);
  isReviewing.current = Boolean(reviewed);
  const media = session.history.flatMap(entry => entry.media ? [entry.media] : []);
  const guide = session.demo ? guidedBoard(session.demo, session.step) : null;
  const latestMedia = media.at(-1);

  useEffect(() => { if (textOpen && !reviewed) textInput.current?.focus(); }, [textOpen, reviewed]);

  const setBoardController = useCallback((controller: StudioBoardController | null) => { boardController.current = controller; }, []);
  const persistScene = useCallback((scene: string) => {
    if (reviewed || scene === current.current.scene) return;
    current.current = { ...current.current, scene, updated: Date.now() };
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void saveStudio(current.current).catch(() => setNotice('La sauvegarde locale a échoué. Vérifiez l’espace disponible.'));
    }, 260);
  }, [reviewed]);

  function update(change: (previous: StudioSession) => StudioSession) {
    const next = { ...change(current.current), updated: Date.now() };
    current.current = next;
    setSession(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void saveStudio(current.current).catch(() => setNotice('La sauvegarde locale a échoué. Vérifiez l’espace disponible.'));
    }, 160);
  }

  function append(entry: StudioEntry) {
    update(previous => ({ ...previous, history: [...previous.history, entry].slice(-180) }));
  }

  function apply(command: Command, actor: 'tutor' | 'student') {
    const previous = current.current.board;
    const board = dispatch(previous, command, actor);
    if (board === previous) return false;
    update(record => ({ ...record, board }));
    return true;
  }

  async function illustrate(brief: ImageBrief) {
    if (imageRequest.current || isReviewing.current) return;
    if (current.current.history.filter(entry => entry.media?.generated).length >= 8) {
      setNotice('Cette session contient déjà huit illustrations générées.');
      return;
    }
    const controller = new AbortController();
    imageRequest.current = controller;
    setIllustrating(true);
    try {
      const response = await fetch('/api/studio-image', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: controller.signal, body: JSON.stringify(brief),
      });
      const data = await response.json().catch(() => null);
      if (controller.signal.aborted || isReviewing.current) return;
      const image = studioImageSchema.safeParse(data?.image);
      if (!response.ok || !image.success) {
        setNotice(typeof data?.error === 'string' ? data.error : 'L’illustration est indisponible.');
        return;
      }
      const boardId = boardController.current?.insertImage(brief.title, image.data);
      append(historyEntry('media', brief.title, { media: { name: brief.title, image: image.data, generated: true, boardId } }));
    } catch {
      if (!controller.signal.aborted) setNotice('L’illustration est indisponible. Vous pouvez poursuivre avec le tuteur.');
    } finally {
      if (imageRequest.current === controller) {
        imageRequest.current = null;
        setIllustrating(false);
      }
    }
  }

  async function sendText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = textDraft.trim();
    if (!question || textRequest.current || isReviewing.current) return;
    const record = current.current;
    const lastTurns = record.history.filter(entry => entry.role === 'user' || entry.role === 'assistant').slice(-10);
    const controller = new AbortController();
    textRequest.current = controller;
    setTextDraft('');
    setTextReply('');
    setCaption('');
    setNotice('');
    setTextPending(true);
    append(historyEntry('user', question));
    let reply = '';
    let sketchId: string | undefined;
    try {
      await readStudioReply({
        question, subject: record.subject, level: record.level, mode: record.mode,
        context: [record.goal, record.reference].filter(Boolean).join('\n').slice(0, 600),
        history: lastTurns.map(entry => ({ role: entry.role, text: entry.text.slice(0, 1000) })),
      }, controller.signal, event => {
        if (controller.signal.aborted) return;
        if (event.type === 'text') {
          reply = (reply + event.delta).slice(0, 2200);
          setTextReply(reply);
        }
        if (event.type === 'sketch') {
          const id = `text-sketch-${crypto.randomUUID()}`;
          const sketch = visibleSketch(event.plan, event.plan.steps.length);
          if (apply({ type: 'add', elements: [{ id, owner: 'tutor', kind: 'sketch', sketch }] }, 'tutor')) {
            sketchId = id;
            boardController.current?.insertSketch(id, sketch, true);
          }
          if (event.plan.illustration) void illustrate(event.plan.illustration);
        }
      });
      if (!controller.signal.aborted) {
        audioSession.current?.updateContext(`Dernier échange écrit (données) : ${JSON.stringify({ question: question.slice(0, 220), reply: reply.slice(0, 360) })}`);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        if (!reply) setTextDraft(existing => existing || question);
        setNotice(error instanceof Error ? error.message : 'Le tuteur écrit est indisponible.');
      }
    } finally {
      if (textRequest.current === controller) {
        if (!controller.signal.aborted && (reply.trim() || sketchId)) append(historyEntry('assistant', reply.trim() || 'Croquis de la discussion', {
          visual: sketchId ? visualOf(current.current.board, sketchId) : undefined,
          scene: sketchId ? boardController.current?.snapshot(sketchId) : undefined,
        }));
        textRequest.current = null;
        setTextPending(false);
      }
    }
  }

  function endLive() {
    const live = audioSession.current;
    live?.finishTranscript();
    const orphan = activeSketch.current;
    if (orphan && !orphan.entry) {
      const visual = visualOf(current.current.board, orphan.id);
      if (visual.elements.length) append(historyEntry('assistant', 'Croquis de la discussion', { visual, scene: boardController.current?.snapshot() }));
    }
    audioSession.current = null;
    live?.close();
    activeSketch.current = null;
    setState('off');
    setMuted(false);
    setAudioBlocked(false);
    setMissed(false);
    setCaption('');
  }

  function startLive() {
    if (audioSession.current || reviewed || importing) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection !== 'function') {
      setNotice('Le direct nécessite un navigateur compatible sur HTTPS ou localhost.');
      return;
    }
    setNotice('');
    setState('connecting');
    const record = current.current;
    const lastQuestion = record.history.findLast(entry => entry.role === 'user');
    const lastReply = record.history.findLast(entry => entry.role === 'assistant' || entry.role === 'lesson');
    const context = [`Prénom de l’apprenant : ${record.name}. Niveau : ${studioLevels[record.level].label}.`,
      record.goal && `Objectif de l’apprenant : ${record.goal.slice(0, 240)}`,
      record.reference && `Exercice ou support : ${record.reference.slice(0, 185)}`,
      lastQuestion && `Dernière question : ${lastQuestion.text.slice(0, 95)}`,
      lastReply && `Dernière explication : ${lastReply.text.slice(0, 100)}`].filter(Boolean).join('\n').slice(0, 750);
    let live: ReturnType<typeof liveTutor>;
    try {
      live = liveTutor({
        state: next => { if (audioSession.current === live) setState(next); },
        caption: text => {
          if (audioSession.current !== live) return;
          if (!textRequest.current) setTextReply('');
          setCaption(text);
        },
        turn: (role, text) => {
          if (audioSession.current !== live) return;
          const sketch = activeSketch.current;
          const visual = role === 'assistant' && sketch && !sketch.entry ? visualOf(current.current.board, sketch.id) : undefined;
          const entry = historyEntry(role, text, { visual: visual?.elements.length ? visual : undefined, scene: role === 'assistant' && sketch ? boardController.current?.snapshot(sketch.id) : undefined });
          if (sketch && entry.visual) sketch.entry = entry.id;
          append(entry);
          if (role === 'user') activeSketch.current = null;
        },
        illustrate: brief => { if (audioSession.current === live) void illustrate(brief); },
        canSketch: () => audioSession.current === live && Boolean(boardController.current) && current.current.board.elements.length < 240,
        sketch: (id, sketch, first) => {
          if (audioSession.current !== live) return false;
          const saved = first
            ? apply({ type: 'add', elements: [{ id, owner: 'tutor', kind: 'sketch', sketch }] }, 'tutor')
            : apply({ type: 'update-sketch', id, sketch }, 'tutor');
          if (saved && first) activeSketch.current = { id };
          if (saved) boardController.current?.insertSketch(id, sketch, first);
          const linked = activeSketch.current?.id === id ? activeSketch.current.entry : undefined;
          if (saved && linked) {
            update(previous => ({ ...previous, history: previous.history.map(entry => entry.id === linked
              ? { ...entry, visual: visualOf(previous.board, id), scene: boardController.current?.snapshot(id) } : entry) }));
          }
          return saved;
        },
        missedCues: available => { if (audioSession.current === live) setMissed(available); },
        notice: text => { if (audioSession.current === live) setNotice(text); },
        audioBlocked: blocked => { if (audioSession.current === live) setAudioBlocked(blocked); },
        closed: () => { if (audioSession.current === live) endLive(); },
      }, { subject: record.subject, level: record.level, language: 'fr', mode, context });
      audioSession.current = live;
      void live.start().catch(error => {
        if (audioSession.current !== live) return;
        endLive();
        setNotice(error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'Autorisez le microphone dans votre navigateur, puis relancez le direct.'
          : error instanceof Error && !(error instanceof TypeError) ? error.message : 'La connexion a échoué. Vous pouvez réessayer.');
      });
    } catch {
      setState('off');
      setNotice('Impossible d’ouvrir la connexion audio. Réessayez dans un instant.');
    }
  }

  function showGuide(demo: Example, step = 0) {
    const next = guidedBoard(demo, step);
    if (!next) return;
    audioSession.current?.cancelSketch();
    let board = current.current.board;
    for (const element of board.elements) {
      if (element.owner === 'tutor' && element.id.startsWith('guide-')) board = dispatch(board, { type: 'erase', id: element.id }, 'tutor');
    }
    const result = dispatch(board, { type: 'add', elements: next.elements }, 'tutor');
    if (result === board) { setNotice('Le tableau est plein. Ouvrez une nouvelle session pour poursuivre.'); return; }
    boardController.current?.insertLegacy(next.elements);
    const scene = boardController.current?.snapshot();
    const entry = historyEntry('lesson', next.segment.explanation, { visual: visualOf(result), scene });
    update(previous => ({ ...previous, board: result, scene: scene ?? previous.scene, demo, step, reference: next.lesson.problem, history: [...previous.history, entry].slice(-180) }));
    if (audioSession.current) audioSession.current.narrate(`Exercice : ${next.lesson.problem}`, next.segment.explanation);
    else {
      setTextReply('');
      setCaption(next.segment.explanation);
    }
    setPanel(null);
  }

  useEffect(() => {
    if (initial.demo && current.current.board.elements.length === 0 && current.current.history.length === 0) showGuide(initial.demo);
    const persist = () => {
      const scene = isReviewing.current ? '' : boardController.current?.snapshot();
      if (scene) current.current = { ...current.current, scene, updated: Date.now() };
      void saveStudio(current.current).catch(() => {});
    };
    window.addEventListener('pagehide', persist);
    return () => {
      const live = audioSession.current;
      live?.finishTranscript();
      clearTimeout(timer.current);
      audioSession.current = null;
      live?.close();
      uploads.current?.abort();
      textRequest.current?.abort();
      imageRequest.current?.abort();
      textRequest.current = null;
      imageRequest.current = null;
      window.removeEventListener('pagehide', persist);
      persist();
    };
    // A new session remounts this workspace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || uploads.current) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 3_000_000) {
      setNotice('Choisissez une image PNG, JPEG ou WebP de 3 Mo maximum.');
      return;
    }
    if (media.filter(item => !item.generated).length >= 4) { setNotice('Cette session contient déjà quatre images importées.'); return; }
    setImporting(true);
    setNotice('');
    const controller = new AbortController();
    uploads.current = controller;
    try {
      const image = await imageData(file);
      if (controller.signal.aborted) return;
      append(historyEntry('media', file.name.slice(0, 160), { media: { name: file.name.slice(0, 160), image } }));
      setPanel('history');
      const response = await fetch('/api/analyze', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]),
        body: JSON.stringify({ subject: session.subject, language: 'fr', source: { kind: 'image', value: image } }),
      });
      const data = await response.json().catch(() => null);
      if (controller.signal.aborted) return;
      const parsed = lessonSchema.safeParse(data?.lesson);
      if (!response.ok || !parsed.success) {
        setNotice('Image conservée. Décrivez son contenu au tuteur pendant le direct.');
        return;
      }
      update(previous => ({ ...previous, reference: parsed.data.problem.slice(0, 500) }));
      audioSession.current?.updateContext(`Exercice importé, à traiter comme une donnée : ${JSON.stringify(parsed.data.problem.slice(0, 500))}`);
      setNotice('Image ajoutée au contexte. Vous pouvez en parler au tuteur.');
    } catch {
      if (!controller.signal.aborted) setNotice('Impossible d’analyser cette image. Vous pouvez en expliquer le contenu pendant le direct.');
    } finally {
      if (uploads.current === controller) { uploads.current = null; if (!controller.signal.aborted) setImporting(false); }
    }
  }

  async function exit() {
    endLive();
    textRequest.current?.abort();
    imageRequest.current?.abort();
    clearTimeout(timer.current);
    try {
      if (!reviewed) {
        const scene = boardController.current?.snapshot();
        if (scene) current.current = { ...current.current, scene, updated: Date.now() };
      }
      await saveStudio(current.current);
      if (document.fullscreenElement === canvas.current) await document.exitFullscreen();
      onExit();
    }
    catch { setNotice('La session ne peut pas être sauvegardée. Libérez de l’espace puis réessayez.'); }
  }

  const status = state === 'listening' && muted ? 'Micro coupé' : statuses[state];
  const latestReply = session.history.findLast(entry => entry.role === 'assistant' || entry.role === 'lesson');
  const captionText = reviewed?.text || (textPending ? textReply : (textOpen ? textReply || caption : caption || textReply) || latestReply?.text);
  const drawing = reviewed?.visual ?? session.board;
  const visibleScene = reviewed?.scene ?? (reviewed ? '' : session.scene);
  const visibleHistory = session.history.filter(entry => entry.text.toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr'))).reverse();
  return <div className={`studio-room${textOpen && !reviewed ? ' studio-room-with-text' : ''}`} ref={canvas}>
    <header className="studio-room-header">
      <button className="studio-icon" type="button" onClick={() => void exit()} title="Mes sessions" aria-label="Retour à mes sessions"><ArrowLeft size={20} /></button>
      <BoardIQLogo symbol />
      <div className="studio-room-title"><strong>{studioSubjects[session.subject].label}</strong><span>{session.name} · {studioLevels[session.level].label}</span></div>
      <div className="studio-room-header-actions">
        <button className="studio-icon" type="button" title="Supports" aria-label="Supports du cours" aria-pressed={panel === 'materials'} onClick={() => setPanel(panel === 'materials' ? null : 'materials')}><BookOpen size={19} /></button>
        <button className="studio-history-button" type="button" aria-label="Historique" aria-pressed={panel === 'history'} onClick={() => { setQuery(''); setPanel(panel === 'history' ? null : 'history'); }}><History size={19} /><span>Historique</span></button>
        <button className="studio-icon" type="button" title="Contexte de la session" aria-label="Contexte de la session" aria-pressed={panel === 'settings'} onClick={() => setPanel(panel === 'settings' ? null : 'settings')}><Settings2 size={19} /></button>
      </div>
    </header>
    <main className="studio-stage" aria-label="Atelier BoardIQ">
      <div className="studio-drawing" id="studio-drawing">
        <StudioExcalidraw key={reviewed?.id ?? session.id} scene={visibleScene} legacyBoard={drawing} readOnly={Boolean(reviewed)} onChange={persistScene} onController={setBoardController} />
        {reviewed && <div className="studio-review-banner"><span>Tableau de l’explication</span><button className="studio-quiet" type="button" onClick={() => setReview(null)}>Revenir au tableau actuel</button></div>}
      </div>
      {!reviewed && !panel && latestMedia && <button className="studio-media-preview" type="button" onClick={() => {
        if (latestMedia.boardId && boardController.current?.focusImage(latestMedia.boardId)) return;
        setQuery(latestMedia.name);
        setPanel('history');
      }}><img src={latestMedia.image} alt="" /><span>{latestMedia.generated ? 'Voir l’illustration' : 'Voir le support'}</span></button>}
      {session.subject === 'math' && mode === 'solve' && guide?.lesson.equation && !reviewed && <form className="studio-math-check" onSubmit={event => {
        event.preventDefault();
        const result = verifyStep(guide.lesson.equation!, mathStep.trim());
        setMathFeedback(result.verdict === 'correct' ? 'Les deux équations ont la même solution.' : result.verdict === 'incorrect' ? 'Vérifiez la transformation appliquée aux deux membres.' : 'Cette étape ne peut pas être vérifiée automatiquement.');
        audioSession.current?.updateContext(`Étape de l’apprenant : ${mathStep}. Résultat du vérificateur : ${result.verdict}.`);
      }}>
        <label htmlFor="studio-math-step">Votre prochaine équation</label><input id="studio-math-step" value={mathStep} maxLength={240} onChange={event => setMathStep(event.target.value)} />
        <button className="studio-quiet" disabled={!mathStep.trim()}>Vérifier</button>
        {mathFeedback && <p role="status">{mathFeedback}</p>}
      </form>}
      {panel && <aside className="studio-panel" aria-label={panel === 'history' ? 'Historique' : panel === 'settings' ? 'Contexte de la session' : 'Supports'}>
        <header><h2>{panel === 'history' ? 'Historique' : panel === 'settings' ? 'Votre session' : 'Supports'}</h2>
          <button className="studio-icon" aria-label="Fermer le panneau" onClick={() => setPanel(null)}><X size={18} /></button></header>
        {panel === 'history' && <>
          {!session.history.length && <p>Les échanges, croquis et images de cette session apparaîtront ici.</p>}
          {session.history.length > 0 && <input className="studio-search" type="search" aria-label="Rechercher dans l’historique"
            placeholder="Rechercher…" value={query} onChange={event => setQuery(event.target.value)} />}
          {query && !visibleHistory.length && <p>Aucune entrée correspondante.</p>}
          {visibleHistory.map(entry => <article key={entry.id} className="studio-history-entry" data-role={entry.role}>
            <div><strong>{entry.media?.generated ? 'Illustration du tuteur' : entryLabels[entry.role]}</strong><time dateTime={new Date(entry.at).toISOString()}>{new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit' }).format(entry.at)}</time></div>
            <p>{entry.text}</p>
            {entry.media && <img src={entry.media.image} alt={entry.media.name} loading="lazy" />}
            {!reviewed && entry.media?.boardId && <button className="studio-quiet" onClick={() => {
              const id = entry.media?.boardId;
              if (id && boardController.current?.focusImage(id)) setPanel(null);
              else setNotice('Cette illustration est conservée dans l’historique.');
            }}>Voir l’illustration sur le tableau</button>}
            {(entry.scene || entry.visual) && <button className="studio-quiet" onClick={() => {
              const scene = boardController.current?.snapshot();
              if (scene) update(previous => ({ ...previous, scene }));
              endLive();
              textRequest.current?.abort();
              imageRequest.current?.abort();
              setReview(entry.id);
              setPanel(null);
            }}>Voir le tableau de cette étape</button>}
          </article>)}
        </>}
        {panel === 'settings' && <>
          <label htmlFor="studio-context">Objectif d’apprentissage</label>
          <textarea id="studio-context" rows={4} maxLength={500} value={session.goal} onChange={event => update(previous => ({ ...previous, goal: event.target.value }))} />
          <button className="studio-quiet" onClick={() => {
            const goal = current.current.goal.trim();
            if (audioSession.current?.updateContext(`Objectif actuel fourni par l’apprenant : ${JSON.stringify(goal || 'aucun objectif particulier')}`)) setNotice('Objectif transmis au tuteur.');
            else setNotice('Objectif mémorisé pour la prochaine connexion.');
          }}>Appliquer l’objectif</button>
          <label htmlFor="studio-notes">Mes notes</label>
          <textarea id="studio-notes" rows={5} maxLength={3000} value={session.notes} onChange={event => update(previous => ({ ...previous, notes: event.target.value }))} />
          {session.subject === 'math' && <label>Accompagnement<select disabled={state !== 'off'} value={mode} onChange={event => {
            const nextMode = event.target.value === 'solve' ? 'solve' : 'teach';
            update(previous => ({ ...previous, mode: nextMode }));
          }}>
            <option value="teach">Explication guidée</option><option value="solve">Résoudre avec moi</option></select></label>}
          <small>La session et ses supports sont gardés dans ce navigateur.</small>
        </>}
        {panel === 'materials' && <>
          <button className="studio-quiet" type="button" disabled={importing || Boolean(reviewed)} onClick={() => fileInput.current?.click()}><ImagePlus size={17} />{importing ? 'Analyse…' : 'Importer une image'}</button>
          {exampleIds.filter(id => examples[id].subject === session.subject).map(id => <button className="studio-saved" type="button" disabled={Boolean(reviewed)} key={id} onClick={() => showGuide(id)}>
            <span><strong>{exampleCopy(id, 'fr').title}</strong><small>{exampleCopy(id, 'fr').prompt}</small></span><BookOpen size={17} />
          </button>)}
          {guide && session.demo && session.step + 1 < guide.lesson.segments.length && <button className="studio-quiet" disabled={Boolean(reviewed)} onClick={() => showGuide(session.demo!, session.step + 1)}>Étape suivante</button>}
        </>}
      </aside>}
    </main>
    <input ref={fileInput} className="visually-hidden" type="file" aria-label="Importer un support" accept="image/png,image/jpeg,image/webp" onChange={event => void upload(event)} />
    <footer className="studio-live-region">
      {captionText && <div className="studio-caption"><p>{captionText}</p></div>}
      {notice && <p role="status" className="studio-notice">{notice}</p>}
      <div className="studio-live-dock">
        <TutorMascot pose={state === 'drawing' ? 'drawing' : state === 'speaking' ? 'explaining' : state === 'listening' ? 'listening' : 'welcome'} />
        <span role="status" className="studio-live-status"><strong>Tuteur BoardIQ</strong><small>{reviewed ? 'Vous consultez l’historique' : textPending ? 'Réponse écrite en cours…' : illustrating ? 'Création d’une illustration…' : status}</small></span>
        {!reviewed && state === 'off' && <button type="button" className="studio-primary" disabled={importing} onClick={startLive}><AudioLines size={19} /> Démarrer le direct</button>}
        {!reviewed && state !== 'off' && <div className="studio-live-actions">
          {state !== 'connecting' && <button className="studio-icon" aria-pressed={muted} title={muted ? 'Réactiver le micro' : 'Couper le micro'} aria-label={muted ? 'Réactiver le micro' : 'Couper le micro'}
            onClick={() => { if (audioSession.current) setMuted(audioSession.current.mute()); }}>{muted ? <MicOff size={18} /> : <Mic size={18} />}</button>}
          <button className="studio-stop" onClick={endLive}><Square size={15} />{state === 'connecting' ? 'Annuler' : 'Terminer'}</button>
        </div>}
        {!reviewed && <button type="button" className="studio-quiet studio-text-toggle" aria-expanded={textOpen} aria-controls="studio-text"
          onClick={() => setTextOpen(value => !value)}><Keyboard size={19} aria-hidden="true" /> Texte</button>}
      </div>
      {!reviewed && <form className="studio-text" id="studio-text" hidden={!textOpen} onSubmit={event => void sendText(event)}>
        <label className="visually-hidden" htmlFor="studio-text-question">Votre message au tuteur</label>
        <input ref={textInput} id="studio-text-question" type="text" maxLength={1200} placeholder="Écrivez votre question…" value={textDraft}
          onChange={event => setTextDraft(event.target.value)} />
        {textPending
          ? <button className="studio-quiet" type="button" onClick={() => textRequest.current?.abort()}><Square size={15} /> Arrêter</button>
          : <button className="studio-primary" type="submit" disabled={!textDraft.trim()}><Send size={17} /> Envoyer</button>}
      </form>}
      {audioBlocked && <button className="studio-quiet" onClick={() => void audioSession.current?.playAudio()}><Play size={16} />Activer le son</button>}
      {missed && <button className="studio-quiet" onClick={() => {
        audioSession.current?.showFullSketch();
        const sketch = activeSketch.current;
        const entry = current.current.history.findLast(item => item.role === 'assistant');
        if (sketch && !sketch.entry && entry) {
          sketch.entry = entry.id;
          const visual = visualOf(current.current.board, sketch.id);
          if (visual.elements.length) update(previous => ({ ...previous, history: previous.history.map(item => item.id === entry.id ? { ...item, visual } : item) }));
        }
      }}>Voir le croquis complet</button>}
    </footer>
  </div>;
}
