'use client';

import Link from 'next/link';
import { AudioLines, BookOpen, Camera, ChartNoAxesCombined, Check, Code2, Eraser, Focus, Hand, Languages, Minus, MousePointer2, Pencil, Plus, RotateCcw, RotateCw, Shapes, Upload, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { cropStrokes, dispatch, emptyBoard, type Board, type Command, type Element } from '@/domain/board';
import { hint, type Language, type Lesson, type Mode } from '@/domain/lesson';
import { exampleIds, exampleLesson, examples, offlineLesson, type Example } from '@/domain/examples';
import { subjects, type Diagram, type Subject } from '@/domain/subjects';
import { verifyStep, type Verification } from '@/domain/math';
import { Whiteboard, type DrawingTool } from './board';
import type { voiceSession } from './voice';
import { clearSession, readSession, saveSession } from './persistence';

const languageNames = { en: 'English', fr: 'French', ary: 'Moroccan Darija' };
const subjectIcons = { math: ChartNoAxesCombined, coding: Code2, english: BookOpen, french: Languages };
type Voice = ReturnType<typeof voiceSession>;
type Turn = { role: 'user' | 'assistant'; text: string };
type Observation = { kind: 'clarify'; revision: number } | { kind: 'candidate'; revision: number; transcription: string; verification: Verification };

async function post<T>(path: string, body: object, code: string): Promise<T> {
  const response = await fetch(`/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-boardiq-code': code }, body: JSON.stringify(body), signal: AbortSignal.timeout(25_000) });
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

export function Workspace({ initialDemo, initialSubject }: { initialDemo: Example | null; initialSubject: Subject }) {
  const [subject, setSubject] = useState<Subject>(initialDemo ? examples[initialDemo].subject : initialSubject);
  const [language, setLanguage] = useState<Language>('en');
  const [mode, setMode] = useState<Mode>('teach');
  const [problem, setProblem] = useState(initialDemo ? examples[initialDemo].prompt : '');
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [board, setBoard] = useState<Board>(emptyBoard);
  const [segment, setSegment] = useState(-1);
  const [caption, setCaption] = useState('Open an exercise to start a lesson.');
  const [activity, setActivity] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [inputNotice, setInputNotice] = useState('');
  const [source, setSource] = useState<'local' | 'live' | null>(null);
  const [busy, setBusy] = useState(false);
  const [observing, setObserving] = useState(false);
  const [candidate, setCandidate] = useState<string | null>(null);
  const [step, setStep] = useState('');
  const [verdict, setVerdict] = useState<Verification | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [tool, setTool] = useState<DrawingTool>('pen');
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [code, setCode] = useState('');
  const [voiceState, setVoiceState] = useState<'off' | 'connecting' | 'ready' | 'speaking'>('off');
  const [muted, setMuted] = useState(false);
  const [reading, setReading] = useState(false);
  const [verifiedCount, setVerifiedCount] = useState(0);
  const [correctionCount, setCorrectionCount] = useState(0);
  const [summary, setSummary] = useState(false);
  const [boardNote, setBoardNote] = useState('');
  const [practiceAttempt, setPracticeAttempt] = useState<number | null>(null);
  const [practiceChoice, setPracticeChoice] = useState<number | null>(null);
  const undo = useRef<Board[]>([]);
  const redo = useRef<Board[]>([]);
  const activeSubject = lesson ? lesson.subject ?? 'math' : subject;
  const latestDiagram = board.elements.findLast(element => element.kind === 'diagram');
  const current = useRef({ board, lesson, language, mode, code, source, segment, caption, verdict, subject: activeSubject });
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
  current.current = { board, lesson, language, mode, code, source, segment, caption, verdict, subject: activeSubject };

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
    stopReading();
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

  async function recover() {
    try {
      const snapshot = await readSession();
      if (!snapshot) { setNotice('There is no saved session on this device.'); return; }
      if (snapshot.lesson) begin(snapshot.lesson, snapshot.source ?? 'local', false);
      else { interrupt(); invalidateObservation(); setLesson(null); setProblem(''); setSource(null); }
      const restored = { ...snapshot.board, revision: current.current.board.revision + 1, studentRevision: current.current.board.studentRevision + 1 };
      current.current.board = restored;
      setBoard(restored);
      setMode(snapshot.mode);
      setLanguage(snapshot.language);
      setSubject(snapshot.subject ?? snapshot.lesson?.subject ?? 'math');
      setSegment(snapshot.segment);
      setCaption(snapshot.caption);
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
      setNotice('Session restored.');
    } catch { setNotice('This browser could not restore the saved session.'); }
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

  function present(plan: Lesson, index: number, narrate: boolean, teachingMode: Mode) {
    const next = plan.segments[index];
    if (!next || (teachingMode === 'solve' && index > 0)) return false;
    const id = `lesson-${index}`;
    const elements: Element[] = [{ id, owner: 'tutor', kind: plan.subject && plan.subject !== 'math' ? 'text' : 'equation', text: next.equation, position: { x: 42, y: 54 + index * 53 } }];
    if (plan.graph && index === 0) elements.push({ id: 'lesson-graph', owner: 'tutor', kind: 'graph', graph: plan.graph });
    if (next.diagram && !plan.graph) elements.push({ id: `${id}-diagram`, owner: 'tutor', kind: 'diagram', diagram: next.diagram });
    if (!current.current.board.elements.some(element => element.id === id) && !commit({ type: 'add', elements }, 'tutor')) return false;
    current.current.segment = index;
    setSegment(index);
    setCaption(next.explanation);
    note('Lesson segment drawn');
    if (narrate) speak(`In ${languageNames[current.current.language]}, briefly explain only this already displayed ${subjects[plan.subject ?? 'math'].name} step: ${JSON.stringify(next)}. Current mode: ${teachingMode}.`);
    return true;
  }

  function begin(plan: Lesson, origin: 'local' | 'live', narrate = true) {
    interrupt();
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
    present(plan, 0, narrate, current.current.mode);
  }

  useEffect(() => {
    if (initialDemo) {
      const plan = exampleLesson(initialDemo, 'en');
      if (plan) begin(plan, 'local');
    }
    return () => {
      clearTimeout(timer.current);
      if (speechFrame.current !== undefined) cancelAnimationFrame(speechFrame.current);
      voice.current?.session.close();
      voice.current = null;
      if (readout.current) { readout.current = null; window.speechSynthesis.cancel(); }
    };
    // The URL's initial exercise seeds this mounted workspace once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDemo]);

  async function analyze(source: { kind: 'text' | 'image'; value: string }) {
    setInputNotice('');
    const fallback = source.kind === 'text' ? offlineLesson(source.value, language, subject) : null;
    if (fallback && !code) { begin(fallback, 'local'); moveToBoardOnMobile(); return; }
    if (!code) { setInputNotice('Open a guided example to learn offline, or enter a live access code to start from your own question or photo.'); return; }
    setBusy(true);
    try {
      const data = await post<{ kind: 'lesson'; lesson: Lesson } | { kind: 'clarify'; message: string }>('analyze', { language, source, subject }, code);
      if (data.kind === 'lesson') { begin(data.lesson, 'live'); moveToBoardOnMobile(); }
      else setInputNotice(data.message);
    } catch (error) {
      if (fallback) { begin(fallback, 'local'); setInputNotice('Live analysis is unavailable. The local lesson is ready.'); moveToBoardOnMobile(); }
      else setInputNotice(messageFor(error));
    }
    finally { setBusy(false); }
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      try { await analyze({ kind: 'image', value: await loadImage(file) }); }
      catch (error) { setInputNotice(messageFor(error)); }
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
    const { board, code } = current.current;
    const before = previousStep.current;
    const strokes = board.elements.filter((item): item is Extract<Element, { kind: 'stroke' }> =>
      item.kind === 'stroke' && item.owner === 'student' && !submittedStrokes.current.has(item.id)).slice(-24);
    const image = cropStrokes(strokes);
    if (!image || !before) return 'Write a complete step or type it below the board.';
    if (!code) return 'Enter the live AI access code for handwriting recognition, or type the step.';
    const job = ++observation.current;
    const generation = execution.current;
    const revision = board.studentRevision;
    const input = inputRevision.current;
    setObserving(true);
    try {
      const data = await post<Observation>('observe', { image, before, revision }, code);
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
    if (element.kind === 'stroke' && current.current.mode === 'solve' && previousStep.current && current.current.code) {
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
      const credentials = await post<{ secret: string; model: string }>('realtime', {}, code);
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
    if (!prompt) return;
    setQuestion('');
    setNotice('');
    const entry: Turn = { role: 'user', text: prompt };
    setTurns(history => [...history, entry].slice(-12));
    if (voice.current && voiceState !== 'connecting') {
      interrupt();
      speak(`Respond in ${languageNames[language]}. Subject: ${subjects[activeSubject].name}. Lesson: ${JSON.stringify(lesson?.problem ?? '')}. Mode: ${mode}. Student asks: ${JSON.stringify(prompt)}`);
      return;
    }
    if (!code) {
      setNotice('Enter the live AI access code to ask a free-form question. Local lessons and step checking are still available.');
      return;
    }
    const generation = execution.current;
    const request = ++conversation.current;
    setAsking(true);
    try {
      const { reply, diagram } = await post<{ reply: string; diagram?: Diagram | null }>('tutor', { subject: activeSubject, question: prompt, problem: lesson?.problem ?? null, mode, language, history: turns.slice(-6).map(turn => ({ ...turn, text: turn.text.slice(0, 500) })) }, code);
      if (generation !== execution.current || request !== conversation.current) return;
      if (diagram && !current.current.board.elements.some(element => element.kind === 'graph') &&
        commit({ type: 'add', elements: [{ id: crypto.randomUUID(), owner: 'tutor', kind: 'diagram', diagram }] }, 'tutor')) note('Tutor diagram drawn');
      setVerdict(null);
      setCaption(reply);
      setTurns(history => [...history, { role: 'assistant' as const, text: reply }].slice(-12));
    } catch (error) { if (generation === execution.current && request === conversation.current) setNotice(messageFor(error)); }
    finally { if (request === conversation.current) setAsking(false); }
  }

  return <main className="workspace">
    <header className="workspace-header"><Link className="brand" href="/"><span className="brand-icon"><Shapes size={20} /></span>BoardIQ</Link>
      <span className="header-divider" /><span className="workspace-title">Learning workspace</span>
      <div className="header-status"><span className={`status-dot ${voiceState !== 'off' || reading ? 'live' : ''}`} />{reading ? 'Reading note' : voiceState === 'off' ? 'Voice offline' : voiceState === 'connecting' ? 'Connecting voice' : voiceState === 'speaking' ? 'Tutor speaking' : muted ? 'Microphone muted' : 'Voice connected'}</div>
    </header>
    <nav className="subject-nav" aria-label="Subjects">
      {(Object.keys(subjects) as Subject[]).map(value => {
        const Icon = subjectIcons[value];
        return <button key={value} disabled={busy} type="button" aria-pressed={subject === value} onClick={() => {
          if (value === subject) return;
          if (!lesson) interrupt();
          setSubject(value);
          setProblem('');
          setNotice('');
          setInputNotice('');
          if (window.matchMedia('(max-width: 600px)').matches) document.getElementById('lesson-setup')?.scrollIntoView({ block: 'start' });
        }}><Icon size={17} />{subjects[value].name}</button>;
      })}
    </nav>
    <div className="workspace-grid">
      <aside className="lesson-panel" id="lesson-setup">
        <h1>{subjects[subject].name}</h1>
        <p className="panel-intro">{subjects[subject].description}</p>
        <form onSubmit={event => { event.preventDefault(); if (problem.trim()) void analyze({ kind: 'text', value: problem.trim() }); }}>
          <label htmlFor="exercise">Your question or exercise</label><textarea id="exercise" maxLength={500} rows={3} value={problem} onChange={event => setProblem(event.target.value)} placeholder={subjects[subject].placeholder} />
          <button type="submit" className="button primary wide" disabled={busy || !problem.trim()}>{busy ? 'Analyzing…' : 'Start lesson'}</button>
        </form>
        <div className="upload-row"><button type="button" className="button secondary" disabled={busy} onClick={() => fileInput.current?.click()}><Upload size={16} /> Upload</button><button type="button" className="button secondary" disabled={busy} onClick={() => cameraInput.current?.click()}><Camera size={16} /> Camera</button></div>
        <input ref={fileInput} className="visually-hidden" tabIndex={-1} type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} aria-label="Upload exercise image" />
        <input ref={cameraInput} className="visually-hidden" tabIndex={-1} type="file" accept="image/*" capture="environment" onChange={upload} aria-label="Capture exercise image" />
        {inputNotice && <p role="status" className="notice">{inputNotice}</p>}
        <div className="panel-section"><h2>Guided examples</h2>{exampleIds.filter(id => examples[id].subject === subject).map(id => {
          const Icon = id === 'graph' ? ChartNoAxesCombined : subjectIcons[subject];
          return <button key={id} disabled={busy} className="example" onClick={() => startDemo(id)}><Icon size={18} /><span>{examples[id].title}<small>{examples[id].prompt}</small></span></button>;
        })}</div>
        <div className="panel-section preferences"><label htmlFor="mode">Mode</label><select id="mode" value={mode} onChange={event => { interrupt(); setMode(event.target.value as Mode); }}><option value="teach">Teach Me</option><option value="solve">Solve With Me</option></select>
          <label htmlFor="language">Tutor language</label><select id="language" value={language} onChange={event => {
            const next = event.target.value as Language;
            interrupt();
            setLanguage(next);
            if (lesson && source === 'local' && activeSubject === 'math') {
              const translated = offlineLesson(lesson.problem, next, activeSubject);
              if (translated) { setLesson(translated); setCaption(translated.segments[segment]?.explanation ?? caption); }
            }
            if (voice.current) speak(`Continue the current lesson in ${languageNames[next]}. Keep examples in their original language.`);
          }}><option value="en">English</option><option value="fr">Français</option><option value="ary">الدارجة المغربية</option></select>
          {source === 'local' && activeSubject !== 'math' && <small className="language-note">Guided examples use their original language. Live replies use this setting.</small>}</div>
        {lesson && <button className="button secondary wide summary-toggle" onClick={() => setSummary(value => !value)}>{summary ? 'Hide summary' : 'Show summary'}</button>}
        {summary && lesson && <div className="summary"><strong>{lesson.topic}</strong><p>Verified steps: {verifiedCount} · Corrections: {correctionCount}</p></div>}
        <details className="access"><summary>Local session</summary><div className="local-actions">
          <button className="button secondary" onClick={async () => {
            try { await saveSession({ board, lesson, mode, language, source, segment, caption, subject, previousStep: previousStep.current,
              progress: { attempts: practiceAttempt, verified: verifiedCount, corrections: correctionCount } }); setNotice('Session saved on this device.'); }
            catch { setNotice('This browser could not save the session.'); }
          }}>Save</button><button className="button secondary" onClick={() => void recover()}>Restore</button>
          <button className="button secondary" onClick={async () => { try { await clearSession(); setNotice('Saved session removed.'); } catch { setNotice('The saved session could not be removed.'); } }}>Remove saved session</button>
        </div></details>
      </aside>
      <section id="lesson-board" className={`board-panel${lesson ? ' board-loaded' : ''}`} aria-label="Whiteboard workspace">
        <div className="board-top"><div><span className="eyebrow">{lesson ? subjects[activeSubject].name : 'Shared whiteboard'}</span><h2>{lesson?.topic ?? 'Your whiteboard'}</h2></div><div className="board-top-actions">{source && <span className="source-label">{source === 'local' ? 'Guided example' : 'AI lesson'}</span>}{lesson && <a className="mobile-new-lesson" href="#lesson-setup">Change lesson</a>}</div></div>
        <div className="board-wrap"><div className="toolbar" aria-label="Whiteboard tools">
          <button className="icon-button" title="Select" aria-label="Select" aria-pressed={tool === 'pointer'} onClick={() => setTool('pointer')}><MousePointer2 size={18} /></button>
          <button className="icon-button" title="Pen" aria-label="Pen" aria-pressed={tool === 'pen'} onClick={() => setTool('pen')}><Pencil size={18} /></button>
          <select aria-label="Shape tool" className="shape-select" value={tool === 'pen' || tool === 'pointer' ? '' : tool} onChange={event => setTool((event.target.value || 'pen') as DrawingTool)}><option value="">Shape</option>{(['line', 'arrow', 'rectangle', 'circle', 'ellipse', 'triangle'] as const).map(shape => <option key={shape} value={shape}>{shape}</option>)}</select>
          <span className="toolbar-divider" /><button className="icon-button" aria-label="Undo" title="Undo" disabled={!undo.current.length} onClick={() => restore(undo.current, redo.current)}><RotateCcw size={17} /></button>
          <button className="icon-button" aria-label="Redo" title="Redo" disabled={!redo.current.length} onClick={() => restore(redo.current, undo.current)}><RotateCw size={17} /></button>
          <button className="icon-button" aria-label="Erase selected element" title="Erase selected element" disabled={!selected} onClick={() => { if (selected) { invalidateObservation(); commit({ type: 'erase', id: selected }, 'student'); setSelected(null); } }}><Eraser size={18} /></button>
          <span className="toolbar-divider" /><button className="icon-button" aria-label="Zoom out" title="Zoom out" onClick={() => setZoom(value => Math.max(.75, value - .25))}><Minus size={17} /></button><button className="icon-button" aria-label="Reset zoom" title="Reset zoom" onClick={() => setZoom(1)}><Focus size={17} /></button><button className="icon-button" aria-label="Zoom in" title="Zoom in" onClick={() => setZoom(value => Math.min(2.5, value + .25))}><Plus size={17} /></button>
        </div><Whiteboard board={board} tool={tool} onDraw={draw} onSelect={setSelected} selected={selected} zoom={zoom} onEditStart={invalidateObservation} />
          {!board.elements.length && <div className="board-empty"><Pencil size={25} /><p>Sketch an idea or start a lesson.</p></div>}
        </div>
        <div className="board-bottom">
          {latestDiagram && <details className="mobile-diagram" open>
            <summary>{latestDiagram.diagram.title}</summary>
            <ul>{latestDiagram.diagram.labels.map((label, index) => <li key={index}>{label}</li>)}</ul>
          </details>}
          {mode === 'solve' && lesson?.equation ? <form className="step-form" onSubmit={event => { event.preventDefault(); verify(step); }}><label className="visually-hidden" htmlFor="step">Your next equation</label><input id="step" value={step} onChange={event => setStep(event.target.value)} placeholder="Your next equation" maxLength={240} /><button className="button primary" disabled={!step.trim()}>Check step</button><button type="button" className="button secondary" disabled={observing} onClick={async () => { const status = await inspectInk(); if (status.startsWith('Write') || status.startsWith('Enter')) setNotice(status); }}>{observing ? 'Reading ink…' : 'Check ink'}</button></form>
            : lesson?.practice && (mode === 'solve' || segment === lesson.segments.length - 1) ? <form className="practice" onSubmit={event => {
              event.preventDefault();
              if (practiceChoice === null || !lesson.practice || practiceAttempt === lesson.practice.answer) return;
              const correct = practiceChoice === lesson.practice.answer;
              setPracticeAttempt(practiceChoice);
              if (correct) setVerifiedCount(count => count + 1);
              if (correct && practiceAttempt !== null) setCorrectionCount(count => count + 1);
              note(correct ? 'Practice answer checked' : 'Practice hint shown');
              speak(`Read this practice feedback briefly in ${languageNames[language]}: ${JSON.stringify(correct ? lesson.practice.explanation : lesson.practice.hint)}`);
            }}>
              <fieldset><legend>{lesson.practice.question}</legend>{lesson.practice.choices.map((choice, index) => <label key={index} className="practice-choice"><input type="radio" name="practice-answer" checked={practiceChoice === index} disabled={practiceAttempt === lesson.practice?.answer} onChange={() => setPracticeChoice(index)} />{choice}</label>)}</fieldset>
              <button className="button primary" disabled={practiceChoice === null || practiceAttempt === lesson.practice.answer}>Check answer</button>
              <p aria-live="polite" className="practice-feedback">{practiceAttempt !== null && (practiceAttempt === lesson.practice.answer ? lesson.practice.explanation : lesson.practice.hint)}</p>
            </form>
            : <div className="lesson-actions"><span>{lesson ? `Step ${segment + 1} of ${lesson.segments.length}` : 'Open a lesson to see the first step'}</span><button className="button primary" disabled={!lesson || mode !== 'teach' || segment >= lesson.segments.length - 1} onClick={() => { if (lesson) { interrupt(); present(lesson, segment + 1, true, mode); } }}>Next step</button></div>}
          {candidate && <div className="candidate"><span>Does this match your writing? <strong>{candidate}</strong></span><button className="button secondary" onClick={() => verify(candidate)}><Check size={15} /> Confirm</button><button className="button secondary" onClick={() => { setStep(candidate); setCandidate(null); }}>Edit</button></div>}
          <details className="access"><summary>Board actions</summary><form className="local-actions" onSubmit={event => {
            event.preventDefault();
            if (!boardNote.trim()) return;
            invalidateObservation();
            const count = board.elements.filter(item => item.kind === 'text' && item.owner === 'student').length;
            draw({ id: crypto.randomUUID(), kind: 'text', owner: 'student', text: boardNote.trim(), position: { x: 50, y: 485 + count % 3 * 39 } });
            setBoardNote('');
          }}><input aria-label="Board note" placeholder="Write a board note" maxLength={120} value={boardNote} onChange={event => setBoardNote(event.target.value)} /><button className="button secondary" disabled={!boardNote.trim()}>Add note</button><button type="button" className="button secondary" disabled={!board.elements.length} onClick={() => { invalidateObservation(); commit({ type: 'clear' }, 'student'); setSelected(null); }}>Clear board</button><button type="button" className="button secondary" onClick={() => {
            const url = URL.createObjectURL(new Blob([JSON.stringify(board, null, 2)], { type: 'application/json' }));
            const link = document.createElement('a'); link.href = url; link.download = 'boardiq-board.json'; link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}>Export board</button></form></details>
        </div>
      </section>
      <aside className="tutor-panel"><div className="tutor-title"><span className="tutor-icon"><AudioLines size={22} /></span><div><h2>BoardIQ Tutor</h2><p>Work through it together</p></div></div>
        <div className={`tutor-caption ${verdict?.verdict ?? ''}`} aria-live="polite"><span className="eyebrow">{verdict ? verdict.verdict === 'incorrect' ? 'CHECK THIS STEP' : verdict.verdict === 'correct' ? 'STEP VERIFIED' : 'STEP NEEDS CLARIFICATION' : 'TUTOR NOTE'}</span><p dir="auto">{caption}</p></div>
        {notice && <p role="status" className="notice">{notice}</p>}
        <div className="voice-actions">{voiceState === 'off' || voiceState === 'connecting'
          ? <><button className="button primary" onClick={() => void connect()} disabled={voiceState === 'connecting'}><AudioLines size={17} />{voiceState === 'connecting' ? 'Connecting…' : 'Connect voice'}</button>{lesson && <button className="button secondary" onClick={readNote} disabled={voiceState === 'connecting'}>{reading ? 'Stop reading' : 'Read aloud'}</button>}</>
          : <><button className="button secondary" onClick={() => { voice.current?.session.mute(!muted); setMuted(!muted); }}><VolumeX size={16} />{muted ? 'Unmute' : 'Mute'}</button><button className="button secondary" onClick={interrupt}><Hand size={16} /> Stop</button><button className="button secondary" onClick={closeVoice}>Disconnect</button></>}</div>
        <details className="access"><summary>Live AI access</summary><label htmlFor="access-code">Access code</label><input id="access-code" type="password" autoComplete="off" value={code} onChange={event => setCode(event.target.value)} placeholder="Enter your demo code" /><p>Used for voice, image analysis, and handwriting recognition.</p></details>
        <form className="question-form" onSubmit={ask}><label htmlFor="question">Ask a question</label><input id="question" value={question} onChange={event => setQuestion(event.target.value)} maxLength={500} placeholder="Can you explain this differently?" /><button className="button secondary wide" disabled={!question.trim() || asking}>{asking ? 'Tutor is thinking…' : 'Send question'}</button></form>
        {turns.length > 0 && <ul className="turns" aria-label="Conversation">{turns.map((turn, index) => <li key={index} dir="auto"><strong>{turn.role === 'user' ? 'You' : 'Tutor'}</strong> {turn.text}</li>)}</ul>}
        <div className="panel-section activity"><h2>Activity</h2>{activity.length ? <ul>{activity.map((event, index) => <li key={`${event}-${index}`}><span className="activity-dot" />{event}</li>)}</ul> : <p>Lesson actions will appear here.</p>}</div>
      </aside>
    </div>
  </main>;
}
