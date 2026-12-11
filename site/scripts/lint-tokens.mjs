// tokens.css is the single source of every colour and length: this fails on a
// raw colour anywhere under src/, or a raw px, rem or em length where CSS is
// written.  @media rules may use the three breakpoints tokens.css lists.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const EXEMPT = new Set([join('src', 'styles', 'tokens.css')]);
const MEDIA = /@media\s*\((?:max|min)-width:\s*(?:600|900|1100)px\)/g;
const COLOUR = /(?<![\w&$/-])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\(/gi;
const LENGTH = /(?<![\w.-])\d*\.?\d+(?:px|rem|em)\b/g;

const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /\.(astro|css|mjs|js|ts)$/.test(e.name) ? [join(dir, e.name)] : [],
  );

let hits = 0;
for (const file of files('src')) {
  if (EXEMPT.has(file)) continue;
  let css = file.endsWith('.css');
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((raw, i) => {
      if (/<style[\s>]/.test(raw)) css = true;
      const checkLengths = css || /\bstyle=/.test(raw);
      if (/<\/style>/.test(raw)) css = file.endsWith('.css');
      // Logo path data is drawing coordinates, not CSS.
      const line = raw.replace(/\sd="[^"]*"/g, '').replace(MEDIA, '').replace(/\/\*.*?\*\/|\/\/.*$/g, '');
      for (const re of checkLengths ? [COLOUR, LENGTH] : [COLOUR]) {
        for (const m of line.matchAll(re)) {
          hits++;
          console.log(`${file}:${i + 1}: raw value "${m[0]}"; use a token from src/styles/tokens.css`);
        }
      }
    });
}
console.log(`lint-tokens: ${hits} raw value(s)`);
process.exit(hits ? 1 : 0);
