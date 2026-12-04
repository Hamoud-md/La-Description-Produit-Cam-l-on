/** Pure text helpers for the French free-text fields of the official datasets. */
import type { Quantity, QuantityRange } from '../model/product';

/** Splits a text into trimmed, non-empty lines (order preserved). */
export function toLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/** Parses "10,5", "0.112" or "1 149,99" (French or English decimal mark). */
export function parseDecimal(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

const UNIT_ALIASES: Readonly<Record<string, string>> = { gr: 'g' };
const UNIT = '(kg|gr|g|mm|cm|bar|psi|wh|km)';

function normalizeUnit(unit: string): string {
  const lower = unit.toLowerCase();
  return UNIT_ALIASES[lower] ?? lower;
}

/** First "number + unit" in a string, e.g. "10,88 kg" → { value: 10.88, unit: "kg" }. */
export function parseQuantity(raw: string): Quantity | null {
  const match = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*${UNIT}(?![a-z])`, 'i').exec(raw);
  if (!match?.[1] || !match[2]) return null;
  const value = parseDecimal(match[1]);
  return value === null ? null : { value, unit: normalizeUnit(match[2]) };
}

/** "154 - 165 cm" → { min: 154, max: 165, unit: "cm" }. */
export function parseRange(raw: string): QuantityRange | null {
  const match = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*[-–]\\s*(\\d+(?:[.,]\\d+)?)\\s*${UNIT}(?![a-z])`, 'i').exec(raw);
  if (!match?.[1] || !match[2] || !match[3]) return null;
  const min = parseDecimal(match[1]);
  const max = parseDecimal(match[2]);
  if (min === null || max === null || min > max) return null;
  return { min, max, unit: normalizeUnit(match[3]) };
}

/** Letter sizes recognised at the start of a size-keyed line. Longest alternatives first. */
const SIZE_TOKEN = '(?:XXS|XXL|XS|XL|2XL|3XL|S|M|L)';
const SIZE_KEYED_LINE = new RegExp(`^(${SIZE_TOKEN}(?:\\s*/\\s*${SIZE_TOKEN})*)\\s*[:\\-–]\\s*(.+)$`);

export interface ParsedSizeKeyedLine {
  readonly sizes: string[];
  readonly value: string;
}

/** "M/L - 440 mm" → { sizes: ["M","L"], value: "440 mm" }; null for any other line. */
export function parseSizeKeyedLine(line: string): ParsedSizeKeyedLine | null {
  const match = SIZE_KEYED_LINE.exec(line.trim());
  if (!match?.[1] || !match[2]) return null;
  return { sizes: match[1].split('/').map((size) => size.trim()), value: match[2].trim() };
}
