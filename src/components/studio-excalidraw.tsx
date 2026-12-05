'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  CaptureUpdateAction,
  Excalidraw,
  convertToExcalidrawElements,
  restore,
  serializeAsJSON,
} from '@excalidraw/excalidraw';
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';
import type { ExcalidrawElement, ExcalidrawFreeDrawElement, FileId, FontFamilyValues } from '@excalidraw/excalidraw/element/types';
import type { BinaryFileData, ExcalidrawImperativeAPI, ExcalidrawInitialDataState } from '@excalidraw/excalidraw/types';
import type { Board, Element } from '@/domain/board';
import type { TutorSketch } from '@/domain/tutor-sketch';

export type StudioBoardController = {
  snapshot: (sketchId?: string) => string;
  insertLegacy: (elements: Element[]) => void;
  insertSketch: (id: string, sketch: TutorSketch, first: boolean) => boolean;
  insertImage: (title: string, image: string) => string | undefined;
  focusImage: (id: string) => boolean;
};

type ActiveTutorDrawing = { x: number; y: number; strokes: number; labels: number };

const colors = { green: '#0f5d4a', violet: '#6c3bf4', amber: '#a86318', ink: '#192d24' };
const boardBackground = '#fafaf5';
const straightAngle = 0 as ExcalidrawElement['angle'];
const localPoint = (x: number, y: number) => [x, y] as ExcalidrawFreeDrawElement['points'][number];

function textElement(id: string, x: number, y: number, text: string, width: number, height: number, fontSize: number, fontFamily: FontFamilyValues = 1, strokeColor = colors.ink): ExcalidrawElementSkeleton {
  return { type: 'text', id, x, y, text, width, height, fontSize, fontFamily, textAlign: 'left', verticalAlign: 'top', autoResize: false,
    strokeColor, backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 1, strokeStyle: 'solid', roughness: 0, opacity: 100, angle: straightAngle, roundness: null };
}

// The converter passes freedraw through as-is, so strokes need full element data.
function freehand(
  id: string,
  path: ReadonlyArray<readonly [number, number]>,
  strokeColor: string,
): ExcalidrawFreeDrawElement {
  const [x, y] = path[0];
  const xs = path.map(point => point[0]);
  const ys = path.map(point => point[1]);
  return {
    type: 'freedraw', id, x, y, strokeColor,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
    points: path.map(([px, py]) => localPoint(px - x, py - y)),
    pressures: path.map(() => 0.5),
    simulatePressure: false, lastCommittedPoint: null,
    backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 3,
    strokeStyle: 'solid', roughness: 0, opacity: 100, angle: straightAngle, roundness: null,
    groupIds: [], boundElements: null, frameId: null, index: null, link: null,
    isDeleted: false, locked: false, seed: 1, version: 1, versionNonce: 0, updated: Date.now(),
  };
}

