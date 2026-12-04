/**
 * MORPH Guide — a discreet assistant that answers a question by showing it on the page.
 *
 * Local mode (default, always available): the deterministic engine (src/engine/guide.ts) reads the
 * question, answers with verified statements and runs the matching action — select a component on
 * the bike, run the size tool, choose a colour, open a verified detail — then highlights it. The
 * interface says plainly that this is rule-based, not generative AI.
 *
 * Server AI (optional): when the build points to an endpoint and the server confirms it, a model
 * writes a short answer from the quoted official excerpts only. It is labelled as AI, the cited
 * excerpts are shown verbatim, and the local answer and navigation stay underneath.
 */
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  answerGuideQuestion,
  guideSuggestions,
  type GuideAction,
  type GuideAnswer,
  type GuideRemoteReply,
  type ProductContent,
  type ProductModel,
} from '../../client';
import type { ExperienceConfig } from '../../client';
import { askRemoteGuide, probeRemoteGuide, remoteGuideConfigured } from '../core/guideRemote';
import { useMorph } from '../core/MorphContext';
import { sectionTitle } from './sectionTitles';
import { StatementView } from './StatementView';

interface GuideProps {
  readonly product: ProductModel;
  readonly content: ProductContent;
  readonly config: ExperienceConfig;
  readonly onAction: (action: GuideAction) => void;
}

interface Entry {
  readonly id: number;
  readonly question: string;
  readonly answer: GuideAnswer;
  readonly remote?: { readonly state: 'pending' | 'failed' } | { readonly state: 'done'; readonly reply: GuideRemoteReply };
}

