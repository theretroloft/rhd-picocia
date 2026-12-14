// The built page carries the owner's approved copy word for word, in the
// approved section order.  Run after `npm run build`.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'node-html-parser';

const built = new URL('../dist/index.html', import.meta.url);
const ready = existsSync(built);
const doc = ready ? parse(readFileSync(built, 'utf8')) : null;
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();
const texts = (sel) => doc.querySelectorAll(sel).map(text);

const APPROVED = {
  title: 'PicoCIA: a modern replacement for the MOS 6526 CIA',
  description: 'PicoCIA is a modern, open-source replacement for the MOS 6526 CIA chip: what it is, how it works, the firmware and the board design files.',
  h1: 'A modern replacement for the MOS 6526 CIA',
  hero: [
    "Original 6526 chips aren't getting any easier to find, and a C64 with a dead CIA isn't much of a C64. PicoCIA is a small board that takes the chip's place, in either socket or both.",
    "It's open source, so anyone can see how it works, build their own and help it grow.",
  ],
  heroButtons: ['Find out more', 'Downloads', 'GitHub', 'Discord'],
  alt: 'Two PicoCIA Rev 1.1 boards on a wooden workbench: red boards with the PicoCIA logo, a Raspberry Pi chip, a USB-C socket and pins along each side.',
  sections: [
    ['Watch the introduction', [
      "Lee at More Fun Retro repairs a lot of C64s, and a dead CIA chip is often the point where one gets stripped for parts instead. That's what sparked his challenge, and his introduction video tells the story so far. Over to you, Lee!",
      'Watch on YouTube',
    ]],
    ['Join the conversation', [
      'The Retro Hardware Discord has a channel just for PicoCIA. Drop in to follow progress, ask questions and get involved in the wider community effort.',
    ]],
    ['About', [
      "Every Commodore 64 has two CIA chips, short for Complex Interface Adapter, and they're far busier than the name suggests. Among a long list of jobs, they read the keyboard and joysticks, keep time, listen to the cassette deck, talk to the disk drive and the user port, tell the graphics chip which part of memory to look at, and raise the interrupts that keep everything else on schedule. When either one fails, the machine is in trouble.",
      "PicoCIA does the same job with modern parts. At its heart is a Raspberry Pi RP2350 microcontroller with two processor cores. One plays the part of the original chip, keeping its registers, timers and interrupts in step with the C64. The other stands ready to answer whenever the C64 asks it for a value. Anything that has to happen at an exact moment is left to the microcontroller's own timing hardware.",
    ]],
    ['Early days', [
      'PicoCIA is a brand-new community project, and we wanted to share it at launch rather than wait. The board\'s design files and the firmware are ready now, so you can get your board orders in with your favourite PCB supplier, organise group buys, and have the firmware waiting for when your boards arrive.',
      'A lot of testing has gone into PicoCIA already, but nothing quite like it has been tried before. With so many combinations of machines, hardware and software out there, some things are bound to need tweaking along the way.',
      "That's where you come in. We'll open up issue reporting on GitHub, and we're looking at ways to build a compatibility list, so that when something works, you can let everyone know.",
      'The full documentation, source code and all the other good stuff will follow very shortly, once everything has been checked and finalised. To stay in the know, click Watch on the GitHub repository or join the Discord.',
    ]],
    ['Downloads', [
      /^The latest PicoCIA firmware: version .+, released .+\.$/,
      'The design files for the PicoCIA v1.1 board: Gerbers, the bill of materials, the placement file, the schematic and the EasyEDA project.',
      "If you're ordering from PCBWay, select a 4-layer board. We recommend a lead-free HASL finish or better, such as ENIG.",
      "We're setting up shared project links with other PCB suppliers too, and we'll add them here as soon as they're confirmed.",
    ]],
  ],
  downloadsHeadings: ['Firmware', 'Hardware'],
  tableHead: ['Design file', 'File name'],
  tableRows: [
    ['Gerbers', 'picocia-rev-1-1-Gerber.zip'],
    ['Bill of materials', 'picocia-rev-1-1-BOM.csv'],
    ['Placement file', 'picocia-rev-1-1-PickAndPlace.csv'],
    ['Schematic', 'picocia-rev-1-1-Schematics.pdf'],
    ['EasyEDA project', 'picocia-rev-1-1-EasyEDAStd-Project.zip'],
  ],
  nav: ['Community', 'About', 'Downloads', 'GitHub'],
  footer: ['GitHub', 'Discord', 'YouTube', 'Firmware and hardware: BSD-3-Clause. Documentation: CC BY 4.0.'],
};

test('the page has been built', { skip: !ready && 'run npm run build first' }, () => assert.ok(ready));

test('title, description, heading and hero match', { skip: !ready }, () => {
  assert.equal(text(doc.querySelector('title')), APPROVED.title);
  assert.equal(doc.querySelector('meta[name=description]').getAttribute('content'), APPROVED.description);
  assert.equal(text(doc.querySelector('h1')), APPROVED.h1);
  assert.deepEqual(texts('.hero p'), APPROVED.hero);
  assert.deepEqual(texts('.hero .button'), APPROVED.heroButtons);
  assert.equal(doc.querySelector('.hero-photo img').getAttribute('alt'), APPROVED.alt);
});

