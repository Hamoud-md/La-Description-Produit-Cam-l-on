/**
 * Entry point of the data layer: official raw JSON (unknown) → validated → ProductModel.
 * Pure and deterministic: same input and enrichment always give the same model.
 */
import { ANNOTATION_FILES, EMPTY_ENRICHMENT, type Enrichment } from '../annotations/schema';
import type { DataIssue, DatasetInfo, ExternalDocument, ProductModel } from '../model/product';
import { jsonPath, official, sourced } from '../model/provenance';
import { compositionPercentTotal, formatCaptureDate } from '../parse/fields';
import { quoteExists } from '../parse/jsonPath';
import type { RawSupermodel } from '../raw/schema';
import { validateRawSupermodel, type Result } from '../raw/validate';
import {
  attachInfographics,
  bodyRangeConflict,
  climateIssue,
  collectBodyRangeClaims,
  collectWeightClaims,
  coverageGapIssue,
  weightConflict,
} from './claims';
import { buildCommercialSnapshot } from './commercial';
import { attachAccessories, attachAnatomy } from './curated';
import {
  extractSizeKeyedTables,
  normalizeAttributes,
  normalizeBenefits,
  normalizeClimate,
  normalizeFeatures,
  normalizeGuarantee,
  textBlock,
} from './content';
import { buildSizing, extractBodyRanges, extractSizeAdvice, sizesUncoveredByGuide } from './sizing';
import { normalizeVariant } from './variants';

export interface DatasetDescriptor {
  readonly id: string;
  readonly file: string;
  readonly sha256: string;
  readonly upstreamRepository: string;
  readonly upstreamCommit: string;
}

const PRACTICE_LEVEL_TYPE = 'niveau de pratique';
const stripTags = (html: string): string => html.replace(/<[^>]*>/g, '').trim();

function manualDocument(dataset: string, raw: RawSupermodel, enrichment: Enrichment): ExternalDocument | null {
  if (!raw.notice) return null;
  const measured = enrichment.mediaManifest?.media.find((media) => media.url === raw.notice);
  return {
    url: raw.notice,
    mediaType: /\.pdf$/i.test(raw.notice) ? 'application/pdf' : null,
    sizeBytes:
      measured?.bytes && enrichment.mediaManifest
        ? sourced(measured.bytes, { kind: 'measurement', file: ANNOTATION_FILES.mediaManifest, measuredAt: enrichment.mediaManifest.generatedAt })
        : null,
    source: official(dataset, '$.notice'),
  };
}

function curatedNoteIssues(dataset: string, input: unknown, raw: RawSupermodel, enrichment: Enrichment): DataIssue[] {
  return enrichment.notes.entries
    .filter((note) => note.supermodelId === raw.supermodelId)
    .map((note): DataIssue => {
      const missing = note.quotes.filter((quote) => !quoteExists(input, quote.path, quote.excerpt));
      if (missing.length > 0) {
        return {
          id: `curated-note-rejected:${note.id}`,
          kind: 'curated-note',
          severity: 'warning',
          topic: note.topic,
          message: `Note éditoriale « ${note.id} » ignorée : ${missing.length} citation(s) introuvable(s) dans le fichier officiel.`,
          claims: [],
        };
      }
      return {
        id: `curated-note:${note.id}`,
        kind: 'curated-note',
        severity: note.severity,
        topic: note.topic,
        message: note.message,
        claims: note.quotes.map((quote) => ({
          value: quote.excerpt,
          normalized: null,
          scope: null,
          context: 'Citation verbatim',
          source: official(dataset, quote.path),
        })),
      };
    });
}