export function Guide({ product, content, config, onAction }: GuideProps) {
  const { t } = useMorph();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<readonly Entry[]>([]);
  const [draft, setDraft] = useState('');
  const [remote, setRemote] = useState(false);
  const [unread, setUnread] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const next = useRef(1);
  const suggestions = guideSuggestions({ product, content, config });
  const faq = content.questions.filter((q) => q.status !== 'unavailable' && !suggestions.some((s) => s.question === q.question));

  // The server AI is used only if the build configures it and the server confirms it.
  useEffect(() => {
    if (!open || !remoteGuideConfigured()) return;
    let live = true;
    void probeRemoteGuide().then((ok) => live && setRemote(ok));
    return () => {
      live = false;
    };
  }, [open]);

  useEffect(() => {
    if (open) input.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    const list = log.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [entries]);

  function close() {
    setOpen(false);
    launcher.current?.focus({ preventScroll: true });
  }

  function run(action: GuideAction | undefined) {
    if (!action) return;
    onAction(action);
    // On a small screen the panel would hide the answer on the page: fold it away.
    if (window.matchMedia?.('(max-width: 760px)').matches) {
      setOpen(false);
      setUnread(true);
    }
  }

  function ask(question: string) {
    const text = question.trim();
    if (!text) return;
    const answer = answerGuideQuestion({ product, content, config }, text);
    const entryId = next.current++;
    setEntries((list) => [...list.slice(-11), { id: entryId, question: text, answer, ...(remote ? { remote: { state: 'pending' as const } } : {}) }]);
    setDraft('');
    run(answer.actions[0]);
    if (!remote) return;
    void askRemoteGuide(product.dataset.id, config.mode, text).then((reply) => {
      setEntries((list) => list.map((e) => (e.id === entryId ? { ...e, remote: reply ? { state: 'done', reply } : { state: 'failed' } } : e)));
      // The server may find a way to show an answer the local rules did not understand.
      if (reply?.status === 'answered' && reply.action && answer.actions.length === 0) run(reply.action);
    });
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    ask(draft);
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      close();
    }
  }

  function actionLabel(action: GuideAction): string {
    switch (action.kind) {
      case 'hotspot':
        return t.guideActionHotspot(product.anatomy[0]?.hotspots.find((h) => h.id === action.hotspotId)?.label ?? '');
      case 'body-height':
        return t.guideActionHeight;
      case 'shoe-size':
        return t.guideActionShoe;
      case 'variant':
        return t.guideActionVariant(product.variants.find((v) => v.modelId === action.modelId)?.color?.value.label ?? '');
      case 'benefit':
        return t.guideActionBenefit;
      case 'section':
        return t.guideActionSection(sectionTitle(action.section, t));
    }
  }

  const faqList =
    faq.length > 0 ? (
      <details className="guide-faq">
        <summary>{t.guideMoreQuestions}</summary>
        <ul className="guide-chips">
          {faq.map((q) => (
            <li key={q.id}>
              <button type="button" className="chip" onClick={() => ask(q.question)}>
                {q.question}
              </button>
            </li>
          ))}
        </ul>
      </details>
    ) : null;

  const chips = (
    <ul className="guide-chips">
      {suggestions.map((s) => (
        <li key={s.question}>
          <button type="button" className="chip" onClick={() => ask(s.question)}>
            {s.label}
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className={`guide ${open ? 'is-open' : ''}`} onKeyDown={onKeyDown}>
      <button
        ref={launcher}
        type="button"
        className={`guide-launcher ${unread ? 'has-unread' : ''}`}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={() => {
          setUnread(false);
          if (open) close();
          else setOpen(true);
        }}
        data-testid="guide-launcher"
      >
        <span className="guide-mark" aria-hidden="true" />
        <span className="guide-launcher-text">{t.guideName}</span>
        <span className="visually-hidden">{open ? ` — ${t.guideClose}` : ''}</span>
      </button>

      <section
        id={`${id}-panel`}
        className="guide-panel"
        hidden={!open}
        aria-labelledby={`${id}-title`}
        data-testid="guide"
        data-guide-mode={remote ? 'remote' : 'local'}
      >
        <header className="guide-head">
          <h2 id={`${id}-title`} className="guide-title">
            <span className="guide-mark" aria-hidden="true" />
            {t.guideName}
          </h2>
          <span className={`guide-mode guide-mode--${remote ? 'remote' : 'local'}`} data-testid="guide-mode">
            {remote ? t.guideModeRemote : t.guideModeLocal}
          </span>
          <button type="button" className="guide-close" onClick={close} aria-label={t.guideClose}>
            <span aria-hidden="true">×</span>
          </button>
        </header>
        <p className="guide-mode-note">{remote ? t.guideModeRemoteNote : t.guideModeLocalNote}</p>

        <ol className="guide-log" ref={log} aria-live="polite" data-testid="guide-log">
          {entries.length === 0 ? <li className="guide-intro">{t.guideIntro}</li> : null}
          {entries.map((entry) => (
            <li key={entry.id} className="guide-entry" data-intent={entry.answer.intent}>
              <p className="guide-q">
                <span className="visually-hidden">{t.guideYou} : </span>
                {entry.question}
              </p>
              <div className={`guide-a guide-a--${entry.answer.status}`}>
                {entry.answer.understood ? (
                  <p className="guide-understood">
                    {t.guideUnderstood} · {entry.answer.understood}
                  </p>
                ) : null}
                {entry.answer.statements.slice(0, 3).map((statement, index) => (
                  <StatementView key={index} statement={statement} />
                ))}
                {entry.answer.actions.length > 0 ? (
                  <p className="guide-actions">
                    {entry.answer.actions.map((action, index) => (
                      <button key={index} type="button" className="guide-action" onClick={() => run(action)}>
                        {actionLabel(action)} <span aria-hidden="true">→</span>
                      </button>
                    ))}
                  </p>
                ) : null}
                {entry.remote?.state === 'pending' ? <p className="guide-ai-note">{t.guideAiPending}</p> : null}
                {entry.remote?.state === 'failed' ? <p className="guide-ai-note">{t.guideAiFailed}</p> : null}
                {entry.remote?.state === 'done' && entry.remote.reply.status === 'answered' ? (
                  <div className="guide-ai" data-testid="guide-ai">
                    <p className="guide-ai-label">{t.guideAiAnswer}</p>
                    <p className="guide-ai-text">{entry.remote.reply.answer}</p>
                    <details className="guide-ai-facts">
                      <summary>
                        {t.guideAiFacts} ({entry.remote.reply.facts.length})
                      </summary>
                      {entry.remote.reply.facts.map((statement, index) => (
                        <StatementView key={index} statement={statement} />
                      ))}
                    </details>
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ol>

        {entries.length === 0 ? (
          <div className="guide-suggest">
            <p className="guide-suggest-label">{t.guideSuggestions}</p>
            {chips}
            {faqList}
          </div>
        ) : (
          // Once the conversation has started, the suggestions fold away to leave room for answers.
          <details className="guide-suggest guide-suggest--folded">
            <summary className="guide-suggest-label">{t.guideSuggestions}</summary>
            {chips}
            {faqList}
          </details>
        )}

        <form className="guide-form" onSubmit={onSubmit} role="search">
          <label className="visually-hidden" htmlFor={`${id}-input`}>
            {t.guideQuestionLabel}
          </label>
          <input
            ref={input}
            id={`${id}-input`}
            type="text"
            value={draft}
            maxLength={300}
            autoComplete="off"
            placeholder={t.guidePlaceholder}
            onChange={(event) => setDraft(event.target.value)}
            data-testid="guide-input"
          />
          <button type="submit" className="guide-send" disabled={draft.trim() === ''}>
            {t.guideAsk}
          </button>
        </form>
      </section>
    </div>
  );
}
