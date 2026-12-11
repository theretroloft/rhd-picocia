// The voice rules that a script can check, run over the page's text in src/:
// British English, no exclamation marks, no em dashes, en dashes only in
// ranges, "Figure" never "Fig.".  It also lists the open [PLACEHOLDERS].
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Exceptions the owner has approved, by exact phrase.
const ALLOWED = ['Over to you, Lee!'];

const RULES = [
  [/!(?!=)/, 'no exclamation marks'],
  [/—/, 'no em dashes'],
  [/\s–\s/, 'en dashes only in ranges'],
  [/\bFig\./, 'write "Figure"'],
  [/\b(?:color|center|behavior|organize|favorite|license)\b/i, 'British English'],
  [/\p{Extended_Pictographic}/u, 'no emoji'],
];
const PLACEHOLDER = /\[[A-Z][A-Z0-9 ]*\]/g;

const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /\.(astro|mjs)$/.test(e.name) ? [join(dir, e.name)] : [],
  );

// The words a reader sees: text between tags, and the alt, title, aria-label
// and content attributes.  Script, frontmatter, comments and expressions are
// code, not copy.
function prose(src, file) {
  if (file.endsWith('.mjs')) return [...src.matchAll(/'([^'\n]*)'/g)].map((m) => m[1]).join('\n');
  const body = src.replace(/^---[\s\S]*?\n---/, '').replace(/<!--[\s\S]*?-->/g, '');
  const attrs = [...body.matchAll(/\b(?:alt|title|aria-label|content)="([^"]*)"/g)].map((m) => m[1]);
  const text = body.replace(/\{[^{}]*\}/g, ' ').replace(/<[^>]*>/g, '\n');
  return [text, ...attrs].join('\n');
}

let hits = 0;
const open = [];
for (const file of files('src')) {
  const lines = prose(readFileSync(file, 'utf8'), file).split('\n');
  for (const raw of lines) {
    let line = raw;
    for (const a of ALLOWED) line = line.replaceAll(a, '');
    line = line.replace(/https?:\/\/\S+/g, '');
    for (const [re, message] of RULES) {
      const m = line.match(re);
      if (m) {
        hits++;
        console.log(`${file}: ${message}: "${raw.trim()}"`);
      }
    }
    for (const m of raw.matchAll(PLACEHOLDER)) open.push(`${file}: ${m[0]}`);
  }
}
if (open.length) console.log(`Open placeholders:\n  ${open.join('\n  ')}`);
console.log(`lint-copy: ${hits} problem(s); ${open.length} open placeholder(s)`);
process.exit(hits ? 1 : 0);
