// The four Florida county guides, built from the approved drafts.
//
// Run after: cd cloudflare && node scripts/build-site.mjs
// The build itself refuses an en dash or an em dash in the rendered copy. These tests
// read the pages that build wrote, so a guide that missed the sitemap, the Florida page,
// or the canonical address fails here too.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PUB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'cloudflare', 'public');
const DASH = /\u2013|\u2014/;
const DISCLAIMER = 'Not legal or financial advice. Rules change. Confirm with the county before you bid.';

const PAGES = [
  {
    path: '/state/fl/miami-dade/',
    title: 'Miami-Dade County, FL Tax Certificate and Deed Rules',
    desc: 'Miami-Dade sells tax certificates online, then the Clerk sells tax deeds. Interest can be up to 18 percent a year. Confirm every rule with the county.',
    h1: 'Miami-Dade County, Florida tax certificate and tax deed rules',
    crumb: 'Miami-Dade County',
    needle: 'LienHub',
  },
  {
    path: '/state/fl/broward/',
    title: 'Broward County, FL Tax Certificate and Deed Rules',
    desc: 'Broward sells tax certificates online, then tax deeds online. Interest can be up to 18 percent a year. Confirm every rule with the county.',
    h1: 'Broward County, Florida tax certificate and tax deed rules',
    crumb: 'Broward County',
    needle: 'broward.realtaxdeed.com',
  },
  {
    path: '/state/fl/palm-beach/',
    title: 'Palm Beach County, FL Tax Certificate and Deed Rules',
    desc: 'Palm Beach sells tax certificates online, then the Clerk sells tax deeds online. Interest can be up to 18 percent a year. Confirm rules with the county.',
    h1: 'Palm Beach County, Florida tax certificate and tax deed rules',
    crumb: 'Palm Beach County',
    needle: 'palmbeach.realtaxdeed.com',
  },
  {
    path: '/state/fl/hillsborough/',
    title: 'Hillsborough County, FL Tax Certificate and Deed Rules',
    desc: 'Hillsborough sells tax certificates on LienHub, then the Clerk sells tax deeds online. Interest can be up to 18 percent a year. Confirm with the county.',
    h1: 'Hillsborough County, Florida tax certificate and tax deed rules',
    crumb: 'Hillsborough County',
    needle: 'hillsborough.realtaxdeed.com',
  },
];

const readPage = (urlPath) => fs.readFileSync(path.join(PUB, urlPath.slice(1), 'index.html'), 'utf8');

test('the four county guides were built', () => {
  assert.ok(fs.existsSync(PUB), 'cloudflare/public is missing. Run: cd cloudflare && node scripts/build-site.mjs');
  for (const p of PAGES) {
    assert.ok(fs.existsSync(path.join(PUB, p.path.slice(1), 'index.html')), p.path);
  }
});

test('each county guide has its draft title, description, canonical URL and disclaimer', () => {
  for (const p of PAGES) {
    const html = readPage(p.path);
    assert.ok(html.includes(`<title>${p.title}</title>`), p.path);
    assert.ok(html.includes(`<meta name="description" content="${p.desc}">`), p.path);
    assert.ok(html.includes(`<link rel="canonical" href="https://theplatbook.com${p.path}">`), p.path);
    assert.ok(html.includes(`<h1>${p.h1}</h1>`), p.path);
    assert.ok(html.includes(DISCLAIMER), p.path);
    assert.ok(html.includes(`data-page="county"`), p.path);
    assert.ok(html.includes(p.needle), p.path);
    assert.ok(html.includes('<a href="/start-here/">Start here</a>'), p.path);
    assert.ok(html.includes('<a href="/state/fl/">Florida</a>'), p.path);
    assert.ok(html.includes(p.crumb), p.path);
    assert.ok(!DASH.test(html), `${p.path} contains an en dash or an em dash`);
    assert.ok(!html.includes('Planned address'), p.path);
    assert.ok(!html.includes('Meta description:'), p.path);
  }
});

test('county guide statute links leave the site and carry nofollow', () => {
  const html = readPage('/state/fl/miami-dade/');
  assert.match(html, /href="https:\/\/www\.flsenate\.gov\/Laws\/Statutes\/2026\/197\.502" rel="noopener nofollow" target="_blank"/);
  const broward = readPage('/state/fl/broward/');
  assert.ok(broward.includes('zaction=home&amp;zmethod=faq'), 'query string in a Broward link was not escaped');
});

test('the sitemap lists the four slashed county URLs', () => {
  const xml = fs.readFileSync(path.join(PUB, 'sitemap.xml'), 'utf8');
  for (const p of PAGES) {
    assert.ok(xml.includes(`<loc>https://theplatbook.com${p.path}</loc>`), p.path);
  }
});

test('the Florida state page links to all four county guides', () => {
  const html = fs.readFileSync(path.join(PUB, 'state', 'fl', 'index.html'), 'utf8');
  assert.ok(html.includes('id="county-guides"'), 'Florida is missing the county guides section');
  for (const p of PAGES) {
    assert.ok(html.includes(`<a href="${p.path}">${p.crumb}</a>`), p.path);
  }
  assert.ok(!html.includes('id="county-guides"') || !DASH.test(html.slice(html.indexOf('id="county-guides"'), html.indexOf('id="counties"'))), 'the Florida guide section contains a dash');
});