function legacyElements(board: Board): ExcalidrawElementSkeleton[] {
  const result: ExcalidrawElementSkeleton[] = [];
  for (const element of board.elements) {
    if (element.kind === 'text' || element.kind === 'equation') {
      result.push(textElement(element.id, element.position.x, element.position.y, element.text, Math.min(720, Math.max(220, element.text.length * 15)), 52, element.kind === 'equation' ? 30 : 22));
    } else if (element.kind === 'stroke') {
      result.push(freehand(element.id, element.points.map(point => [point.x, point.y]), colors.ink));
    } else if (element.kind === 'shape') {
      const x = Math.min(element.start.x, element.end.x), y = Math.min(element.start.y, element.end.y);
      const width = Math.max(8, Math.abs(element.end.x - element.start.x)), height = Math.max(8, Math.abs(element.end.y - element.start.y));
      if (element.shape === 'line' || element.shape === 'arrow') result.push({ type: element.shape, id: element.id, x: element.start.x, y: element.start.y,
        points: [localPoint(0, 0), localPoint(element.end.x - element.start.x, element.end.y - element.start.y)], startArrowhead: null, endArrowhead: element.shape === 'arrow' ? 'arrow' : null,
        strokeColor: colors.violet, backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 3, strokeStyle: 'solid', roughness: 1, opacity: 100, angle: straightAngle, roundness: null });
      else if (element.shape === 'triangle') result.push(freehand(element.id, [
        [x, y + height], [x + width / 2, y], [x + width, y + height], [x, y + height],
      ], colors.violet));
      else result.push({ type: element.shape === 'circle' ? 'ellipse' : element.shape, id: element.id, x, y, width, height, strokeColor: colors.violet, backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 3, strokeStyle: 'solid', roughness: 1, opacity: 100, angle: straightAngle, roundness: null });
    } else if (element.kind === 'sketch') {
      result.push(...sketchElements(element.id, element.sketch, { x: 60, y: 60 }, true));
    } else if (element.kind === 'diagram') {
      result.push(textElement(`${element.id}-title`, 500, 85, element.diagram.title, 360, 44, 24));
      element.diagram.labels.forEach((label, index) => result.push(textElement(`${element.id}-label-${index}`, 510, 150 + index * 72, `${index + 1}. ${label}`, 340, 56, 18)));
    } else if (element.kind === 'illustration') {
      result.push(textElement(`${element.id}-title`, 60, 70, element.illustration.title, 700, 46, 24));
      element.illustration.panels.forEach((panel, index) => result.push(textElement(`${element.id}-panel-${index}`, 70, 145 + index * 82, `${panel.icon} ${panel.label}`, 700, 70, 18)));
    } else if (element.kind === 'graph') {
      const left = 130, top = 110, width = 390, height = 300;
      result.push({ type: 'line', id: `${element.id}-axis-x`, x: left, y: top + height / 2, points: [localPoint(0, 0), localPoint(width, 0)], strokeColor: '#98a59d', backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 2, strokeStyle: 'solid', roughness: 0, opacity: 100, angle: straightAngle, roundness: null });
      result.push({ type: 'line', id: `${element.id}-axis-y`, x: left + width / 2, y: top, points: [localPoint(0, 0), localPoint(0, height)], strokeColor: '#98a59d', backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 2, strokeStyle: 'solid', roughness: 0, opacity: 100, angle: straightAngle, roundness: null });
      const points = Array.from({ length: 41 }, (_, index): [number, number] => {
        const xv = (index - 20) / 4;
        const yv = element.graph.a * xv * xv + element.graph.b * xv + element.graph.c;
        return [left + index * width / 40, top + height / 2 - Math.max(-1, Math.min(1, yv / 8)) * height / 2];
      });
      result.push(freehand(`${element.id}-curve`, points, colors.green));
    }
  }
  return result;
}

