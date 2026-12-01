// Contacts screen (T-01817, D-0269): the pure rules in contacts.js, and that the app wires
// contacts through sync, local save, export and the cache like every other record type.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const ctx = {};
vm.runInNewContext(read('contacts.js'), ctx);
const C = ctx.NickOSContacts;

test('clients and leads get the pipeline; everyone else is Active or Inactive', () => {
  assert.deepEqual([...C.statusesFor('CLIENT')].map((s) => s.value), ['LEAD', 'QUOTED', 'CLIENT', 'INACTIVE', 'LOST']);
  for (const k of ['PARTNER', 'VENDOR', 'PERSONAL']) assert.deepEqual([...C.statusesFor(k)].map((s) => s.value), ['ACTIVE', 'INACTIVE']);
  assert.equal(C.defaultStatus('CLIENT'), 'LEAD');
  assert.equal(C.defaultStatus('VENDOR'), 'ACTIVE');
});

test('changing type keeps a stage that still fits, and moves one that does not', () => {
  assert.equal(C.fitStatus('PARTNER', 'INACTIVE'), 'INACTIVE');
  assert.equal(C.fitStatus('PARTNER', 'QUOTED'), 'ACTIVE');
  assert.equal(C.fitStatus('CLIENT', 'ACTIVE'), 'LEAD');
});

test('these are the values the server accepts (nickos-v2 contactKind / contactStatus)', () => {
  const kinds = [...C.KINDS].map((k) => k.value).sort();
  const stages = [...new Set([...C.PIPELINE, ...C.SIMPLE].map((s) => s.value))].sort();
  assert.deepEqual(kinds, ['CLIENT', 'PARTNER', 'PERSONAL', 'VENDOR']);
  assert.deepEqual(stages, ['ACTIVE', 'CLIENT', 'INACTIVE', 'LEAD', 'LOST', 'QUOTED']);
});

const people = [
  { id: 'C-1', name: 'Zed Lead', kind: 'CLIENT', status: 'LEAD', businesses: ['D.I.A. Inspections'], followUpDate: '2026-12-01' },
  { id: 'C-2', name: 'Amy Agent', kind: 'PARTNER', status: 'ACTIVE', businesses: ['D.I.A. Inspections', 'Ridgeline Notary'], company: 'Brick Realty', followUpDate: '2026-11-20T00:00:00Z' },
  { id: 'C-3', name: 'Old Client', kind: 'CLIENT', status: 'LOST', businesses: ['Northbound Growth'], followUpDate: '2026-11-01' },
  { id: 'C-4', name: 'Later', kind: 'VENDOR', status: 'ACTIVE', followUpDate: '2026-12-15' },
  { id: 'C-5', name: 'Mom', kind: 'PERSONAL', status: 'ACTIVE', businesses: ['Personal'] }
];

test('follow-ups due: open contacts whose date has come, oldest first; closed and future ones left out', () => {
  assert.deepEqual([...C.followUpsDue(people, '2026-12-01')].map((c) => c.id), ['C-2', 'C-1']);
  assert.deepEqual([...C.followUpsDue(undefined, '2026-12-01')], []);
});

test('filters: business, type, open stages, and text over name/company/tags', () => {
  const ids = (f) => [...C.filterContacts(people, f)].map((c) => c.id);
  assert.deepEqual(ids({ business: 'Ridgeline Notary' }), ['C-2']);
  assert.deepEqual(ids({ business: 'D.I.A. Inspections' }), ['C-2', 'C-1']);
  assert.deepEqual(ids({ kind: 'CLIENT' }), ['C-3', 'C-1']);
  assert.ok(!ids({ status: 'OPEN' }).includes('C-3'));
  assert.deepEqual(ids({ status: 'LOST' }), ['C-3']);
  assert.deepEqual(ids({ q: 'brick' }), ['C-2']);
  assert.deepEqual(ids({}).length, 5);
});

test('social links: one per line or comma-separated, blanks dropped', () => {
  assert.deepEqual([...C.parseList(' https://a.example \n\nhttps://b.example, https://c.example ')], ['https://a.example', 'https://b.example', 'https://c.example']);
  assert.deepEqual([...C.parseList('')], []);
});

const html = read('index.html');
const sw = read('service-worker.js');
const sync = read('v2-sync.js');

test('contacts sync like every other record type', () => {
  assert.match(sync, /export const ENTITIES = \[[^\]]*'contacts'[^\]]*\]/);
});

test('contacts are kept in the local copy, the export, the import and the id lookup', () => {
  assert.equal((html.match(/const entityKeys = \[[^\]]*'contacts'\]/g) || []).length, 3, 'load, import, inject');
  assert.match(html, /contacts: appState\.contacts \|\| \[\]/);
  assert.match(html, /C: 'contacts'/);
});

test('contacts.js loads before the app script and is pinned and cached at the release version', () => {
  const version = sw.match(/CACHE_VERSION = 'nickos-v(\d+)'/)[1];
  const at = html.indexOf(`<script src="contacts.js?v=${version}"></script>`);
  assert.ok(at > 0 && at < html.indexOf('/* ═══════ APP STATE ═══════ */'));
  assert.ok(sw.includes(`'./contacts.js?v=${version}'`));
});

test('the Contacts screen is reachable from the sidebar and the phone tab bar', () => {
  assert.match(html, /<a class="nav-link" data-page="contacts">/);
  assert.match(html, /<div class="nav-tab" data-page="contacts">/);
  assert.match(html, /case 'contacts': renderContacts\(container\); break;/);
});

test('editing a contact writes only what changed (B-0132), the same way tasks do', () => {
  const save = html.slice(html.indexOf('function saveContact()'), html.indexOf('function contactCard('));
  assert.match(save, /writeFields\(c, \[/);
  assert.match(save, /NC\.sameList\(businesses, contactOpenBusinesses\.list\)/);
});
