// Opens the built page in a headless Chromium browser (Edge or Chrome, found
// through CHROME_PATH or the usual install places) and checks what only a
// browser can: no sideways scroll, where the photo sits, that each link lands
// with its heading in view, the menu by keyboard, the footer's place, and that
// nothing but the YouTube player is fetched from another site.  Screenshots go
// to shots/.  Run after `npm run build`, or with PICOCIA_URL set to check a
// live site under its own server's headers (`npm run check-live`).
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const BROWSERS = [
  process.env.CHROME_PATH,
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const executablePath = BROWSERS.find((p) => existsSync(p));
if (!executablePath) throw new Error('no Chromium browser found; set CHROME_PATH');

// The Content-Security-Policy picocia.com's Caddy must send, served here so
// the checks run under it: the YouTube player is the only frame, and the menu's
// one line (by its hash) the only script.
export const CSP = "default-src 'self'; script-src 'unsafe-hashes' 'sha256-6pPd0WM9rzoYys1qO+yqhg34k0LLdEz3Z3QoYxgql74='; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; frame-src https://www.youtube-nocookie.com; frame-ancestors 'none'; base-uri 'self'; form-action 'none'";

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.jpg': 'image/jpeg', '.txt': 'text/plain', '.xml': 'application/xml' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  const file = join('dist', path.endsWith('/') ? path + 'index.html' : path);
  try {
    const body = readFileSync(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'content-security-policy': CSP });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
// PICOCIA_URL checks a live site instead of dist/, under its own headers.
const live = process.env.PICOCIA_URL?.replace(/\/$/, '');
if (!live) await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = live ?? `http://127.0.0.1:${server.address().port}`;

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });
mkdirSync('shots', { recursive: true });

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--hide-scrollbars'] });
try {
  const page = await browser.newPage();
  const foreign = new Set();
  const blocked = [];
  page.on('console', (m) => /Content.Security.Policy/i.test(m.text()) && blocked.push(m.text()));
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (r.frame() === page.mainFrame() && u.origin !== origin && !u.href.startsWith('https://www.youtube-nocookie.com/embed/')) foreign.add(u.href);
  });
  const open = async (width, height = 900) => {
    await page.setViewport({ width, height });
    await page.goto(origin + '/', { waitUntil: 'networkidle0' });
    await page.evaluate(() => document.fonts.ready);
  };

  for (const width of [320, 375, 1000, 1280]) {
    await open(width);
    const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
    check(`no sideways scroll at ${width}px`, scroll <= client, `${scroll} wide in ${client}`);
    if (width === 375 || width === 1280) await page.screenshot({ path: `shots/picocia-${width}.png`, fullPage: true });
  }

  await open(1280);
  const wide = await page.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect().toJSON();
    const img = document.querySelector('.hero-photo img');
    return { photo: r('.hero-photo'), text: r('.hero h1'), logo: r('.brand svg').height, alt: img.alt, loaded: img.complete && img.naturalWidth > 0, menu: getComputedStyle(document.querySelector('.menu')).display };
  });
  check('photo beside the text at 1280px', wide.photo.left >= wide.text.right && wide.photo.top < wide.text.bottom, `photo at x ${wide.photo.left}, heading ends at x ${wide.text.right}`);
  check('photo loads', wide.loaded);
  check('logo is 32px high in the header', Math.round(wide.logo) === 32, `${wide.logo}px`);
  check('nav shown as links at 1280px, no Menu button', wide.menu === 'none');

  for (const [label, target] of [['header Community', '.wide a[href="#community"]'], ['header About', '.wide a[href="#about"]'], ['header Downloads', '.wide a[href="#downloads"]'], ['hero Find out more', '.hero a[href="#about"]'], ['hero Downloads', '.hero a[href="#downloads"]']]) {
    await open(1280);
    await page.click(target);
    await new Promise((r) => setTimeout(r, 300));
    const h = await page.evaluate((sel) => {
      const id = document.querySelector(sel).getAttribute('href');
      const r = document.querySelector(`${id} h2`).getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, vh: innerHeight, hash: location.hash };
    }, target);
    check(`${label} lands with its heading in view`, h.top >= 0 && h.bottom <= h.vh, `${h.hash}: heading at y ${Math.round(h.top)}`);
  }

  await open(375);
  const narrow = await page.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    return { photo: r('.hero-photo').top, buttons: r('.hero .buttons').bottom, thead: getComputedStyle(document.querySelector('thead')).display };
  });
  check('photo below the buttons at 375px', narrow.photo >= narrow.buttons, `photo at y ${narrow.photo}, buttons end at y ${narrow.buttons}`);
  check('hardware table becomes a list below 600px', narrow.thead === 'none');

  // The menu, by keyboard only, at 1000px.
  await open(1000);
  const tabTo = async (sel) => {
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate((s) => document.activeElement?.matches(s), sel)) return true;
    }
    return false;
  };
  check('Menu button reachable by Tab at 1000px', await tabTo('.menu summary'));
  await page.keyboard.press('Enter');
  check('Enter opens the menu', await page.evaluate(() => document.querySelector('.menu').open));
  check('Tab reaches About in the menu', await tabTo('.menu nav a[href="#about"]'));
  await page.keyboard.press('Enter');
  await new Promise((r) => setTimeout(r, 300));
  const after = await page.evaluate(() => ({ open: document.querySelector('.menu').open, top: document.querySelector('#about h2').getBoundingClientRect().top }));
  check('choosing a menu link closes the menu and shows About', !after.open && after.top >= 0, `menu open: ${after.open}, heading at y ${Math.round(after.top)}`);
  await open(1000);
  await tabTo('.menu summary');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  check('Enter on the Menu button closes it again', !(await page.evaluate(() => document.querySelector('.menu').open)));

  // Footer: at the window's foot on a very tall window, after the content on a short one.
  await open(1280, 6000);
  const tall = await page.evaluate(() => ({ bottom: document.querySelector('.footer').getBoundingClientRect().bottom, vh: innerHeight }));
  check('footer at the bottom of a tall window', Math.abs(tall.bottom - tall.vh) <= 1, `footer ends at ${tall.bottom} of ${tall.vh}`);
  await open(1280, 700);
  const short = await page.evaluate(() => ({ top: document.querySelector('.footer').getBoundingClientRect().top + scrollY, main: document.querySelector('main').getBoundingClientRect().bottom + scrollY }));
  check('footer follows the content on a short window', short.top >= short.main && short.top > 700, `footer at y ${short.top}`);

  const player = await page.evaluate(() => {
    const f = document.querySelector('.video iframe');
    f.scrollIntoView();
    return f.src;
  });
  await new Promise((r) => setTimeout(r, 3000));
  const framed = page.frames().some((f) => f.url().startsWith('https://www.youtube-nocookie.com/embed/'));
  check('YouTube player loads in its frame under the CSP', framed, player);
  check('nothing refused by the CSP', blocked.length === 0, blocked.join(' | '));
  check('nothing fetched from another site but the YouTube player', foreign.size === 0, [...foreign].join(' '));
} finally {
  await browser.close();
  if (!live) server.close();
}

for (const r of results) console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`check-layout: ${results.length - failed} passed, ${failed} failed; screenshots in shots/`);
process.exit(failed ? 1 : 0);
