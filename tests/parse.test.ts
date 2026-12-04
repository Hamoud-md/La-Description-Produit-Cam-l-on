import { describe, expect, it } from 'vitest';
import { compositionPercentTotal, formatCaptureDate, parseComposition, parseGuarantee } from '../src/data/parse/fields';
import { parseDecimal, parseQuantity, parseRange, parseSizeKeyedLine, toLines } from '../src/data/parse/text';
import { quoteExists, resolveJsonPath } from '../src/index';

describe('text parsing', () => {
  it('splits lines, trimming and dropping empty ones', () => {
    expect(toLines('  a \n\n b\r\nc  ')).toEqual(['a', 'b', 'c']);
  });

  it.each([
    ['10,5', 10.5],
    ['0.112', 0.112],
    ['1 149,99', 1149.99],
    ['abc', null],
    ['', null],
  ])('parseDecimal(%j) = %j', (input, expected) => {
    expect(parseDecimal(input)).toBe(expected);
  });

  it.each([
    ['11.3 kg', { value: 11.3, unit: 'kg' }],
    ['10,50 Kg', { value: 10.5, unit: 'kg' }],
    ['Poids maximum utilisateur + chargement 110kg', { value: 110, unit: 'kg' }],
    ['Le poids du cadre est de 1870gr en taille M.', { value: 1870, unit: 'g' }],
    ['172,5 mm', { value: 172.5, unit: 'mm' }],
    ['tige haute', null],
  ])('parseQuantity(%j)', (input, expected) => {
    expect(parseQuantity(input)).toEqual(expected);
  });

  it('parses ranges and rejects inverted ones', () => {
    expect(parseRange('154 - 165 cm')).toEqual({ min: 154, max: 165, unit: 'cm' });
    expect(parseRange('165 – 154 cm')).toBeNull();
    expect(parseRange('400 mm')).toBeNull();
  });

  it.each([
    ['XS - 400 mm', ['XS'], '400 mm'],
    ['M/L - 172,5 mm', ['M', 'L'], '172,5 mm'],
    ['M/L/XL : 350 mm', ['M', 'L', 'XL'], '350 mm'],
    ['XL: 10,98 Kg', ['XL'], '10,98 Kg'],
    ['XS : 154 - 165 cm', ['XS'], '154 - 165 cm'],
  ])('recognises size-keyed line %j', (line, sizes, value) => {
    expect(parseSizeKeyedLine(line)).toEqual({ sizes, value });
  });

  it.each([
    'Shifter SRAM Apex 1x12',
    'Selle DECATHLON CONFORT 30º',
    'Moyeu centerlock',
    'Longueur de manivelle :',
    'mini : 2,5 bar / 38 psi',
    'Si vous êtes entre 2 tailles, en prenant la plus petite',
  ])('does not mistake %j for a size-keyed line', (line) => {
    expect(parseSizeKeyedLine(line)).toBeNull();
  });
});

describe('field parsing', () => {
  it('parses the official composition strings', () => {
    const socks = parseComposition('Chaussettes: 79.0% Coton, 1.0% Élasthanne, 2.0% Polyamide, 18.0% Polyester');
    expect(socks).toEqual([
      {
        part: 'Chaussettes',
        materials: [
          { material: 'Coton', percent: 79 },
          { material: 'Élasthanne', percent: 1 },
          { material: 'Polyamide', percent: 2 },
          { material: 'Polyester', percent: 18 },
        ],
      },
    ]);
    expect(compositionPercentTotal(socks![0]!)).toBe(100);
    expect(parseComposition('Cadre: 100.0% Aluminium')).toEqual([{ part: 'Cadre', materials: [{ material: 'Aluminium', percent: 100 }] }]);
  });

  it('returns null instead of guessing for an unstructured composition', () => {
    expect(parseComposition('Coton majoritaire')).toBeNull();
    expect(parseComposition('Tissu: coton, élasthanne')).toBeNull();
    expect(parseComposition('')).toBeNull();
  });

  it('splits the guarantee field without inventing a unit', () => {
    expect(parseGuarantee('1')).toEqual({ leadingNumber: 1, details: [] });
    expect(parseGuarantee('2\nGarantie à vie pour le cadre.')).toEqual({ leadingNumber: 2, details: ['Garantie à vie pour le cadre.'] });
    expect(parseGuarantee('Garantie à vie')).toEqual({ leadingNumber: null, details: ['Garantie à vie'] });
  });

  it('formats capture dates in UTC as dd/mm/yyyy', () => {
    expect(formatCaptureDate('2026-11-16T23:48:03.979Z')).toBe('16/11/2026');
    expect(formatCaptureDate(null)).toBeNull();
    expect(formatCaptureDate('16 novembre')).toBeNull();
  });
});

describe('JSONPath resolution', () => {
  const doc = { a: { b: [{ c: 'hello world' }] } };
  it('resolves paths and checks verbatim quotes', () => {
    expect(resolveJsonPath(doc, '$.a.b[0].c')).toEqual({ found: true, value: 'hello world' });
    expect(resolveJsonPath(doc, '$.a.x')).toEqual({ found: false, value: undefined });
    expect(resolveJsonPath(doc, 'a.b')).toEqual({ found: false, value: undefined });
    expect(quoteExists(doc, '$.a.b[0].c', 'lo wor')).toBe(true);
    expect(quoteExists(doc, '$.a.b[0].c', 'Hello')).toBe(false);
  });
});
