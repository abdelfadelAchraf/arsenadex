export type TutorPose = 'welcome' | 'analyzing' | 'explaining' | 'drawing' | 'listening' | 'success';

export function TutorMascot({ pose, className = '' }: { pose: TutorPose; className?: string }) {
  return <span aria-hidden="true" className={`tutor-mascot ${className}`} data-pose={pose}>
    <span key={pose} className="tutor-mascot-sprite" />
  </span>;
}
