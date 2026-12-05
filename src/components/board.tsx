'use client';

import katex from 'katex';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { height, width, type Board, type Element, type Point, type Shape } from '@/domain/board';
import type { Graph } from '@/domain/lesson';
import type { Diagram } from '@/domain/subjects';
import { StoryIllustration, storyFrame } from './illustration';
import { LiveTutorSketch, sketchFrame } from './tutor-sketch';

export type DrawingTool = 'pointer' | 'pen' | 'eraser' | Shape;

function GraphPlot({ graph }: { graph: Graph }) {
  const { a, b, c } = graph;
  const left = 460, top = 88, w = 392, h = 312;
  const vertex = a ? -b / (2 * a) : 0;
  const discriminant = b * b - 4 * a * c;
  const roots = a && discriminant >= 0 ? [...new Set([(-b - Math.sqrt(discriminant)) / (2 * a), (-b + Math.sqrt(discriminant)) / (2 * a)])] : !a && b ? [-c / b] : [];
  const extent = Math.min(200, Math.max(5, Math.abs(vertex) + 2, ...roots.map(root => Math.abs(root) + 1)));
  const f = (x: number) => a * x * x + b * x + c;
  const minimum = Math.min(-3, f(Math.max(-extent, Math.min(extent, vertex))) - 2, c - 2);
  const maximum = Math.max(8, f(Math.max(-extent, Math.min(extent, vertex))) + 2, c + 2);
  const sx = (x: number) => left + (x + extent) * w / (2 * extent);
  const sy = (y: number) => top + h - (y - minimum) * h / (maximum - minimum);
  const points = Array.from({ length: 161 }, (_, i) => {
    const x = -extent + i * extent / 80;
    return `${sx(x)},${sy(f(x))}`;
  }).join(' ');
  const step = Math.max(1, Math.ceil(extent / 7));
  const marks = Array.from({ length: 15 }, (_, i) => (i - 7) * step).filter(x => Math.abs(x) < extent);
  return <g aria-label="Polynomial graph" role="img">
    <defs><clipPath id="graph-clip"><rect x={left} y={top} width={w} height={h} rx="10" /></clipPath></defs>
    <rect x={left} y={top} width={w} height={h} rx="10" fill="#fff" stroke="#dbe4fa" />
    <g clipPath="url(#graph-clip)">
      {marks.map(x => <line key={x} x1={sx(x)} x2={sx(x)} y1={top} y2={top + h} stroke="#e6edfc" />)}
      {Array.from({ length: 7 }, (_, i) => <line key={i} x1={left} x2={left + w} y1={top + i * h / 6} y2={top + i * h / 6} stroke="#e6edfc" />)}
      <path d={`M ${left} ${sy(0)} h ${w} M ${sx(0)} ${top} v ${h}`} stroke="#8597b5" />
      <polyline points={points} fill="none" stroke="#3154e9" strokeWidth="3" />
      {roots.map(root => <g key={root}><circle cx={sx(root)} cy={sy(0)} r="5" fill="#3154e9" /><text x={sx(root)} y={sy(0) - 10} textAnchor="middle" fontSize="14">{Number(root.toFixed(2))}</text></g>)}
      {a !== 0 && <circle cx={sx(vertex)} cy={sy(f(vertex))} r="5" fill="#0a8a77" />}
      <text x={left + w - 18} y={sy(0) - 7} fill="#45587a">x</text><text x={sx(0) + 8} y={top + 18} fill="#45587a">y</text>
    </g>
  </g>;
}

function DrawShape({ shape, start, end }: { shape: Shape; start: Point; end: Point }) {
  const props = { stroke: '#314ee8', strokeWidth: 3, fill: 'none' };
  const left = Math.min(start.x, end.x), top = Math.min(start.y, end.y);
  const w = Math.abs(start.x - end.x), h = Math.abs(start.y - end.y);
  if (shape === 'line' || shape === 'arrow') return <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} markerEnd={shape === 'arrow' ? 'url(#arrow-tip)' : undefined} {...props} />;
  if (shape === 'rectangle') return <rect x={left} y={top} width={w} height={h} {...props} />;
  if (shape === 'triangle') return <polygon points={`${left + w / 2},${top} ${left + w},${top + h} ${left},${top + h}`} {...props} />;
  return <ellipse cx={left + w / 2} cy={top + h / 2} rx={shape === 'circle' ? Math.min(w, h) / 2 : w / 2} ry={shape === 'circle' ? Math.min(w, h) / 2 : h / 2} {...props} />;
}

