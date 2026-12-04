/**
 * Schemas of the curated enrichment files in data/annotations/.
 * Enrichment is allowed by the official challenge README, but it never modifies official
 * values: it only adds transcriptions, image roles, measurements and quoted notes.
 */
import { z } from 'zod';

const imageRole = z.enum([
  'unclassified',
  'packshot-profile',
  'packshot-angle',
  'lifestyle',
  'detail',
  'infographic-size-chart',
  'infographic-geometry',
]);

export const infographicsFileSchema = z.object({
  entries: z.array(
    z.object({
      id: z.string().min(1),
      kind: z.enum(['size-chart', 'geometry']),
      imageResourceId: z.string().regex(/^p\d+$/),
      imageUrl: z.url(),
      columns: z.array(z.string().min(1)).min(1),
      rows: z
        .array(
          z.object({
            key: z.string().min(1),
            labelVerbatim: z.string().min(1),
            labelFr: z.string().min(1),
            unit: z.string().min(1),
            cells: z.array(z.string().regex(/^\d+(,\d+)?(\/\d+(,\d+)?)?$/, 'cell must be a number or "a/b"')),
          }),
        )
        .min(1),
      verification: z.object({
        status: z.literal('double-checked'),
        checkedBy: z.string().min(1),
        passes: z.array(z.object({ date: z.string(), rendition: z.string() })).min(2, 'a transcription needs two passes'),
      }),
      observations: z.array(z.string()),
    }),
  ),
});

export const imageRolesFileSchema = z.object({
  method: z.string().min(1),
  inspectedAt: z.string(),
  entries: z.array(
    z.object({
      resourceId: z.string().regex(/^p\d+$/),
      role: imageRole,
      alt: z.string().min(1),
      relatedFeatureTitles: z.array(z.string()),
    }),
  ),
});

export const notesFileSchema = z.object({
  entries: z.array(
    z.object({
      id: z.string().min(1),
      supermodelId: z.string().min(1),
      severity: z.enum(['info', 'warning']),
      topic: z.string().min(1),
      message: z.string().min(1),
      quotes: z.array(z.object({ path: z.string().startsWith('$'), excerpt: z.string().min(1) })).min(1),
      visualEvidence: z.array(z.object({ imageResourceId: z.string(), observation: z.string() })),
    }),
  ),
});

export const mediaManifestSchema = z.object({
  generatedAt: z.string(),
  resizeQuery: z.string(),
  media: z.array(
    z.object({
      dataset: z.string(),
      kind: z.enum(['brand-logo', 'document', 'product-image']),
      url: z.string(),
      resourceId: z.string().nullable().optional(),
      status: z.number(),
      contentType: z.string().nullable().optional(),
      bytes: z.number().nullable().optional(),
      size: z.object({ width: z.number(), height: z.number() }).nullable().optional(),
      resizeProbe: z
        .object({ query: z.string(), status: z.number(), bytes: z.number(), honoured: z.boolean() })
        .optional(),
    }),
  ),
});

export const anatomyFileSchema = z.object({
  method: z.string().min(1),
  placedAt: z.string(),
  images: z.array(
    z.object({
      imageResourceId: z.string().regex(/^p\d+$/),
      hotspots: z
        .array(
          z.object({
            id: z.string().regex(/^[a-z][a-z0-9-]*$/),
            label: z.string().min(1),
            x: z.number().min(0).max(100),
            y: z.number().min(0).max(100),
            featureTitle: z.string().min(1),
            excerpt: z.string().min(1),
            detailImageResourceId: z.string().regex(/^p\d+$/).nullable(),
          }),
        )
        .min(1),
    }),
  ),
});

export const accessoriesFileSchema = z.object({
  entries: z.array(
    z.object({
      id: z.string().min(1),
      supermodelId: z.string().min(1),
      kind: z.enum(['reference', 'advice', 'compatibility']),
      label: z.string().min(1),
      reference: z.string().regex(/^\d+$/).nullable(),
      path: z.string().startsWith('$'),
      excerpt: z.string().min(1),
    }),
  ),
});

export type InfographicsFile = z.infer<typeof infographicsFileSchema>;
export type ImageRolesFile = z.infer<typeof imageRolesFileSchema>;
export type NotesFile = z.infer<typeof notesFileSchema>;
export type MediaManifest = z.infer<typeof mediaManifestSchema>;
export type AnatomyFile = z.infer<typeof anatomyFileSchema>;
export type AccessoriesFile = z.infer<typeof accessoriesFileSchema>;

/** Everything the normalizer may use besides the official dataset itself. */
export interface Enrichment {
  readonly infographics: InfographicsFile;
  readonly imageRoles: ImageRolesFile;
  readonly notes: NotesFile;
  readonly mediaManifest: MediaManifest | null;
  readonly anatomy: AnatomyFile;
  readonly accessories: AccessoriesFile;
}

export const EMPTY_ENRICHMENT: Enrichment = {
  infographics: { entries: [] },
  imageRoles: { method: 'none', inspectedAt: '', entries: [] },
  notes: { entries: [] },
  mediaManifest: null,
  anatomy: { method: 'none', placedAt: '', images: [] },
  accessories: { entries: [] },
};

export const ANNOTATION_FILES = {
  infographics: 'data/annotations/infographics.json',
  imageRoles: 'data/annotations/image-roles.json',
  notes: 'data/annotations/notes.json',
  mediaManifest: 'data/annotations/media-manifest.json',
  anatomy: 'data/annotations/anatomy.json',
  accessories: 'data/annotations/accessories.json',
} as const;
