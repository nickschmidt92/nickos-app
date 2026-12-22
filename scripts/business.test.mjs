// Business OS phase 1 (T-01817): which business a record belongs to, and the Dashboard's
// Business filter that uses it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const ctx = {};
vm.runInNewContext(read('business.js'), ctx);
const { buildBusinessIndex, businessOf, UNASSIGNED } = ctx.NickOSBusiness;

const projects = [
  { id: 'P-0002', title: 'DIA', area: 'D.I.A. Inspections', folder: 'D.I.A. Inspections' },
  { id: 'P-0020', title: 'Northbound', area: 'Northbound Growth', folder: 'Northbound Growth & Co.' },
  { id: 'P-0016', title: 'Notary', area: 'Ventures', folder: 'Notary Biz' },
  { id: 'P-0050', title: 'Shared folder A', area: 'Ventures', folder: 'Business Endeavors' },
  { id: 'P-0051', title: 'Shared folder B', area: 'Life & Home', folder: 'Business Endeavors' },
  { id: 'P-0060', title: 'No area yet' },
  { id: 'P-0061', title: 'Blank area', area: '   ' }
];
const idx = buildBusinessIndex(projects);

test('businesses are the distinct project areas, sorted, blanks left out', () => {
  assert.deepEqual([...idx.areas], ['D.I.A. Inspections', 'Life & Home', 'Northbound Growth', 'Ventures']);
});

test('a record with a project takes that project\'s area, whatever its folder says', () => {
  assert.equal(businessOf({ projectId: 'P-0020', folder: 'D.I.A. Inspections' }, idx), 'Northbound Growth');
});

test('a project record is filed under its own area', () => {
  assert.equal(businessOf(projects[0], idx), 'D.I.A. Inspections');
});

test('no project: the folder decides, only through folders a project with an area uses', () => {
  assert.equal(businessOf({ folder: 'Notary Biz' }, idx), 'Ventures');
  assert.equal(businessOf({ folder: 'Gambling' }, idx), UNASSIGNED);
});

test('a folder two businesses share is not guessed', () => {
  assert.equal(businessOf({ folder: 'Business Endeavors' }, idx), UNASSIGNED);
});

test('a project with no area falls back to the folder, then Unassigned', () => {
  assert.equal(businessOf({ projectId: 'P-0060', folder: 'Notary Biz' }, idx), 'Ventures');
  assert.equal(businessOf({ projectId: 'P-0060' }, idx), UNASSIGNED);
  assert.equal(businessOf({ projectId: 'P-9999' }, idx), UNASSIGNED);
});

test('empty or missing input does not throw', () => {
  const empty = buildBusinessIndex(undefined);
  assert.deepEqual([...empty.areas], []);
  assert.equal(businessOf(null, empty), UNASSIGNED);
  assert.equal(businessOf({}, empty), UNASSIGNED);
});

const html = read('index.html');

test('index.html loads business.js before its inline app script', () => {
  const at = html.indexOf('<script src="business.js?v=');
  assert.ok(at > 0);
  assert.ok(at < html.indexOf('/* ═══════ APP STATE ═══════ */'));
});

test('business.js is pinned to the service worker version and cached in the shell', () => {
  const sw = read('service-worker.js');
  const version = sw.match(/CACHE_VERSION = 'nickos-v(\d+)'/)[1];
  assert.ok(html.includes(`src="business.js?v=${version}"`));
  assert.ok(sw.includes(`'./business.js?v=${version}'`));
});

test('the Dashboard has a Business filter', () => {
  assert.match(html, /id="homeBusinessFilter"/);
  assert.match(html, /filterType === 'business'/);
});

test('the Dashboard names projects by title, not the legacy name field only 3 projects have', () => {
  assert.doesNotMatch(html, /escapeHtml\(p\.name\)/);
  assert.doesNotMatch(html, /proj\.name\b/);
});

test('a business name with a double quote cannot break out of the option value or data-biz attribute', () => {
  assert.doesNotMatch(html, /'<option value="' \+ escapeHtml\(a\) \+ '"'/);
  assert.doesNotMatch(html, /data-biz="' \+ escapeHtml\(a\) \+ '"/);
  assert.match(html, /'<option value="' \+ escapeHtml\(a\)\.replace\(\/"\/g, '&quot;'\)/);
  assert.match(html, /data-biz="' \+ escapeHtml\(a\)\.replace\(\/"\/g, '&quot;'\)/);
});