export function normalizeProduct(
  input: unknown,
  descriptor: DatasetDescriptor,
  enrichment: Enrichment = EMPTY_ENRICHMENT,
): Result<ProductModel> {
  const validated = validateRawSupermodel(descriptor.id, input);
  if (!validated.ok) return validated;
  const raw = validated.value;
  const dataset = descriptor.id;
  const capturedAt = raw.freshness?.loaderUpdateDate ?? null;
  const captureDate = formatCaptureDate(capturedAt);

  const { groups: attributes, notApplicable } = normalizeAttributes(dataset, raw);
  const benefits = normalizeBenefits(dataset, raw);
  const features = normalizeFeatures(dataset, raw);
  const sizeKeyedTables = extractSizeKeyedTables(features);
  const bodyRanges = extractBodyRanges(sizeKeyedTables);
  const advice = extractSizeAdvice(features, sizeKeyedTables);

  const skuLabels = raw.models.flatMap((model) =>
    model.skus.map((sku) => ({ label: sku.size, covers: (sku.sizeGroups ?? []).flatMap((g) => g.sizeGroupItems.map((i) => i.label)) })),
  );
  const uncoveredSizes = sizesUncoveredByGuide(skuLabels, bodyRanges);
  const variants = raw.models.map((model, index) => normalizeVariant({ dataset, captureDate, enrichment, uncoveredSizes }, model, index));
  const sizing = buildSizing(variants, bodyRanges, advice);

  const resourceIds = new Set(variants.flatMap((variant) => variant.images.map((image) => image.resourceId)));
  const infographics = attachInfographics(enrichment, resourceIds);
  const weightClaims = collectWeightClaims({ dataset, communicationWeight: raw.communicationWeight, attributes, benefits, tables: sizeKeyedTables, variants });
  const bodyRangeClaims = collectBodyRangeClaims(bodyRanges, infographics);
  const environment = normalizeClimate(dataset, raw);
  const guarantee = normalizeGuarantee(dataset, raw);

  const issues: DataIssue[] = [];
  const push = (issue: DataIssue | null): void => {
    if (issue) issues.push(issue);
  };
  push(weightConflict(weightClaims));
  push(bodyRangeConflict(bodyRangeClaims));
  push(coverageGapIssue(sizing.uncoveredSizes));
  push(climateIssue(dataset, environment));

  const undocumented = variants.flatMap((variant) => variant.sizes.filter((size) => size.recordIntegrity !== 'nominal'));
  if (undocumented.length > 0) {
    issues.push({
      id: 'undocumented-state:sku',
      kind: 'undocumented-state',
      severity: 'warning',
      topic: 'Statut des enregistrements',
      message: `${undocumented.length} SKU portent un statut non documenté (${[...new Set(undocumented.map((s) => s.recordState.value))].join(', ')}). Ils restent visibles à titre informatif mais ne sont jamais proposés à la sélection.`,
      claims: undocumented.map((size) => ({
        value: size.recordState.value,
        normalized: null,
        scope: size.label,
        context: `SKU ${size.skuCode}`,
        source: size.recordState.source,
      })),
    });
  }
  for (const variant of variants.filter((v) => v.availabilityAtCapture === 'unavailable')) {
    issues.push({
      id: `unavailable-at-capture:${variant.modelId}`,
      kind: 'unavailable-at-capture',
      severity: 'info',
      topic: 'Disponibilité',
      message: variant.notices.find((notice) => notice.code === 'UNAVAILABLE_AT_CAPTURE')?.message ?? 'Variante indisponible au relevé.',
      claims: [],
    });
  }
  if (raw.description && raw.designedFor && stripTags(raw.description) === raw.designedFor.trim()) {
    issues.push({
      id: 'redundant-field:description',
      kind: 'redundant-field',
      severity: 'info',
      topic: 'Description',
      message: 'Le champ HTML « description » reprend exactement « designedFor » : il est ignoré (jamais injecté en HTML).',
      claims: [],
    });
  }
  if (raw.careInstructions && raw.maintenanceAdv && raw.careInstructions.map((c) => c.name.trim()).join('\n') === raw.maintenanceAdv.trim()) {
    issues.push({
      id: 'redundant-field:care',
      kind: 'redundant-field',
      severity: 'info',
      topic: 'Entretien',
      message: '« maintenanceAdv » reprend exactement « careInstructions » : une seule des deux sources doit être affichée.',
      claims: [],
    });
  }
  if (guarantee) {
    issues.push({
      id: 'ambiguous-unit:guarantee',
      kind: 'ambiguous-unit',
      severity: 'info',
      topic: 'Garantie',
      message: `Le champ « guarantee » commence par « ${guarantee.leadingNumber ?? '?'} » sans unité explicite : ne pas afficher d'unité qui ne figure pas dans le texte.`,
      claims: [],
    });
  }
  variants.forEach((variant) => {
    const composition = variant.composition;
    if (!composition) return;
    if (composition.parts === null) {
      issues.push({ id: `unparsed-value:composition:${variant.modelId}`, kind: 'unparsed-value', severity: 'info', topic: 'Composition', message: `Composition non structurée conservée telle quelle : « ${composition.raw} ».`, claims: [] });
      return;
    }
    for (const part of composition.parts) {
      const total = compositionPercentTotal(part);
      if (total !== 100) {
        issues.push({ id: `inconsistent-total:composition:${variant.modelId}:${part.part}`, kind: 'inconsistent-total', severity: 'warning', topic: 'Composition', message: `La composition « ${part.part} » totalise ${total} % au lieu de 100 %.`, claims: [] });
      }
    }
  });
  issues.push(...curatedNoteIssues(dataset, input, raw, enrichment));
  const imagesById = new Map(variants.flatMap((variant) => variant.images.map((image) => [image.resourceId, image] as const)));
  const curatedContext = { supermodelId: raw.supermodelId, input, features, images: imagesById, enrichment };
  const anatomy = attachAnatomy(curatedContext);
  const accessories = attachAccessories(curatedContext, dataset);
  issues.push(...anatomy.issues, ...accessories.issues);

  const datasetInfo: DatasetInfo = {
    id: dataset,
    file: descriptor.file,
    sha256: descriptor.sha256,
    upstreamRepository: descriptor.upstreamRepository,
    upstreamCommit: descriptor.upstreamCommit,
    capturedAt,
  };
  const optional = (value: string | undefined, path: string) => (value ? sourced(value, official(dataset, path)) : null);

  const product: ProductModel = {
    id: raw.supermodelId,
    dataset: datasetInfo,
    identity: {
      title: sourced(raw.webLabel, official(dataset, '$.webLabel')),
      brand: optional(raw.brandLabel, '$.brandLabel'),
      brandLogoUrl: optional(raw.brandLogoUrl, '$.brandLogoUrl'),
      nature: optional(raw.natureLabel, '$.natureLabel'),
      family: optional(raw.parentProductNatureLabel, '$.parentProductNatureLabel'),
      natureGroups: [
        ...(raw.productNatureGroupLevel1 ? [sourced(raw.productNatureGroupLevel1.label, official(dataset, '$.productNatureGroupLevel1.label'))] : []),
        ...(raw.productNatureGroupLevel2 ? [sourced(raw.productNatureGroupLevel2.label, official(dataset, '$.productNatureGroupLevel2.label'))] : []),
      ],
    },
    narrative: {
      catchline: textBlock(raw.catchline, official(dataset, '$.catchline')),
      designedFor: textBlock(raw.designedFor, official(dataset, '$.designedFor')),
    },
    audience: {
      practiceLevels: attributes.find((group) => group.type === PRACTICE_LEVEL_TYPE)?.values ?? [],
      genders: (raw.genderSuitabilities ?? []).map((g, i) => sourced(g.name, official(dataset, jsonPath('genderSuitabilities', i, 'name')))),
      sports: (raw.sports ?? []).map((s, i) => sourced(s.sportLabel, official(dataset, jsonPath('sports', i, 'sportLabel')))),
    },
    attributes,
    notApplicableAttributes: notApplicable,
    benefits,
    features,
    sizeKeyedTables,
    variants,
    sizing,
    facts: { weightClaims, bodyRangeClaims },
    care: {
      symbols: (raw.careSymbols ?? []).map((s, i) => sourced(s.careSymbolLabel, official(dataset, jsonPath('careSymbols', i, 'careSymbolLabel')))),
      instructions: (raw.careInstructions ?? []).map((c, i) => sourced(c.name, official(dataset, jsonPath('careInstructions', i, 'name')))),
      maintenance: textBlock(raw.maintenanceAdv, official(dataset, '$.maintenanceAdv')),
      storage: textBlock(raw.storageAdv, official(dataset, '$.storageAdv')),
    },
    trust: {
      labTests: textBlock(raw.labTests, official(dataset, '$.labTests')),
      guarantee,
      usageRestriction: textBlock(raw.usageRestriction, official(dataset, '$.usageRestriction')),
      manual: manualDocument(dataset, raw, enrichment),
    },
    reviews: raw.reviews ? { rating: raw.reviews.notation, count: raw.reviews.count, scaleMax: null, source: official(dataset, '$.reviews') } : null,
    environment,
    infographics,
    anatomy: anatomy.views,
    accessories: accessories.mentions,
    commercial: buildCommercialSnapshot(dataset, raw, captureDate),
    issues,
  };
  return { ok: true, value: product };
}
