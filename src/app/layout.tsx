import type { Metadata } from 'next';
import '@excalidraw/excalidraw/index.css';
import 'katex/dist/katex.min.css';
import './styles.css';
import './voice-styles.css';
import './french-dashboard.css';
import './french-lesson-dock.css';
import './studio.css';

export const metadata: Metadata = { title: 'BoardIQ — Votre atelier en direct', description: 'Apprenez le français, les maths et le code avec un tuteur qui parle et dessine sur votre tableau.' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}
