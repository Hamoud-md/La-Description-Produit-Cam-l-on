/**
 * Variants (colour models), sizes (SKUs) and images.
 *
 * Decision 2: a variant unavailable at capture is kept, flagged non-selectable, and carries an
 *   accessible French explanation.
 * Decision 7: any SKU `state` other than the nominal "ACTIVE" is undocumented. Such records are
 *   kept for display but never presented as selectable variants or sizes.
 */
import type { Enrichment } from '../annotations/schema';
import type {
  AvailabilityAtCapture,
  ColorInfo,
  ImageRole,
  Notice,
  ProductImage,
  Quantity,
  RecordIntegrity,
  SizeOption,
  Variant,
} from '../model/product';
import { jsonPath, official, sourced, type SourceRef, type Sourced } from '../model/provenance';
import type { RawModel, RawSku } from '../raw/schema';
import { normalizeComposition } from './content';

/** The only SKU state whose meaning is assumed (records in normal use). */
export const NOMINAL_SKU_STATES: ReadonlySet<string> = new Set(['ACTIVE']);

export interface VariantContext {
  readonly dataset: string;
  /** French date of capture (dd/mm/yyyy) or null. */
  readonly captureDate: string | null;
  readonly enrichment: Enrichment;
  /** Sizes sold but absent from the body-size guide. */
  readonly uncoveredSizes: ReadonlySet<string>;
}

const atCapture = (date: string | null): string => (date ? `à la date du relevé (${date})` : 'à la date du relevé (date inconnue)');

export function isListedAvailable(sku: RawSku): boolean {
  return sku.availability === true && sku.isSkuAvailable !== false && sku.outOfStock !== true;
}

function skuWeight(dataset: string, sku: RawSku, path: string): Sourced<Quantity> | null {
  if (!sku.weight) return null;
  return sourced({ value: sku.weight.value, unit: sku.weight.unitText.toLowerCase() }, official(dataset, `${path}.weight`));
}

function normalizeSize(context: VariantContext, sku: RawSku, path: string, variantUnavailable: boolean): SizeOption {
  const { dataset, captureDate } = context;
  const stateSource = official(dataset, `${path}.state`);
  const recordIntegrity: RecordIntegrity = NOMINAL_SKU_STATES.has(sku.state) ? 'nominal' : 'undocumented-state';
  const listed = isListedAvailable(sku);
  const notices: Notice[] = [];
  if (recordIntegrity === 'undocumented-state') {
    notices.push({
      code: 'UNDOCUMENTED_RECORD_STATE',
      message: `Taille ${sku.size} : statut technique non documenté (« ${sku.state} ») dans le fichier officiel. Par prudence, elle n'est pas proposée à la sélection.`,
      sources: [stateSource],
    });
  }
  if (!listed) {
    notices.push({
      code: 'UNAVAILABLE_AT_CAPTURE',
      message: `Taille ${sku.size} indisponible ${atCapture(captureDate)}.`,
      sources: [official(dataset, `${path}.availability`)],
    });
  }
  if (context.uncoveredSizes.has(sku.size)) {
    notices.push({
      code: 'SIZE_NOT_COVERED_BY_GUIDE',
      message: `La taille ${sku.size} est référencée, mais aucun guide des tailles officiel ne la décrit : aucune correspondance de taille ne peut être indiquée.`,
      sources: [official(dataset, `${path}.size`)],
    });
  }
  const groups = sku.sizeGroups ?? [];
  return {
    skuCode: sku.skuCode,
    label: sku.size,
    gridId: sku.sizeGridId,
    sortOrder: Number(sku.sizeValueSortOrder),
    groupLabel: groups[0]?.label ?? null,
    covers: groups.flatMap((group) => group.sizeGroupItems.map((item) => item.label)),
    weight: skuWeight(dataset, sku, path),
    recordState: sourced(sku.state, stateSource),
    recordIntegrity,
    listedAvailableAtCapture: listed,
    selectable: recordIntegrity === 'nominal' && listed && !variantUnavailable,
    notices,
  };
}

const RESOURCE_ID = /\/(p\d+)\//;

function measuredSize(enrichment: Enrichment, url: string): { width: number; height: number } | null {
  const entry = enrichment.mediaManifest?.media.find((media) => media.url === url);
  return entry?.size ? { width: entry.size.width, height: entry.size.height } : null;
}

