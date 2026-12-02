// 2026 Playbook checkout links. The file cloudflare/data/polar-links.json is the list of
// live Polar products. This module turns that list into the homepage block and the offer
// on each of the 20 state pages, then checks the built HTML.
//
// PENDING STATES SAY NOTHING ABOUT THEIR LAW. Georgia, Indiana and Tennessee are in
// data/law/pending.json, and their product titles name a sale type, a redemption, a barment
// or a foreclosure. Those titles stay in the data file, because they are the real product
// names, and they are used on pages that already state that law. On a pending page, and in
// the homepage list for that state, the link text is a generic label: the state name, the
// year and the price. The checkout address is the same either way.
//
// NO EN DASH AND NO EM DASH in any of this copy. A hyphen in a product name is fine.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const DASH = /[\u2013\u2014]|&ndash;|&mdash;|&#8211;|&#8212;|&#x2013;|&#x2014;/i;
export const PLAYBOOK_STATES = ['FL', 'TX', 'GA', 'AZ', 'CA', 'IL', 'NJ', 'IN', 'CO', 'SC', 'MD', 'OH', 'AL', 'IA', 'MS', 'UT', 'NC', 'TN', 'NV', 'MI'];
const BUNDLE_KEYS = ['library_129', 'starter3_39', 'cheatsheet_free'];
const URL_RE = /^https:\/\/buy\.polar\.sh\/polar_cl_[A-Za-z0-9]+$/;
const PRICE = { library_129: '$129', starter3_39: '$39', cheatsheet_free: 'Free ($0)' };

// Words that would state a sale type, a rate or a redemption. Pending offer copy is refused
// if any of them appear. "Law" is allowed: the pending panel already says the page states none.
const PENDING_FORBIDDEN = /\b(tax lien|tax deed|tax sale|redeemable|redemption|barment|foreclosure|interest|penalty|sale type|bid method|lien|deed)\b|%/i;

