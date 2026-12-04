/**
 * Loads the official datasets and the curated enrichment shipped with the repository.
 * Never throws: invalid inputs are returned as explicit errors next to the valid products.
 */
import chaussettes from '../../data/chaussettes.json';
import velo from '../../data/velo.json';
import officialManifest from '../../data/official-manifest.json';
import accessoriesJson from '../../data/annotations/accessories.json';
import anatomyJson from '../../data/annotations/anatomy.json';
import imageRolesJson from '../../data/annotations/image-roles.json';
import infographicsJson from '../../data/annotations/infographics.json';
import mediaManifestJson from '../../data/annotations/media-manifest.json';
import notesJson from '../../data/annotations/notes.json';
import type { z } from 'zod';
import {
  ANNOTATION_FILES,
  EMPTY_ENRICHMENT,
  accessoriesFileSchema,
  anatomyFileSchema,
  imageRolesFileSchema,
  infographicsFileSchema,
  mediaManifestSchema,
  notesFileSchema,
  type Enrichment,
} from './annotations/schema';
import type { ProductModel } from './model/product';
import { normalizeProduct, type DatasetDescriptor } from './normalize/normalizeProduct';
import { zodErrors, type DataError } from './raw/validate';

const RAW_BY_ID: Readonly<Record<string, unknown>> = { chaussettes, velo };

export interface LoadResult {
  readonly products: readonly ProductModel[];
  readonly errors: readonly DataError[];
}

export function datasetDescriptors(): DatasetDescriptor[] {
  return officialManifest.datasets.map((entry) => ({
    id: entry.id,
    file: entry.file,
    sha256: entry.sha256,
    upstreamRepository: officialManifest.upstream.repository,
    upstreamCommit: officialManifest.upstream.commit,
  }));
}

/** Validates each annotation file independently; an invalid file is reported and ignored. */
export function loadEnrichment(): { enrichment: Enrichment; errors: DataError[] } {
  const errors: DataError[] = [];
  function parse<S extends z.ZodType>(file: string, schema: S, input: unknown): z.infer<S> | null {
    const result = schema.safeParse(input);
    if (result.success) return result.data;
    errors.push(...zodErrors(file, result.error));
    return null;
  }
  const enrichment: Enrichment = {
    infographics: parse(ANNOTATION_FILES.infographics, infographicsFileSchema, infographicsJson) ?? EMPTY_ENRICHMENT.infographics,
    imageRoles: parse(ANNOTATION_FILES.imageRoles, imageRolesFileSchema, imageRolesJson) ?? EMPTY_ENRICHMENT.imageRoles,
    notes: parse(ANNOTATION_FILES.notes, notesFileSchema, notesJson) ?? EMPTY_ENRICHMENT.notes,
    mediaManifest: parse(ANNOTATION_FILES.mediaManifest, mediaManifestSchema, mediaManifestJson),
    anatomy: parse(ANNOTATION_FILES.anatomy, anatomyFileSchema, anatomyJson) ?? EMPTY_ENRICHMENT.anatomy,
    accessories: parse(ANNOTATION_FILES.accessories, accessoriesFileSchema, accessoriesJson) ?? EMPTY_ENRICHMENT.accessories,
  };
  return { enrichment, errors };
}

export function loadOfficialProducts(): LoadResult {
  const { enrichment, errors } = loadEnrichment();
  const products: ProductModel[] = [];
  for (const descriptor of datasetDescriptors()) {
    const raw = RAW_BY_ID[descriptor.id];
    if (raw === undefined) {
      errors.push({ origin: descriptor.id, path: '$', message: `Dataset « ${descriptor.id} » listed in the manifest but not bundled.` });
      continue;
    }
    const result = normalizeProduct(raw, descriptor, enrichment);
    if (result.ok) products.push(result.value);
    else errors.push(...result.errors);
  }
  return { products, errors };
}
