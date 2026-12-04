/**
 * "Détails techniques": everything that is not needed to choose — specifications, materials, care,
 * geometry, repair, reviews, environment, data transparency, glossary — in one side sheet, as
 * compact accordions in the engine's order. Nothing is dropped from the page, it is one click
 * away. A native modal <dialog>: focus moves in and is trapped, Escape closes, focus returns.
 */
import { useEffect, useRef, type MouseEvent } from 'react';
import type { SectionId, SectionPlan } from '../../client';
import { flash } from '../core/guideBus';
import type { LayoutProps } from '../core/MorphExperience';
import { useMorph } from '../core/MorphContext';
import { Section } from './Section';
import { sectionBody } from './renderSection';
import { sectionTitle } from './sectionTitles';

export interface DetailsRequest {
  /** The topic to open and show; none opens the drawer at the top. */
  readonly section?: SectionId;
  readonly nonce: number;
}

interface DetailsDrawerProps {
  readonly open: boolean;
  readonly request: DetailsRequest | null;
  readonly sections: readonly SectionPlan[];
  readonly layout: LayoutProps;
  readonly onClose: () => void;
}

export function DetailsDrawer({ open, request, sections, layout, onClose }: DetailsDrawerProps) {
  const { t } = useMorph();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      if (typeof element.showModal === 'function') element.showModal();
      else element.setAttribute('open', '');
    } else if (!open && element.open) {
      if (typeof element.close === 'function') element.close();
      else element.removeAttribute('open');
    }
  }, [open]);

  function reveal(id: SectionId) {
    const root = dialog.current;
    const section = root?.querySelector<HTMLElement>(`[data-section="${id}"]`);
    if (!section) return;
    section.querySelector<HTMLButtonElement>('.section-toggle[aria-expanded="false"]')?.click();
    flash(section, 'start');
    section.querySelector<HTMLElement>('.section-toggle')?.focus({ preventScroll: true });
  }

  useEffect(() => {
    if (!open || !request?.section) return;
    const id = request.section;
    const frame = requestAnimationFrame(() => reveal(id));
    return () => cancelAnimationFrame(frame);
  }, [open, request]);

  // A click on the backdrop (outside the sheet) closes it.
  function onClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === dialog.current) dialog.current.close();
  }

  const items = sections.map((plan) => ({ plan, body: sectionBody(plan.id, layout) })).filter(({ body }) => body !== null);

  return (
    <dialog ref={dialog} className="details-drawer" aria-labelledby="details-title" onClose={onClose} onClick={onClick} data-testid="details-drawer">
      <div className="drawer-sheet">
        <header className="drawer-head">
          <h2 id="details-title" className="drawer-title">
            {t.detailsTitle}
          </h2>
          <button type="button" className="drawer-close" onClick={() => dialog.current?.close()} aria-label={t.close}>
            <span aria-hidden="true">×</span>
          </button>
          <p className="drawer-lead">{t.detailsLead}</p>
          <nav className="drawer-topics" aria-label={t.detailsTopics}>
            <ul>
              {items.map(({ plan }) => (
                <li key={plan.id}>
                  <button type="button" className="chip" onClick={() => reveal(plan.id)}>
                    {sectionTitle(plan.id, t)}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </header>
        <div className="drawer-body">
          {items.map(({ plan, body }) => (
            <Section
              key={plan.id}
              id={plan.id}
              title={sectionTitle(plan.id, t)}
              emphasis={plan.emphasis}
              // In the drawer every topic folds; the engine still decides which start open.
              disclosure={plan.disclosure === 'always' ? 'open' : plan.disclosure}
              className="drawer-section"
            >
              {body}
            </Section>
          ))}
        </div>
      </div>
    </dialog>
  );
}

/** The "Comprendre" step on the page: one band, one button, and the topics as shortcuts. */
export function UnderstandBand({ sections, onOpen }: { readonly sections: readonly SectionPlan[]; readonly onOpen: (section?: SectionId) => void }) {
  const { t } = useMorph();
  if (sections.length === 0) return null;
  return (
    <section className="understand" aria-labelledby="understand-title" data-testid="understand">
      <div className="understand-copy">
        <p className="understand-step" aria-hidden="true">
          3
        </p>
        <h2 id="understand-title" className="understand-title">
          {t.understandTitle}
        </h2>
        <p className="understand-lead">{t.understandLead}</p>
      </div>
      <ul className="understand-topics">
        {sections.map((plan) => (
          <li key={plan.id}>
            <button type="button" className="chip" onClick={() => onOpen(plan.id)}>
              {sectionTitle(plan.id, t)}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="button button--gold understand-open" onClick={() => onOpen()} data-testid="open-details">
        {t.detailsTitle} <span aria-hidden="true">→</span>
      </button>
    </section>
  );
}
