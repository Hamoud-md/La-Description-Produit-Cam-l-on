/**
 * Entry point of the adaptive engine: ProductModel → ExperienceConfig.
 * Pure, deterministic and framework-independent; the result is plain serializable data.
 */
import { detectCapabilities } from '../data/capabilities';
import type { ProductModel } from '../data/model/product';
import { composeInteractions, composeSections, composeTheme } from './compose';
import { decideExperience } from './decide';
import type { ExperienceConfig, ResolveOptions } from './types';

export function resolveExperience(product: ProductModel, options: ResolveOptions = {}): ExperienceConfig {
  const mode = options.mode ?? 'beginner';
  const caps = detectCapabilities(product);
  const decision = decideExperience(caps, options.kind);
  const kind = decision.kind;
  const { sections, omitted } = composeSections(kind, mode, product, caps);
  return {
    schemaVersion: 2,
    productId: product.id,
    kind,
    mode,
    decision,
    theme: composeTheme(kind, product),
    layout: { template: kind === 'essential' ? 'editorial-split' : 'cinematic-scroll', sections, omitted },
    interactions: composeInteractions(product, caps, mode),
    motion: kind === 'essential' ? 'calm' : 'cinematic',
    density: kind === 'performance' && mode === 'expert' ? 'dense' : 'airy',
  };
}
