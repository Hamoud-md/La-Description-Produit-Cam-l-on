/**
 * The Morph Moment, as data: what changes when the reader moves from one product experience to
 * another. Pure and serializable, computed only from two ExperienceConfigs, so any renderer (the
 * standalone app, the museum) can explain the transformation the same way.
 */
import type { ExperienceConfig, ExperienceKind, InteractionId } from './types';

/** Tools the reader uses to explore the product (reading aids, present everywhere, are left out). */
const EXPLORATION_TOOLS: readonly InteractionId[] = ['variant-picker', 'covered-label-lookup', 'body-height-lookup', 'anatomy-explorer', 'spec-explorer', 'geometry-table'];

export interface ExperienceSnapshot {
  readonly productId: string;
  readonly kind: ExperienceKind;
  readonly template: ExperienceConfig['layout']['template'];
  readonly sectionCount: number;
  readonly openSectionCount: number;
  readonly tools: readonly InteractionId[];
  readonly surface: ExperienceConfig['theme']['surface'];
  readonly motion: ExperienceConfig['motion'];
  readonly density: ExperienceConfig['density'];
}

export interface Transformation {
  readonly from: ExperienceSnapshot;
  readonly to: ExperienceSnapshot;
  /** True when the engine chose a different experience, not only a different product. */
  readonly kindChanged: boolean;
  readonly toolsAdded: readonly InteractionId[];
  readonly toolsRemoved: readonly InteractionId[];
}

export function snapshotExperience(config: ExperienceConfig): ExperienceSnapshot {
  return {
    productId: config.productId,
    kind: config.kind,
    template: config.layout.template,
    sectionCount: config.layout.sections.length,
    openSectionCount: config.layout.sections.filter((s) => s.disclosure !== 'collapsed').length,
    tools: EXPLORATION_TOOLS.filter((id) => config.interactions.some((i) => i.id === id && i.available)),
    surface: config.theme.surface,
    motion: config.motion,
    density: config.density,
  };
}

export function describeTransformation(fromConfig: ExperienceConfig, toConfig: ExperienceConfig): Transformation {
  const from = snapshotExperience(fromConfig);
  const to = snapshotExperience(toConfig);
  return {
    from,
    to,
    kindChanged: from.kind !== to.kind,
    toolsAdded: to.tools.filter((t) => !from.tools.includes(t)),
    toolsRemoved: from.tools.filter((t) => !to.tools.includes(t)),
  };
}
