'use client';

import { ArrowLeft, ArrowRight, BookOpen, Check, Clock3, Code2, Languages, Plus, Sigma, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Example } from '@/domain/examples';
import type { LiveSubject, TutorLevel } from '@/domain/subjects';
import { BoardIQLogo } from './boardiq-logo';
import { TutorMascot } from './tutor-mascot';
import { createStudio, deleteStudio, listStudios, studioLevels, studioSubjects, type StudioSession } from './studio-storage';
import { StudioBoard } from './studio-board';

const subjectIcons = { french: Languages, math: Sigma, coding: Code2 };
const steps = ['Prénom', 'Matière', 'Niveau'] as const;

export function StudioEntry({ initialSubject, initialDemo }: { initialSubject: LiveSubject; initialDemo: Example | null }) {
  const [sessions, setSessions] = useState<StudioSession[]>([]);
  const [session, setSession] = useState<StudioSession | null>(null);
  const [step, setStep] = useState(0);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [subject, setSubject] = useState(initialSubject);
  const [level, setLevel] = useState<TutorLevel>('beginner');
  const [goal, setGoal] = useState('');
  const [restore, setRestore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [libraryNotice, setLibraryNotice] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const records = await listStudios();
        if (!active) return;
        setSessions(records);
        const sessionId = new URL(window.location.href).searchParams.get('session');
        setSession(records.find(item => item.id === sessionId) ?? null);
        if (sessionId && !records.some(item => item.id === sessionId)) {
          setNotice('Cette session n’est pas disponible dans ce navigateur.');
        }
      } catch {
        if (active) setNotice('Le navigateur ne permet pas de lire les sessions enregistrées.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    window.addEventListener('popstate', load);
    return () => { active = false; window.removeEventListener('popstate', load); };
  }, []);

  function open(record: StudioSession) {
    window.history.pushState(null, '', `/learn?session=${record.id}`);
    setSession(record);
    setNotice('');
  }

  async function returnToSessions() {
    window.history.pushState(null, '', '/learn');
    setSession(null);
    setStep(0);
    setDraftId(null);
    setGoal('');
    setRestore(false);
    try { setSessions(await listStudios()); }
    catch { setNotice('Impossible de relire les sessions enregistrées.'); }
  }

  async function removeSession(record: StudioSession) {
    if (deleting) return;
    setDeleting(record.id);
    setLibraryNotice('');
    try {
      await deleteStudio(record.id);
      setSessions(items => items.filter(item => item.id !== record.id));
      setConfirmDelete(null);
      setLibraryNotice('Session supprimée.');
    } catch {
      setLibraryNotice('Impossible de supprimer cette session. Réessayez.');
    } finally {
      setDeleting(null);
    }
  }

  async function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || creating) return;
    if (step < 2) {
      if (step === 0 && !draftId) setDraftId(crypto.randomUUID());
      setStep(step + 1);
      return;
    }
    if (!draftId) return;
    setCreating(true);
    setNotice('');
    try {
      const record = await createStudio(draftId, { name: name.trim(), subject, level, goal: goal.trim() }, subject === initialSubject ? initialDemo : null, restore);
      setSessions(items => [record, ...items]);
      open(record);
    } catch {
      setNotice('Impossible de créer la session. Vérifiez que le stockage du navigateur est autorisé.');
    } finally { setCreating(false); }
  }

  if (session) return <StudioBoard key={session.id} initial={session} onExit={() => void returnToSessions()} />;

  return <main className="studio-entry">
    <header className="studio-entry-header">
      <a className="studio-brand" href="/learn" aria-label="BoardIQ, accueil"><BoardIQLogo /></a>
      <span className="studio-entry-local"><Clock3 size={15} />Sessions sur cet appareil</span>
    </header>
    <div className="studio-entry-layout">
      <section className="studio-wizard">
        <ol className="studio-progress" aria-label="Création de la session">
          {steps.map((label, index) => <li key={label} aria-current={index === step ? 'step' : undefined}>
            <span>{index < step ? <Check size={14} /> : index + 1}</span>{label}
          </li>)}
        </ol>
        {loading ? <p role="status">Chargement de votre espace…</p> : <form onSubmit={advance}>
          {step === 0 && <>
            <h1>Bienvenue dans votre atelier.</h1>
            <p>Posez vos questions à l’oral ou à l’écrit et suivez l’explication du tuteur sur le tableau.</p>
            <label htmlFor="studio-name">Votre prénom</label>
            <input id="studio-name" autoComplete="given-name" required maxLength={48} placeholder="Ex. Nadia"
              value={name} onChange={event => setName(event.target.value)} />
          </>}
          {step === 1 && <>
            <h1>Qu’apprenons-nous, {name.trim()} ?</h1>
            <fieldset className="studio-options"><legend className="visually-hidden">Votre matière</legend>
              {(Object.keys(studioSubjects) as LiveSubject[]).map(value => {
                const Icon = subjectIcons[value];
                return <label key={value}>
                  <input type="radio" name="studio-subject" checked={subject === value} onChange={() => setSubject(value)} />
                  <Icon size={22} aria-hidden="true" />
                  <span><strong>{studioSubjects[value].label}</strong><small>{studioSubjects[value].description}</small></span>
                </label>;
              })}
            </fieldset>
          </>}
          {step === 2 && <>
            <h1>Apprenez à votre rythme.</h1>
            <fieldset className="studio-options"><legend className="visually-hidden">Votre niveau</legend>
              {(Object.keys(studioLevels) as TutorLevel[]).map(value => <label key={value}>
                <input type="radio" name="studio-level" checked={level === value} onChange={() => setLevel(value)} />
                <span><strong>{studioLevels[value].label}</strong><small>{studioLevels[value].description}</small></span>
              </label>)}
            </fieldset>
            <label htmlFor="studio-goal">Votre objectif <small>Facultatif</small></label>
            <textarea id="studio-goal" rows={2} maxLength={500} value={goal} onChange={event => setGoal(event.target.value)}
              placeholder={studioSubjects[subject].example} />
            <label className="studio-import-legacy"><input type="checkbox" checked={restore} onChange={event => setRestore(event.target.checked)} />Reprendre un ancien tableau de cette matière, s’il existe</label>
          </>}
          <div className="studio-wizard-actions">
            {step > 0 && <button type="button" className="studio-icon" aria-label="Étape précédente" disabled={creating} onClick={() => setStep(step - 1)}><ArrowLeft size={19} /></button>}
            <button type="submit" className="studio-primary" disabled={!name.trim() || creating}>
              {creating ? 'Création…' : step === 2 ? 'Ouvrir mon tableau' : step === 0 ? 'Créer ma session' : 'Continuer'}
              <ArrowRight size={19} />
            </button>
          </div>
        </form>}
        {notice && <p role="status" className="studio-notice">{notice}</p>}
      </section>
      <aside className="studio-entry-aside">
        <div className="studio-preview" aria-label="Aperçu du tableau">
          <TutorMascot pose="explaining" />
          <div className="studio-preview-note"><PencilDiagram /><strong>Voir. Comprendre. Résoudre.</strong><span>Suivez le trait pendant que le tuteur explique.</span></div>
        </div>
        <section className="studio-library" aria-labelledby="studio-library-title">
          <h2 id="studio-library-title"><BookOpen size={18} /> Mes sessions</h2>
          {!sessions.length && <p>Vos sessions apparaîtront ici pour reprendre une explication.</p>}
          {sessions.map(record => <div key={record.id} className="studio-library-item">
            <div className="studio-library-row">
              <button type="button" className="studio-saved" disabled={deleting === record.id} onClick={() => open(record)}>
                <span><strong>{studioSubjects[record.subject].label} · {record.name}</strong><small>{record.goal || studioLevels[record.level].label}</small></span>
                <ArrowRight size={16} />
              </button>
              <button type="button" className="studio-icon studio-delete-toggle" disabled={Boolean(deleting)}
                aria-label={`Supprimer la session de ${record.name} en ${studioSubjects[record.subject].label}`}
                aria-expanded={confirmDelete === record.id}
                onClick={() => setConfirmDelete(confirmDelete === record.id ? null : record.id)}><Trash2 size={17} /></button>
            </div>
            {confirmDelete === record.id && <div className="studio-delete-confirm">
              <p>Supprimer le tableau, les notes et l’historique de cette session de cet appareil ?</p>
              <div>
                <button className="studio-quiet" disabled={Boolean(deleting)} onClick={() => setConfirmDelete(null)}>Annuler</button>
                <button className="studio-stop" disabled={Boolean(deleting)} onClick={() => void removeSession(record)}>{deleting ? 'Suppression…' : 'Supprimer'}</button>
              </div>
            </div>}
          </div>)}
          {libraryNotice && <p className="studio-library-notice" role="status">{libraryNotice}</p>}
        </section>
      </aside>
    </div>
  </main>;
}

function PencilDiagram() {
  return <div className="studio-preview-diagram" aria-hidden="true"><span>Question</span><ArrowRight size={19} /><span><Plus size={14} /> Déclic</span></div>;
}
