'use client';

import { Eraser, Maximize, Minimize, Minus, MousePointer2, Pencil, Plus, RotateCcw, RotateCw, Square, Type } from 'lucide-react';
import { useEffect, useState, type RefObject } from 'react';
import type { Shape } from '@/domain/board';
import type { DrawingTool } from './board';

const shapes: Record<Shape, string> = {
  rectangle: 'Rectangle', circle: 'Cercle', ellipse: 'Ellipse', line: 'Ligne', arrow: 'Flèche', triangle: 'Triangle',
};

export function FrenchBoardTools({ boardRef, tool, onTool, onNote, canUndo, canRedo, onUndo, onRedo, zoom, onZoom }: {
  boardRef: RefObject<HTMLDivElement | null>;
  tool: DrawingTool;
  onTool: (tool: DrawingTool) => void;
  onNote: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  zoom: number;
  onZoom: (zoom: number) => void;
}) {
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenAvailable, setFullscreenAvailable] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);
  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === boardRef.current);
    setFullscreenAvailable(document.fullscreenEnabled);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, [boardRef]);

  async function toggleFullscreen() {
    setFullscreenError(false);
    try {
      if (fullscreen) await document.exitFullscreen();
      else await boardRef.current?.requestFullscreen();
    } catch { setFullscreenError(true); }
  }

  const fullscreenLabel = fullscreen ? 'Quitter le plein écran' : 'Ouvrir le tableau en plein écran';
  return <>
    <div className="french-board-tools" role="group" aria-label="Outils du tableau">
      <button className="icon-button" type="button" title="Crayon" aria-label="Crayon" aria-pressed={tool === 'pen'} onClick={() => onTool('pen')}><Pencil size={20} aria-hidden="true" /></button>
      <button className="icon-button" type="button" title="Gommer mes annotations" aria-label="Gommer mes annotations" aria-pressed={tool === 'eraser'} onClick={() => onTool('eraser')}><Eraser size={20} aria-hidden="true" /></button>
      <button className="icon-button" type="button" title="Ajouter du texte" aria-label="Ajouter du texte" onClick={onNote}><Type size={20} aria-hidden="true" /></button>
      <label className="french-shapes" title="Formes du tableau" data-active={tool in shapes}>
        <Square size={19} aria-hidden="true" />
        <select value={tool in shapes ? tool : ''} aria-label="Formes du tableau" onChange={event => onTool((event.target.value || 'pen') as DrawingTool)}>
          <option value="">Choisir une forme</option>
          {(Object.keys(shapes) as Shape[]).map(shape => <option key={shape} value={shape}>{shapes[shape]}</option>)}
        </select>
      </label>
      <button className="icon-button" type="button" title="Sélection" aria-label="Sélection" aria-pressed={tool === 'pointer'} onClick={() => onTool('pointer')}><MousePointer2 size={19} aria-hidden="true" /></button>
      <span className="french-tool-separator" aria-hidden="true" />
      <button className="icon-button" type="button" title="Annuler" aria-label="Annuler" disabled={!canUndo} onClick={onUndo}><RotateCcw size={19} aria-hidden="true" /></button>
      <button className="icon-button" type="button" title="Rétablir" aria-label="Rétablir" disabled={!canRedo} onClick={onRedo}><RotateCw size={19} aria-hidden="true" /></button>
    </div>
    <div className="french-board-view">
      {fullscreenError && <p role="status">Le plein écran est indisponible.</p>}
      <div className="french-zoom" role="group" aria-label="Zoom du tableau">
        <button type="button" className="icon-button" title="Réduire le zoom" aria-label="Réduire le zoom" disabled={zoom <= .75} onClick={() => onZoom(zoom - .25)}><Minus size={16} aria-hidden="true" /></button>
        <button type="button" className="icon-button french-zoom-reset" aria-label={`Réinitialiser le zoom, actuellement à ${Math.round(zoom * 100)} %`} title="Réinitialiser le zoom" onClick={() => onZoom(1)}>{Math.round(zoom * 100)} %</button>
        <button type="button" className="icon-button" title="Agrandir le zoom" aria-label="Agrandir le zoom" disabled={zoom >= 2.5} onClick={() => onZoom(zoom + .25)}><Plus size={16} aria-hidden="true" /></button>
      </div>
      {fullscreenAvailable && <button className="icon-button french-fullscreen" type="button" title={fullscreenLabel} aria-label={fullscreenLabel} onClick={() => void toggleFullscreen()}>{fullscreen ? <Minimize size={19} aria-hidden="true" /> : <Maximize size={19} aria-hidden="true" />}</button>}
    </div>
  </>;
}
