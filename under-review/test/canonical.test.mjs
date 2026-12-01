// The one address the site answers on, and what happens to every other one.
//
// This lives here rather than beside the Worker because this is the directory the deploy
// workflows run `node --test` against, and an untested redirect is how a shared link quietly
// stops working. `wrangler dev` cannot exercise it: it answers on 127.0.0.1 whatever Host
// header is sent, so the rule is tested by calling it directly.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { canonicalRedirect, canonicalHost } from '../../cloudflare/src/worker.js';
const CANONICAL_HOST = canonicalHost();

const assets = () => ({
  fetch() {
    return new Response('page', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
  },
});

test('the real address is left alone', () => {
  for (const u of [
    'https://theplatbook.com/',
    'https://theplatbook.com/state/fl/',
    'https://theplatbook.com/rules-sheet/?key=ABC-123',
  ]) assert.equal(canonicalRedirect(u), null, u);
});

test('www goes to the apex, same path', () => {
  assert.equal(canonicalRedirect('https://www.theplatbook.com/'), 'https://theplatbook.com/');
  assert.equal(canonicalRedirect('https://www.theplatbook.com/state/fl/'), 'https://theplatbook.com/state/fl/');
});

test('both workers.dev addresses go to the apex, same path', () => {
  assert.equal(
    canonicalRedirect('https://platbook.landonbrewington12.workers.dev/state/az/'),
    'https://theplatbook.com/state/az/',
  );
  assert.equal(
    canonicalRedirect('https://aurigen.landonbrewington12.workers.dev/about/'),
    'https://theplatbook.com/about/',
  );
});

test('the query string survives, so a licence link keeps its key', () => {
  assert.equal(
    canonicalRedirect('https://www.theplatbook.com/rules-sheet/?key=ABC-123&x=1'),
    'https://theplatbook.com/rules-sheet/?key=ABC-123&x=1',
  );
});

test('http is upgraded to https on the way', () => {
  assert.equal(canonicalRedirect('http://www.theplatbook.com/legal/'), 'https://theplatbook.com/legal/');
});

test('a port is dropped, never carried onto the public address', () => {
  assert.equal(canonicalRedirect('http://example.test:8788/state/fl/'), 'https://theplatbook.com/state/fl/');
});

test('local development is exempt, or wrangler dev would redirect away from itself', () => {
  for (const u of [
    'http://localhost:8787/',
    'http://127.0.0.1:8788/state/fl/',
    'http://[::1]:8787/',
    'http://0.0.0.0:8787/',
  ]) assert.equal(canonicalRedirect(u), null, u);
});

test('a lookalike hostname is not treated as the real one', () => {
  for (const u of [
    'https://theplatbook.com.evil.test/',
    'https://nottheplatbook.com/',
    'https://sub.theplatbook.com/',
  ]) assert.equal(canonicalRedirect(u), `https://${CANONICAL_HOST}/`, u);
});

test('an unslashed HTML page on the real host is sent to the slashed URL', () => {
  assert.equal(canonicalRedirect('https://theplatbook.com/state/fl'), 'https://theplatbook.com/state/fl/');
  assert.equal(canonicalRedirect('https://theplatbook.com/about'), 'https://theplatbook.com/about/');
  assert.equal(canonicalRedirect('https://theplatbook.com/legal'), 'https://theplatbook.com/legal/');
  assert.equal(canonicalRedirect('https://theplatbook.com/start-here'), 'https://theplatbook.com/start-here/');
  assert.equal(canonicalRedirect('https://theplatbook.com/start-here/lessons'), 'https://theplatbook.com/start-here/lessons/');
  assert.equal(canonicalRedirect('https://theplatbook.com/start-here/lessons/1'), 'https://theplatbook.com/start-here/lessons/1/');
  assert.equal(canonicalRedirect('https://theplatbook.com/state/fl/miami-dade'), 'https://theplatbook.com/state/fl/miami-dade/');
});

test('a .html or index.html alias is sent to the same slashed URL', () => {
  assert.equal(canonicalRedirect('https://theplatbook.com/about.html'), 'https://theplatbook.com/about/');
  assert.equal(canonicalRedirect('https://theplatbook.com/ABOUT.HTML'), 'https://theplatbook.com/ABOUT/');
  assert.equal(canonicalRedirect('https://theplatbook.com/state/fl/index.html'), 'https://theplatbook.com/state/fl/');
  assert.equal(canonicalRedirect('https://theplatbook.com/index.html'), 'https://theplatbook.com/');
});

test('the query string survives a slash redirect', () => {
  assert.equal(
    canonicalRedirect('https://theplatbook.com/state/fl?from=nav&x=1'),
    'https://theplatbook.com/state/fl/?from=nav&x=1',
  );
  assert.equal(
    canonicalRedirect('https://theplatbook.com/about.html?from=nav'),
    'https://theplatbook.com/about/?from=nav',
  );
});

test('a slashed page is already canonical, so it is not redirected', () => {
  for (const u of [
    'https://theplatbook.com/',
    'https://theplatbook.com/about/',
    'https://theplatbook.com/legal/',
    'https://theplatbook.com/start-here/',
    'https://theplatbook.com/state/fl/',
    'https://theplatbook.com/state/fl/miami-dade/',
  ]) assert.equal(canonicalRedirect(u), null, u);
});

test('www and workers.dev unslashed pages take one hop to the slashed canonical URL', () => {
  assert.equal(
    canonicalRedirect('https://www.theplatbook.com/state/fl'),
    'https://theplatbook.com/state/fl/',
  );
  assert.equal(
    canonicalRedirect('http://www.theplatbook.com/about.html'),
    'https://theplatbook.com/about/',
  );
  assert.equal(
    canonicalRedirect('https://platbook.landonbrewington12.workers.dev/state/fl'),
    'https://theplatbook.com/state/fl/',
  );
  assert.equal(
    canonicalRedirect('https://aurigen.landonbrewington12.workers.dev/legal'),
    'https://theplatbook.com/legal/',
  );
  assert.equal(
    canonicalRedirect('https://www.theplatbook.com/state/fl/index.html?from=nav'),
    'https://theplatbook.com/state/fl/?from=nav',
  );
});

test('assets, API routes, real file extensions, and Worker endpoints are not given a slash', () => {
  for (const u of [
    'https://theplatbook.com/assets/site.css',
    'https://theplatbook.com/assets/app.js',
    'https://theplatbook.com/assets/search.json',
    'https://theplatbook.com/robots.txt',
    'https://theplatbook.com/sitemap.xml',
    'https://theplatbook.com/favicon.ico',
    'https://theplatbook.com/api/license',
    'https://theplatbook.com/api/export.csv',
    'https://theplatbook.com/extras',
    'https://theplatbook.com/extras/',
    'https://theplatbook.com/rules-sheet/unlock',
    'https://theplatbook.com/rules-sheet/sheet.csv',
    'https://theplatbook.com/404.html',
  ]) assert.equal(canonicalRedirect(u), null, u);

  assert.equal(
    canonicalRedirect('https://www.theplatbook.com/assets/site.css'),
    'https://theplatbook.com/assets/site.css',
  );
  assert.equal(
    canonicalRedirect('https://www.theplatbook.com/api/export.csv?key=abc'),
    'https://theplatbook.com/api/export.csv?key=abc',
  );
  assert.equal(
    canonicalRedirect('https://www.theplatbook.com/extras'),
    'https://theplatbook.com/extras',
  );
  assert.equal(
    canonicalRedirect('https://www.theplatbook.com/rules-sheet/unlock'),
    'https://theplatbook.com/rules-sheet/unlock',
  );
  assert.equal(
    canonicalRedirect('https://www.theplatbook.com/sitemap.xml'),
    'https://theplatbook.com/sitemap.xml',
  );
});

test('the bare Rules Sheet page still lands on its slashed URL in one hop', () => {
  assert.equal(canonicalRedirect('https://theplatbook.com/rules-sheet'), 'https://theplatbook.com/rules-sheet/');
  assert.equal(
    canonicalRedirect('https://www.theplatbook.com/rules-sheet?thanks=1'),
    'https://theplatbook.com/rules-sheet/?thanks=1',
  );
});

test('local development keeps its own host and still gains the slash', () => {
  assert.equal(canonicalRedirect('http://127.0.0.1:8788/state/fl'), 'http://127.0.0.1:8788/state/fl/');
  assert.equal(canonicalRedirect('http://localhost:8787/about.html'), 'http://localhost:8787/about/');
  assert.equal(canonicalRedirect('http://127.0.0.1:8788/state/fl/'), null);
});

test('the Worker answers an unslashed page with 301 and does not ask the asset layer', async () => {
  let fetched = 0;
  const env = { ASSETS: { fetch() { fetched += 1; return new Response('no'); } } };
  const res = await worker.fetch(new Request('https://theplatbook.com/state/fl?from=nav'), env, {});
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('location'), 'https://theplatbook.com/state/fl/?from=nav');
  assert.equal(res.headers.get('x-robots-tag'), 'noindex');
  assert.equal(fetched, 0);
});

test('www unslashed is one 301 straight to the slashed canonical URL', async () => {
  let fetched = 0;
  const env = { ASSETS: { fetch() { fetched += 1; return new Response('no'); } } };
  const res = await worker.fetch(new Request('https://www.theplatbook.com/about.html'), env, {});
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('location'), 'https://theplatbook.com/about/');
  assert.equal(fetched, 0);
});

test('a slashed page is served, not redirected', async () => {
  const env = { ASSETS: assets() };
  const res = await worker.fetch(new Request('https://theplatbook.com/state/fl/'), env, {});
  assert.equal(res.status, 200);
  assert.equal(await res.text(), 'page');
  assert.equal(res.headers.get('location'), null);
});
