// Contacts (T-01817, D-0269): the pure parts of the Contacts screen, so tests can run them.
// Classic script, no imports: index.html loads it before its inline script; the tests run it
// in a vm context (scripts/contacts.test.mjs).
(function (root) {
  const KINDS = [
    { value: 'CLIENT', label: 'Client / lead' },
    { value: 'PARTNER', label: 'Referral partner' },
    { value: 'VENDOR', label: 'Vendor' },
    { value: 'PERSONAL', label: 'Personal' }
  ];
  // Clients and leads move through a pipeline; everyone else is just active or not.
  const PIPELINE = [
    { value: 'LEAD', label: 'Lead' },
    { value: 'QUOTED', label: 'Quoted' },
    { value: 'CLIENT', label: 'Client' },
    { value: 'INACTIVE', label: 'Inactive' },
    { value: 'LOST', label: 'Lost' }
  ];
  const SIMPLE = [
    { value: 'ACTIVE', label: 'Active' },
    { value: 'INACTIVE', label: 'Inactive' }
  ];
  const CLOSED = new Set(['INACTIVE', 'LOST']);
  const SOURCES = ['Referral', 'Google', 'Website form', 'LinkedIn', 'Instagram', 'Facebook', 'Snapdocs', 'Repeat client', 'Other'];

  const statusesFor = (kind) => (kind === 'CLIENT' ? PIPELINE : SIMPLE);
  const defaultStatus = (kind) => statusesFor(kind)[0].value;
  /** A status that doesn't fit the kind moves to the kind's first stage; one that fits is kept. */
  const fitStatus = (kind, status) => (statusesFor(kind).some((s) => s.value === status) ? status : defaultStatus(kind));
  const label = (list, value) => (list.find((x) => x.value === value) || {}).label || value || '';
  const day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : '');
  const isOpen = (c) => !!c && !CLOSED.has(c.status);

  /** Open contacts whose follow-up date is today or earlier, oldest first. */
  function followUpsDue(contacts, today) {
    return (contacts || [])
      .filter((c) => isOpen(c) && day(c.followUpDate) && day(c.followUpDate) <= today)
      .sort((a, b) => day(a.followUpDate).localeCompare(day(b.followUpDate)) || String(a.name || '').localeCompare(String(b.name || '')));
  }

  /** Filter by business, kind, status and a text match over the fields Nick would type. */
  function filterContacts(contacts, f = {}) {
    const q = String(f.q || '').trim().toLowerCase();
    return (contacts || []).filter((c) => {
      if (!c) return false;
      if (f.business && !(Array.isArray(c.businesses) && c.businesses.includes(f.business))) return false;
      if (f.kind && c.kind !== f.kind) return false;
      if (f.status === 'OPEN' ? !isOpen(c) : f.status && c.status !== f.status) return false;
      if (!q) return true;
      return [c.name, c.company, c.email, c.phone, c.source, c.notes, ...(c.tags || []), ...(c.businesses || [])]
        .some((v) => typeof v === 'string' && v.toLowerCase().includes(q));
    }).sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  }

  /** Social links typed one per line or comma-separated. */
  const parseList = (text) => String(text || '').split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
  const sameList = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);

  root.NickOSContacts = { KINDS, PIPELINE, SIMPLE, SOURCES, statusesFor, defaultStatus, fitStatus, label, day, isOpen, followUpsDue, filterContacts, parseList, sameList };
})(typeof window !== 'undefined' ? window : globalThis);
