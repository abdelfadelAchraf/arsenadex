'use client';

import { ArrowUp, AudioLines, Keyboard, Lightbulb, MessageSquare, Mic, Pause, Play, RotateCcw, Square, X } from 'lucide-react';
import type { FormEvent, ReactNode, RefObject } from 'react';
import { maxRecordingSeconds } from '@/domain/french-voice';
import { TutorMascot, type TutorPose } from './tutor-mascot';
import { VoiceSessionPresence, type VoiceSessionMode } from './ui/voice-session';

type TutorSessionProps = {
  mode: VoiceSessionMode;
  onModeChange: (mode: VoiceSessionMode) => void;
  pose: TutorPose;
  status: string;
  caption: string;
  notice: string;
  mic: {
    state: 'idle' | 'permission' | 'recording' | 'processing';
    startedAt?: number;
    inputLevel?: () => number;
    onToggle: () => void;
  };
  audio: {
    status: 'idle' | 'starting' | 'speaking' | 'paused';
    listenLabel: string | null;
    onListen: () => void;
    onPause: () => void;
    onResume: () => void;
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
};

export function FrenchTutorSession({
  mode, onModeChange, pose, status, caption, notice, mic, audio, asking, onInterrupt, composer, turns, nextAction,
}: TutorSessionProps) {
  const textMode = mode === 'text';
  const preparing = mic.state === 'processing' || asking || pose === 'analyzing';
  const capturing = mic.state === 'permission' || mic.state === 'recording';
  const playing = audio.status !== 'idle';
  const working = playing || asking || mic.state === 'processing';
  const orbState = mic.state === 'permission' ? 'connecting' : mic.state === 'recording' ? 'listening'
    : audio.status === 'speaking' ? 'speaking' : audio.status === 'paused' ? 'muted' : preparing ? 'thinking' : 'idle';

  return <aside className="tutor-panel boardiq-session" aria-labelledby="french-tutor-title" data-mode={mode} data-session-state={orbState}>
    <header className="boardiq-session-header">
      <TutorMascot pose={pose} />
      <div>
        <h2 id="french-tutor-title">Tuteur BoardIQ</h2>
        <p className="boardiq-session-status" aria-live="polite"><span aria-hidden="true" />{status}</p>
      </div>
    </header>
    <div className="boardiq-session-mode" role="group" aria-label="Mode de question">
      <button type="button" aria-pressed={!textMode} onClick={() => onModeChange('voice')}><AudioLines size={16} aria-hidden="true" />Voix</button>
      <button type="button" aria-pressed={textMode} onClick={() => onModeChange('text')}><Keyboard size={16} aria-hidden="true" />Texte</button>
    </div>

    {!textMode && <div className="french-voice-stage">
      <AudioLines className="french-voice-wave" size={50} aria-hidden="true" />
      <VoiceSessionPresence state={orbState} startedAt={mic.startedAt} maxSeconds={maxRecordingSeconds} inputLevel={mic.inputLevel} />
      <AudioLines className="french-voice-wave" size={50} aria-hidden="true" />
    </div>}
    <div className="boardiq-session-caption">
      <span><Lightbulb size={16} aria-hidden="true" />Explication</span>
      <p dir="auto" aria-live="polite">{caption}</p>
    </div>
    {notice && <p role="status" className="notice">{notice}</p>}

    <div className="boardiq-session-footer">
      {textMode && <form className="boardiq-session-composer" onSubmit={composer.onSubmit}>
        <label htmlFor="question">{composer.challengeActive ? 'Votre exemple' : 'Écrire une question'}</label>
        <div className="boardiq-session-input">
          <input ref={composer.input} id="question" value={composer.draft} onChange={event => composer.onChange(event.target.value)} maxLength={500}
            placeholder={composer.challengeActive ? 'Écrivez votre phrase…' : 'Un autre exemple ?'} />
          <button type="submit" className="boardiq-session-button boardiq-session-primary" disabled={!composer.draft.trim() || asking || mic.state !== 'idle'} aria-label="Envoyer" title="Envoyer"><ArrowUp size={19} aria-hidden="true" /></button>
        </div>
        {composer.challengeActive && <button type="button" className="boardiq-session-link" onClick={composer.onCancelChallenge}>Revenir à une question</button>}
      </form>}

      {(!textMode || working || audio.listenLabel) && <div className="boardiq-session-actions">
        {mic.state === 'recording' && <button type="button" className="boardiq-session-button boardiq-session-primary" onClick={mic.onToggle}><ArrowUp size={17} aria-hidden="true" />Envoyer ma question</button>}
        {capturing && <button type="button" className="boardiq-session-button" onClick={onInterrupt}><X size={16} aria-hidden="true" />Annuler l’enregistrement</button>}
        {!textMode && !capturing && !working && <button type="button" className="boardiq-session-button boardiq-session-primary" onClick={mic.onToggle}><Mic size={17} aria-hidden="true" />Parler</button>}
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
