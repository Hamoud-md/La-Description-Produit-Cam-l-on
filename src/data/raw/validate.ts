import type { z } from 'zod';
import { rawSupermodelSchema, type RawSupermodel } from './schema';

export interface DataError {
  /** Dataset id or annotation file the error belongs to. */
  readonly origin: string;
  /** JSONPath of the offending value ("$" for the root). */
  readonly path: string;
  readonly message: string;
}

export type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly errors: readonly DataError[] };

export function issuePath(path: readonly PropertyKey[]): string {
  let out = '$';
  for (const segment of path) out += typeof segment === 'number' ? `[${segment}]` : `.${String(segment)}`;
  return out;
}

export function zodErrors(origin: string, error: z.ZodError): DataError[] {
  return error.issues.map((issue) => ({ origin, path: issuePath(issue.path), message: issue.message }));
}

/** Validates an unknown value against the official supermodel schema. Never throws. */
export function validateRawSupermodel(origin: string, input: unknown): Result<RawSupermodel> {
  const parsed = rawSupermodelSchema.safeParse(input);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, errors: zodErrors(origin, parsed.error) };
}
