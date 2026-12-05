'use client';

import { ArrowRight, BookOpen, Camera, Check, History, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useImperativeHandle, useRef, useState, type ChangeEvent, type Ref } from 'react';
import { exampleIds, examples, type Example } from '@/domain/examples';

type Panel = 'lessons' | 'exercise' | 'session';
const entries = [
  { id: 'lessons', label: 'Leçons', title: 'Leçons guidées', Icon: BookOpen },
  { id: 'exercise', label: 'Nouvel exercice', title: 'Nouvel exercice', Icon: Plus },
  { id: 'session', label: 'Session', title: 'Session sur cet appareil', Icon: Save },
] as const;

export type FrenchLessonDockHandle = { openLessons: (trigger: HTMLElement) => void; openSession: (trigger: HTMLElement) => void };
type DockProps = {
  ref: Ref<FrenchLessonDockHandle>;
  activeLesson?: string;
  onLesson: (example: Example) => void;
  busy: boolean;
  inputNotice: string;
  onExercise: (prompt: string) => Promise<boolean | undefined>;
  onImage: (event: ChangeEvent<HTMLInputElement>) => Promise<boolean | undefined>;
  session: {
    notice: string;
    onSave: () => Promise<void>;
    onRestore: () => Promise<void>;
    onRemove: () => Promise<void>;
    progress: { topic: string; verified: number; corrections: number } | null;
  };
};