function normalizeImages(context: VariantContext, model: RawModel, modelIndex: number): ProductImage[] {
  const images = model.medias.images.product;
  const roles = context.enrichment.imageRoles;
  return images.map((image, position) => {
    const resourceId = RESOURCE_ID.exec(image.url)?.[1] ?? image.media.resource;
    const annotation = roles.entries.find((entry) => entry.resourceId === resourceId);
    const role: ImageRole = annotation?.role ?? 'unclassified';
    return {
      resourceId,
      url: image.url,
      resourceBase: image.media.resource,
      fileName: `${image.media.name}.${image.media.extension}`,
      position,
      role,
      alt: annotation?.alt ?? `${model.webLabel.replace(/\s+/g, ' ').trim()} — image ${position + 1} sur ${images.length}`,
      altOrigin: annotation ? 'annotation' : 'generated',
      relatedFeatureTitles: annotation?.relatedFeatureTitles ?? [],
      intrinsicSize: measuredSize(context.enrichment, image.url),
      source: official(context.dataset, jsonPath('models', modelIndex, 'medias', 'images', 'product', position)),
    };
  });
}

function colorInfo(dataset: string, model: RawModel, modelIndex: number): Sourced<ColorInfo> | null {
  const color = model.colors[0];
  if (!color) return null;
  const generic = model.genericColors?.[0];
  return sourced(
    {
      label: color.colorLabel,
      hex: color.colorHexa,
      genericLabel: generic?.colorLabel ?? null,
      genericHex: generic?.colorHexa ?? null,
    },
    official(dataset, jsonPath('models', modelIndex, 'colors', 0)),
  );
}

export function normalizeVariant(context: VariantContext, model: RawModel, modelIndex: number): Variant {
  const { dataset, captureDate } = context;
  const modelPath = jsonPath('models', modelIndex);
  const listedCount = model.skus.filter(isListedAvailable).length;
  const availabilityAtCapture: AvailabilityAtCapture =
    model.isModelAvailable === false || listedCount === 0 ? 'unavailable' : listedCount < model.skus.length ? 'partial' : 'available';
  const unavailable = availabilityAtCapture === 'unavailable';
  const sizes = model.skus.map((sku, skuIndex) => normalizeSize(context, sku, `${modelPath}.skus[${skuIndex}]`, unavailable));
  const recordIntegrity: RecordIntegrity = sizes.some((size) => size.recordIntegrity !== 'nominal') ? 'undocumented-state' : 'nominal';
  const color = colorInfo(dataset, model, modelIndex);
  const colorLabel = color?.value.label ?? model.webLabel;

  const notices: Notice[] = [];
  if (unavailable) {
    const sources: SourceRef[] = [official(dataset, `${modelPath}.isModelAvailable`), official(dataset, `${modelPath}.skus`)];
    notices.push({
      code: 'UNAVAILABLE_AT_CAPTURE',
      message: `Coloris ${colorLabel} indisponible ${atCapture(captureDate)}. Il est présenté à titre informatif et ne peut pas être sélectionné.`,
      sources,
    });
  } else if (availabilityAtCapture === 'partial') {
    const missing = sizes.filter((size) => !size.listedAvailableAtCapture).map((size) => size.label);
    notices.push({
      code: 'PARTIALLY_AVAILABLE_AT_CAPTURE',
      message: `Coloris ${colorLabel} : taille(s) ${missing.join(', ')} indisponible(s) ${atCapture(captureDate)}.`,
      sources: [official(dataset, `${modelPath}.skus`)],
    });
  }
  if (recordIntegrity === 'undocumented-state') {
    const states = [...new Set(sizes.filter((size) => size.recordIntegrity !== 'nominal').map((size) => size.recordState.value))];
    notices.push({
      code: 'UNDOCUMENTED_RECORD_STATE',
      message: `Coloris ${colorLabel} : les données portent un statut technique non documenté (${states.map((state) => `« ${state} »`).join(", ")}) dans le fichier officiel. Par prudence, ce coloris est affiché à titre informatif et n'est pas proposé à la sélection.`,
      sources: sizes.filter((size) => size.recordIntegrity !== 'nominal').map((size) => size.recordState.source),
    });
  }

  return {
    modelId: model.modelId,
    varianceCode: model.varianceCode,
    label: sourced(model.webLabel, official(dataset, `${modelPath}.webLabel`)),
    color,
    composition: normalizeComposition(dataset, model.composition, modelIndex),
    images: normalizeImages(context, model, modelIndex),
    sizes,
    recordIntegrity,
    availabilityAtCapture,
    selectable: recordIntegrity === 'nominal' && !unavailable,
    notices,
  };
}

