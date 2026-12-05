'use client';

import { ArrowUp, AudioLines, Keyboard, Lightbulb, MessageSquare, Mic, MicOff, Pause, Pencil, Play, RotateCcw, Square } from 'lucide-react';
import type { FormEvent, ReactNode, RefObject } from 'react';
import { tutorLevelSchema, type TutorLevel } from '@/domain/subjects';
import { TutorMascot, type TutorPose } from './tutor-mascot';
import { VoiceSessionPresence, type VoiceSessionMode } from './ui/voice-session';
import type { LiveTutorState } from './live-tutor';

type TutorSessionProps = {
  level: TutorLevel;
  onLevelChange: (level: TutorLevel) => void;
  mode: VoiceSessionMode;
  onModeChange: (mode: VoiceSessionMode) => void;
  pose: TutorPose;
  status: string;
  caption: string;
  notice: string;
  audio: {
    status: 'idle' | 'starting' | 'speaking' | 'paused';
    listenLabel: string | null;
    onListen: () => void;
    onPause: () => void;
    onResume: () => void;
  };
  live: {
    state: LiveTutorState;
    muted: boolean;
    audioBlocked: boolean;
    disabled: boolean;
    sketchTitle?: string;
    missedCues: boolean;
    onShowFullSketch: () => void;
    onStart: () => void;
    onStop: () => void;
    onMute: () => void;
    onPlay: () => void;
  };
  asking: boolean;
  onInterrupt: () => void;
  composer: {
    input: RefObject<HTMLInputElement | null>;
    draft: string;
    onChange: (value: string) => void;
    onSubmit: (event: FormEvent) => void;
    challengeActive: boolean;
    onCancelChallenge: () => void;
  };
  turns: ReadonlyArray<{ role: 'user' | 'assistant'; text: string }>;
  nextAction: ReactNode;
  focusMode?: boolean;
  onFocusMode?: () => void;
};

