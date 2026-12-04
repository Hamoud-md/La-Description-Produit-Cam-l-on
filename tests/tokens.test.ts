import { describe, expect, it } from 'vitest';
import { isSafeToken, tokensToStyle } from '../src/integration/tokens';

describe('host design tokens', () => {
  it('maps the HUMANITÉ 2046 identity to scoped custom properties', () => {
    expect(
      tokensToStyle({ colorLight: '#F5F1E8', colorDark: '#101D30', colorAccent: ' #C5A36C ', focus: '#101d30', focusOnDark: 'rgb(197, 163, 108)', radius: '6px' }),
    ).toEqual({
      '--morph-host-light': '#F5F1E8',
      '--morph-host-dark': '#101D30',
      '--morph-host-accent': '#C5A36C',
      '--morph-host-focus': '#101d30',
      '--morph-host-focus-dark': 'rgb(197, 163, 108)',
      '--morph-host-radius': '6px',
    });
  });

  it('returns nothing for absent tokens, so the built-in identity applies', () => {
    expect(tokensToStyle(undefined)).toEqual({});
    expect(tokensToStyle({})).toEqual({});
  });

  it('accepts only plain colours for colour tokens', () => {
    expect(isSafeToken('colorAccent', '#c5a36c')).toBe(true);
    expect(isSafeToken('colorAccent', 'hsl(37 41% 60%)')).toBe(true);
    expect(isSafeToken('colorAccent', 'var(--x)')).toBe(false);
    expect(isSafeToken('colorDark', 'url(https://example.test/x.png)')).toBe(false);
    expect(isSafeToken('colorLight', '#fff; background: red')).toBe(false);
    expect(isSafeToken('focus', 'Arial')).toBe(false);
    expect(isSafeToken('colorLight', 42)).toBe(false);
  });

  it('rejects values that could escape the declaration in free tokens', () => {
    expect(isSafeToken('fontText', 'system-ui, "Segoe UI", sans-serif')).toBe(true);
    expect(isSafeToken('fontText', 'x; } body { display: none')).toBe(false);
    expect(isSafeToken('fontDisplay', 'url(evil)')).toBe(false);
    expect(isSafeToken('radius', 'expression(alert(1))')).toBe(false);
    expect(tokensToStyle({ fontText: 'x; } body {', colorAccent: 'red}' })).toEqual({});
  });
});
