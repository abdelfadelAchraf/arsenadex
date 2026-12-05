'use client';

import Link from 'next/link';
import { AudioLines, BookOpen, Camera, ChartNoAxesCombined, Check, ChevronDown, ChevronRight, Code2, Eraser, Focus, Hand, Home, Languages, Minus, MousePointer2, Pencil, Plus, RotateCcw, RotateCw, Shapes, Sparkles, Target, Upload, Users, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { cropStrokes, dispatch, emptyBoard, type Board, type Command, type Element } from '@/domain/board';
import { hint, type Language, type Lesson, type Mode } from '@/domain/lesson';
import { exampleCopy, exampleIds, exampleLesson, examples, offlineLesson, type Example } from '@/domain/examples';
import { liveSubjectSchema, subjects, type Diagram, type Subject, type TutorLevel } from '@/domain/subjects';
import { verifyStep, type Verification } from '@/domain/math';
import { Whiteboard, type DrawingTool } from './board';
import type { voiceSession } from './voice';
import { clearSession, readSession, saveSession } from './persistence';
import { useTutorPlayback } from './french-playback';
import type { FrenchScene, Illustration } from '@/domain/french-voice';
import type { TutorPose } from './tutor-mascot';
import { TutorSession } from './french-tutor-session';
import { FrenchBoardTools } from './french-board-tools';
import { FrenchLessonDock, type FrenchLessonDockHandle } from './french-lesson-dock';
import { liveTutor, type LiveTutorState } from './live-tutor';
import type { VoiceSessionMode } from './ui/voice-session';

const languageNames = { en: 'English', fr: 'French', ary: 'Moroccan Darija' };
const subjectIcons = { math: ChartNoAxesCombined, coding: Code2, english: BookOpen, french: Languages };
type Voice = ReturnType<typeof voiceSession>;
type Turn = { role: 'user' | 'assistant'; text: string };
type Observation = { kind: 'clarify'; revision: number } | { kind: 'candidate'; revision: number; transcription: string; verification: Verification };

const guidedVisuals: Record<string, { overview: string; challenge: string; illustrations: Illustration[] }> = {
  [examples.imperfect.prompt]: {
    overview: 'Distinguer un décor en cours de l’événement qui survient.',
    challenge: 'Imaginez votre arrivée dans une gare. Décrivez le décor, puis racontez ce qui s’est passé. Expliquez votre choix des temps.',
    illustrations: [
      { title: 'Une scène en deux temps', layout: 'contrast', panels: [{ icon: 'rain', label: 'Il pleuvait déjà' }, { icon: 'train', label: 'Je suis parti' }] },
      { title: 'Une habitude se répète', layout: 'sequence', panels: [{ icon: 'clock', label: 'Tous les soirs' }, { icon: 'book', label: 'Je lisais' }, { icon: 'train', label: 'Dans le train' }] },
    ],
  },
  [examples.adjective.prompt]: {
    overview: 'Repérer le nom et adapter l’adjectif à son genre et à son nombre.',
    challenge: 'Décrivez deux objets autour de vous. Mettez ensuite votre phrase au pluriel et expliquez ce qui change.',
    illustrations: [
      { title: 'Suivre les indices du nom', layout: 'sequence', panels: [{ icon: 'shirt', label: 'Une chemise' }, { icon: 'pencil', label: 'Féminin singulier' }, { icon: 'check', label: 'Une chemise neuve' }] },
      { title: 'L’adjectif suit le nom', layout: 'contrast', panels: [{ icon: 'person', label: 'Une chemise neuve' }, { icon: 'check', label: 'Des chemises neuves' }] },
    ],
  },
};

async function post<T>(path: string, body: object): Promise<T> {
  const response = await fetch(`/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(25_000) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'The request failed.');
  return data as T;
}

const messageFor = (error: unknown) => error instanceof Error ? error.message : 'Try again in a moment.';

function moveToBoardOnMobile() {
  if (window.matchMedia('(max-width: 600px)').matches) {
    requestAnimationFrame(() => document.getElementById('lesson-board')?.scrollIntoView({ block: 'start' }));
  }
}

function loadImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 3_000_000) {
      reject(new Error('Choose a PNG, JPEG, or WebP image up to 3 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Image could not be read.'));
    reader.onerror = () => reject(new Error('Image could not be read.'));
    reader.readAsDataURL(file);
  });
}

export function Workspace({ initialDemo, initialSubject, initialLanguage = 'en', frenchFocus = false }: { initialDemo: Example | null; initialSubject: Subject; initialLanguage?: Language; frenchFocus?: boolean }) {
  const sharedTutor = initialSubject !== 'english';
  const copy = (fr: string, en: string) => sharedTutor ? fr : en;
  const subject = initialDemo ? examples[initialDemo].subject : initialSubject;
  const [language, setLanguage] = useState<Language>(frenchFocus ? 'fr' : initialLanguage);
  const [mode, setMode] = useState<Mode>('teach');
  const [problem, setProblem] = useState(initialDemo ? examples[initialDemo].prompt : '');
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [board, setBoard] = useState<Board>(emptyBoard);
  const [segment, setSegment] = useState(-1);
  const [caption, setCaption] = useState(copy('Choisissez une leçon ou posez votre question.', 'Open an exercise to start a lesson.'));
  const [activity, setActivity] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [inputNotice, setInputNotice] = useState('');
  const [sessionNotice, setSessionNotice] = useState('');
  const [source, setSource] = useState<'local' | 'live' | null>(null);
  const [busy, setBusy] = useState(false);
  const [observing, setObserving] = useState(false);
  const [candidate, setCandidate] = useState<string | null>(null);
  const [step, setStep] = useState('');
  const [verdict, setVerdict] = useState<Verification | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const [tutorMode, setTutorMode] = useState<VoiceSessionMode>('voice');
  const [level, setLevel] = useState<TutorLevel>('beginner');
  const [layoutMode, setLayoutMode] = useState<'duo' | 'focus'>('duo');
  const [studentNotes, setStudentNotes] = useState('');
  const [asking, setAsking] = useState(false);
  const [tool, setTool] = useState<DrawingTool>('pen');
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [voiceState, setVoiceState] = useState<'off' | 'connecting' | 'ready' | 'speaking'>('off');
  const [muted, setMuted] = useState(false);
  const [reading, setReading] = useState(false);
  const [overview, setOverview] = useState('');
  const [challenge, setChallenge] = useState<string | null>(null);
  const [challengeActive, setChallengeActive] = useState(false);
  const [visualCue, setVisualCue] = useState(0);
  const [drawingDuringSpeech, setDrawingDuringSpeech] = useState(false);
  const [liveState, setLiveState] = useState<LiveTutorState>('off');
  const [liveMuted, setLiveMuted] = useState(false);
  const [liveAudioBlocked, setLiveAudioBlocked] = useState(false);
  const [missedSketchCues, setMissedSketchCues] = useState(false);
  const [liveDrawing, setLiveDrawing] = useState(false);
  const live = useRef<ReturnType<typeof liveTutor> | null>(null);
  const drawingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const playback = useTutorPlayback(() => setNotice('La voix du navigateur est indisponible. Les explications restent affichées.'));
  const turnRequest = useRef<AbortController | null>(null);
  const [verifiedCount, setVerifiedCount] = useState(0);
  const [correctionCount, setCorrectionCount] = useState(0);
  const [summary, setSummary] = useState(false);
  const [boardNote, setBoardNote] = useState('');
  const [practiceAttempt, setPracticeAttempt] = useState<number | null>(null);
  const [practiceChoice, setPracticeChoice] = useState<number | null>(null);
  const undo = useRef<Board[]>([]);
  const redo = useRef<Board[]>([]);
  const activeSubject = lesson?.subject ?? subject;
  const latestDiagram = board.elements.findLast(element => element.kind === 'diagram');
  const latestArtwork = board.elements.findLast(element => element.kind === 'illustration' || element.kind === 'diagram' || element.kind === 'sketch');
  const artworkTitle = latestArtwork?.kind === 'illustration' ? latestArtwork.illustration.title
    : latestArtwork?.kind === 'diagram' ? latestArtwork.diagram.title
      : latestArtwork?.kind === 'sketch' ? latestArtwork.sketch.title : '';
  const composer = useRef<HTMLInputElement>(null);
  const boardView = useRef<HTMLDivElement>(null);
  const boardActions = useRef<HTMLDetailsElement>(null);
  const boardNoteInput = useRef<HTMLInputElement>(null);
  const lessonDock = useRef<FrenchLessonDockHandle>(null);
  const practiceGroup = useRef<HTMLFieldSetElement>(null);
  const current = useRef({ board, lesson, language, mode, source, segment, caption, verdict, subject: activeSubject });
  const voice = useRef<Voice | null>(null);
  const execution = useRef(0);
  const conversation = useRef(0);
  const inputRevision = useRef(0);
  const previousStep = useRef<string | null>(null);
  const submittedStrokes = useRef(new Set<string>());
  const observation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const speechFrame = useRef<number | undefined>(undefined);
  const readout = useRef<SpeechSynthesisUtterance | null>(null);
  const afterMistake = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  current.current = { board, lesson, language, mode, source, segment, caption, verdict, subject: activeSubject };

  function note(event: string) {
    setActivity(events => [event, ...events].slice(0, 15));
  }

  function commit(command: Command, actor: 'tutor' | 'student') {
    const previous = current.current.board;
    const next = dispatch(previous, command, actor);
    if (next === previous) return false;
    undo.current = [...undo.current.slice(-49), previous];
    redo.current = [];
    current.current.board = next;
    setBoard(next);
    return true;
  }

  function interrupt() {
    execution.current++;
    if (speechFrame.current !== undefined) cancelAnimationFrame(speechFrame.current);
    voice.current?.invalidate();
    voice.current?.session.interrupt();
    live.current?.cancelSketch();
    stopReading();
    if (sharedTutor) {
      playback.stop();
      turnRequest.current?.abort();
      turnRequest.current = null;
      setAsking(false);
    }
  }

  function changeTutorMode(next: VoiceSessionMode) {
    if (next === 'text') {
      stopLiveTutor();
      requestAnimationFrame(() => composer.current?.focus());
    }
    setTutorMode(next);
  }

  function stopLiveTutor() {
    const active = live.current;
    active?.finishTranscript();
    live.current = null;
    active?.close();
    setLiveState('off');
    setLiveMuted(false);
    setLiveAudioBlocked(false);
    setMissedSketchCues(false);
    clearTimeout(drawingTimer.current);
    setLiveDrawing(false);
  }

  async function startLiveTutor() {
    if (live.current || busy || asking) return;
    const track = liveSubjectSchema.safeParse(activeSubject);
    if (!track.success) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection !== 'function') {
      setNotice('Le direct nécessite un navigateur compatible sur HTTPS ou localhost.');
      return;
    }
    interrupt();
    playback.forget();
    setNotice('');
    setLiveState('connecting');
    let session: ReturnType<typeof liveTutor> | undefined;
    try {
      const context = [lesson && `Leçon : ${lesson.topic}. Exercice : ${lesson.problem}`,
        lesson?.segments[segment]?.equation && `Étape affichée : ${lesson.segments[segment].equation}`,
        overview && `Objectif : ${overview}`, challenge && `Défi : ${challenge}`,
        artworkTitle && `Visuel : ${artworkTitle}`].filter(Boolean).join('\n').slice(0, 750);
      session = liveTutor({
        state: state => { if (live.current === session) setLiveState(state); },
        caption: text => { if (live.current === session) setCaption(text); },
        turn: (role, text) => {
          if (live.current === session) setTurns(history => [...history, { role, text }].slice(-12));
        },
        canSketch: () => live.current === session && current.current.board.elements.length < 240,
        sketch: (id, sketch, first) => {
          if (live.current !== session) return false;
          const committed = first
            ? commit({ type: 'add', elements: [{ id, kind: 'sketch', owner: 'tutor', sketch }] }, 'tutor')
            : commit({ type: 'update-sketch', id, sketch }, 'tutor');
          if (committed) {
            if (first) note('Croquis du tuteur affiché.');
            clearTimeout(drawingTimer.current);
            setLiveDrawing(true);
            drawingTimer.current = setTimeout(() => setLiveDrawing(false), 650);
          }
          return committed;
        },
        missedCues: available => { if (live.current === session) setMissedSketchCues(available); },
        notice: text => { if (live.current === session) setNotice(text); },
        audioBlocked: blocked => { if (live.current === session) setLiveAudioBlocked(blocked); },
        closed: () => { if (live.current === session) stopLiveTutor(); },
      }, { context, subject: track.data, level, language, mode });
      live.current = session;
      await session.start();
    } catch (error) {
      if (session && live.current !== session) return;
      stopLiveTutor();
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        changeTutorMode('text');
        setNotice('Accès au microphone refusé. Vous pouvez écrire votre question.');
      } else setNotice(error instanceof DOMException || error instanceof TypeError
        ? 'La connexion audio a échoué. Vous pouvez réessayer ou écrire votre question.'
        : messageFor(error));
    }
  }

  function listenToTutor() {
    setNotice('');
    if (playback.canReplay) playback.replay();
    else playback.play({ language: source === 'local' && subject === 'coding' && language === 'ary' ? 'en' : language,
      scenes: [{ narration: caption, boardText: null, diagram: null }], reveal: () => {
      setDrawingDuringSpeech(Boolean(latestArtwork));
      setVisualCue(cue => cue + 1);
    } });
  }

  async function openBoardNote() {
    if (document.fullscreenElement === boardView.current) {
      try { await document.exitFullscreen(); }
      catch { return; }
    }
    if (boardActions.current) boardActions.current.open = true;
    boardNoteInput.current?.focus();
  }

  function reportSession(message: string) {
    if (sharedTutor) setSessionNotice(message);
    else setNotice(message);
  }

  async function tutorTurn(input: { kind: 'text'; value: string }) {
    if (turnRequest.current) return;
    const controller = new AbortController();
    turnRequest.current = controller;
    setAsking(true);
    setNotice('');
    playback.stop();
    const context = [overview && `Objectif: ${overview}`, lesson && `Leçon: ${lesson.topic}. Exercice: ${lesson.problem}`, challenge && `Défi: ${challenge}`,
      turns.at(-2)?.text && `Question précédente: ${turns.at(-2)?.text.slice(0, 140)}`, caption && `Scène en cours: ${caption.slice(0, 245)}`,
      artworkTitle && `Visuel: ${artworkTitle}`]
      .filter(Boolean).join('\n').slice(0, 1000);
    try {
      const response = await fetch('/api/voice-turn', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(26_000)]),
        body: JSON.stringify({ input, context, mode, level, language, subject: activeSubject, intent: challengeActive ? 'feedback' : 'explain' }) });
      const data = await response.json().catch(() => null) as { transcript: string; overview: string; challenge: string | null; scenes: FrenchScene[]; error?: string } | null;
      if (!response.ok || !data || !Array.isArray(data.scenes) || !data.scenes.length) throw new Error(data?.error ?? 'Le tuteur ne répond pas.');
      if (turnRequest.current !== controller) return;
      if (data.overview) setOverview(data.overview);
      if (data.challenge) setChallenge(data.challenge);
      setChallengeActive(false);
      setTurns(history => [...history, { role: 'user' as const, text: data.transcript },
        { role: 'assistant' as const, text: data.scenes.map(scene => scene.narration).join(' ') }].slice(-12));
      const id = `explanation-${crypto.randomUUID()}`;
      let started = false;
      playback.play({ language, scenes: data.scenes, reveal(scene, index, audible) {
        if (!started) {
          started = true;
          for (const element of current.current.board.elements) {
            if (element.owner === 'tutor' && element.id.startsWith('explanation-')) commit({ type: 'erase', id: element.id }, 'tutor');
          }
        }
        const elements: Element[] = [];
        if (scene.boardText) elements.push({ id: `${id}-${index}-text`, owner: 'tutor', kind: activeSubject === 'math' ? 'equation' : 'text', text: scene.boardText, position: { x: 42, y: 450 + index * 47 } });
        if (scene.illustration) elements.push({ id: `${id}-${index}-art`, owner: 'tutor', kind: 'illustration', illustration: scene.illustration });
        else if (scene.diagram) elements.push({ id: `${id}-${index}-diagram`, owner: 'tutor', kind: 'diagram', diagram: scene.diagram });
        if (elements.length && commit({ type: 'add', elements }, 'tutor')) note('Le tuteur a dessiné.');
        setDrawingDuringSpeech(Boolean(scene.illustration || scene.diagram || scene.boardText));
        setVisualCue(cue => cue + 1);
        setCaption(scene.narration);
        if (index === 0 && (audible || elements.length)) moveToBoardOnMobile();
      } });
      return true;
    } catch (error) {
      if (turnRequest.current === controller) setNotice(error instanceof TypeError || (error instanceof DOMException && error.name === 'TimeoutError') ? 'La connexion a été interrompue. Réessayez.' : messageFor(error));
    } finally {
      if (turnRequest.current === controller) { turnRequest.current = null; setAsking(false); }
    }
  }

  function stopReading() {
    if (!readout.current) return;
    readout.current = null;
    window.speechSynthesis.cancel();
    setReading(false);
  }

  function readNote() {
    setNotice('');
    if (readout.current) { stopReading(); return; }
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
      setNotice('This browser does not support reading notes aloud. The full note is available above.');
      return;
    }
    const utterance = new SpeechSynthesisUtterance(caption);
    const noteLanguage = source === 'local' && activeSubject !== 'math' ? (activeSubject === 'french' ? 'fr' : 'en') : language;
    utterance.lang = { en: 'en-US', fr: 'fr-FR', ary: 'ar-MA' }[noteLanguage];
    readout.current = utterance;
    setReading(true);
    const finish = () => {
      if (readout.current !== utterance) return false;
      readout.current = null;
      setReading(false);
      return true;
    };
    utterance.onend = finish;
    utterance.onerror = () => { if (finish()) setNotice('Read aloud is unavailable in this browser. You can read the note above.'); };
    window.speechSynthesis.speak(utterance);
  }

  async function saveCurrentSession() {
    try {
      await saveSession(subject, { board, lesson, mode, level, language, source, segment, caption, notes: studentNotes, subject, previousStep: previousStep.current,
        progress: { attempts: practiceAttempt, verified: verifiedCount, corrections: correctionCount } });
      reportSession(copy('Session sauvegardée sur cet appareil.', 'Session saved on this device.'));
    } catch { reportSession(copy('Impossible de sauvegarder cette session.', 'This browser could not save the session.')); }
  }

  async function removeSavedSession() {
    try {
      await clearSession(subject);
      reportSession(copy('Session sauvegardée supprimée.', 'Saved session removed.'));
    } catch { reportSession(copy('Impossible de supprimer la session.', 'The saved session could not be removed.')); }
  }

  async function recover() {
    try {
      const snapshot = await readSession(subject);
      if (!snapshot) { reportSession(copy('Aucune session sauvegardée pour cette matière.', 'There is no saved session for this subject.')); return; }
      stopLiveTutor();
      if (snapshot.lesson) begin(snapshot.lesson, snapshot.source ?? 'local', false);
      else {
        interrupt();
        invalidateObservation();
        setLesson(null);
        setProblem('');
        setSource(null);
        if (sharedTutor) {
          playback.forget();
          setOverview('');
          setChallenge(null);
          setChallengeActive(false);
          setTurns([]);
        }
      }
      const restored = { ...snapshot.board, revision: current.current.board.revision + 1, studentRevision: current.current.board.studentRevision + 1 };
      current.current.board = restored;
      setBoard(restored);
      setMode(snapshot.mode);
      setLevel(snapshot.level ?? 'beginner');
      setLanguage(frenchFocus ? 'fr' : snapshot.language);
      setSegment(snapshot.segment);
      setCaption(snapshot.caption);
      setStudentNotes(snapshot.notes ?? '');
      previousStep.current = snapshot.previousStep;
      if (snapshot.progress) {
        const attempt = snapshot.progress.attempts;
        const practice = snapshot.lesson?.practice;
        const validAttempt = attempt !== null && practice && attempt < practice.choices.length ? attempt : null;
        setPracticeAttempt(validAttempt);
        setPracticeChoice(validAttempt);
        setVerifiedCount(snapshot.progress.verified);
        setCorrectionCount(snapshot.progress.corrections);
      }
      submittedStrokes.current = new Set(restored.elements.filter(item => item.kind === 'stroke').map(item => item.id));
      undo.current = [];
      redo.current = [];
      reportSession(copy('Session restaurée.', 'Session restored.'));
    } catch { reportSession(copy('Impossible de restaurer la session.', 'This browser could not restore the saved session.')); }
  }

  function speak(instruction: string) {
    if (!voice.current) return;
    const generation = execution.current;
    speechFrame.current = requestAnimationFrame(() => {
      speechFrame.current = requestAnimationFrame(() => {
        if (generation === execution.current) voice.current?.session.sendMessage(instruction);
      });
    });
  }

  function present(plan: Lesson, index: number, narrate: boolean, teachingMode: Mode, origin = source) {
    const next = plan.segments[index];
    if (!next || (teachingMode === 'solve' && index > 0)) return false;
    const id = `lesson-${index}`;
    const elements: Element[] = [{ id, owner: 'tutor', kind: plan.subject && plan.subject !== 'math' ? 'text' : 'equation', text: next.equation, position: { x: 42, y: 54 + index * 53 } }];
    if (plan.graph && index === 0) elements.push({ id: 'lesson-graph', owner: 'tutor', kind: 'graph', graph: plan.graph });
    const illustration = frenchFocus ? guidedVisuals[plan.problem]?.illustrations[index] : undefined;
    if (illustration) elements.push({ id: `${id}-art`, owner: 'tutor', kind: 'illustration', illustration });
    else if (next.diagram && !plan.graph) elements.push({ id: `${id}-diagram`, owner: 'tutor', kind: 'diagram', diagram: next.diagram });
    const reveal = () => {
      if (!current.current.board.elements.some(element => element.id === id) && !commit({ type: 'add', elements }, 'tutor')) return false;
      current.current.segment = index;
      setSegment(index);
      setCaption(next.explanation);
      if (frenchFocus) setVisualCue(cue => cue + 1);
      if (frenchFocus) setDrawingDuringSpeech(true);
      note(copy('Étape affichée.', 'Lesson segment drawn'));
      return true;
    };
    if (sharedTutor && narrate) {
      if (live.current && liveState !== 'connecting') {
        if (!reveal()) return false;
        if (live.current.narrate(`Leçon : ${plan.topic}. Étape ${index + 1} : ${next.equation}`,
          `Explique cette étape brièvement en ${languageNames[language]} : ${next.explanation}`)) return true;
        stopLiveTutor();
      }
      const narrationLanguage = origin === 'local' && subject === 'coding' && language === 'ary' ? 'en' : language;
      playback.play({ language: narrationLanguage, scenes: [{ narration: next.explanation, boardText: next.equation, diagram: next.diagram ?? null }], reveal });
      return true;
    }
    if (!reveal()) return false;
    if (narrate) speak(`In ${languageNames[current.current.language]}, briefly explain only this already displayed ${subjects[plan.subject ?? 'math'].name} step: ${JSON.stringify(next)}. Current mode: ${teachingMode}.`);
    return true;
  }

  function begin(plan: Lesson, origin: 'local' | 'live', narrate = true) {
    stopLiveTutor();
    interrupt();
    if (sharedTutor) playback.forget();
    observation.current++;
    inputRevision.current++;
    clearTimeout(timer.current);
    previousStep.current = plan.equation;
    submittedStrokes.current.clear();
    afterMistake.current = false;
    undo.current = [];
    redo.current = [];
    current.current.board = { ...emptyBoard, revision: current.current.board.revision + 1, studentRevision: current.current.board.studentRevision + 1 };
    setBoard(current.current.board);
    current.current.lesson = plan;
    setLesson(plan);
    setProblem(plan.problem);
    setSource(origin);
    setActivity([]);
    if (sharedTutor) {
      const guide = guidedVisuals[plan.problem];
      setOverview(guide?.overview ?? plan.topic);
      setChallenge(guide?.challenge ?? null);
      setChallengeActive(false);
    }
    setTurns([]);
    setAsking(false);
    setCandidate(null);
    setStep('');
    setVerdict(null);
    setSelected(null);
    setObserving(false);
    setVerifiedCount(0);
    setCorrectionCount(0);
    setSummary(false);
    setPracticeAttempt(null);
    setPracticeChoice(null);
    setNotice('');
    setInputNotice('');
    present(plan, 0, narrate, current.current.mode, origin);
  }

  useEffect(() => {
    if (initialDemo) {
      const plan = exampleLesson(initialDemo, language);
      if (plan) begin(plan, 'local', !sharedTutor);
    }
    return () => {
      clearTimeout(timer.current);
      clearTimeout(drawingTimer.current);
      if (speechFrame.current !== undefined) cancelAnimationFrame(speechFrame.current);
      voice.current?.session.close();
      voice.current = null;
      const active = live.current;
      live.current = null;
      active?.close();
      if (readout.current) { readout.current = null; window.speechSynthesis.cancel(); }
      turnRequest.current?.abort();
      turnRequest.current = null;
    };
    // The URL's initial exercise seeds this mounted workspace once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDemo]);

  async function analyze(source: { kind: 'text' | 'image'; value: string }) {
    setInputNotice('');
    const fallback = source.kind === 'text' ? offlineLesson(source.value, language, subject) : null;
    if (fallback) { begin(fallback, 'local'); moveToBoardOnMobile(); return true; }
    setBusy(true);
    try {
      const data = await post<{ kind: 'lesson'; lesson: Lesson } | { kind: 'clarify'; message: string }>(frenchFocus ? 'french-lesson' : 'analyze', frenchFocus ? { source } : { language, source, subject });
      if (data.kind === 'lesson') { begin(data.lesson, 'live'); moveToBoardOnMobile(); return true; }
      setInputNotice(copy('Précisez votre question ou importez une image plus lisible.', data.message));
    } catch (error) {
      if (fallback) { begin(fallback, 'local'); setInputNotice('Live analysis is unavailable. The local lesson is ready.'); moveToBoardOnMobile(); }
      else setInputNotice(copy('Impossible de préparer cette leçon. Réessayez ou choisissez une leçon guidée.', messageFor(error)));
    }
    finally { setBusy(false); }
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      try { return await analyze({ kind: 'image', value: await loadImage(file) }); }
      catch (error) { setInputNotice(copy('Choisissez une image PNG, JPEG ou WebP de 3 Mo maximum.', messageFor(error))); }
    }
  }

  function startDemo(which: Example) {
    const plan = exampleLesson(which, language);
    if (plan) { begin(plan, 'local'); moveToBoardOnMobile(); }
  }

  function invalidateObservation() {
    observation.current++;
    inputRevision.current++;
    clearTimeout(timer.current);
    setCandidate(null);
    setObserving(false);
  }

  async function inspectInk() {
    const { board } = current.current;
    const before = previousStep.current;
    const strokes = board.elements.filter((item): item is Extract<Element, { kind: 'stroke' }> =>
      item.kind === 'stroke' && item.owner === 'student' && !submittedStrokes.current.has(item.id)).slice(-24);
    const image = cropStrokes(strokes);
    if (!image || !before) return 'Write a complete step or type it below the board.';
    const job = ++observation.current;
    const generation = execution.current;
    const revision = board.studentRevision;
    const input = inputRevision.current;
    setObserving(true);
    try {
      const data = await post<Observation>('observe', { image, before, revision });
      if (generation !== execution.current || observation.current !== job || inputRevision.current !== input || current.current.board.studentRevision !== data.revision) return 'Stale observation discarded';
      if (data.kind === 'clarify') { setNotice('The handwriting is ambiguous. Type the equation to check it.'); return 'Clarification needed'; }
      setCandidate(data.transcription);
      setNotice('');
      note('Handwriting transcribed for confirmation');
      return 'Candidate shown to student for confirmation';
    } catch (error) {
      if (observation.current === job) setNotice(messageFor(error));
      return 'Observation unavailable';
    } finally { if (observation.current === job) setObserving(false); }
  }

  function draw(element: Element) {
    if (!commit({ type: 'add', elements: [element] }, 'student')) return;
    if (element.kind === 'stroke' && current.current.mode === 'solve' && previousStep.current) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => { void inspectInk(); }, 1800);
    }
  }

  function verify(value: string) {
    const before = previousStep.current;
    if (!before || !value.trim()) return;
    invalidateObservation();
    const outcome = verifyStep(before, value);
    const id = crypto.randomUUID();
    const prior = current.current.board.elements.filter(item => item.kind === 'equation' && item.owner === 'student').length;
    draw({ id, owner: 'student', kind: 'equation', text: value, position: { x: 480, y: 72 + (prior % 9) * 54 } });
    if (outcome.verdict === 'incorrect') commit({ type: 'add', elements: [{ id: `${id}-error`, kind: 'error', owner: 'tutor', target: id }] }, 'tutor');
    const feedback = hint(outcome.reason, language);
    setVerdict(outcome);
    setCaption(feedback);
    setStep('');
    if (outcome.verdict === 'incorrect') afterMistake.current = true;
    if (outcome.verdict === 'correct') {
      previousStep.current = value;
      setVerifiedCount(count => count + 1);
      if (afterMistake.current) setCorrectionCount(count => count + 1);
      afterMistake.current = false;
    }
    submittedStrokes.current = new Set(current.current.board.elements.filter(item => item.kind === 'stroke').map(item => item.id));
    note(`Step verification · ${outcome.verdict}`);
    speak(`In ${languageNames[language]}, say this verified feedback briefly without revealing the answer: ${JSON.stringify(feedback)}`);
  }

  function restore(from: Board[], to: Board[]) {
    const snapshot = from.pop();
    if (!snapshot) return;
    live.current?.cancelSketch();
    invalidateObservation();
    const previous = current.current.board;
    to.push(previous);
    const restored = { elements: snapshot.elements, revision: previous.revision + 1, studentRevision: previous.studentRevision + 1 };
    let baseline = current.current.lesson?.equation ?? null;
    for (const element of restored.elements) {
      if (baseline && element.kind === 'equation' && element.owner === 'student' && verifyStep(baseline, element.text).verdict === 'correct') baseline = element.text;
    }
    previousStep.current = baseline;
    current.current.board = restored;
    setBoard(restored);
    setSelected(null);
  }

  async function connect() {
    interrupt();
    setVoiceState('connecting');
    setNotice('');
    let candidateVoice: Voice | null = null;
    try {
      const credentials = await post<{ secret: string; model: string }>('realtime', {});
      const { voiceSession } = await import('./voice');
      candidateVoice = voiceSession(credentials.model, {
        read: () => current.current.board,
        subject: () => current.current.subject,
        draw: (element, id) => {
          if (element.kind === 'error' && (!current.current.verdict || current.current.verdict.verdict !== 'incorrect' ||
            !current.current.board.elements.some(item => item.kind === 'error' && item.target === element.target))) return false;
          if (element.kind === 'graph' && (current.current.subject !== 'math' || current.current.board.elements.some(item => item.kind === 'graph' || item.kind === 'diagram'))) return false;
          if (element.kind === 'diagram' && current.current.board.elements.some(item => item.kind === 'graph')) return false;
          const scopedId = `voice-${id}`;
          return commit({ type: 'add', elements: [{ ...element, id: scopedId, owner: 'tutor' }] }, 'tutor');
        },
        erase: id => commit({ type: 'erase', id }, 'tutor'),
        present: index => {
          const active = current.current;
          return !!active.lesson && !!present(active.lesson, index, false, active.mode);
        },
        inspect: inspectInk,
        request: setCaption,
        activity: (tool, committed) => note(`${tool.replaceAll('_', ' ')} · ${committed ? 'completed' : 'rejected'}`),
      });
      const active = candidateVoice;
      voice.current = active;
      active.session.on('audio_start', () => { if (voice.current === active) setVoiceState('speaking'); });
      active.session.on('audio_stopped', () => { if (voice.current === active) setVoiceState('ready'); });
      active.session.on('audio_interrupted', () => {
        if (voice.current !== active) return;
        setVoiceState('ready');
        note('Voice interrupted');
      });
      active.session.on('error', () => { if (voice.current === active) setNotice('Voice encountered an error. You can reconnect or continue by text.'); });
      active.session.on('transport_event', event => {
        if (voice.current !== active) return;
        const data = event as { type: string; transcript?: string };
        if (data.type === 'input_audio_buffer.speech_started') execution.current++;
        if (/^response\.(?:output_audio_transcript|audio_transcript)\.done$/.test(data.type) && data.transcript) setCaption(data.transcript.slice(0, 2000));
      });
      await active.session.connect({ apiKey: credentials.secret });
      setMuted(false);
      setVoiceState('ready');
      const { language, mode, lesson } = current.current;
      if (lesson) speak(`The student is working on ${subjects[current.current.subject].name}: ${JSON.stringify(lesson.problem)}. Explain in ${languageNames[language]}, mode ${mode}. Ask what they would like to understand next.`);
    } catch (error) {
      candidateVoice?.session.close();
      voice.current = null;
      setVoiceState('off');
      const message = messageFor(error);
      setNotice(error instanceof DOMException && error.name === 'NotAllowedError'
        ? 'Microphone access was denied. Continue by text or allow microphone access and retry.'
        : /model .*does not exist|model.*access/i.test(message)
          ? 'Live voice requires a voice model enabled for this OpenAI project. You can continue by text or read the note aloud.'
          : message);
    }
  }

  function closeVoice() {
    interrupt();
    voice.current?.session.close();
    voice.current = null;
    setMuted(false);
    setVoiceState('off');
  }

  async function ask(event: FormEvent) {
    event.preventDefault();
    const prompt = question.trim();
    if (!prompt || (sharedTutor && (turnRequest.current))) return;
    if (sharedTutor) {
      const draft = question;
      if (await tutorTurn({ kind: 'text', value: prompt })) setQuestion(value => value === draft ? '' : value);
      return;
    }
    setQuestion('');
    setNotice('');
    const entry: Turn = { role: 'user', text: prompt };
    setTurns(history => [...history, entry].slice(-12));
    if (voice.current && voiceState !== 'connecting') {
      interrupt();
      speak(`Respond in ${languageNames[language]}. Subject: ${subjects[activeSubject].name}. Lesson: ${JSON.stringify(lesson?.problem ?? '')}. Mode: ${mode}. Student asks: ${JSON.stringify(prompt)}`);
      return;
    }
    const generation = execution.current;
    const request = ++conversation.current;
    setAsking(true);
    try {
      const { reply, diagram } = await post<{ reply: string; diagram?: Diagram | null }>('tutor', { subject: activeSubject, question: prompt, problem: lesson?.problem ?? null, mode, language, history: turns.slice(-6).map(turn => ({ ...turn, text: turn.text.slice(0, 500) })) });
      if (generation !== execution.current || request !== conversation.current) return;
      if (diagram && !current.current.board.elements.some(element => element.kind === 'graph') &&
        commit({ type: 'add', elements: [{ id: crypto.randomUUID(), owner: 'tutor', kind: 'diagram', diagram }] }, 'tutor')) note('Tutor diagram drawn');
      setVerdict(null);
      setCaption(reply);
      setTurns(history => [...history, { role: 'assistant' as const, text: reply }].slice(-12));
    } catch (error) { if (generation === execution.current && request === conversation.current) setNotice(messageFor(error)); }
    finally { if (request === conversation.current) setAsking(false); }
  }

  const playingTutor = playback.status !== 'idle';
  const listenLabel = liveState === 'off' && !playingTutor && !asking && (playback.canReplay || lesson || turns.some(turn => turn.role === 'assistant'))
    ? playback.canReplay ? 'Réécouter' : 'Écouter l’explication' : null;
  const practicePassed = practiceAttempt !== null && practiceAttempt === lesson?.practice?.answer;
  const hasNextStep = lesson !== null && mode === 'teach' && segment < lesson.segments.length - 1;
  const practiceReady = Boolean(lesson?.practice && (mode === 'solve' || segment === lesson.segments.length - 1));
  function nextStep() {
    if (!lesson || !hasNextStep || liveState === 'connecting' || liveState === 'drawing' || (sharedTutor && playback.status === 'starting')) return;
    interrupt();
    present(lesson, segment + 1, true, mode);
  }
  const frenchNextAction = hasNextStep
    ? <button type="button" className="french-next-action" disabled={busy || asking || playback.status === 'starting' || liveState === 'connecting' || liveState === 'drawing'} onClick={nextStep}><Sparkles size={21} aria-hidden="true" /><span><strong>Étape suivante</strong><small>Continuer la leçon</small></span><ChevronRight size={19} aria-hidden="true" /></button>
    : practiceReady && !practicePassed
      ? <a className="french-next-action" href="#lesson-practice" onClick={event => {
        const firstAnswer = practiceGroup.current?.querySelector('input');
        if (!firstAnswer) return;
        event.preventDefault();
        firstAnswer.form?.scrollIntoView({ block: 'start' });
        firstAnswer.focus({ preventScroll: true });
      }}><Target size={21} aria-hidden="true" /><span><strong>Faire l’exercice</strong><small>Vérifier votre compréhension</small></span><ChevronRight size={19} aria-hidden="true" /></a>
      : frenchFocus
        ? <button type="button" className="french-next-action" onClick={event => lessonDock.current?.openLessons(event.currentTarget)}><BookOpen size={21} aria-hidden="true" /><span><strong>{lesson ? 'Choisir une autre leçon' : 'Choisir une leçon'}</strong><small>Parcourir les leçons guidées</small></span><ChevronRight size={19} aria-hidden="true" /></button>
        : <a className="french-next-action" href="#lesson-setup"><BookOpen size={21} aria-hidden="true" /><strong>Choisir un exercice</strong><ChevronRight size={19} aria-hidden="true" /></a>;
  const mascotPose: TutorPose = liveState === 'drawing' ? 'drawing' : liveState === 'speaking' ? liveDrawing ? 'drawing' : 'explaining' :
    liveState === 'connecting' ? 'analyzing' : liveState === 'listening' && !liveMuted ? 'listening' :
    asking || busy || playback.status === 'starting' ? 'analyzing' :
    playback.status === 'speaking' ? drawingDuringSpeech ? 'drawing' : 'explaining' :
    playback.status === 'paused' ? 'explaining' : practicePassed ? 'success' : 'welcome';
  const liveStatus = { connecting: 'Connexion au direct…', listening: liveMuted ? 'Micro coupé' : 'En direct · à votre écoute',
    drawing: 'Le tuteur prépare un croquis…', speaking: liveDrawing ? 'Le tuteur explique et dessine' : 'Le tuteur vous explique',
    standby: liveMuted ? 'En veille · micro coupé' : 'En veille · parlez pour reprendre' } as const;
  const frenchStatus = liveState !== 'off' ? liveStatus[liveState] :
    mascotPose === 'analyzing' ? 'Le tuteur prépare la réponse…' : playback.status === 'paused' ? 'Lecture en pause' :
    mascotPose === 'drawing' ? 'Le tuteur explique et dessine' : mascotPose === 'explaining' ? 'Le tuteur explique' :
    mascotPose === 'success' ? 'Réponse vérifiée' : 'Prêt à vous aider';

  const lessonSetup = <aside className="lesson-panel" id="lesson-setup">
        <h1>{subjects[subject].name}</h1>
        <p className="panel-intro">{subjects[subject].description}</p>
        <form onSubmit={event => { event.preventDefault(); if (problem.trim()) void analyze({ kind: 'text', value: problem.trim() }); }}>
          <label htmlFor="exercise">{copy('Votre question ou exercice', 'Your question or exercise')}</label><textarea id="exercise" maxLength={500} rows={3} value={problem} onChange={event => setProblem(event.target.value)} placeholder={subjects[subject].placeholder} disabled={busy} />
          <button type="submit" className="button primary wide" disabled={busy || !problem.trim()}>{busy ? copy('Analyse…', 'Analyzing…') : copy('Commencer la leçon', 'Start lesson')}</button>
        </form>
        <div className="upload-row"><button type="button" className="button secondary" disabled={busy} onClick={() => fileInput.current?.click()}><Upload size={16} />{copy('Importer', 'Upload')}</button><button type="button" className="button secondary" disabled={busy} onClick={() => cameraInput.current?.click()}><Camera size={16} />{copy('Caméra', 'Camera')}</button></div>
        <input ref={fileInput} className="visually-hidden" tabIndex={-1} type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} aria-label={copy('Importer une image d’exercice', 'Upload exercise image')} />
        <input ref={cameraInput} className="visually-hidden" tabIndex={-1} type="file" accept="image/*" capture="environment" onChange={upload} aria-label={copy('Photographier un exercice', 'Capture exercise image')} />
        {inputNotice && <p role="status" className="notice">{inputNotice}</p>}
        <div className="panel-section"><h2>{copy('Leçons guidées', 'Guided examples')}</h2>{exampleIds.filter(id => examples[id].subject === subject).map(id => {
          const Icon = id === 'graph' ? ChartNoAxesCombined : subjectIcons[subject];
          const example = exampleCopy(id, language);
          return <button key={id} disabled={busy} className="example" onClick={() => startDemo(id)}><Icon size={18} /><span>{example.title}<small>{example.prompt}</small></span></button>;
        })}</div>
        {!frenchFocus && <div className="panel-section preferences"><label htmlFor="mode">Mode</label><select id="mode" value={mode} disabled={liveState !== 'off'} onChange={event => { interrupt(); setMode(event.target.value as Mode); }}><option value="teach">{copy('Explique-moi', 'Teach Me')}</option><option value="solve">{copy('Résoudre avec moi', 'Solve With Me')}</option></select>
          <label htmlFor="language">{copy('Langue du tuteur', 'Tutor language')}</label><select id="language" value={language} disabled={liveState !== 'off'} onChange={event => {
            const next = event.target.value as Language;
            interrupt();
            setLanguage(next);
            if (lesson && source === 'local' && activeSubject === 'math') {
              const translated = offlineLesson(lesson.problem, next, activeSubject);
              if (translated) { setLesson(translated); setCaption(translated.segments[segment]?.explanation ?? caption); }
            }
            if (voice.current) speak(`Continue the current lesson in ${languageNames[next]}. Keep examples in their original language.`);
          }}><option value="en">English</option><option value="fr">Français</option><option value="ary">الدارجة المغربية</option></select>
          {source === 'local' && activeSubject !== 'math' && <small className="language-note">Guided examples use their original language. Live replies use this setting.</small>}</div>}
        {lesson && <button className="button secondary wide summary-toggle" onClick={() => setSummary(value => !value)}>{summary ? copy('Masquer le bilan', 'Hide summary') : copy('Afficher le bilan', 'Show summary')}</button>}
        {summary && lesson && <div className="summary"><strong>{lesson.topic}</strong><p>{copy('Étapes vérifiées', 'Verified steps')}: {verifiedCount} · Corrections: {correctionCount}</p></div>}
        <details className="access"><summary>Local session</summary><div className="local-actions">
          <button className="button secondary" onClick={() => void saveCurrentSession()}>Save</button>
          <button className="button secondary" disabled={busy} onClick={() => void recover()}>Restore</button>
          <button className="button secondary" onClick={() => void removeSavedSession()}>Remove saved session</button>
        </div></details>
      </aside>;

  return <main className={`workspace${frenchFocus ? ' french-dashboard' : sharedTutor ? ' subject-workshop' : ''}`} lang={sharedTutor ? 'fr' : 'en'}>
    <header className="workspace-header"><Link className="brand" href="/"><span className="brand-icon"><Shapes size={20} /></span>BoardIQ</Link>
      <span className="header-divider" />
      {frenchFocus ? <>
        <div className="french-header-context"><span className="french-header-title">Atelier de français</span>
          <nav aria-label="Fil d’Ariane"><Link href="/"><Home size={15} aria-hidden="true" />Français</Link><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">{lesson?.topic ?? 'Tableau partagé'}</span></nav>
        </div>
        <nav className="french-header-actions" aria-label="Accès rapide">
          <a href="#lesson-board">Tableau</a><a href="#french-tutor-title">Tuteur</a>
        </nav>
      </> : <span className="workspace-title">{subject === 'math' ? 'Atelier de maths' : subject === 'coding' ? 'Atelier de code' : 'Learning workspace'}</span>}
      {!sharedTutor && <div className="header-status" aria-live="polite"><span className={`status-dot ${voiceState !== 'off' || reading ? 'live' : ''}`} />{reading ? 'Reading note' : voiceState === 'off' ? 'Voice offline' : voiceState === 'connecting' ? 'Connecting voice' : voiceState === 'speaking' ? 'Tutor speaking' : muted ? 'Microphone muted' : 'Voice connected'}</div>}
      <nav className="french-subject-menu" aria-label={frenchFocus ? 'Choisir une matière' : 'Choose a subject'}>
        <Link href="/learn" aria-current={subject === 'french' ? 'page' : undefined}><Languages size={16} aria-hidden="true" />Français</Link>
        <Link href="/learn?subject=math&language=fr" aria-current={subject === 'math' ? 'page' : undefined}><ChartNoAxesCombined size={16} aria-hidden="true" />Maths</Link>
        <Link href="/learn?subject=coding&language=fr" aria-current={subject === 'coding' ? 'page' : undefined}><Code2 size={16} aria-hidden="true" />Code</Link>
      </nav>
      <details className="french-account-menu">
        <summary aria-label={frenchFocus ? 'Profil et session' : 'Profile and session'}><span className="french-avatar">N</span><span className="french-account-label">{frenchFocus ? 'Profil et session' : 'Profile and session'}</span><ChevronDown size={15} aria-hidden="true" /></summary>
        <div className="french-account-popover">
          <strong>{frenchFocus ? 'Espace apprenant' : 'Learner space'}</strong>
          <p>{frenchFocus ? 'Sauvegarde locale, à votre demande' : 'Local session saved when you choose'}</p>
          <button type="button" onClick={() => void saveCurrentSession()}><Check size={15} aria-hidden="true" />{frenchFocus ? 'Enregistrer la session' : 'Save session'}</button>
          <button type="button" disabled={busy} onClick={() => void recover()}><RotateCcw size={15} aria-hidden="true" />{frenchFocus ? 'Restaurer la session' : 'Restore session'}</button>
          <button type="button" onClick={() => void removeSavedSession()}>{frenchFocus ? 'Supprimer la session sauvegardée' : 'Remove saved session'}</button>
          {frenchFocus && <>
            <span className="french-menu-divider" />
            <strong>Disposition du cours</strong>
            <button type="button" aria-pressed={layoutMode === 'duo'} onClick={() => setLayoutMode('duo')}><Users size={15} aria-hidden="true" />Duo - tuteur et notes</button>
            <button type="button" aria-pressed={layoutMode === 'focus'} onClick={() => setLayoutMode('focus')}><Focus size={15} aria-hidden="true" />Concentration - tableau et tuteur</button>
          </>}
          {sessionNotice && <small role="status">{sessionNotice}</small>}
        </div>
      </details>
    </header>
    <div className={`workspace-grid${frenchFocus ? ` french-workspace-grid french-layout-${layoutMode}` : ''}`}>
      {!frenchFocus && lessonSetup}
      <section id="lesson-board" className={`board-panel${lesson ? ' board-loaded' : ''}`} aria-label={copy('Espace tableau blanc', 'Whiteboard workspace')} tabIndex={frenchFocus ? -1 : undefined}>
        <div className="board-top"><div>
          {frenchFocus ? <><span className="french-board-kicker"><Users size={17} aria-hidden="true" />Tableau partagé</span><h1>{lesson?.topic ?? 'Votre tableau'}</h1></> : <><span className="eyebrow">{lesson ? subjects[activeSubject].name : 'Shared whiteboard'}</span><h2>{lesson?.topic ?? 'Your whiteboard'}</h2></>}
        </div><div className="board-top-actions">{source && <span className="source-label">{frenchFocus && <BookOpen size={16} aria-hidden="true" />}{source === 'local' ? copy('Leçon guidée', 'Guided example') : copy('Leçon personnalisée', 'AI lesson')}</span>}{lesson && !frenchFocus && <a className="mobile-new-lesson" href="#lesson-setup">Change lesson</a>}</div></div>
        {frenchFocus && overview && <div className="french-overview"><strong><Target size={20} aria-hidden="true" />Objectif</strong><p>{overview}</p></div>}
        {frenchFocus && lesson && <div className="french-progress">
          <strong id="lesson-progress-label" aria-live="polite">Étape {Math.max(1, segment + 1)} sur {lesson.segments.length}</strong>
          <progress aria-labelledby="lesson-progress-label" value={Math.max(1, segment + 1)} max={lesson.segments.length} />
          <span>{practicePassed ? 'Exercice réussi' : practiceReady ? 'À vous de vérifier' : 'Explication guidée'}</span>
        </div>}
        <div className="board-wrap" ref={boardView}>
        {frenchFocus ? <FrenchBoardTools boardRef={boardView} tool={tool} onTool={next => { setTool(next); setSelected(null); }} onNote={() => void openBoardNote()}
          canUndo={undo.current.length > 0} canRedo={redo.current.length > 0} onUndo={() => restore(undo.current, redo.current)}
          onRedo={() => restore(redo.current, undo.current)} zoom={zoom} onZoom={setZoom} /> : <div className="toolbar" aria-label="Whiteboard tools">
          <button className="icon-button" title={copy('Sélection', 'Select')} aria-label={copy('Sélection', 'Select')} aria-pressed={tool === 'pointer'} onClick={() => setTool('pointer')}><MousePointer2 size={18} /></button>
          <button className="icon-button french-main-tool" title={copy('Crayon', 'Pen')} aria-label={copy('Crayon', 'Pen')} aria-pressed={tool === 'pen'} onClick={() => setTool('pen')}><Pencil size={18} /></button>
          <select aria-label={copy('Formes du tableau', 'Shape tool')} className="shape-select" value={tool === 'pen' || tool === 'pointer' ? '' : tool} onChange={event => setTool((event.target.value || 'pen') as DrawingTool)}><option value="">{copy('Forme', 'Shape')}</option>{(['line', 'arrow', 'rectangle', 'circle', 'ellipse', 'triangle'] as const).map(shape => <option key={shape} value={shape}>{frenchFocus ? { line: 'Ligne', arrow: 'Flèche', rectangle: 'Rectangle', circle: 'Cercle', ellipse: 'Ellipse', triangle: 'Triangle' }[shape] : shape}</option>)}</select>
          <span className="toolbar-divider" /><button className="icon-button french-main-tool" aria-label={copy('Annuler', 'Undo')} title={copy('Annuler', 'Undo')} disabled={!undo.current.length} onClick={() => restore(undo.current, redo.current)}><RotateCcw size={17} /></button>
          <button className="icon-button" aria-label={copy('Rétablir', 'Redo')} title={copy('Rétablir', 'Redo')} disabled={!redo.current.length} onClick={() => restore(redo.current, undo.current)}><RotateCw size={17} /></button>
          <button className="icon-button" aria-label={copy('Effacer l’élément sélectionné', 'Erase selected element')} title={copy('Effacer l’élément sélectionné', 'Erase selected element')} disabled={!selected} onClick={() => { if (selected) { invalidateObservation(); commit({ type: 'erase', id: selected }, 'student'); setSelected(null); } }}><Eraser size={18} /></button>
          <span className="toolbar-divider" /><button className="icon-button" aria-label={copy('Réduire le zoom', 'Zoom out')} title={copy('Réduire le zoom', 'Zoom out')} onClick={() => setZoom(value => Math.max(.75, value - .25))}><Minus size={17} /></button><button className="icon-button" aria-label={copy('Réinitialiser le zoom', 'Reset zoom')} title={copy('Réinitialiser le zoom', 'Reset zoom')} onClick={() => setZoom(1)}><Focus size={17} /></button><button className="icon-button" aria-label={copy('Agrandir le zoom', 'Zoom in')} title={copy('Agrandir le zoom', 'Zoom in')} onClick={() => setZoom(value => Math.min(2.5, value + .25))}><Plus size={17} /></button>
        </div>}
        <Whiteboard board={board} tool={tool} onDraw={draw} onSelect={setSelected} onErase={id => { invalidateObservation(); commit({ type: 'erase', id }, 'student'); }}
          selected={selected} zoom={zoom} onEditStart={invalidateObservation} french={frenchFocus} visualCue={visualCue} paused={playback.status === 'paused'} />
          {!board.elements.length && <div className="board-empty"><Pencil size={25} /><p>{copy('Esquissez une idée ou commencez une leçon.', 'Sketch an idea or start a lesson.')}</p></div>}
        </div>
        <div className="board-bottom">
          {sharedTutor && playingTutor && <div className="mobile-board-playback">
            {playback.status === 'speaking' && <button type="button" className="button secondary" onClick={playback.pause}>Pause</button>}
            {playback.status === 'paused' && <button type="button" className="button secondary" onClick={playback.resume}>Reprendre</button>}
            <button type="button" className="button secondary" onClick={interrupt}>Interrompre</button>
          </div>}
          {frenchFocus && latestArtwork?.kind === 'illustration' && <details className="mobile-diagram"><summary>{latestArtwork.illustration.title}</summary><ul>{latestArtwork.illustration.panels.map((panel, index) => <li key={index}>{panel.label}</li>)}</ul></details>}
          {latestArtwork?.kind === 'sketch' && <details className="mobile-diagram"><summary>{latestArtwork.sketch.title}</summary>
            <ul>{latestArtwork.sketch.labels.map((label, index) => <li key={index}>{label.text}</li>)}</ul>
            {latestArtwork.sketch.details && <>
              {latestArtwork.sketch.details.code.length > 0 && <pre><code>{latestArtwork.sketch.details.code.join('\n')}</code></pre>}
              <ul>{[...latestArtwork.sketch.details.equations, ...latestArtwork.sketch.details.trace].map((value, index) => <li key={index}>{value}</li>)}</ul>
            </>}
          </details>}
          {latestDiagram && latestArtwork?.kind === 'diagram' && <details className="mobile-diagram" open>
            <summary>{latestDiagram.diagram.title}</summary>
            <ul>{latestDiagram.diagram.labels.map((label, index) => <li key={index}>{label}</li>)}</ul>
          </details>}
          {mode === 'solve' && lesson?.equation ? <form className="step-form" onSubmit={event => { event.preventDefault(); verify(step); }}><label className="visually-hidden" htmlFor="step">Your next equation</label><input id="step" value={step} onChange={event => setStep(event.target.value)} placeholder="Your next equation" maxLength={240} /><button className="button primary" disabled={!step.trim()}>Check step</button><button type="button" className="button secondary" disabled={observing} onClick={async () => { const status = await inspectInk(); if (status.startsWith('Write') || status.startsWith('Enter')) setNotice(status); }}>{observing ? 'Reading ink…' : 'Check ink'}</button></form>
            : lesson?.practice && practiceReady ? <form className="practice" id={sharedTutor ? 'lesson-practice' : undefined} onSubmit={event => {
              event.preventDefault();
              if (practiceChoice === null || !lesson.practice || practiceAttempt === lesson.practice.answer) return;
              const correct = practiceChoice === lesson.practice.answer;
              setPracticeAttempt(practiceChoice);
              if (correct) setVerifiedCount(count => count + 1);
              if (correct && practiceAttempt !== null) setCorrectionCount(count => count + 1);
              note(correct ? copy('Réponse vérifiée.', 'Practice answer checked') : copy('Indice affiché.', 'Practice hint shown'));
              const feedback = correct ? lesson.practice.explanation : lesson.practice.hint;
              if (sharedTutor) {
                const narrationLanguage = source === 'local' && subject === 'coding' && language === 'ary' ? 'en' : language;
                setCaption(feedback);
                if (!live.current?.narrate(`Leçon : ${lesson.topic}`, feedback)) {
                  if (live.current) stopLiveTutor();
                  playback.play({ language: narrationLanguage, scenes: [{ narration: feedback, boardText: null, diagram: null }], reveal: () => setDrawingDuringSpeech(false) });
                }
              }
              else speak(`Read this practice feedback briefly in ${languageNames[language]}: ${JSON.stringify(feedback)}`);
            }}>
              <fieldset ref={practiceGroup}><legend>{lesson.practice.question}</legend>{lesson.practice.choices.map((choice, index) => <label key={index} className="practice-choice"><input type="radio" name="practice-answer" checked={practiceChoice === index} disabled={practiceAttempt === lesson.practice?.answer} onChange={() => setPracticeChoice(index)} />{choice}</label>)}</fieldset>
              <button className="button primary" disabled={practiceChoice === null || practiceAttempt === lesson.practice.answer}>{copy('Vérifier', 'Check answer')}</button>
              <p aria-live="polite" className="practice-feedback">{practiceAttempt !== null && (practiceAttempt === lesson.practice.answer ? lesson.practice.explanation : lesson.practice.hint)}</p>
            </form>
            : !sharedTutor && <div className="lesson-actions"><span>{lesson ? `Step ${segment + 1} of ${lesson.segments.length}` : 'Open a lesson to see the first step'}</span><button className="button primary" disabled={!hasNextStep} onClick={nextStep}>Next step</button></div>}
          {candidate && <div className="candidate"><span>Does this match your writing? <strong>{candidate}</strong></span><button className="button secondary" onClick={() => verify(candidate)}><Check size={15} /> Confirm</button><button className="button secondary" onClick={() => { setStep(candidate); setCandidate(null); }}>Edit</button></div>}
          <details className="access french-board-actions" ref={boardActions}><summary>{copy('Actions du tableau', 'Board actions')}</summary><form className="local-actions" onSubmit={event => {
            event.preventDefault();
            if (!boardNote.trim()) return;
            invalidateObservation();
            const count = board.elements.filter(item => item.kind === 'text' && item.owner === 'student').length;
            draw({ id: crypto.randomUUID(), kind: 'text', owner: 'student', text: boardNote.trim(), position: { x: 50, y: 485 + count % 3 * 39 } });
            setBoardNote('');
          }}><input ref={boardNoteInput} aria-label={copy('Note sur le tableau', 'Board note')} placeholder={copy('Écrivez une note', 'Write a board note')} maxLength={120} value={boardNote} onChange={event => setBoardNote(event.target.value)} /><button className="button secondary" disabled={!boardNote.trim()}>{copy('Ajouter la note', 'Add note')}</button><button type="button" className="button secondary" disabled={!board.elements.length} onClick={() => {
            live.current?.cancelSketch();
            invalidateObservation();
            commit({ type: 'clear' }, 'student');
            setSelected(null);
          }}>{copy('Effacer le tableau', 'Clear board')}</button><button type="button" className="button secondary" onClick={() => {
            const url = URL.createObjectURL(new Blob([JSON.stringify(board, null, 2)], { type: 'application/json' }));
            const link = document.createElement('a'); link.href = url; link.download = 'boardiq-board.json'; link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}>{copy('Exporter le tableau', 'Export board')}</button></form></details>
          {sharedTutor && !frenchFocus && <details className="access workshop-notes">
            <summary>Mes notes</summary>
            <label htmlFor="workshop-notes" className="visually-hidden">Vos notes personnelles</label>
            <textarea id="workshop-notes" value={studentNotes} maxLength={3000} rows={4}
              onChange={event => setStudentNotes(event.target.value)} placeholder="Une idée ou une question à retenir…" />
          </details>}
        </div>
      </section>
      {sharedTutor ? <TutorSession
        level={level} onLevelChange={setLevel} mode={tutorMode} onModeChange={changeTutorMode} pose={mascotPose} status={frenchStatus} caption={caption} notice={notice}
        audio={{ status: playback.status, listenLabel, onListen: listenToTutor, onPause: playback.pause, onResume: playback.resume }}
        live={{ state: liveState, muted: liveMuted, audioBlocked: liveAudioBlocked, onStart: () => void startLiveTutor(),
          onStop: stopLiveTutor, onMute: () => { if (live.current) setLiveMuted(live.current.mute()); },
          sketchTitle: latestArtwork?.kind === 'sketch' ? latestArtwork.sketch.title : undefined,
          missedCues: missedSketchCues, onShowFullSketch: () => {
            live.current?.showFullSketch();
            document.getElementById('lesson-board')?.scrollIntoView({ block: 'start' });
          },
          onPlay: () => void live.current?.playAudio(), disabled: busy || asking }}
        asking={asking} onInterrupt={interrupt} turns={turns} nextAction={frenchNextAction}
        focusMode={layoutMode === 'focus'} onFocusMode={frenchFocus ? () => setLayoutMode(value => value === 'focus' ? 'duo' : 'focus') : undefined}
        composer={{ input: composer, draft: question, onChange: setQuestion, onSubmit: ask, challengeActive, onCancelChallenge: () => setChallengeActive(false) }}
      /> : <aside className="tutor-panel"><div className="tutor-title"><span className="tutor-icon"><AudioLines size={22} /></span><div><h2>BoardIQ Tutor</h2><p>Work through it together</p></div></div>
        <div className={`tutor-caption ${verdict?.verdict ?? ''}`} aria-live="polite"><span className="eyebrow">{verdict ? verdict.verdict === 'incorrect' ? 'CHECK THIS STEP' : verdict.verdict === 'correct' ? 'STEP VERIFIED' : 'STEP NEEDS CLARIFICATION' : 'TUTOR NOTE'}</span><p dir="auto">{caption}</p></div>
        {notice && <p role="status" className="notice">{notice}</p>}
        <div className="voice-actions">{voiceState === 'off' || voiceState === 'connecting'
          ? <><button className="button primary" onClick={() => void connect()} disabled={voiceState === 'connecting'}><AudioLines size={17} />{voiceState === 'connecting' ? 'Connecting…' : 'Connect voice'}</button>{lesson && <button className="button secondary" onClick={readNote} disabled={voiceState === 'connecting'}>{reading ? 'Stop reading' : 'Read aloud'}</button>}</>
          : <><button className="button secondary" onClick={() => { voice.current?.session.mute(!muted); setMuted(!muted); }}><VolumeX size={16} />{muted ? 'Unmute' : 'Mute'}</button><button className="button secondary" onClick={interrupt}><Hand size={16} /> Stop</button><button className="button secondary" onClick={closeVoice}>Disconnect</button></>}</div>
        <form className="question-form" onSubmit={ask}><label htmlFor="question">Ask a question</label><input id="question" value={question} onChange={event => setQuestion(event.target.value)} maxLength={500} placeholder="Can you explain this differently?" /><button className="button secondary wide" disabled={!question.trim() || asking}>{asking ? 'Tutor is thinking…' : 'Send question'}</button></form>
        {turns.length > 0 && <ul className="turns" aria-label="Conversation">{turns.map((turn, index) => <li key={index} dir="auto"><strong>{turn.role === 'user' ? 'You' : 'Tutor'}</strong> {turn.text}</li>)}</ul>}
        <div className="panel-section activity"><h2>Activity</h2>{activity.length ? <ul>{activity.map((event, index) => <li key={`${event}-${index}`}><span className="activity-dot" />{event}</li>)}</ul> : <p>Lesson actions will appear here.</p>}</div>
      </aside>}
      {frenchFocus && layoutMode === 'duo' && <aside className="french-student-notes" aria-labelledby="student-notes-title">
        <div className="french-notes-heading"><span><Pencil size={17} aria-hidden="true" /></span><div><h2 id="student-notes-title">Mes notes</h2><p>Gardez vos idées près du tableau.</p></div></div>
        <label className="visually-hidden" htmlFor="student-notes">Vos notes personnelles</label>
        <textarea id="student-notes" value={studentNotes} onChange={event => setStudentNotes(event.target.value)} maxLength={3000} placeholder="Une idée, un exemple ou une question à retenir…" />
        <small>{studentNotes.length}/3000 · Notes incluses dans la sauvegarde locale</small>
      </aside>}
      {frenchFocus && challenge && <section className="french-challenge" aria-labelledby="french-challenge-title">
        <span className="french-challenge-icon"><Pencil size={23} aria-hidden="true" /></span>
        <div><h2 id="french-challenge-title">À votre tour</h2><p>{challenge}</p></div>
        <button type="button" className="button primary" disabled={asking || busy} onClick={() => { setChallengeActive(true); changeTutorMode('text'); }}><Sparkles size={18} aria-hidden="true" />Proposer mon exemple</button>
      </section>}
    </div>
    {frenchFocus && <FrenchLessonDock ref={lessonDock} activeLesson={source === 'local' ? lesson?.problem : undefined}
      onLesson={startDemo} busy={busy} inputNotice={inputNotice} onExercise={prompt => analyze({ kind: 'text', value: prompt })}
      onImage={upload} session={{ notice: sessionNotice, onSave: saveCurrentSession, onRestore: recover, onRemove: removeSavedSession,
        progress: lesson ? { topic: lesson.topic, verified: verifiedCount, corrections: correctionCount } : null }} />}
  </main>;
}