export function TutorSession({
  level, onLevelChange, mode, onModeChange, pose, status, caption, notice, audio, live, asking, onInterrupt, composer, turns, nextAction, focusMode, onFocusMode,
}: TutorSessionProps) {
  const textMode = mode === 'text';
  const preparing = asking || pose === 'analyzing';
  const playing = audio.status !== 'idle';
  const working = playing || asking;
  const liveActive = live.state !== 'off';
  const orbState = live.state === 'connecting' ? 'connecting'
    : live.state === 'speaking' ? 'speaking' : live.state === 'drawing' ? 'thinking'
      : liveActive && live.muted ? 'muted' : live.state === 'listening' ? 'listening'
    : audio.status === 'speaking' ? 'speaking' : audio.status === 'paused' ? 'muted' : preparing ? 'thinking' : 'idle';

  return <aside className="tutor-panel boardiq-session" aria-labelledby="french-tutor-title" data-mode={mode} data-session-state={orbState}>
    <header className="boardiq-session-header">
      <TutorMascot pose={pose} />
      <div>
        <h2 id="french-tutor-title">Tuteur BoardIQ</h2>
        <p className="boardiq-session-status" aria-live="polite"><span aria-hidden="true" />{status}</p>
      </div>
      {onFocusMode && <button type="button" className="icon-button french-focus-toggle" aria-pressed={focusMode} aria-label={focusMode ? 'Quitter le mode concentration' : 'Mode concentration'} title={focusMode ? 'Quitter le mode concentration' : 'Mode concentration'} onClick={onFocusMode}><span aria-hidden="true">{focusMode ? '↙' : '⛶'}</span></button>}
    </header>
    <div className="boardiq-session-mode" role="group" aria-label="Mode de question">
      <button type="button" aria-pressed={!textMode} onClick={() => onModeChange('voice')}><AudioLines size={16} aria-hidden="true" />Voix</button>
      <button type="button" aria-pressed={textMode} onClick={() => onModeChange('text')}><Keyboard size={16} aria-hidden="true" />Texte</button>
    </div>
    <label className="boardiq-session-level" htmlFor="tutor-level">
      <span>Niveau</span>
      <select id="tutor-level" value={level} disabled={liveActive || asking} onChange={event => {
        const selection = tutorLevelSchema.safeParse(event.target.value);
        if (selection.success) onLevelChange(selection.data);
      }}>
        <option value="beginner">Débutant</option>
        <option value="intermediate">Intermédiaire</option>
        <option value="advanced">Avancé</option>
      </select>
    </label>

    {!textMode && <div className="french-voice-stage">
      <AudioLines className="french-voice-wave" size={50} aria-hidden="true" />
      <VoiceSessionPresence state={orbState} maxSeconds={20} />
      <AudioLines className="french-voice-wave" size={50} aria-hidden="true" />
    </div>}
    <div className="boardiq-session-caption">
      <span><Lightbulb size={16} aria-hidden="true" />Explication</span>
      <p dir="auto" aria-live={liveActive ? 'off' : 'polite'}>{caption}</p>
      {live.sketchTitle && <a className="boardiq-live-board-link" href="#lesson-board">
        <Pencil size={15} aria-hidden="true" />{live.sketchTitle} · Voir le croquis
      </a>}
      {live.missedCues && <div><button type="button" className="boardiq-session-link" onClick={live.onShowFullSketch}>Voir le croquis complet</button></div>}
    </div>
    {notice && <p role="status" className="notice">{notice}</p>}

    <div className="boardiq-session-footer">
      {textMode && <form className="boardiq-session-composer" onSubmit={composer.onSubmit}>
        <label htmlFor="question">{composer.challengeActive ? 'Votre exemple' : 'Écrire une question'}</label>
        <div className="boardiq-session-input">
          <input ref={composer.input} id="question" value={composer.draft} onChange={event => composer.onChange(event.target.value)} maxLength={500}
            placeholder={composer.challengeActive ? 'Écrivez votre phrase…' : 'Un autre exemple ?'} />
          <button type="submit" className="boardiq-session-button boardiq-session-primary" disabled={!composer.draft.trim() || asking} aria-label="Envoyer" title="Envoyer"><ArrowUp size={19} aria-hidden="true" /></button>
        </div>
        {composer.challengeActive && <button type="button" className="boardiq-session-link" onClick={composer.onCancelChallenge}>Revenir à une question</button>}
      </form>}

      {!textMode && liveActive && <div className="boardiq-session-actions">
        {live.state !== 'connecting' && <button type="button" className="boardiq-session-button" aria-pressed={live.muted} onClick={live.onMute}>
          {live.muted ? <MicOff size={16} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
          {live.muted ? 'Réactiver le micro' : 'Couper le micro'}
        </button>}
        <button type="button" className="boardiq-session-button" onClick={live.onStop}>
          <Square size={14} aria-hidden="true" />{live.state === 'connecting' ? 'Annuler' : 'Terminer le direct'}
        </button>
        {live.audioBlocked && <button type="button" className="boardiq-session-button boardiq-session-primary" onClick={live.onPlay}>
          <Play size={16} aria-hidden="true" />Activer le son
        </button>}
      </div>}
      {!textMode && liveActive && !live.muted && live.state !== 'connecting' && <p className="boardiq-live-hint">Posez une question à tout moment, même pendant l’explication.</p>}

      {!liveActive && (!textMode || working || audio.listenLabel) && <div className="boardiq-session-actions">
        {!textMode && !working &&
          <button type="button" className="boardiq-session-button boardiq-session-primary" disabled={live.disabled} onClick={live.onStart}><AudioLines size={17} aria-hidden="true" />Démarrer le direct</button>
        }
        {audio.status === 'speaking' && <button type="button" className="boardiq-session-button" onClick={audio.onPause}><Pause size={15} aria-hidden="true" />Pause</button>}
        {audio.status === 'paused' && <button type="button" className="boardiq-session-button" onClick={audio.onResume}><Play size={15} aria-hidden="true" />Reprendre</button>}
        {working && <button type="button" className="boardiq-session-button" onClick={onInterrupt}><Square size={14} aria-hidden="true" />Interrompre</button>}
        {audio.listenLabel && <button type="button" className="boardiq-session-button" onClick={audio.onListen}>{audio.listenLabel === 'Réécouter' ? <RotateCcw size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}{audio.listenLabel}</button>}
      </div>}
    </div>

    {turns.length > 0 && <details className="boardiq-session-history">
      <summary><MessageSquare size={15} aria-hidden="true" />Conversation</summary>
      <ul className="turns" aria-label="Conversation">{turns.map((turn, index) => <li key={index} dir="auto"><strong>{turn.role === 'user' ? 'Vous' : 'Tuteur'}</strong> {turn.text}</li>)}</ul>
    </details>}
    <div className="french-tutor-next">{nextAction}</div>
  </aside>;
}
