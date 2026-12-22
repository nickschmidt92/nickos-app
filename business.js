// Which business a record belongs to (T-01817, Business OS phase 1).
//
// A business is a project's `area` ("D.I.A. Inspections", "Northbound Growth", ...). A task,
// decision or blocker belongs to the area of its project. One with no project falls back to
// its folder, but only through folders that some project with an area already uses: the map
// is learned from the data, never guessed, so a record nothing vouches for stays Unassigned
// instead of being filed under the wrong business.
//
// Classic script, no imports: index.html loads it before its inline script, and the tests
// run it in a vm context (scripts/business.test.mjs).
(function (root) {
  const UNASSIGNED = 'Unassigned';
  const clean = (v) => (typeof v === 'string' ? v.trim() : '');

  function buildBusinessIndex(projects) {
    const projectArea = new Map();
    const folderAreas = new Map(); // folder -> Set of areas, so a folder two areas share is skipped
    for (const p of projects || []) {
      if (!p || !p.id) continue;
      const area = clean(p.area);
      if (!area) continue;
      projectArea.set(p.id, area);
      const folder = clean(p.folder);
      if (!folder) continue;
      if (!folderAreas.has(folder)) folderAreas.set(folder, new Set());
      folderAreas.get(folder).add(area);
    }
    const folderArea = new Map();
    for (const [folder, areas] of folderAreas) if (areas.size === 1) folderArea.set(folder, [...areas][0]);
    const areas = [...new Set(projectArea.values())].sort((a, b) => a.localeCompare(b));
    return { projectArea, folderArea, areas };
  }

  function businessOf(record, index) {
    if (!record) return UNASSIGNED;
    if (record.projectId && index.projectArea.has(record.projectId)) return index.projectArea.get(record.projectId);
    // A project record is its own project.
    if (record.id && index.projectArea.has(record.id)) return index.projectArea.get(record.id);
    const folder = clean(record.folder);
    if (folder && index.folderArea.has(folder)) return index.folderArea.get(folder);
    return UNASSIGNED;
  }

  root.NickOSBusiness = { UNASSIGNED, buildBusinessIndex, businessOf };
})(typeof window !== 'undefined' ? window : globalThis);
