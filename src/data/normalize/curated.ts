/**
 * Attaches curated anatomy hotspots and accessory mentions to a product.
 * An entry is kept only when its excerpt is found verbatim in the official text; otherwise it is
 * dropped and reported as a `curated-note` issue, so a stale annotation can never invent a claim.
 */
import { ANNOTATION_FILES, type Enrichment } from '../annotations/schema';
import type { AccessoryMention, AnatomyHotspot, AnatomyView, DataIssue, Feature, ProductImage } from '../model/product';
import { sourced } from '../model/provenance';
import { quoteExists } from '../parse/jsonPath';

interface CuratedContext {
  readonly supermodelId: string;
  readonly input: unknown;
  readonly features: readonly Feature[];
  readonly images: ReadonlyMap<string, ProductImage>;
  readonly enrichment: Enrichment;
}

function rejected(id: string, topic: string, reason: string): DataIssue {
  return {
    id: `curated-note-rejected:${id}`,
    kind: 'curated-note',
    severity: 'warning',
    topic,
    message: `Annotation « ${id} » ignorée : ${reason}`,
    claims: [],
  };
}

export function attachAnatomy(context: CuratedContext): { views: AnatomyView[]; issues: DataIssue[] } {
  const issues: DataIssue[] = [];
  const views: AnatomyView[] = [];
  const { method } = context.enrichment.anatomy;
  for (const entry of context.enrichment.anatomy.images) {
    const image = context.images.get(entry.imageResourceId);
    if (!image) continue; // annotation for another product
    const hotspots: AnatomyHotspot[] = [];
    for (const hotspot of entry.hotspots) {
      const feature = context.features.find((candidate) => candidate.title === hotspot.featureTitle);
      if (!feature || !feature.body.text.includes(hotspot.excerpt)) {
        issues.push(rejected(`anatomy:${hotspot.id}`, 'Anatomie du produit', 'extrait introuvable dans le texte officiel.'));
        continue;
      }
      const detailImage = hotspot.detailImageResourceId ? (context.images.get(hotspot.detailImageResourceId) ?? null) : null;
      hotspots.push({
        id: hotspot.id,
        label: hotspot.label,
        x: hotspot.x,
        y: hotspot.y,
        featureTitle: feature.title,
        excerpt: sourced(hotspot.excerpt, feature.body.source),
        detailImage,
        placement: { kind: 'annotation', file: ANNOTATION_FILES.anatomy, entry: hotspot.id, method },
      });
    }
    if (hotspots.length > 0) views.push({ image, hotspots });
  }
  return { views, issues };
}

export function attachAccessories(context: CuratedContext, dataset: string): { mentions: AccessoryMention[]; issues: DataIssue[] } {
  const issues: DataIssue[] = [];
  const mentions: AccessoryMention[] = [];
  for (const entry of context.enrichment.accessories.entries) {
    if (entry.supermodelId !== context.supermodelId) continue;
    if (!quoteExists(context.input, entry.path, entry.excerpt)) {
      issues.push(rejected(`accessory:${entry.id}`, 'Accessoires', 'citation introuvable dans le fichier officiel.'));
      continue;
    }
    if (entry.reference !== null && !entry.excerpt.includes(entry.reference)) {
      issues.push(rejected(`accessory:${entry.id}`, 'Accessoires', 'la référence ne figure pas dans la citation.'));
      continue;
    }
    mentions.push({
      id: entry.id,
      kind: entry.kind,
      label: entry.label,
      reference: entry.reference,
      excerpt: sourced(entry.excerpt, { kind: 'official', dataset, path: entry.path }),
    });
  }
  return { mentions, issues };
}
