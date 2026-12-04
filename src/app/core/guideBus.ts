/**
 * How the MORPH Guide drives the page. The experience publishes one command at a time (with a
 * nonce, so the same request can be repeated); each tool listens for the kinds it can execute —
 * the studio selects a component, the size finder runs a height, the fit finder a shoe size.
 * `flash` then shows the reader where the answer is: a short gold pulse on the target.
 */
import { createContext, useContext, useEffect, useRef } from 'react';
import type { GuideAction } from '../../client';
import { prefersReducedMotion } from './motion';

export interface GuideCommand {
  readonly action: GuideAction;
  readonly nonce: number;
}

const GuideCommandContext = createContext<GuideCommand | null>(null);
export const GuideCommandProvider = GuideCommandContext.Provider;

/** Runs `handler` once for every new command (never for a command issued before mounting). */
export function useGuideCommand(handler: (action: GuideAction) => void): void {
  const command = useContext(GuideCommandContext);
  const latest = useRef(handler);
  const seen = useRef(command?.nonce);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (!command || command.nonce === seen.current) return;
    seen.current = command.nonce;
    latest.current(command.action);
  }, [command]);
}

const timers = new WeakMap<Element, number>();

/** Brings an element into view and pulses it for a moment. */
export function flash(element: Element | null | undefined, block: ScrollLogicalPosition = 'center'): void {
  if (!(element instanceof HTMLElement)) return;
  element.scrollIntoView?.({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block });
  element.classList.remove('guide-flash');
  void element.offsetWidth; // restart the animation
  element.classList.add('guide-flash');
  window.clearTimeout(timers.get(element));
  timers.set(
    element,
    window.setTimeout(() => element.classList.remove('guide-flash'), 2400),
  );
}
