/**
 * Provenance primitives. Every normalized fact points back to where it came from:
 * either a JSONPath inside an official dataset, or an entry of a curated annotation file.
 */

export interface OfficialSource {
  readonly kind: 'official';
  /** Dataset id from data/official-manifest.json (e.g. "velo"). */
  readonly dataset: string;
  /** JSONPath inside the raw dataset, e.g. "$.models[0].skus[2].weight". */
  readonly path: string;
  /** For facts extracted from a multi-line text field: the exact source line. */
  readonly line?: string;
}

export interface AnnotationSource {
  readonly kind: 'annotation';
  /** Annotation file, relative to the repository root. */
  readonly file: string;
  /** Entry id inside the annotation file. */
  readonly entry: string;
  /** How the value was produced, e.g. "manual-transcription" or "visual-inspection". */
  readonly method: string;
  /** Optional location inside the entry, e.g. "rows[SIZE].cells[L]". */
  readonly path?: string;
}

export interface MeasurementSource {
  readonly kind: 'measurement';
  /** Generated file that holds the measurement (e.g. the media manifest). */
  readonly file: string;
  /** ISO date of the measurement. */
  readonly measuredAt: string;
}

export type SourceRef = OfficialSource | AnnotationSource | MeasurementSource;

/** A value together with the place it was read from. */
export interface Sourced<T> {
  readonly value: T;
  readonly source: SourceRef;
}

export function official(dataset: string, path: string, line?: string): OfficialSource {
  return line === undefined ? { kind: 'official', dataset, path } : { kind: 'official', dataset, path, line };
}

export function sourced<T>(value: T, source: SourceRef): Sourced<T> {
  return { value, source };
}

/** Builds a JSONPath such as `$.models[0].skus[2].weight` from segments. */
export function jsonPath(...segments: ReadonlyArray<string | number>): string {
  let path = '$';
  for (const segment of segments) {
    path += typeof segment === 'number' ? `[${segment}]` : `.${segment}`;
  }
  return path;
}