export function FrenchLessonDock({ ref, activeLesson, onLesson, busy, inputNotice, onExercise, onImage, session }: DockProps) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [draft, setDraft] = useState('');
  const [working, setWorking] = useState(false);
  const activePanel = useRef<Panel | null>(null);
  const inFlight = useRef(false);
  const opener = useRef<HTMLElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const selected = entries.find(entry => entry.id === panel);

  function changePanel(next: Panel | null) {
    activePanel.current = next;
    setPanel(next);
  }

  function close(restoreFocus: boolean) {
    changePanel(null);
    if (restoreFocus && opener.current?.isConnected) opener.current.focus({ preventScroll: true });
  }

  function open(next: Panel, trigger: HTMLElement) {
    opener.current = trigger;
    if (activePanel.current === next) close(true);
    else changePanel(next);
  }

  useImperativeHandle(ref, () => ({
    openLessons: trigger => open('lessons', trigger),
    openSession: trigger => open('session', trigger),
  }));

  useEffect(() => {
    if (!panel) return;
    title.current?.focus({ preventScroll: true });
    const viewport = window.visualViewport;
    const element = dock.current;
    function fitViewport() {
      if (!viewport || !element) return;
      const inset = window.matchMedia('(max-width: 760px)').matches && viewport.scale === 1
        ? Math.max(0, document.documentElement.clientHeight - viewport.height - viewport.offsetTop)
        : 0;
      element.style.setProperty('--dock-inset', `${inset}px`);
    }
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !dock.current?.contains(event.target)) {
        if (opener.current?.contains(event.target)) return;
        activePanel.current = null;
        setPanel(null);
      }
    }
    function dismissWithEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      activePanel.current = null;
      setPanel(null);
      opener.current?.focus({ preventScroll: true });
    }
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('keydown', dismissWithEscape);
    viewport?.addEventListener('resize', fitViewport);
    viewport?.addEventListener('scroll', fitViewport);
    fitViewport();
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('keydown', dismissWithEscape);
      viewport?.removeEventListener('resize', fitViewport);
      viewport?.removeEventListener('scroll', fitViewport);
      element?.style.removeProperty('--dock-inset');
    };
  }, [panel]);

  function returnToBoard() {
    close(false);
    const board = document.getElementById('lesson-board');
    board?.focus({ preventScroll: true });
    board?.scrollIntoView({ block: 'nearest' });
  }

  async function run(action: () => Promise<void>) {
    if (busy || inFlight.current) return;
    inFlight.current = true;
    setWorking(true);
    try { await action(); }
    finally { inFlight.current = false; setWorking(false); }
  }

  async function prepare(action: () => Promise<boolean | undefined>, clearDraft = false) {
    await run(async () => {
      if (!await action()) return;
      if (clearDraft) setDraft('');
      if (activePanel.current === 'exercise') returnToBoard();
    });
  }

  const unavailable = busy || working;

  return <div className="french-lesson-dock" ref={dock}>
    <div className="french-dock-bar" role="group" aria-label="Menu de l’atelier">
      {entries.map(({ id, label, Icon }) => <button key={id} type="button" className="french-dock-trigger"
        aria-expanded={panel === id} aria-controls="french-dock-panel" onClick={event => open(id, event.currentTarget)}>
        <span className="french-dock-icon"><Icon size={19} aria-hidden="true" /></span>
        <span>{label}</span>
      </button>)}
    </div>
    <section className="french-dock-panel" id="french-dock-panel" aria-labelledby="french-dock-title" hidden={!selected}>
      {selected && <>
        <header className="french-dock-heading">
          <span className="french-dock-heading-icon"><selected.Icon size={21} aria-hidden="true" /></span>
          <h2 ref={title} tabIndex={-1} id="french-dock-title">{selected.title}</h2>
          <button type="button" className="icon-button" aria-label="Fermer le panneau" onClick={() => close(true)}><X size={19} aria-hidden="true" /></button>
        </header>
        {panel === 'lessons' && <div className="french-dock-lessons">
          {exampleIds.filter(id => examples[id].subject === 'french').map(id => {
            const example = examples[id];
            const current = activeLesson === example.prompt;
            return <button key={id} type="button" className="french-dock-lesson" aria-current={current ? 'true' : undefined} disabled={unavailable}
              onClick={() => { if (!current) onLesson(id); returnToBoard(); }}>
              <span><strong>{example.title}</strong><small>{example.prompt}</small></span>
              {current ? <span className="french-dock-current"><Check size={15} aria-hidden="true" />En cours</span> : <ArrowRight size={17} aria-hidden="true" />}
            </button>;
          })}
        </div>}
        {panel === 'exercise' && <>
          <form className="french-dock-exercise" onSubmit={event => {
            event.preventDefault();
            if (draft.trim()) void prepare(() => onExercise(draft.trim()), true);
          }}>
            <label htmlFor="french-exercise">Votre question ou exercice</label>
            <textarea id="french-exercise" value={draft} onChange={event => setDraft(event.target.value)} maxLength={500}
              rows={3} placeholder="Ex. Quand utilise-t-on l’imparfait ?" disabled={unavailable} />
            <div className="french-dock-exercise-actions">
              <button type="button" className="button secondary" disabled={unavailable} onClick={() => file.current?.click()}><Upload size={16} aria-hidden="true" />Importer</button>
              <button type="button" className="button secondary" disabled={unavailable} onClick={() => camera.current?.click()}><Camera size={16} aria-hidden="true" />Caméra</button>
              <button type="submit" className="button primary" disabled={unavailable || !draft.trim()}>{unavailable ? 'Analyse…' : 'Commencer la leçon'}</button>
            </div>
          </form>
          <input ref={file} type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label="Importer une image d’exercice" onChange={event => void prepare(() => onImage(event))} />
          <input ref={camera} type="file" hidden accept="image/*" capture="environment" aria-label="Photographier un exercice" onChange={event => void prepare(() => onImage(event))} />
          <p role="status" className="french-dock-notice" hidden={!unavailable && !inputNotice}>{unavailable ? 'Préparation de la leçon…' : inputNotice}</p>
        </>}
        {panel === 'session' && <>
          <p className="french-dock-session-info">Retrouvez votre tableau et votre progression dans ce navigateur.</p>
          <div className="french-dock-session-actions">
            <button type="button" className="button primary" disabled={unavailable} onClick={() => void run(session.onSave)}><Save size={16} aria-hidden="true" />Sauvegarder</button>
            <button type="button" className="button secondary" disabled={unavailable} onClick={() => void run(session.onRestore)}><History size={16} aria-hidden="true" />Restaurer</button>
            <button type="button" className="button french-dock-remove" disabled={unavailable} onClick={() => void run(session.onRemove)}><Trash2 size={16} aria-hidden="true" />Supprimer la sauvegarde</button>
          </div>
          <p role="status" className="french-dock-notice" hidden={!session.notice}>{session.notice}</p>
          {session.progress && <details className="french-dock-progress">
            <summary>Bilan de la leçon</summary>
            <p><strong>{session.progress.topic}</strong></p>
            <p>Étapes vérifiées&nbsp;: {session.progress.verified} · Corrections&nbsp;: {session.progress.corrections}</p>
          </details>}
        </>}
      </>}
    </section>
  </div>;
}
