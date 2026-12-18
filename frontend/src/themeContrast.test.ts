// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./index.css', import.meta.url), 'utf8');

/** Dark-theme foreground tokens from `:root` in index.css. */
const FOREGROUNDS = ['text', 'text-muted', 'accent', 'purple', 'green', 'yellow', 'red'] as const;

/** Dark-theme surfaces from `:root` in index.css. */
const BACKGROUNDS = ['bg', 'bg-card', 'unclaimed'] as const;

function darkTokens(): Record<string, string> {
  const rootBlock = css.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? '';
  const tokens: Record<string, string> = {};
  for (const match of rootBlock.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,8});/g)) {
    tokens[match[1]] = match[2];
  }
  return tokens;
}

function relativeLuminance(hex: string): number {
  const digits = hex.replace('#', '');
  const full =
    digits.length === 3
      ? digits
          .split('')
          .map((c) => c + c)
          .join('')
      : digits;
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(foreground: string, background: string): number {
  const lighter = Math.max(relativeLuminance(foreground), relativeLuminance(background));
  const darker = Math.min(relativeLuminance(foreground), relativeLuminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

describe('dark theme contrast (WCAG AA)', () => {
  const tokens = darkTokens();

  it('defines every audited token', () => {
    for (const name of [...FOREGROUNDS, ...BACKGROUNDS]) {
      expect(tokens[name], `--${name} missing from :root`).toMatch(/^#[0-9a-fA-F]{3,8}$/);
    }
  });

  for (const fg of FOREGROUNDS) {
    for (const bg of BACKGROUNDS) {
      it(`--${fg} on --${bg} meets 4.5:1`, () => {
        const ratio = contrastRatio(tokens[fg], tokens[bg]);
        expect(ratio, `--${fg} (${tokens[fg]}) on --${bg} (${tokens[bg]}) is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});
