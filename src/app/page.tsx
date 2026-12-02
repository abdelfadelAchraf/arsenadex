import Link from 'next/link';
import { AudioLines, BookOpen, ChartNoAxesCombined, Code2, Languages, PencilLine, Shapes } from 'lucide-react';
import { examples, type Example } from '@/domain/examples';
import { subjects } from '@/domain/subjects';

const courses = [
  { example: 'linear', Icon: ChartNoAxesCombined, topic: 'Solve equations step by step' },
  { example: 'loop', Icon: Code2, topic: 'Trace values through a loop' },
  { example: 'perfect', Icon: BookOpen, topic: 'Choose the right tense' },
  { example: 'imperfect', Icon: Languages, topic: 'Compare two French past tenses' },
] satisfies { example: Example; Icon: typeof Code2; topic: string }[];

export default function Home() {
  return <main className="landing">
    <header className="landing-nav">
      <Link className="brand" href="/"><span className="brand-icon"><Shapes size={22} /></span>BoardIQ</Link>
      <nav aria-label="Main navigation"><a href="#subjects">Explore subjects</a><Link className="button secondary" href="/learn">Open workspace</Link></nav>
    </header>
    <section className="hero">
      <div className="hero-copy">
        <p className="eyebrow">A WHITEBOARD TUTOR FOR ADULT LEARNERS</p>
        <h1>Make it <em>click.</em></h1>
        <p>Learn math, coding, English grammar, or French grammar with a tutor you can talk to. See the idea on the board, ask a question, then give it a try.</p>
        <div className="hero-actions"><a className="button primary" href="#subjects">Choose a subject</a><Link className="button secondary" href="/learn?demo=loop">Try this lesson</Link></div>
      </div>
      <div className="hero-board" aria-label="Example BoardIQ coding lesson">
        <div className="hero-board-head"><Code2 size={19} /><strong>Follow a loop</strong><span>Coding</span></div>
        <div className="hero-ink">
          <code>for (const n of [2, 4, 6])</code>
          <div className="hero-trace" aria-label="Values in order: 2, 4, 6">
            <span>2</span><span>4</span><span>6</span>
          </div>
          <div className="hero-hint"><AudioLines size={22} /><div><strong>BoardIQ Tutor</strong><p>Follow the values left to right. What will <code>n</code> hold on the second pass?</p></div></div>
        </div>
        <div className="hero-board-foot"><PencilLine size={17} /> Try answering before you move on.</div>
      </div>
    </section>
    <section className="courses" id="subjects" aria-labelledby="subjects-heading">
      <h2 id="subjects-heading">What would you like to learn?</h2>
      <p>Start with a guided example, then bring a question of your own.</p>
      <div className="course-grid">{courses.map(({ example, Icon, topic }) => {
        const { subject } = examples[example];
        return <Link key={example} className={`course-card ${subject}`} href={`/learn?demo=${example}`}>
          <span className="course-icon"><Icon size={22} /></span><strong>{subjects[subject].name}</strong><span>{topic}</span>
        </Link>;
      })}</div>
    </section>
  </main>;
}
