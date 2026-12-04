import { useState, type ReactNode } from 'react';
import type { SectionDisclosure, SectionEmphasis, SectionId } from '../../client';

interface SectionProps {
  readonly id: SectionId;
  readonly title: string;
  readonly emphasis: SectionEmphasis;
  /** From the engine: 'always' sections cannot be folded; the others start open or collapsed. */
  readonly disclosure?: SectionDisclosure;
  readonly lead?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
}

/**
 * A layout section; its id, order, emphasis and disclosure come from the engine's ExperienceConfig.
 * A foldable section is an accordion: the heading holds a button (aria-expanded), the body stays
 * mounted when folded so the reader's input inside it is kept.
 */
export function Section({ id, title, emphasis, disclosure = 'always', lead, children, className }: SectionProps) {
  const headingId = `section-${id}`;
  const bodyId = `section-${id}-body`;
  const foldable = disclosure !== 'always';
  const [open, setOpen] = useState(disclosure !== 'collapsed');
  // A new mode brings a new disclosure policy: follow it (adjusting state during render).
  const [policy, setPolicy] = useState(disclosure);
  if (policy !== disclosure) {
    setPolicy(disclosure);
    setOpen(disclosure !== 'collapsed');
  }
  const state = foldable ? (open ? 'open' : 'collapsed') : 'always';

  return (
    <section className={`section section--${id} section--${emphasis} ${className ?? ''}`} aria-labelledby={headingId} data-section={id} data-disclosure={state}>
      <header className="section-header">
        <h2 id={headingId} className="section-title">
          {foldable ? (
            <button type="button" className="section-toggle" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((value) => !value)}>
              <span className="section-toggle-text">{title}</span>
              <span className="section-toggle-icon" aria-hidden="true" />
            </button>
          ) : (
            title
          )}
        </h2>
        {lead ? <p className="section-lead">{lead}</p> : null}
      </header>
      <div id={bodyId} className="section-body" hidden={foldable && !open}>
        {children}
      </div>
    </section>
  );
}
