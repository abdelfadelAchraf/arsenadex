import type { TutorSketch } from '@/domain/tutor-sketch';

export const sketchFrame = { x: 90, y: 72, w: 720, h: 390 };
const colors = { green: '#18725a', violet: '#7350b1', amber: '#a86318', ink: '#263c36' };

export function LiveTutorSketch({ sketch }: { sketch: TutorSketch }) {
  const { x, y, w, h } = sketchFrame;
  const details = sketch.details;
  const hasDetails = Boolean(details && (details.code.length || details.trace.length || details.equations.length));
  const split = details?.split ?? false;
  const panelX = split ? x + 375 : x + 30;
  const px = (value: number) => x + 30 + value * (split ? 3.15 : 6.6);
  const py = (value: number) => y + 65 + value * 5.8;
  return <g role="img" aria-label={[sketch.title, sketch.progress && `Étape ${sketch.progress.current} sur ${sketch.progress.total}`, ...sketch.labels.map(label => label.text), ...(details?.trace ?? []), ...(details?.equations ?? [])].filter(Boolean).join('. ')}>
    <rect x={x} y={y} width={w} height={h} rx="24" fill="#fffdf8" stroke="#e4ded0" />
    <text x={x + 30} y={y + 39} fill="#263c36" fontSize="24" fontWeight="700">{sketch.title}</text>
    {sketch.progress && <g aria-hidden="true">
      <rect x={x + w - 128} y={y + 16} width="102" height="28" rx="14" fill="#eaf2e9" />
      <text x={x + w - 77} y={y + 35} textAnchor="middle" fill="#315d4e" fontSize="13" fontWeight="700">{sketch.progress.current} / {sketch.progress.total}</text>
    </g>}
    {sketch.strokes.map((stroke, index) => <polyline
      key={index}
      className="live-sketch-stroke"
      pathLength={1}
      points={stroke.points.map(point => `${px(point.x)},${py(point.y)}`).join(' ')}
      fill="none"
      stroke={colors[stroke.color]}
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ animationDelay: `${(index % 4) * 65}ms` }}
    />)}
    {sketch.labels.map((label, index) => <text
      key={index}
      className="live-sketch-label"
      x={px(label.x)}
      y={py(label.y)}
      fill="#263c36"
      stroke="#fffdf8"
      strokeWidth="5"
      paintOrder="stroke"
      textAnchor="middle"
      fontSize={split ? 17 : 21}
      fontWeight="650"
      style={{ animationDelay: `${200 + (index % 2) * 90}ms` }}
    >{label.text}</text>)}
    {hasDetails && details && <foreignObject x={panelX} y={y + 64} width={x + w - panelX - 24} height={h - 78}>
      <div className="live-sketch-detail">
        {details.code.length > 0 && <pre aria-label="Extrait de code"><code>
          {details.code.map((line, index) => <span key={index} data-current={details.activeLine === index + 1 || undefined}>
            <i aria-hidden="true">{index + 1}</i>{line || ' '}
          </span>)}
        </code></pre>}
        {details.trace.length > 0 && <ul aria-label="Valeurs des variables">
          {details.trace.map((value, index) => <li className="live-sketch-label" key={index}>{value}</li>)}
        </ul>}
        {details.equations.length > 0 && <ol aria-label="Étapes du calcul">
          {details.equations.map((equation, index) => <li className="live-sketch-label" key={index}>{equation}</li>)}
        </ol>}
      </div>
    </foreignObject>}
  </g>;
}
