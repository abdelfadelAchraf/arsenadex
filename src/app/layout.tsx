import type { Metadata } from 'next';
import 'katex/dist/katex.min.css';
import './styles.css';

export const metadata: Metadata = { title: 'BoardIQ — See it. Understand it. Solve it.', description: 'An interactive whiteboard for working through math with an AI tutor.' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
