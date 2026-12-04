import Link from 'next/link';
import { BookOpen, Languages, PencilLine, Shapes } from 'lucide-react';
import { TutorMascot } from '@/components/tutor-mascot';

export default function Home() {
  return <main className="landing">
    <header className="landing-nav">
      <Link className="brand" href="/"><span className="brand-icon"><Shapes size={22} /></span>BoardIQ</Link>
      <nav aria-label="Navigation principale"><a href="#lecons">Leçons guidées</a><Link className="button secondary" href="/learn">Ouvrir le tableau</Link></nav>
    </header>
    <section className="hero">
      <div className="hero-copy">
        <p className="eyebrow">VOTRE TUTEUR DE FRANÇAIS</p>
        <h1>Le français <em>prend forme.</em></h1>
        <p>Posez une question à voix haute. Écoutez l’explication, suivez le dessin sur le tableau, puis essayez à votre rythme.</p>
        <div className="hero-actions"><Link className="button primary" href="/learn?demo=imperfect">Essayer une leçon</Link><Link className="button secondary" href="/learn">Poser une question</Link></div>
      </div>
      <div className="hero-board" aria-label="Aperçu d’une leçon BoardIQ">
        <div className="hero-board-head"><Languages size={19} /><strong>Imparfait et passé composé</strong><span>Grammaire</span></div>
        <div className="hero-ink"><p className="french-hero-example">Il pleuvait quand je suis parti.</p>
          <div className="french-hero-contrast"><span>Le décor<br /><strong>il pleuvait</strong></span><span>L’événement<br /><strong>je suis parti</strong></span></div>
          <div className="hero-hint"><TutorMascot pose="explaining" className="hero-tutor-mascot" /><div><strong>Tuteur BoardIQ</strong><p>Quelle action était déjà en cours ?</p></div></div>
        </div>
        <div className="hero-board-foot"><PencilLine size={17} /> À votre tour de repérer les deux temps.</div>
      </div>
    </section>
    <section className="courses" id="lecons" aria-labelledby="lessons-heading">
      <h2 id="lessons-heading">Par quelle leçon commencer ?</h2>
      <div className="course-grid french-course-grid">
        <Link className="course-card french" href="/learn?demo=imperfect"><span className="course-icon"><BookOpen size={22} /></span><strong>Imparfait et passé composé</strong><span>Distinguer le décor de l’événement.</span></Link>
        <Link className="course-card french" href="/learn?demo=adjective"><span className="course-icon"><PencilLine size={22} /></span><strong>Accord de l’adjectif</strong><span>Repérer le genre et le nombre.</span></Link>
      </div>
    </section>
  </main>;
}
