import type { Metadata } from 'next';
import 'katex/dist/katex.min.css';
import './styles.css';

export const metadata: Metadata = { title: 'BoardIQ — Make it click', description: 'A shared whiteboard and AI tutor for math, coding, English grammar, and French grammar.' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