export const PAGE_FREE_LINE = 'Every page is free to read, with no sign-up and no paywall. Optional 2026 Playbook PDFs are sold separately.';
export const HERO_FREE_NOTE = 'Optional 2026 Playbook PDFs are sold separately.';
export const ABOUT_FREE_NOTE = 'Optional 2026 Playbook PDFs are sold separately, and the pages stay free to read either way.';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const decode = (html) => String(html)
  .replace(/&#8211;|&#x2013;/gi, '\u2013')
  .replace(/&#8212;|&#x2014;/gi, '\u2014')
  .replace(/&ndash;/gi, '\u2013')
  .replace(/&mdash;/gi, '\u2014')
  .replace(/&nbsp;/g, ' ')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&amp;/g, '&');

function stringsIn(value, out) {
  if (typeof value === 'string') { out.push(value); return; }
  if (Array.isArray(value)) { value.forEach((v) => stringsIn(v, out)); return; }
  if (value && typeof value === 'object') {
    for (const v of Object.values(value)) stringsIn(v, out);
  }
}

function product(entry, where) {
  if (!entry || typeof entry !== 'object') throw new Error(`${where}: missing product`);
  const keys = Object.keys(entry).sort().join(',');
  if (keys !== 'name,price,url') throw new Error(`${where}: expected name, price and url only`);
  for (const part of [entry.name, entry.price, entry.url]) {
    if (typeof part !== 'string' || !part.trim()) throw new Error(`${where}: empty field`);
    if (DASH.test(part)) throw new Error(`${where}: en dash or em dash in the product data`);
  }
  if (!URL_RE.test(entry.url)) throw new Error(`${where}: checkout URL is not a buy.polar.sh link`);
  return entry;
}

export function loadPolarLinks(dataDir) {
  const file = path.join(dataDir, 'polar-links.json');
  const raw = fs.readFileSync(file, 'utf8');
  if (DASH.test(raw)) throw new Error('polar-links.json contains an en dash or an em dash');
  const data = JSON.parse(raw);
  const top = Object.keys(data).sort().join(',');
  if (top !== 'bundles,states') throw new Error('polar-links.json: expected bundles and states only');
  const bundles = {};
  if (Object.keys(data.bundles).join(',') !== BUNDLE_KEYS.join(',')) {
    throw new Error(`polar-links.json: bundles must be ${BUNDLE_KEYS.join(', ')} in that order`);
  }
  for (const key of BUNDLE_KEYS) {
    bundles[key] = product(data.bundles[key], `bundles.${key}`);
    if (bundles[key].price !== PRICE[key]) throw new Error(`bundles.${key}: price is ${bundles[key].price}, expected ${PRICE[key]}`);
  }
  const codes = Object.keys(data.states);
  if (codes.join(',') !== PLAYBOOK_STATES.join(',')) {
    throw new Error(`polar-links.json: states must be the 20 Playbook states in list order`);
  }
  const states = {};
  for (const code of codes) {
    states[code] = product(data.states[code], `states.${code}`);
    if (states[code].price !== '$19') throw new Error(`states.${code}: price is ${states[code].price}, expected $19`);
  }
  const urls = [...Object.values(bundles), ...Object.values(states)].map((p) => p.url);
  if (new Set(urls).size !== 23) throw new Error('polar-links.json: the 23 checkout URLs are not all different');
  const all = [];
  stringsIn(data, all);
  for (const s of all) if (DASH.test(s)) throw new Error('polar-links.json: en dash or em dash in a value');
  return { bundles, states };
}

function priceLabel(price) {
  return price === 'Free ($0)' ? 'Free' : price;
}

function offerLink({ url, name, price, own }) {
  const cls = own ? ' class="is-own"' : '';
  return `<li><a href="${esc(url)}" target="_blank" rel="noopener"${cls}><span class="playbook-name">${esc(name)}</span><span class="playbook-price">${esc(priceLabel(price))}</span><span class="sr"> (opens in a new tab)</span></a></li>`;
}

function genericStateLabel(stateName) {
  return `2026 Playbook for ${stateName}`;
}

const GENERIC_BUNDLES = [
  ['starter3_39', '3-state starter bundle (FL, TX, and GA)', '$39'],
  ['library_129', '20-state complete library', '$129'],
  ['cheatsheet_free', '2026 cheat sheet', 'Free'],
];

export function statePlaybookSection(stateName, code, links, { pending }) {
  const productState = links.states[String(code || '').toUpperCase()];
  if (!productState) return '';
  const name = String(stateName || '').trim();
  if (!name) throw new Error(`playbook section for ${code} has no state name`);
  const own = pending
    ? { url: productState.url, name: genericStateLabel(name), price: '$19', own: true }
    : { url: productState.url, name: productState.name, price: productState.price, own: true };
  const stateBundleOrder = ['starter3_39', 'library_129', 'cheatsheet_free'];
  const rest = pending
    ? GENERIC_BUNDLES.map(([key, label, price]) => ({ url: links.bundles[key].url, name: label, price }))
    : stateBundleOrder.map((key) => links.bundles[key]);
  const intro = pending
    ? `This page stays free to read, with no sign-up and no paywall. The PDFs below are optional and sold separately. The cheat sheet PDF is free. None of them is required to read this page, and nothing in this list states ${name} law.`
    : 'This page stays free to read, with no sign-up and no paywall. The 2026 Playbook PDFs below are optional and sold separately. The cheat sheet PDF is free. You do not need any of them to read this page.';
  const html = `<section class="prose playbooks" id="playbooks" aria-labelledby="playbooks-h">
  <h2 id="playbooks-h">2026 Playbook</h2>
  <p>${esc(intro)}</p>
  <ul class="playbook-offers">
    ${[own, ...rest].map(offerLink).join('\n    ')}
  </ul>
  <p class="muted">Checkout opens on Polar, in a new tab.</p>
</section>`;
  if (DASH.test(html)) throw new Error(`${code}: playbook section contains an en dash or an em dash`);
  if (pending && PENDING_FORBIDDEN.test(decode(html))) {
    throw new Error(`${code}: pending playbook section states a sale type, a rate or a redemption`);
  }
  return html;
}

export function homePlaybooksSection(nameByCode, links, isPending) {
  const featured = BUNDLE_KEYS.map((key, i) => ({ ...links.bundles[key], own: i === 0 }));
  const rows = PLAYBOOK_STATES.map((code) => {
    const stateName = nameByCode[code];
    if (!stateName) throw new Error(`homepage playbooks: no name for ${code}`);
    const item = links.states[code];
    return offerLink({
      url: item.url,
      name: isPending(code) ? genericStateLabel(stateName) : item.name,
      price: item.price,
    });
  });
  const html = `<section class="sheet-band playbooks" id="playbooks" aria-labelledby="playbooks-h">
  <p class="eyebrow">Optional PDFs \u00b7 pages stay free</p>
  <h2 id="playbooks-h">2026 State Playbooks</h2>
  <p>Every web page on this site stays free to read, with no sign-up and no paywall. These Playbook PDFs are optional and sold separately. The cheat sheet PDF is free. It is not the Rules Sheet.</p>
  <ul class="playbook-offers">
    ${featured.map(offerLink).join('\n    ')}
  </ul>
  <h3>20 state Playbooks, $19 each</h3>
  <ul class="playbook-states">
    ${rows.join('\n    ')}
  </ul>
</section>`;
  if (DASH.test(html)) throw new Error('homepage playbook section contains an en dash or an em dash');
  return html;
}

function sectionOf(html) {
  const m = String(html || '').match(/<section\b[^>]*\bid="playbooks"[^>]*>[\s\S]*?<\/section>/);
  return m ? m[0] : '';
}

function anchorHas(html, url) {
  return html.includes(`<a href="${url}" target="_blank" rel="noopener"`);
}

function polarUrls(html) {
  return [...String(html).matchAll(/https:\/\/buy\.polar\.sh\/polar_cl_[A-Za-z0-9]+/g)].map((m) => m[0]);
}

export function polarLinkProblems({ home, about, statePages, links, isPending }) {
  const problems = [];
  for (const line of [PAGE_FREE_LINE, HERO_FREE_NOTE, ABOUT_FREE_NOTE]) {
    if (DASH.test(line)) problems.push(`new free-page line contains an en dash or an em dash: ${line}`);
  }
  const homeSec = sectionOf(home);
  if (!homeSec) problems.push('/: missing the 2026 State Playbooks section');
  else if (DASH.test(homeSec) || DASH.test(decode(homeSec))) problems.push('/: playbook copy contains an en dash or an em dash');
  if (home && !String(home).includes(PAGE_FREE_LINE)) problems.push('/: the footer does not say the pages stay free and the PDFs are optional');
  if (home && !String(home).includes(HERO_FREE_NOTE)) problems.push('/: the page does not say the Playbook PDFs are sold separately');
  if (about && !String(about).includes(ABOUT_FREE_NOTE)) problems.push('/about/: missing the note that Playbook PDFs are optional');
  const homeText = decode(homeSec);
  for (const key of BUNDLE_KEYS) {
    const bundle = links.bundles[key];
    if (homeSec && !anchorHas(homeSec, bundle.url)) problems.push(`/: missing checkout link for ${bundle.name}`);
    if (homeSec && !homeText.includes(bundle.name)) problems.push(`/: missing the product name ${bundle.name}`);
  }
  for (const code of PLAYBOOK_STATES) {
    const item = links.states[code];
    if (homeSec && !anchorHas(homeSec, item.url)) problems.push(`/: missing the ${code} Playbook checkout link`);
    if (!homeSec) continue;
    if (isPending(code)) {
      if (homeText.includes(item.name)) problems.push(`/: the ${code} product title states law this site has not read, and it is on the homepage list`);
    } else if (!homeText.includes(item.name)) {
      problems.push(`/: missing the ${code} product name`);
    }
  }
  if (homeSec) {
    const found = polarUrls(homeSec);
    const expected = new Set([...BUNDLE_KEYS.map((k) => links.bundles[k].url), ...PLAYBOOK_STATES.map((c) => links.states[c].url)]);
    if (found.length !== 23) problems.push(`/: expected 23 Polar links in the playbook section, found ${found.length}`);
    for (const url of found) if (!expected.has(url)) problems.push(`/: unexpected Polar URL ${url}`);
  }

  for (const [code, html] of statePages) {
    const where = `/state/${code.toLowerCase()}/`;
    const item = links.states[code];
    const sec = sectionOf(html);
    if (!item) {
      if (sec) problems.push(`${where}: a Playbook section is on a state that has no Playbook`);
      if (String(html).includes('buy.polar.sh')) problems.push(`${where}: a Polar checkout link is on a state that has no Playbook`);
      continue;
    }
    if (!sec) { problems.push(`${where}: missing the Playbook section`); continue; }
    if (DASH.test(sec) || DASH.test(decode(sec))) problems.push(`${where}: playbook copy contains an en dash or an em dash`);
    const urls = [item.url, ...BUNDLE_KEYS.map((k) => links.bundles[k].url)];
    for (const url of urls) {
      if (!anchorHas(sec, url)) problems.push(`${where}: missing checkout link ${url}`);
    }
    const found = polarUrls(sec);
    if (found.length !== 4) problems.push(`${where}: expected 4 Polar links, found ${found.length}`);
    for (const url of found) if (!urls.includes(url)) problems.push(`${where}: unexpected Polar URL ${url}`);
    const outside = polarUrls(String(html).replace(sec, ''));
    if (outside.length) problems.push(`${where}: a Polar link sits outside the Playbook section`);
    const text = decode(sec);
    if (!text.includes('$19') || !text.includes('$39') || !text.includes('$129') || !/\bFree\b/.test(text)) {
      problems.push(`${where}: the four prices are not all on the Playbook section`);
    }
    if (isPending(code)) {
      if (PENDING_FORBIDDEN.test(text)) problems.push(`${where}: pending Playbook copy states a sale type, a rate or a redemption`);
      if (text.includes(item.name)) problems.push(`${where}: pending page prints the product title`);
      for (const key of BUNDLE_KEYS) {
        if (text.includes(links.bundles[key].name)) problems.push(`${where}: pending page prints a bundle title that names a sale type`);
      }
    } else {
      if (!text.includes(item.name)) problems.push(`${where}: missing the product name`);
      for (const key of BUNDLE_KEYS) {
        if (!text.includes(links.bundles[key].name)) problems.push(`${where}: missing ${links.bundles[key].name}`);
      }
    }
    if (!sec.includes('target="_blank" rel="noopener"')) problems.push(`${where}: a checkout link is missing target or rel`);
  }
  for (const code of PLAYBOOK_STATES) {
    if (!statePages.has(code)) problems.push(`no built page for Playbook state ${code}`);
  }
  return problems;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const dataDir = path.join(path.dirname(path.resolve(process.argv[1])), '..', 'data');
  const links = loadPolarLinks(dataDir);
  const pendingFile = JSON.parse(fs.readFileSync(path.join(dataDir, 'law', 'pending.json'), 'utf8'));
  const pending = new Set(Object.keys(pendingFile.states || {}));
  const isPending = (code) => pending.has(code);
  const names = {
    FL: 'Florida', TX: 'Texas', GA: 'Georgia', AZ: 'Arizona', CA: 'California', IL: 'Illinois',
    NJ: 'New Jersey', IN: 'Indiana', CO: 'Colorado', SC: 'South Carolina', MD: 'Maryland',
    OH: 'Ohio', AL: 'Alabama', IA: 'Iowa', MS: 'Mississippi', UT: 'Utah', NC: 'North Carolina',
    TN: 'Tennessee', NV: 'Nevada', MI: 'Michigan',
  };
  for (const code of ['GA', 'IN', 'TN']) {
    if (!pending.has(code)) throw new Error(`${code} is not pending; the generic offer labels need a review before this check can pass`);
    const html = statePlaybookSection(names[code], code, links, { pending: true });
    if (PENDING_FORBIDDEN.test(decode(html))) throw new Error(`${code}: rendered pending offer failed the legal-fact check`);
    if (decode(html).includes(links.states[code].name)) throw new Error(`${code}: rendered pending offer includes the product title`);
  }
  const fl = decode(statePlaybookSection('Florida', 'FL', links, { pending: false }));
  if (!fl.includes(links.states.FL.url) || !fl.includes(links.states.FL.name)) throw new Error('Florida offer is missing its product');
  const home = decode(homePlaybooksSection(names, links, isPending));
  for (const code of ['GA', 'IN', 'TN']) {
    if (home.includes(links.states[code].name)) throw new Error(`homepage list includes the ${code} product title`);
  }
  if (!home.includes(links.states.FL.url) || !home.includes(links.bundles.library_129.url)) {
    throw new Error('homepage offer is missing a checkout link');
  }
  console.log(`polar-links: ${PLAYBOOK_STATES.length} state Playbooks and ${BUNDLE_KEYS.length} bundles, no en or em dashes`);
}