test('sections come in the approved order with the approved words', { skip: !ready }, () => {
  const sheets = doc.querySelectorAll('main > section.sheet');
  assert.deepEqual(sheets.map((s) => text(s.querySelector('h2'))), APPROVED.sections.map(([h]) => h));
  sheets.forEach((s, i) => {
    const got = s.querySelectorAll('.sheet-body > p').map(text);
    const want = APPROVED.sections[i][1];
    assert.equal(got.length, want.length, APPROVED.sections[i][0]);
    want.forEach((w, j) => (w instanceof RegExp ? assert.match(got[j], w) : assert.equal(got[j], w)));
  });
});

test('downloads carry the Download and PCBWay buttons and the five design files', { skip: !ready }, () => {
  const dl = doc.querySelector('#downloads');
  assert.deepEqual(dl.querySelectorAll('h3').map(text), APPROVED.downloadsHeadings);
  assert.deepEqual(dl.querySelectorAll('.button').map(text), ['Download', 'Order from PCBWay']);
  assert.ok(dl.querySelector('.button').classList.contains('primary'));
  assert.deepEqual(dl.querySelectorAll('th').map(text), APPROVED.tableHead);
  assert.deepEqual(dl.querySelectorAll('tbody tr').map((r) => r.querySelectorAll('td').map(text)), APPROVED.tableRows);
  // Each link is the file on the public repository's release, or a
  // placeholder that check-built-site refuses to deploy.
  const RELEASE = /^https:\/\/github\.com\/theretroloft\/rhd-picocia\/releases\/download\/[^/]+\//;
  for (const r of dl.querySelectorAll('tbody tr')) {
    const href = r.querySelector('a').getAttribute('href');
    if (href !== '[HARDWARE URL]') assert.equal(href.replace(RELEASE, ''), text(r.querySelector('code')), href);
  }
  const uf2 = dl.querySelector('.button').getAttribute('href');
  if (uf2 !== '[UF2 URL]') assert.match(uf2, new RegExp(RELEASE.source + '[^/]+\\.uf2$'));
});

test('header and footer links', { skip: !ready }, () => {
  for (const nav of doc.querySelectorAll('header nav')) assert.deepEqual(nav.querySelectorAll('a').map(text), APPROVED.nav);
  assert.equal(doc.querySelector('.menu summary').textContent.trim(), 'Menu');
  assert.deepEqual([...doc.querySelectorAll('.footer a').map(text), text(doc.querySelector('.footer .licence'))], APPROVED.footer);
});

test('every link goes where the brief says', { skip: !ready }, () => {
  const want = {
    GitHub: 'https://github.com/theretroloft/rhd-picocia',
    Discord: 'https://discord.gg/tsAbuAfqf9',
    'Retro Hardware Discord': 'https://discord.gg/tsAbuAfqf9',
    'Watch on the GitHub repository': 'https://github.com/theretroloft/rhd-picocia',
    YouTube: 'https://youtu.be/Vs3sHKurgzg',
    'Watch on YouTube': 'https://youtu.be/Vs3sHKurgzg',
    Community: '#community',
    About: '#about',
    Downloads: '#downloads',
    'Find out more': '#about',
    'Order from PCBWay': 'https://www.pcbway.com/project/shareproject/PicoCIA_rev1_1_A_Modern_MOS_6526_CIA_Replacement_85de08a7.html',
  };
  const seen = new Set();
  for (const a of doc.querySelectorAll('a')) {
    const label = text(a);
    if (label in want) {
      assert.equal(a.getAttribute('href'), want[label], label);
      seen.add(label);
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(want).sort());
  const iframe = doc.querySelector('.video iframe');
  assert.equal(iframe.getAttribute('src'), 'https://www.youtube-nocookie.com/embed/Vs3sHKurgzg');
  assert.equal(iframe.getAttribute('loading'), 'lazy');
  assert.equal(iframe.getAttribute('title'), 'PicoCIA introduction, by More Fun Retro');
  assert.doesNotMatch(iframe.getAttribute('src'), /autoplay/);
});

test('search engines and link previews get the approved title, description and photo', { skip: !ready }, () => {
  const meta = (k) => doc.querySelector(`meta[property="${k}"], meta[name="${k}"]`)?.getAttribute('content');
  assert.equal(doc.querySelector('link[rel=canonical]').getAttribute('href'), 'https://picocia.com/');
  assert.equal(meta('og:title'), APPROVED.title);
  assert.equal(meta('og:description'), APPROVED.description);
  assert.equal(meta('og:url'), 'https://picocia.com/');
  assert.equal(meta('og:image'), 'https://picocia.com/media/picocia-rev-1-1-boards.jpg');
  assert.equal(meta('og:image:alt'), APPROVED.alt);
  assert.equal(meta('twitter:card'), 'summary_large_image');
  const ld = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent);
  assert.deepEqual([ld['@type'], ld.name, ld.url, ld.description], ['WebSite', 'PicoCIA', 'https://picocia.com/', APPROVED.description]);
  assert.equal(doc.querySelector('link[rel=icon]').getAttribute('href'), '/favicon.svg');
  for (const words of ['MOS', '6526', 'CIA', 'replacement', 'C64', 'Commodore 64']) assert.match(text(doc.querySelector('body')) + APPROVED.title, new RegExp(words), words);
});