function sketchElements(id: string, sketch: TutorSketch, origin: { x: number; y: number }, first: boolean, strokeStart = 0, labelStart = 0) {
  const { x, y } = origin;
  const current = sketch.progress?.current ?? 1;
  const total = sketch.progress?.total ?? 1;
  const skeletons: ExcalidrawElementSkeleton[] = [];
  if (first) {
    skeletons.push({ type: 'rectangle', id: `${id}-surface`, x, y, width: 920, height: 650, strokeColor: '#d5ded5', backgroundColor: '#fffefb', fillStyle: 'solid', strokeWidth: 1, strokeStyle: 'solid', roughness: 0, opacity: 100, angle: straightAngle, roundness: null });
    skeletons.push(textElement(`${id}-title`, x + 28, y + 22, sketch.title, 690, 42, 25));
    if (sketch.details?.code.length) {
      skeletons.push(textElement(`${id}-code-title`, x + 558, y + 78, 'Extrait de code', 320, 28, 15, 3, colors.violet));
      skeletons.push(textElement(`${id}-code`, x + 558, y + 108, sketch.details.code.map((line, index) => `${index + 1}  ${line}`).join('\n'), 320, 205, 14, 3));
    }
  }
  const progressId = `${id}-progress`;
  skeletons.push(textElement(progressId, x + 785, y + 28, `${current} / ${total}`, 100, 28, 16, 1, colors.green));

  sketch.strokes.slice(strokeStart).forEach((stroke, index) => {
    const mapped = stroke.points.map((point): [number, number] => [x + 40 + point.x * 4.85, y + 92 + point.y * 8.5]);
    skeletons.push(freehand(`${id}-stroke-${strokeStart + index}`, mapped, colors[stroke.color]));
  });

  sketch.labels.slice(labelStart).forEach((label, index) => {
    const labelNumber = labelStart + index;
    const row = Math.floor(labelNumber / 2);
    const hasCode = Boolean(sketch.details?.code.length);
    const cardY = y + (hasCode ? 326 + row * 54 : 82 + row * 92);
    const cardX = x + 558 + (labelNumber % 2) * 160;
    const cardHeight = hasCode ? 48 : 80;
    skeletons.push({ type: 'rectangle', id: `${id}-label-card-${labelNumber}`, x: cardX, y: cardY, width: 150, height: cardHeight, strokeColor: '#d8e2d6', backgroundColor: labelNumber % 2 ? '#f3edf9' : '#edf5ec', fillStyle: 'solid', strokeWidth: 1, strokeStyle: 'solid', roughness: 1, opacity: 100, angle: straightAngle, roundness: null });
    skeletons.push(textElement(`${id}-label-${labelNumber}`, cardX + 8, cardY + 7, label.text, 134, cardHeight - 12, hasCode ? 14 : 17, 1, colors.ink));
  });

  const detailRows = [sketch.details?.trace.at(-1), sketch.details?.equations.at(-1)].filter((value): value is string => Boolean(value));
  detailRows.forEach((value, index) => skeletons.push(textElement(`${id}-detail-${current}-${index}`, x + 45, y + 552 + index * 36, value, 830, 30, 16, 1, index ? colors.violet : colors.green)));
  return skeletons;
}

function initialData(scene: string, board: Board): ExcalidrawInitialDataState {
  if (scene) {
    try {
      const parsed: unknown = JSON.parse(scene);
      if (parsed && typeof parsed === 'object' && 'elements' in parsed && Array.isArray(parsed.elements)) {
        const restored = restore(parsed as ExcalidrawInitialDataState, null, null);
        return { ...restored, appState: { ...restored.appState, viewBackgroundColor: boardBackground }, scrollToContent: true };
      }
    } catch { /* A malformed local scene falls back to the last validated BoardIQ board. */ }
  }
  return {
    elements: convertToExcalidrawElements(legacyElements(board), { regenerateIds: false }),
    appState: { viewBackgroundColor: boardBackground },
    scrollToContent: true,
    files: {},
  };
}

