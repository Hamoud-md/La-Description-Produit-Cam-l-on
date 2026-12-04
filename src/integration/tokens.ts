/**
 * Design tokens a host (the museum) may pass to MORPH. They map to --morph-host-* custom
 * properties scoped to MORPH's root element, so the host's own styles are never touched.
 * Values are validated: anything that could escape a CSS declaration is rejected, and colour
 * tokens must be plain colours.
 *
 * Defaults (when a token is absent) are the HUMANITÉ 2046 identity: ivoire #F5F1E8, bleu nuit
 * #101D30, or ancien #C5A36C. The host keeps responsibility for the contrast of its overrides.
 */
export interface MorphTokens {
  readonly fontText?: string;
  readonly fontDisplay?: string;
  /** Focus ring on light surfaces (Essential). */
  readonly focus?: string;
  /** Focus ring on dark surfaces (Performance). */
  readonly focusOnDark?: string;
  readonly radius?: string;
  /** Light identity colour (Essential background, ink on dark). */
  readonly colorLight?: string;
  /** Dark identity colour (Performance background, ink on light). */
  readonly colorDark?: string;
  /** Accent identity colour (rules, highlights; text only on dark surfaces). */
  readonly colorAccent?: string;
}

const PROPERTY: Readonly<Record<keyof MorphTokens, string>> = {
  fontText: '--morph-host-font-text',
  fontDisplay: '--morph-host-font-display',
  focus: '--morph-host-focus',
  focusOnDark: '--morph-host-focus-dark',
  radius: '--morph-host-radius',
  colorLight: '--morph-host-light',
  colorDark: '--morph-host-dark',
  colorAccent: '--morph-host-accent',
};

const COLOR_TOKENS: ReadonlySet<keyof MorphTokens> = new Set(['focus', 'focusOnDark', 'colorLight', 'colorDark', 'colorAccent']);

const SAFE_VALUE = /^[\w\s#%.,'"()-]{1,120}$/;
const SAFE_COLOR = /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\(\s*[\d.]+%?\s*[,\s]\s*[\d.]+%?\s*[,\s]\s*[\d.]+%?\s*([,/]\s*[\d.]+%?\s*)?\))$/i;

export function isSafeToken(key: keyof MorphTokens, value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (COLOR_TOKENS.has(key)) return SAFE_COLOR.test(value.trim());
  return SAFE_VALUE.test(value) && !/url\s*\(|expression\s*\(/i.test(value);
}

export function tokensToStyle(tokens: MorphTokens | undefined): Record<string, string> {
  const style: Record<string, string> = {};
  if (!tokens) return style;
  for (const key of Object.keys(PROPERTY) as (keyof MorphTokens)[]) {
    const value = tokens[key];
    if (isSafeToken(key, value)) style[PROPERTY[key]] = value.trim();
  }
  return style;
}
