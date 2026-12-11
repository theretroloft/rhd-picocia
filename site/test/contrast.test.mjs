// Every text and control pairing the page uses meets WCAG AA: 4.5:1 for text,
// 3:1 for control edges and the focus ring.  Colours come from tokens.css.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const tokens = Object.fromEntries([...css.matchAll(/(--pc-[\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1], m[2]]));

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const contrast = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// [foreground, background, minimum, where]
const PAIRS = [
  ['--pc-ink', '--pc-ground', 4.5, 'body text, headings, header links'],
  ['--pc-ink-muted', '--pc-ground', 4.5, 'second hero paragraph, file names, footer'],
  ['--pc-accent', '--pc-ground', 4.5, 'links, header link hover'],
  ['--pc-on-accent', '--pc-accent', 4.5, 'primary button, skip link'],
  ['--pc-on-accent', '--pc-ink', 4.5, 'primary button on hover'],
  ['--pc-ink', '--pc-hover', 4.5, 'secondary button on hover'],
  ['--pc-ink', '--pc-panel', 4.5, 'phone menu links'],
  ['--pc-accent', '--pc-panel', 4.5, 'phone menu link on hover'],
  ['--pc-rule-strong', '--pc-ground', 3, 'secondary button and menu button edges'],
  ['--pc-accent', '--pc-ground', 3, 'focus ring'],
  ['--pc-accent', '--pc-panel', 3, 'focus ring in the phone menu'],
];

test('tokens.css holds every colour the pairs name', () => {
  for (const [fg, bg] of PAIRS) {
    assert.ok(tokens[fg], fg);
    assert.ok(tokens[bg], bg);
  }
});

test('the contrast sum matches the WCAG reference points', () => {
  assert.ok(Math.abs(contrast('#ffffff', '#000000') - 21) < 1e-9);
  assert.ok(Math.abs(contrast('#777777', '#777777') - 1) < 1e-9);
});

for (const [fg, bg, min, where] of PAIRS) {
  test(`${fg} on ${bg} is at least ${min}:1 (${where})`, () => {
    const r = contrast(tokens[fg], tokens[bg]);
    assert.ok(r >= min, `${r.toFixed(2)}:1`);
  });
}
