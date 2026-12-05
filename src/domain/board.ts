import { z } from 'zod';
import type { Graph } from './lesson';
import { diagramSchema, validDiagram, type Diagram } from './subjects';
import { illustrationSchema, validIllustration, type Illustration } from './french-voice';
import { tutorSketchSchema, type TutorSketch } from './tutor-sketch';

export const width = 900;
export const height = 620;
export const pointSchema = z.object({ x: z.number().min(0).max(width), y: z.number().min(0).max(height) });
export type Point = z.infer<typeof pointSchema>;
export type Shape = 'line' | 'arrow' | 'rectangle' | 'circle' | 'ellipse' | 'triangle';
export type Element = { id: string; owner: 'tutor' | 'student' | 'system' } & (
  | { kind: 'stroke'; points: Point[] }
  | { kind: 'text' | 'equation'; position: Point; text: string }
  | { kind: 'shape'; shape: Shape; start: Point; end: Point }
  | { kind: 'graph'; graph: Graph }
  | { kind: 'diagram'; diagram: Diagram }
  | { kind: 'illustration'; illustration: Illustration }
  | { kind: 'sketch'; sketch: TutorSketch }
  | { kind: 'highlight' | 'error'; target: string }
);

export type Board = { elements: Element[]; revision: number; studentRevision: number };
const elementIdentity = z.object({ id: z.string().max(180), owner: z.enum(['student', 'tutor', 'system']) });
const shapeSchema = z.enum(['line', 'arrow', 'rectangle', 'circle', 'ellipse', 'triangle']);
const elementSchema = z.discriminatedUnion('kind', [
  elementIdentity.extend({ kind: z.literal('stroke'), points: z.array(pointSchema).min(2).max(801) }),
  elementIdentity.extend({ kind: z.enum(['text', 'equation']), position: pointSchema, text: z.string().max(240) }),
  elementIdentity.extend({ kind: z.literal('shape'), shape: shapeSchema, start: pointSchema, end: pointSchema }),
  elementIdentity.extend({ kind: z.literal('graph'), graph: z.object({ a: z.number().min(-100).max(100), b: z.number().min(-100).max(100), c: z.number().min(-100).max(100) }) }),
  elementIdentity.extend({ kind: z.literal('diagram'), diagram: diagramSchema.refine(validDiagram) }),
  elementIdentity.extend({ kind: z.literal('illustration'), illustration: illustrationSchema.refine(validIllustration) }),
  elementIdentity.extend({ kind: z.literal('sketch'), sketch: tutorSketchSchema }),
  elementIdentity.extend({ kind: z.enum(['highlight', 'error']), target: z.string().max(180) }),
]);
export const boardSchema = z.object({
  elements: z.array(elementSchema).max(240),
  revision: z.number().int().nonnegative(), studentRevision: z.number().int().nonnegative(),
});
export const emptyBoard: Board = { elements: [], revision: 0, studentRevision: 0 };
export type Command = { type: 'add'; elements: Element[] } | { type: 'erase'; id: string } | { type: 'clear' }
  | { type: 'update-sketch'; id: string; sketch: TutorSketch };

export function dispatch(board: Board, command: Command, actor: 'student' | 'tutor' | 'system'): Board {
  let elements: Element[];
  if (command.type === 'add') {
    const ids = new Set(board.elements.map(element => element.id));
    const additions: Element[] = [];
    for (const element of command.elements) {
      if (!elementSchema.safeParse(element).success || element.owner !== actor || ('target' in element && !ids.has(element.target))) return board;
      if (ids.has(element.id)) continue;
      ids.add(element.id);
      additions.push(element);
    }
    if (!additions.length || board.elements.length + additions.length > 240) return board;
    elements = [...board.elements, ...additions];
  } else if (command.type === 'update-sketch') {
    if (actor !== 'tutor') return board;
    const target = board.elements.find(element => element.id === command.id);
    const sketch = tutorSketchSchema.safeParse(command.sketch);
    if (target?.kind !== 'sketch' || target.owner !== 'tutor' || !sketch.success) return board;
    elements = board.elements.map(element => element === target ? { ...target, sketch: sketch.data } : element);
  } else if (command.type === 'erase') {
    const target = board.elements.find(element => element.id === command.id);
    if (!target || (actor !== 'student' && target.owner !== actor)) return board;
    elements = board.elements.filter(element => element !== target && (!('target' in element) || element.target !== target.id));
  } else {
    if (actor !== 'student' || !board.elements.length) return board;
    elements = [];
  }
  return { elements, revision: board.revision + 1, studentRevision: board.studentRevision + Number(actor === 'student') };
}

export function cropStrokes(strokes: Extract<Element, { kind: 'stroke' }>[]): string | null {
  const points = strokes.flatMap(stroke => stroke.points);
  if (points.length < 4) return null;
  const left = Math.min(...points.map(point => point.x)) - 12;
  const top = Math.min(...points.map(point => point.y)) - 12;
  const w = Math.max(...points.map(point => point.x)) - left + 12;
  const h = Math.max(...points.map(point => point.y)) - top + 12;
  const scale = Math.min(4, 800 / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.scale(scale, scale);
  context.translate(-left, -top);
  context.strokeStyle = '#142345';
  context.lineWidth = 3;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const { points: stroke } of strokes) {
    context.beginPath();
    context.moveTo(stroke[0].x, stroke[0].y);
    for (const point of stroke) context.lineTo(point.x, point.y);
    context.stroke();
  }
  return canvas.toDataURL('image/png');
}
