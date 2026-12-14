// The icons the page uses, read at build time: Lucide line icons (ISC) and
// Simple Icons brand marks (CC0).  Each becomes inline SVG in currentColor.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { siDiscord, siGithub, siYoutube } from 'simple-icons';

const require = createRequire(import.meta.url);
const LUCIDE = ['download', 'info', 'menu', 'shopping-cart'];
const BRANDS = { github: siGithub, youtube: siYoutube, discord: siDiscord };

/** The SVG body and drawing style of one named icon. */
export function iconOf(name) {
  if (BRANDS[name]) return { style: 'fill', body: `<path d="${BRANDS[name].path}"/>` };
  if (!LUCIDE.includes(name)) throw new Error(`unknown icon "${name}"`);
  const svg = readFileSync(require.resolve(`lucide-static/icons/${name}.svg`), 'utf8');
  const body = svg
    .slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>'))
    .replace(/\s*\n\s*/g, '')
    .replace(/\s*\/>/g, '/>');
  return { style: 'stroke', body };
}