function TutorDiagram({ diagram }: { diagram: Diagram }) {
  const { title, labels, kind } = diagram;
  const labelBox = (label: string, index: number) => {
    const top = 154 + 77 * index;
    const text = kind === 'contrast' ? ['A', 'B'][index] : String(index + 1);
    return <g key={index}>
      <rect x="492" y={top} width="325" height="49" rx="12" fill={index % 2 === 0 ? '#e6efe9' : '#f2ece0'} />
      <circle cx="516" cy={top + 24} r="12" fill="#286653" />
      <text x="516" y={top + 29} textAnchor="middle" fontSize="12" fontWeight="700" fill="white">{text}</text>
      <text x="538" y={top + 30} fontSize="15" fill="#213e35">{label}</text>
      {kind !== 'contrast' && index < labels.length - 1 && <path d={`M516 ${top + 53}v18m-5-5 5 5 5-5`} fill="none" stroke="#5c8c7c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />}
    </g>;
  };
  return <g role="img" aria-label={`${title}. ${labels.join('. ')}`}>
    <rect x="470" y="91" width="370" height={labels.length === 3 ? 290 : 214} rx="20" fill="#fffdf8" stroke="#d8e0d5" />
    <foreignObject x="492" y="111" width="325" height="42"><div className="diagram-title">{title}</div></foreignObject>
    {labels.map(labelBox)}
  </g>;
}

function Equation({ value }: { value: string }) {
  const display = value.replaceAll('²', '^{2}').replaceAll('−', '-').replaceAll('×', '\\times ').replaceAll('÷', '\\div ');
  try {
    return <span dangerouslySetInnerHTML={{ __html: katex.renderToString(display, { trust: false, throwOnError: true, maxExpand: 100, maxSize: 10 }) }} />;
  } catch {
    return <span>{value}</span>;
  }
}

function bounds(element: Element) {
  if ('position' in element) return { x: element.position.x - 8, y: element.position.y - 4, w: Math.min(416, 26 + element.text.length * 18), h: 46 };
  if (element.kind === 'stroke') {
    const x = Math.min(...element.points.map(point => point.x));
    const y = Math.min(...element.points.map(point => point.y));
    return { x: x - 7, y: y - 7, w: Math.max(...element.points.map(point => point.x)) - x + 14, h: Math.max(...element.points.map(point => point.y)) - y + 14 };
  }
  if (element.kind === 'graph') return { x: 455, y: 83, w: 402, h: 322 };
  if (element.kind === 'diagram') return { x: 467, y: 88, w: 376, h: element.diagram.labels.length === 3 ? 296 : 220 };
  if (element.kind === 'illustration') return storyFrame;
  if (element.kind === 'sketch') return sketchFrame;
  if (element.kind === 'shape') return { x: Math.min(element.start.x, element.end.x) - 6, y: Math.min(element.start.y, element.end.y) - 6, w: Math.abs(element.end.x - element.start.x) + 12, h: Math.abs(element.end.y - element.start.y) + 12 };
  return null;
}

export function Whiteboard({ board, tool, onDraw, onSelect, onErase, selected, zoom, onEditStart, french = false, paused = false, visualCue = 0, fitViewport = false }: {
  board: Board; tool: DrawingTool; onDraw: (element: Element) => void; onSelect: (id: string) => void;
  onErase?: (id: string) => void;
  selected: string | null; zoom: number; onEditStart: () => void;
  french?: boolean; paused?: boolean; visualCue?: number; fitViewport?: boolean;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const active = useRef<{ id: number; points: Point[] } | null>(null);
  const [draft, setDraft] = useState<Point[]>([]);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 600px)');
    const update = () => setCompact(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const getPoint = (event: PointerEvent<SVGSVGElement>) => {
    const matrix = svg.current?.getScreenCTM();
    const point = matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : new DOMPoint();
    return { x: Math.min(width, Math.max(0, point.x)), y: Math.min(height, Math.max(0, point.y)) };
  };
  const path = (points: Point[]) => points.map(p => `${p.x},${p.y}`).join(' ');
  const elements = [...board.elements.filter(item => item.owner !== 'student'), ...board.elements.filter(item => item.owner === 'student')];
  const latestVisual = board.elements.findLast(item => item.kind === 'illustration' || item.kind === 'diagram' || item.kind === 'sketch');
  const frame = compact && fitViewport && latestVisual ? bounds(latestVisual) : null;
  const viewBox = frame ? `${frame.x - 12} ${frame.y - 20} ${frame.w + 24} ${frame.h + 40}` : `0 0 ${width} ${height}`;
  return <div className={`board-scroll${paused ? ' board-paused' : ''}`}><svg ref={svg} className={tool === 'pointer' ? 'canvas' : `canvas drawing${tool === 'eraser' ? ' erasing' : ''}`} viewBox={viewBox} style={{ width: fitViewport ? `min(${zoom * 100}%, ${zoom * 113}dvh)` : `${zoom * 100}%` }} aria-label={french ? 'Tableau partagé' : 'Shared learning board'}
    onPointerDown={event => {
      if (tool === 'pointer' || tool === 'eraser' || active.current || event.button !== 0) return;
      onEditStart();
      event.currentTarget.setPointerCapture(event.pointerId);
      const points = [getPoint(event)];
      active.current = { id: event.pointerId, points };
      setDraft(points);
    }}
    onPointerMove={event => {
      if (active.current?.id !== event.pointerId) return;
      const points = active.current.points;
      if (points.length >= 800) return;
      points.push(getPoint(event));
      setDraft([...points]);
    }}
    onPointerUp={event => {
      if (active.current?.id !== event.pointerId) return;
      const points = [...active.current.points, getPoint(event)];
      const id = crypto.randomUUID();
      if (tool === 'pen') onDraw({ id, owner: 'student', kind: 'stroke', points });
      else if (tool !== 'pointer' && tool !== 'eraser') onDraw({ id, owner: 'student', kind: 'shape', shape: tool, start: points[0], end: points[points.length - 1] });
      active.current = null;
      setDraft([]);
    }}
    onPointerCancel={() => { active.current = null; setDraft([]); }}>
    <defs><marker id="arrow-tip" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6" fill="none" stroke="#314ee8" /></marker></defs>
    {elements.map(element => {
      if ((element.kind === 'diagram' || element.kind === 'illustration' || element.kind === 'sketch') && element !== latestVisual) return null;
      const frame = bounds(element);
      if ('target' in element) {
        const target = board.elements.find(item => item.id === element.target);
        const box = target && bounds(target);
        return box && <rect key={element.id} x={box.x} y={box.y} width={box.w} height={box.h} rx="8" pointerEvents="none" fill={element.kind === 'error' ? '#fb71851a' : '#5b75ff17'} stroke={element.kind === 'error' ? '#e25068' : '#536afa'} strokeWidth="2" />;
      }
      return <g key={element.id} className={element.owner === 'tutor' ? 'board-reveal' : undefined} onClick={() => {
        if (tool === 'pointer') onSelect(element.id);
        if (tool === 'eraser' && element.owner === 'student') onErase?.(element.id);
      }}>
        {selected === element.id && frame && <rect x={frame.x} y={frame.y} width={frame.w} height={frame.h} fill="#eaf0ff" stroke="#4661e9" strokeDasharray="5 3" rx="7" />}
        {'position' in element && <foreignObject x={element.position.x} y={element.position.y} width="415" height="49"><div className={`board-label ${element.owner} ${element.kind}`}>{element.kind === 'equation' ? <Equation value={element.text} /> : element.text}</div></foreignObject>}
        {element.kind === 'stroke' && <><polyline points={path(element.points)} fill="none" stroke="#162546" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />{tool === 'eraser' && <polyline points={path(element.points)} fill="none" stroke="transparent" strokeWidth="20" />}</>}
        {element.kind === 'shape' && <DrawShape {...element} />}
        {element.kind === 'graph' && <GraphPlot graph={element.graph} />}
        {element.kind === 'diagram' && <TutorDiagram diagram={element.diagram} />}
        {element.kind === 'illustration' && <StoryIllustration key={visualCue} drawing={element.illustration} />}
        {element.kind === 'sketch' && <LiveTutorSketch sketch={element.sketch} />}
      </g>;
    })}
    {draft.length > 0 && (tool === 'pen' ? <polyline points={path(draft)} fill="none" stroke="#162546" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      : tool !== 'pointer' && tool !== 'eraser' && <DrawShape shape={tool} start={draft[0]} end={draft[draft.length - 1]} />)}
  </svg></div>;
}
