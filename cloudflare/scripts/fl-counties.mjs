// Four Florida county guides. The words are the approved drafts in content/fl/.
// This file only turns those drafts into the same page body the rest of the site uses.
// It refuses to emit an en dash or an em dash: the drafts were written without either,
// and a renderer that invented one would put punctuation on the page nobody approved.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'content', 'fl');
const FILES = ['miami-dade.md', 'broward.md', 'palm-beach.md', 'hillsborough.md'];
const DASH = /[\u2013\u2014]/;

const field = (md, label) => {
  const m = md.match(new RegExp(`^${label}:\\s*(.+)\\s*$`, 'm'));
  if (!m) throw new Error(`county draft is missing ${label}`);
  return m[1].trim();
};

function normalizeHref(href) {
  if (href.startsWith('https://theplatbook.com/') || href === 'https://theplatbook.com') {
    const u = new URL(href);
    return u.pathname + u.search + u.hash;
  }
  return href;
}

function anchor(esc, label, href) {
  const h = normalizeHref(href);
  const external = !h.startsWith('/');
  const rel = external ? ' rel="noopener nofollow" target="_blank"' : '';
  return `<a href="${esc(h)}"${rel}>${esc(label)}</a>`;
}

// Markdown links first, then bare addresses, so a URL already inside a link is not linked twice.
function inline(esc, text) {
  const links = [];
  let s = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    links.push({ label, href });
    return `\u0000${links.length - 1}\u0000`;
  });
  s = s.replace(/https?:\/\/[^\s<>"']+/g, (raw) => {
    let href = raw;
    let trail = '';
    while (href && /[.,;:!?)]$/.test(href)) {
      trail = href.slice(-1) + trail;
      href = href.slice(0, -1);
    }
    if (!href) return raw;
    links.push({ label: href, href });
    return `\u0000${links.length - 1}\u0000${trail}`;
  });
  s = esc(s);
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => {
    const link = links[Number(n)];
    return anchor(esc, link.label, link.href);
  });
}

function renderBody(md, esc, disclaimer) {
  const start = md.search(/^# /m);
  if (start < 0) throw new Error('county draft has no heading');
  const lines = md.slice(start).replace(/\r\n/g, '\n').split('\n');
  let h1 = '';
  const out = [];
  let i = 0;
  let opened = false;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (line.startsWith('## ')) {
      out.push(`<h2>${inline(esc, line.slice(3).trim())}</h2>`);
      i++;
      continue;
    }
    if (line.startsWith('# ')) {
      h1 = line.slice(2).trim();
      i++;
      continue;
    }
    if (line.startsWith('- ')) {
      const items = [];
      while (i < lines.length && lines[i].startsWith('- ')) {
        items.push(`<li>${inline(esc, lines[i].slice(2).trim())}</li>`);
        i++;
      }
      out.push(`<ul>\n${items.join('\n')}\n</ul>`);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !lines[i].startsWith('#') && !lines[i].startsWith('- ')) {
      para.push(lines[i].trim());
      i++;
    }
    out.push(`<p>${inline(esc, para.join(' '))}</p>`);
    if (!opened) {
      opened = true;
      out.push(`<p class="disclaimer-line">${esc(disclaimer)}</p>`);
    }
  }
  if (!h1) throw new Error('county draft heading is empty');
  return { h1, inner: out.join('\n') };
}

export function floridaCountyPages({ esc, disclaimer }) {
  return FILES.map((file) => {
    const md = fs.readFileSync(path.join(DIR, file), 'utf8');
    if (DASH.test(md)) throw new Error(`${file}: the draft contains an en dash or an em dash`);
    const urlPath = field(md, 'Planned address');
    if (!/^\/state\/fl\/[a-z0-9-]+\/$/.test(urlPath)) throw new Error(`${file}: planned address is not a slashed /state/fl/ page`);
    const title = field(md, 'Title');
    const desc = field(md, 'Meta description');
    const { h1, inner } = renderBody(md, esc, disclaimer);
    const crumb = (h1.match(/^(.+ County), Florida\b/) || [])[1];
    if (!crumb) throw new Error(`${file}: heading does not name the county`);
    const slug = urlPath.split('/').filter(Boolean).pop();
    const body = `<section class="prose narrow">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">All states</a> / <a href="/state/fl/">Florida</a> / ${esc(crumb)}</nav>
  <h1>${esc(h1)}</h1>
  ${inner}
</section>`;
    for (const part of [title, desc, h1, body]) {
      if (DASH.test(part)) throw new Error(`${file}: rendered copy contains an en dash or an em dash`);
    }
    if (body.includes('Planned address') || body.includes('Meta description')) {
      throw new Error(`${file}: draft metadata leaked into the page`);
    }
    return { file, slug, path: urlPath, title, desc, h1, crumb, body };
  });
}

export function floridaCountyGuideSection(pages, esc) {
  if (!pages.length) return '';
  return `<section class="prose" id="county-guides">
  <h2>County guides</h2>
  <p>These Florida counties have a longer guide to the certificate sale and the tax deed sale: where each one runs, when it runs, what the deposit is, and which office to confirm it with.</p>
  <ul>
    ${pages.map((p) => `<li><a href="${esc(p.path)}">${esc(p.crumb)}</a></li>`).join('\n    ')}
  </ul>
</section>`;
}