export function StudioExcalidraw({ scene, legacyBoard, readOnly, onChange, onController }: {
  scene: string; legacyBoard: Board; readOnly: boolean; onChange: (scene: string) => void; onController: (controller: StudioBoardController | null) => void;
}) {
  const data = useMemo(() => initialData(scene, legacyBoard), [scene, legacyBoard]);
  const controllerRef = useRef<StudioBoardController | null>(null);
  const handleApi = useCallback((api: ExcalidrawImperativeAPI) => {
    const drawings = new Map<string, ActiveTutorDrawing>();
    const controller: StudioBoardController = {
      snapshot: (sketchId) => {
        const elements = api.getSceneElements().filter(element => !sketchId || element.id.startsWith(`${sketchId}-`) || element.customData?.boardiqTutor === sketchId);
        return serializeAsJSON(elements, api.getAppState(), api.getFiles(), 'local');
      },
      insertLegacy: elements => {
        const skeletons = legacyElements({ elements, revision: 0, studentRevision: 0 });
        const added = convertToExcalidrawElements(skeletons, { regenerateIds: false });
        if (!added.length) return;
        const incomingIds = new Set(added.map(element => element.id));
        const kept = api.getSceneElements().filter(element => !incomingIds.has(element.id));
        api.updateScene({ elements: [...kept, ...added], captureUpdate: CaptureUpdateAction.IMMEDIATELY });
        api.scrollToContent(added, { fitToContent: true, animate: true });
      },
      insertImage: (title, image) => {
        if (api.getAppState().isLoading) return undefined;
        const elements = api.getSceneElements();
        const right = elements.reduce((bound, element) => Math.max(bound, element.x + element.width), 0);
        const x = right + 100;
        const fileId = crypto.randomUUID() as FileId;
        const label = title.length > 56 ? `${title.slice(0, 55)}…` : title;
        const added = convertToExcalidrawElements([
          textElement(`${fileId}-title`, x, 72, label, 460, 44, 20),
          { type: 'image', fileId, x, y: 124, width: 460, height: 460, status: 'saved' },
        ], { regenerateIds: false });
        api.addFiles([{ id: fileId, dataURL: image as BinaryFileData['dataURL'], mimeType: 'image/webp', created: Date.now() }]);
        api.updateScene({ elements: [...elements, ...added], captureUpdate: CaptureUpdateAction.IMMEDIATELY });
        // Keep the view on the sketch during narration if the learner is already working there.
        if (!elements.length) api.scrollToContent(added, { fitToContent: true, animate: true });
        return fileId;
      },
      focusImage: id => {
        const target = api.getSceneElements().filter(element => element.id === `${id}-title` || (element.type === 'image' && element.fileId === id));
        if (!target.some(element => element.type === 'image')) return false;
        api.scrollToContent(target, { fitToContent: true, animate: true });
        return true;
      },
      insertSketch: (id, sketch, first) => {
        if (first) {
          const elements = api.getSceneElements();
          const right = elements.reduce((max, element) => element.isDeleted ? max : Math.max(max, element.x + element.width), 0);
          drawings.set(id, { x: Math.max(80, right + (right ? 100 : 0)), y: 72, strokes: 0, labels: 0 });
        }
        const active = drawings.get(id);
        if (!active) return false;
        const skeletons = sketchElements(id, sketch, active, first, active.strokes, active.labels);
        const progressId = `${id}-progress`;
        const currentElements = api.getSceneElements().filter(element => element.id !== progressId && !element.id.startsWith(`${id}-detail-`));
        const added = convertToExcalidrawElements(skeletons, { regenerateIds: false });
        api.updateScene({ elements: [...currentElements, ...added], captureUpdate: CaptureUpdateAction.IMMEDIATELY });
        active.strokes = sketch.strokes.length;
        active.labels = sketch.labels.length;
        if (!sketch.progress || sketch.progress.current === sketch.progress.total) drawings.delete(id);
        if (first) api.scrollToContent(added, { fitToContent: true, animate: true });
        return true;
      },
    };
    controllerRef.current = controller;
    onController(controller);
  }, [onController]);
  useEffect(() => {
    // Dev Strict Mode replays effects without invoking Excalidraw's API callback again.
    onController(controllerRef.current);
    return () => onController(null);
  }, [onController]);

  return <div className={`studio-excalidraw${readOnly ? ' is-read-only' : ''}`} aria-label="Tableau Excalidraw partagé">
    <Excalidraw
      excalidrawAPI={handleApi}
      initialData={data}
      onChange={(elements, appState, files) => {
        if (!readOnly && !appState.isLoading) onChange(serializeAsJSON(elements, appState, files, 'local'));
      }}
      langCode="fr-FR"
      theme="light"
      name="BoardIQ"
      viewModeEnabled={readOnly}
      zenModeEnabled={false}
      autoFocus={!readOnly}
      UIOptions={{ tools: { image: true }, canvasActions: { clearCanvas: false, saveToActiveFile: false, loadScene: true, export: { saveFileToDisk: true } } }}
    />
  </div>;
}
