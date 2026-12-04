/** Parsers for structured-but-stringly-typed official fields. */
import type { CompositionPart, MaterialShare } from '../model/product';
import { parseDecimal, toLines } from './text';

/**
 * "Chaussettes: 79.0% Coton, 1.0% Élasthanne" → [{ part: "Chaussettes", materials: [...] }].
 * Several parts may be separated by ";" or new lines. Returns null when any part does not match,
 * so the caller keeps the raw string instead of a partial guess.
 */
export function parseComposition(raw: string): CompositionPart[] | null {
  const chunks = raw
    .split(/[;\n]/)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length > 0);
  if (chunks.length === 0) return null;

  const parts: CompositionPart[] = [];
  for (const chunk of chunks) {
    const separator = chunk.indexOf(':');
    if (separator <= 0) return null;
    const part = chunk.slice(0, separator).trim();
    const materials: MaterialShare[] = [];
    for (const entry of chunk.slice(separator + 1).split(',')) {
      const match = /^\s*(\d+(?:[.,]\d+)?)\s*%\s*(.+?)\s*$/.exec(entry);
      if (!match?.[1] || !match[2]) return null;
      const percent = parseDecimal(match[1]);
      if (percent === null) return null;
      materials.push({ material: match[2], percent });
    }
    parts.push({ part, materials });
  }
  return parts;
}

export function compositionPercentTotal(part: CompositionPart): number {
  return Math.round(part.materials.reduce((sum, share) => sum + share.percent, 0) * 1000) / 1000;
}

export interface ParsedGuarantee {
  leadingNumber: number | null;
  details: string[];
}

/** "2\nGarantie à vie pour le cadre…" → { leadingNumber: 2, details: ["Garantie à vie…"] }. */
export function parseGuarantee(raw: string): ParsedGuarantee {
  const lines = toLines(raw);
  const first = lines[0] ?? '';
  const leadingNumber = /^\d+$/.test(first) ? Number(first) : null;
  return { leadingNumber, details: leadingNumber === null ? lines : lines.slice(1) };
}

/** Formats an ISO timestamp as a French calendar date in UTC (dd/mm/yyyy), or null. */
export function formatCaptureDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})T/.exec(iso);
  if (!match) return null;
  return `${match[3]}/${match[2]}/${match[1]}`;
}
