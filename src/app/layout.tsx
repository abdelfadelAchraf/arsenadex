import type { Metadata } from 'next';
import 'katex/dist/katex.min.css';
import './styles.css';
import './voice-styles.css';
import './french-dashboard.css';
import './french-lesson-dock.css';

export const metadata: Metadata = { title: 'BoardIQ — Votre tuteur de français', description: 'Apprenez la grammaire française avec un tuteur qui parle et dessine sur un tableau partagé.' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}
