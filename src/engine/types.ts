/**
 * Public, serializable contract of the MORPH adaptive engine (Gate 02).
 * Every type here is plain data (no functions, no class instances, no Date), so a config can be
 * computed at build time, sent over the wire, snapshotted in tests and rendered by any framework.
 */
import type { SourceRef } from '../data/model/provenance';

export type ExperienceKind = 'essential' | 'performance';
export type ContentMode = 'beginner' | 'expert' | 'simplified';
export const CONTENT_MODES: readonly ContentMode[] = ['beginner', 'expert', 'simplified'];

/** One explicit, inspectable step of the Essential / Performance decision. */
export interface RuleEvaluation {
  readonly id: string;
  /** Human-readable rule (French), shown in the "why this layout" panel. */
  readonly label: string;
  readonly fired: boolean;
  /** Signed contribution when fired: positive leans Performance, negative leans Essential. */
  readonly weight: number;
  /** Observed value that made the rule fire or not. */
  readonly evidence: string;
}

export interface ExperienceDecision {
  readonly kind: ExperienceKind;
  /** Sum of the fired weights. Performance when strictly above `threshold`. */
  readonly score: number;
  readonly threshold: number;
  readonly rules: readonly RuleEvaluation[];
  /** True when the caller forced the experience (e.g. a museum curator); rules are still reported. */
  readonly overridden: boolean;
}

export type SectionId =
  | 'hero'
  | 'variant-picker'
  | 'fit-finder'
  | 'size-finder'
  | 'benefits'
  | 'key-figures'
  | 'anatomy'
  | 'spec-explorer'
  | 'materials'
  | 'durability'
  | 'care'
  | 'geometry'
  | 'accessories'
  | 'repair'
  | 'guided-questions'
  | 'reviews'
  | 'environment'
  | 'transparency';

export type SectionEmphasis = 'primary' | 'secondary' | 'reference';

/**
 * Progressive disclosure: whether a section starts open or collapsed, and whether the reader can
 * fold it. Primary sections are always shown; the rest are revealed on demand outside Expert mode.
 */
export type SectionDisclosure = 'always' | 'open' | 'collapsed';

export interface SectionPlan {
  readonly id: SectionId;
  readonly emphasis: SectionEmphasis;
  readonly disclosure: SectionDisclosure;
  /** Why the section is shown (data signal), in French. */
  readonly reason: string;
}

/** A section the data cannot support: kept so the UI and the jury can see what was left out and why. */
export interface OmittedSection {
  readonly id: SectionId;
  readonly reason: string;
}

export type InteractionId =
  | 'variant-picker'
  | 'covered-label-lookup'
  | 'body-height-lookup'
  | 'anatomy-explorer'
  | 'spec-explorer'
  | 'geometry-table'
  | 'guided-questions'
  | 'audio-summary'
  | 'reading-controls';

export interface InteractionPlan {
  readonly id: InteractionId;
  readonly available: boolean;
  readonly reason: string;
}

export interface ThemePlan {
  readonly surface: 'light' | 'dark';
  /** Accent colour taken from the data (variant colour), or null when the data has none. */
  readonly accent: { readonly hex: string; readonly source: SourceRef } | null;
  /** Ink to use on top of the accent, from its relative luminance (WCAG). */
  readonly onAccent: 'dark' | 'light';
  readonly typography: 'editorial-serif' | 'technical-grotesk';
}

export interface ExperienceConfig {
  readonly schemaVersion: 2;
  readonly productId: string;
  readonly kind: ExperienceKind;
  readonly mode: ContentMode;
  readonly decision: ExperienceDecision;
  readonly theme: ThemePlan;
  readonly layout: {
    readonly template: 'editorial-split' | 'cinematic-scroll';
    readonly sections: readonly SectionPlan[];
    readonly omitted: readonly OmittedSection[];
  };
  readonly interactions: readonly InteractionPlan[];
  readonly motion: 'calm' | 'cinematic';
  readonly density: 'airy' | 'dense';
}

export interface ResolveOptions {
  readonly mode?: ContentMode;
  /** Force an experience; the decision is still computed and reported as overridden. */
  readonly kind?: ExperienceKind;
}

/** Where a sentence shown to the user comes from. */
export type StatementOrigin =
  /** Verbatim official text. */
  | 'official'
  /** Deterministically computed from official values (comparison, lookup, count). */
  | 'derived'
  /** MORPH's own wording: general definitions or explanations, never product facts. */
  | 'editorial';

export interface Statement {
  readonly text: string;
  readonly origin: StatementOrigin;
  readonly sources: readonly SourceRef[];
}

export type AnswerStatus = 'answered' | 'partial' | 'unavailable';

export interface GuidedAnswer {
  readonly id: string;
  readonly question: string;
  readonly status: AnswerStatus;
  readonly statements: readonly Statement[];
}

export interface GlossaryEntry {
  readonly term: string;
  readonly definition: string;
  /** Always "editorial": definitions are general knowledge written by MORPH, not Decathlon data. */
  readonly origin: 'editorial';
  /** Official passages where the term appears. */
  readonly foundIn: readonly SourceRef[];
}

export interface KeyFigure {
  readonly label: string;
  readonly value: string;
  /** "conflict" when official sources disagree: the UI must open the disclosure, not pick a value. */
  readonly status: 'verified' | 'conflict';
  readonly sources: readonly SourceRef[];
}

export interface ProductContent {
  readonly mode: ContentMode;
  readonly headline: Statement;
  readonly summary: readonly Statement[];
  readonly keyFigures: readonly KeyFigure[];
  readonly glossary: readonly GlossaryEntry[];
  readonly questions: readonly GuidedAnswer[];
  /** Plain-text script for the audio summary, built only from the statements above. */
  readonly audioScript: readonly string[];
}
