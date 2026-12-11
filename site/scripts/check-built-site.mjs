// Checks dist/ before it is deployed: no open [PLACEHOLDERS], no draft
// markers, every in-page link lands, nothing loaded from another site except
// the YouTube player, no inline script but the menu's one line, no symbolic
// links, and the photo under 300 KB.  PICOCIA_ALLOW_PLACEHOLDERS=1 turns the
// placeholder check into a warning, for a review build only.
// PICOCIA_CHECK_DOWNLOADS=1 also fetches every release download link and
// fails on any that doesn't answer, so a page is never deployed with dead
// downloads.
import { lstatSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'node-html-parser';

const DIST = 'dist';
const problems = [];
const warn = [];
const allowPlaceholders = process.env.PICOCIA_ALLOW_PLACEHOLDERS === '1';

const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (lstatSync(p).isSymbolicLink()) problems.push(`${p}: symbolic link`);
    return e.isDirectory() ? files(p) : [p];
  });
const all = files(DIST);

for (const file of all.filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(file, 'utf8');
  const doc = parse(html);
  const placeholders = [...new Set(html.match(/\[[A-Z][A-Z0-9 ]*\]/g) ?? [])];
  if (placeholders.length) (allowPlaceholders ? warn : problems).push(`${file}: open placeholders ${placeholders.join(', ')}`);
  if (/claude:search/.test(html)) problems.push(`${file}: claude:search meta tag`);
  if (/DRAFT/.test(html)) problems.push(`${file}: DRAFT marker`);
  const ids = new Set(doc.querySelectorAll('[id]').map((e) => e.id));
  for (const a of doc.querySelectorAll('a[href^="#"]')) {
    const id = a.getAttribute('href').slice(1);
    if (!ids.has(id)) problems.push(`${file}: link to #${id}, which isn't on the page`);
  }
  for (const el of doc.querySelectorAll('script, link[rel=stylesheet], link[rel=preload], img, iframe, source')) {
    const url = el.getAttribute('src') ?? el.getAttribute('href') ?? '';
    // Structured data for search engines is data, never run.
    if (el.tagName === 'SCRIPT' && el.getAttribute('type') !== 'application/ld+json') problems.push(`${file}: <script> element`);
    else if (/^https?:|^\/\//.test(url) && !(el.tagName === 'IFRAME' && url.startsWith('https://www.youtube-nocookie.com/embed/')))
      problems.push(`${file}: loads ${url} from another site`);
  }
  const handlers = doc.querySelectorAll('*').flatMap((e) => Object.keys(e.attributes).filter((k) => /^on/i.test(k)).map((k) => `${e.tagName} ${k}`));
  if (handlers.join() !== 'NAV onclick') problems.push(`${file}: inline handlers ${handlers.join(', ') || 'none'}; expected only the menu's`);
}
for (const file of all.filter((f) => f.endsWith('.css'))) {
  for (const m of readFileSync(file, 'utf8').matchAll(/url\(\s*["']?([^"')]+)/g))
    if (/^https?:|^\/\//.test(m[1])) problems.push(`${file}: loads ${m[1]} from another site`);
}
if (process.env.PICOCIA_CHECK_DOWNLOADS === '1') {
  const urls = new Set();
  for (const file of all.filter((f) => f.endsWith('.html')))
    for (const a of parse(readFileSync(file, 'utf8')).querySelectorAll('a[href*="/releases/download/"]')) urls.add(a.getAttribute('href'));
  if (!urls.size) problems.push('no release download links to check');
  for (const url of urls) {
    // One byte, not HEAD: the storage a release download redirects to may
    // not answer HEAD.
    const res = await fetch(url, { headers: { range: 'bytes=0-0' }, redirect: 'follow' }).catch((e) => ({ ok: false, status: e.message }));
    await res.body?.cancel();
    if (!res.ok) problems.push(`download ${url} answers ${res.status}`);
    else console.log(`download ok: ${url}`);
  }
}

const photo = join(DIST, 'media', 'picocia-rev-1-1-boards.jpg');
const kb = statSync(photo).size / 1024;
if (kb >= 300) problems.push(`${photo}: ${kb.toFixed(0)} KB, over 300 KB`);

for (const w of warn) console.log(`warning: ${w}`);
for (const p of problems) console.log(p);
console.log(`check-built-site: ${all.length} file(s), photo ${kb.toFixed(0)} KB, ${problems.length} problem(s)`);
process.exit(problems.length ? 1 : 0);
