// The firmware and board files the Downloads section offers, read at build
// time from the newest published GitHub Release (pre-releases included).  The
// release is read from PICOCIA_RELEASE_REPO (CI sets it to the repository it
// runs in) and linked on the public repository, which carries the same
// release.  If it can't be read, or lacks a file, the value stays a
// [PLACEHOLDER], and scripts/check-built-site.mjs refuses to deploy the page.
import { hardwareFiles, links } from './site.mjs';

const SOURCE = process.env.PICOCIA_RELEASE_REPO || 'theretroloft/rhd-picocia';
const PUBLIC = new URL(links.repo).pathname.slice(1);

async function newestRelease() {
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'picocia-site-build' };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  try {
    const res = await fetch(`https://api.github.com/repos/${SOURCE}/releases?per_page=20`, { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const all = (await res.json()).filter((r) => !r.draft && r.published_at);
    all.sort((a, b) => b.published_at.localeCompare(a.published_at));
    if (!all.length) throw new Error('no published release');
    return all[0];
  } catch (e) {
    console.warn(`release: can't read ${SOURCE}'s releases (${e.message}); Downloads keeps its placeholders`);
    return null;
  }
}

const release = await newestRelease();
const assets = new Set(release?.assets.map((a) => a.name) ?? []);
const download = (name) => `https://github.com/${PUBLIC}/releases/download/${encodeURIComponent(release.tag_name)}/${encodeURIComponent(name)}`;
const uf2 = [...assets].filter((n) => n.endsWith('.uf2'));

// "21 November 2026", the date in London.
const longDate = (iso) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' }).format(new Date(iso));

export const firmware = {
  version: release ? release.tag_name.replace(/^v/, '') : '[X]',
  date: release ? longDate(release.published_at) : '[DATE]',
  url: uf2.length === 1 ? download(uf2[0]) : '[UF2 URL]',
};

export const hardware = hardwareFiles.map(([label, file]) => ({
  label,
  file,
  url: assets.has(file) ? download(file) : '[HARDWARE URL]',
}));

export const releaseTag = release?.tag_name ?? null;
