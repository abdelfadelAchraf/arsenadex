'use client';

import { useEffect, useRef, useState } from 'react';
import type { FrenchScene } from '@/domain/french-voice';
import type { Language } from '@/domain/lesson';

type Sequence = { scenes: FrenchScene[]; language?: Language; reveal: (scene: FrenchScene, index: number, audible: boolean) => void };
const locales = { fr: 'fr-FR', en: 'en-US', ary: 'ar-MA' };

export function useTutorPlayback(onUnavailable: () => void) {
  const [status, setStatus] = useState<'idle' | 'starting' | 'speaking' | 'paused'>('idle');
  const active = useRef<{ utterance?: SpeechSynthesisUtterance; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const last = useRef<Sequence | null>(null);

  function stop() {
    const pending = active.current;
    active.current = null;
    clearTimeout(pending?.timer);
    if (pending) {
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    }
    setStatus('idle');
  }

  function play(sequence: Sequence) {
    stop();
    last.current = sequence;
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
      sequence.scenes.forEach((scene, index) => sequence.reveal(scene, index, false));
      onUnavailable();
      return;
    }
    const voices = window.speechSynthesis.getVoices();
    const locale = locales[sequence.language ?? 'fr'];
    const prefix = locale.slice(0, 2).toLowerCase();
    const selectedVoice = voices.find(voice => voice.lang.replace('_', '-').toLowerCase() === locale.toLowerCase())
      ?? voices.find(voice => voice.lang.slice(0, 2).toLowerCase() === prefix);
    if (voices.length && !selectedVoice) {
      sequence.scenes.forEach((scene, index) => sequence.reveal(scene, index, false));
      onUnavailable();
      return;
    }
    const run: NonNullable<typeof active.current> = {};
    active.current = run;

    function advance(index: number) {
      if (active.current !== run) return;
      const scene = sequence.scenes[index];
      if (!scene) { active.current = null; setStatus('idle'); return; }
      const utterance = new SpeechSynthesisUtterance(scene.narration);
      utterance.lang = selectedVoice?.lang ?? locale;
      if (selectedVoice) utterance.voice = selectedVoice;
      run.utterance = utterance;
      let revealed = false;
      const isCurrent = () => active.current === run && run.utterance === utterance;
      const fallback = () => {
        if (!isCurrent()) return;
        stop();
        sequence.scenes.slice(index).forEach((remaining, offset) => {
          if (offset || !revealed) sequence.reveal(remaining, index + offset, false);
        });
        onUnavailable();
      };
      utterance.onstart = () => {
        if (!isCurrent()) return;
        clearTimeout(run.timer);
        revealed = true;
        sequence.reveal(scene, index, true);
        setStatus('speaking');
      };
      utterance.onend = () => {
        if (!isCurrent()) return;
        clearTimeout(run.timer);
        if (!revealed) sequence.reveal(scene, index, false);
        advance(index + 1);
      };
      utterance.onerror = fallback;
      setStatus('starting');
      run.timer = setTimeout(fallback, 3500);
      try { window.speechSynthesis.speak(utterance); }
      catch { fallback(); }
    }
    advance(0);
  }

  useEffect(() => () => {
    const pending = active.current;
    active.current = null;
    clearTimeout(pending?.timer);
    if (pending) window.speechSynthesis.cancel();
  }, []);

  return {
    status, play, stop, canReplay: last.current !== null,
    replay: () => { if (last.current) play(last.current); },
    forget: () => { stop(); last.current = null; },
    pause: () => { if (status === 'speaking') { window.speechSynthesis.pause(); setStatus('paused'); } },
    resume: () => { if (status === 'paused') { window.speechSynthesis.resume(); setStatus('speaking'); } },
  };
}
