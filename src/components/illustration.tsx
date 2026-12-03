import { BookOpen, Check, Clock, CloudRain, Mail, MessageCircle, Pencil, Shirt, Sparkles, Sun, TrainFront, User } from 'lucide-react';
import type { Illustration } from '@/domain/french-voice';

const icons = { rain: CloudRain, train: TrainFront, clock: Clock, book: BookOpen, letter: Mail, talk: MessageCircle,
  person: User, sun: Sun, pencil: Pencil, check: Check, spark: Sparkles, shirt: Shirt };
const palettes = [
  { fill: '#e1efe7', ink: '#155942', accent: '#59b38a' },
  { fill: '#fbefdf', ink: '#79430a', accent: '#e9ae53' },
  { fill: '#eee4f6', ink: '#654775', accent: '#c4a2d8' },
];

export const storyFrame = { x: 63, y: 110, w: 774, h: 215 };

export function StoryIllustration({ drawing }: { drawing: Illustration }) {
  const panelWidth = storyFrame.w / drawing.panels.length;
  return <g role="img" aria-label={`${drawing.title}. ${drawing.panels.map(panel => panel.label).join('. ')}`} className="story-illustration">
    {drawing.panels.map((panel, index) => {
      const Icon = icons[panel.icon];
      const palette = palettes[index];
      const x = storyFrame.x + panelWidth * index;
      const center = (panelWidth - 18) / 2;
      return <g className="story-panel" key={index} transform={`translate(${x} ${storyFrame.y})`} style={{ animationDelay: `${index * 150}ms` }}>
        <rect width={panelWidth - 18} height={storyFrame.h} rx="24" fill={palette.fill} />
        <circle cx={center} cy="75" r="55" fill="#fffefa" opacity=".94" />
        <path className="story-stroke" pathLength="1" d={`M${center - 47} 121 Q${center} 144 ${center + 48} 121`} fill="none" stroke={palette.accent} strokeWidth="6" strokeLinecap="round" style={{ animationDelay: `${index * 150 + 220}ms` }} />
        <Icon x={center - 37} y={37} size={74} strokeWidth={1.65} color={palette.ink} className="story-icon" style={{ animationDelay: `${index * 150 + 110}ms` }} />
        <foreignObject x="8" y="152" width={panelWidth - 34} height="61"><div className="story-label" style={{ color: palette.ink }}>{panel.label}</div></foreignObject>
        {drawing.layout === 'sequence' && index < drawing.panels.length - 1 && <path className="story-stroke" pathLength="1" d={`M${panelWidth - 22} 75h24m-7-6 7 6-7 6`} fill="none" stroke="#426755" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ animationDelay: `${index * 150 + 330}ms` }} />}
      </g>;
    })}
  </g>;
}
