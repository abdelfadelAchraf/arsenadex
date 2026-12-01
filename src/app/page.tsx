import Link from 'next/link';
import { AudioLines, BookOpen, PenLine, Shapes } from 'lucide-react';

export default function Home() {
  return <main className="landing">
    <header className="landing-nav"><Link className="brand" href="/"><span className="brand-icon"><Shapes size={22} /></span>BoardIQ</Link><Link className="button secondary" href="/learn">Open workspace</Link></header>
    <section className="hero"><div className="hero-copy">
      <p className="eyebrow">THE AI MATH WHITEBOARD</p>
      <h1>See it.<br />Understand it.<br /><em>Solve it.</em></h1>
      <p>Work through a math problem on a shared whiteboard. Watch your tutor draw each step, ask questions out loud, and get a hint when you need it.</p>
      <div className="hero-actions"><Link className="button primary" href="/learn">Start learning</Link><Link className="button secondary" href="/learn?demo=linear">Try an example</Link></div>
    </div><div className="hero-board" aria-label="Example BoardIQ lesson">
      <div className="hero-board-head"><BookOpen size={19} /> <strong>Solving a linear equation</strong><span>Example</span></div>
      <div className="hero-ink"><div className="hero-equation">3<i>x</i> + 5 = 14</div><div className="hero-student">3<i>x</i> = 14 <mark>+ 5</mark></div><div className="hero-hint"><AudioLines size={22} /><div><strong>BoardIQ tutor</strong><p>What operation would cancel +5 on the left?</p></div></div></div>
      <div className="hero-board-foot"><PenLine size={17} /> Your turn to take the next step</div>
    </div></section>
    <section className="landing-modes"><article><BookOpen /><h2>Teach Me</h2><p>Follow a visual explanation at your own pace.</p></article><article><PenLine /><h2>Solve With Me</h2><p>Try a step, check it, and work through the correction yourself.</p></article></section>
  </main>;
}
